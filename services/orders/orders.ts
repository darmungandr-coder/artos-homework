import type pg from 'pg';
import { z } from 'zod';
import { HttpError, inTransaction, pool, type Order } from '../shared.ts';

export const CreateOrderSchema = z.object({
  customerId: z.uuid(),
  deliveryDate: z.iso.date(),
  items: z
    .array(z.object({ productId: z.uuid(), quantity: z.int().positive().max(1_000_000) }))
    .min(1),
});

export type CreateOrderInput = z.infer<typeof CreateOrderSchema>;

type Queryable = Pick<pg.PoolClient, 'query'>;

export async function getOrder(id: string, db: Queryable = pool): Promise<Order> {
  const { rows } = await db.query<Order>(
    `SELECT o.id, o.number, o.customer_id AS "customerId", o.status,
            to_char(o.delivery_date, 'YYYY-MM-DD') AS "deliveryDate",
            coalesce(json_agg(json_build_object('id', i.id, 'productId', i.product_id, 'quantity', i.quantity)
                     ORDER BY i.position) FILTER (WHERE i.id IS NOT NULL), '[]') AS items
       FROM customer_order o
       LEFT JOIN customer_order_item i ON i.order_id = o.id
      WHERE o.id = $1
      GROUP BY o.id`,
    [id]
  );
  if (!rows[0]) throw new HttpError(404, 'order not found');
  return rows[0];
}

export function createOrder(input: CreateOrderInput): Promise<Order> {
  return inTransaction(async (db) => {
    const customer = await db.query('SELECT 1 FROM customer WHERE id = $1', [input.customerId]);
    if (!customer.rowCount) throw new HttpError(422, 'unknown customer');

    const productIds = [...new Set(input.items.map((item) => item.productId))];
    const products = await db.query('SELECT 1 FROM product WHERE id = ANY($1::uuid[]) AND is_active', [productIds]);
    if (products.rowCount !== productIds.length) throw new HttpError(422, 'unknown or inactive product');

    const { rows } = await db.query<{ id: string }>(
      'INSERT INTO customer_order (customer_id, delivery_date) VALUES ($1, $2) RETURNING id',
      [input.customerId, input.deliveryDate]
    );
    const orderId = rows[0].id;
    for (const [index, item] of input.items.entries()) {
      await db.query(
        'INSERT INTO customer_order_item (order_id, position, product_id, quantity) VALUES ($1, $2, $3, $4)',
        [orderId, index + 1, item.productId, item.quantity]
      );
    }
    return getOrder(orderId, db);
  });
}

async function lockStatus(db: pg.PoolClient, id: string): Promise<Order['status']> {
  const { rows } = await db.query<{ status: Order['status'] }>(
    'SELECT status FROM customer_order WHERE id = $1 FOR UPDATE',
    [id]
  );
  if (!rows[0]) throw new HttpError(404, 'order not found');
  return rows[0].status;
}

const enqueueChange = (db: pg.PoolClient, orderId: string): Promise<unknown> =>
  db.query('INSERT INTO change_event (entity_id) VALUES ($1)', [orderId]);

export function confirmOrder(id: string): Promise<Order> {
  return inTransaction(async (db) => {
    const status = await lockStatus(db, id);
    if (status !== 'draft') throw new HttpError(409, `a ${status} order cannot be confirmed`);
    await db.query(`UPDATE customer_order SET status = 'confirmed' WHERE id = $1`, [id]);
    await enqueueChange(db, id);
    return getOrder(id, db);
  });
}

export function cancelOrder(id: string): Promise<Order> {
  return inTransaction(async (db) => {
    const status = await lockStatus(db, id);
    if (status === 'cancelled') throw new HttpError(409, 'the order is already cancelled');
    await db.query(`UPDATE customer_order SET status = 'cancelled' WHERE id = $1`, [id]);
    if (status === 'confirmed') await enqueueChange(db, id);
    return getOrder(id, db);
  });
}
