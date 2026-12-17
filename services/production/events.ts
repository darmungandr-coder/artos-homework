import type pg from 'pg';
import { z } from 'zod';
import { env, inTransaction, pool, type Order } from '../shared.ts';

export const EventSchema = z.object({
  requestId: z.uuid(),
  items: z.array(z.object({ id: z.uuid() })).min(1),
});

interface Message {
  id: string;
  requestId: string;
  orderIds: string[];
}

type Result = 'processed' | 'skipped';

const FETCH_ATTEMPTS = 3;

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

const lock = (db: pg.PoolClient, key: string): Promise<unknown> =>
  db.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', [key]);

async function fetchOrder(id: string): Promise<Order> {
  for (let attempt = 1; ; attempt++) {
    try {
      const response = await fetch(`${env('ORDERS_URL')}/internal/orders/${id}`, {
        headers: { 'x-internal-secret': env('INTERNAL_SECRET') },
        signal: AbortSignal.timeout(2_000),
      });
      if (!response.ok) throw new Error(`orders answered ${response.status} for order ${id}`);
      return (await response.json()) as Order;
    } catch (error) {
      if (attempt === FETCH_ATTEMPTS) throw error;
      await sleep(500);
    }
  }
}

async function syncOrder(db: pg.PoolClient, orderId: string): Promise<Result> {
  // Messages about one order are handled one at a time, so the order is always read after the last change.
  await lock(db, orderId);
  const order = await fetchOrder(orderId);

  if (order.status !== 'confirmed') return 'skipped';

  for (const item of order.items) {
    await db.query(
      `INSERT INTO production_order (order_id, order_item_id, product_id, quantity)
       VALUES ($1, $2, $3, $4)`,
      [order.id, item.id, item.productId, item.quantity]
    );
  }
  return 'processed';
}

async function processMessage(message: Message): Promise<void> {
  await inTransaction(async (db) => {
    let result: Result = 'skipped';
    for (const orderId of [...message.orderIds].sort()) {
      if ((await syncOrder(db, orderId)) === 'processed') result = 'processed';
    }
    await db.query('UPDATE received_message SET processed_at = clock_timestamp(), result = $2 WHERE id = $1', [
      message.id,
      result,
    ]);
  });
}

// Production planning takes a while, so it runs after the message was answered.
async function work(message: Message): Promise<void> {
  const min = Number(env('WORK_MIN_MS'));
  const max = Number(env('WORK_MAX_MS'));
  await sleep(min + Math.random() * (max - min));
  try {
    await processMessage(message);
  } catch (error) {
    console.error('message', message.requestId, error);
    await pool
      .query(`UPDATE received_message SET processed_at = now(), result = 'failed' WHERE id = $1`, [message.id])
      .catch((dbError: unknown) => console.error(dbError));
  }
}

export async function receiveEvent(event: z.infer<typeof EventSchema>): Promise<void> {
  const orderIds = [...new Set(event.items.map((item) => item.id))];
  const { rows } = await pool.query<{ id: string }>(
    'INSERT INTO received_message (request_id, order_ids) VALUES ($1, $2) RETURNING id',
    [event.requestId, orderIds]
  );
  void work({ id: rows[0].id, requestId: event.requestId, orderIds });
}

export async function resumeUnprocessed(): Promise<void> {
  const { rows } = await pool.query<Message>(
    `SELECT id, request_id AS "requestId", order_ids AS "orderIds" FROM received_message WHERE processed_at IS NULL`
  );
  for (const message of rows) void work(message);
}
