import { randomUUID } from 'node:crypto';
import { test as base } from '@playwright/test';
import pg from 'pg';
import { ORDERS_DB_URL } from './env.ts';

type OrderData = {
  customerId: string;
  productIds: [string, string];
};

async function createOrderData(): Promise<OrderData> {
  const suffix = randomUUID();
  const db = new pg.Client({ connectionString: ORDERS_DB_URL });

  await db.connect();
  try {
    await db.query('BEGIN');

    const customer = await db.query<{ id: string }>(
      'INSERT INTO customer (code, name) VALUES ($1, $2) RETURNING id',
      [`test-customer-${suffix}`, 'Test customer'],
    );
    const category = await db.query<{ id: string }>(
      'INSERT INTO product_category (name) VALUES ($1) RETURNING id',
      [`Test category ${suffix}`],
    );
    const categoryId = category.rows[0].id;

    async function insertProduct(sku: string, name: string): Promise<string> {
      const { rows } = await db.query<{ id: string }>(
        'INSERT INTO product (sku, name, category_id, is_active) VALUES ($1, $2, $3, TRUE) RETURNING id',
        [sku, name, categoryId],
      );
      return rows[0].id;
    }

    const croissantId = await insertProduct(`test-croissant-${suffix}`, 'Croissant');
    const baguetteId = await insertProduct(`test-baguette-${suffix}`, 'Baguette');

    await db.query('COMMIT');
    return { customerId: customer.rows[0].id, productIds: [croissantId, baguetteId] };
  } catch (error) {
    await db.query('ROLLBACK');
    throw error;
  } finally {
    await db.end();
  }
}

export const test = base.extend<{ orderData: OrderData }>({
  orderData: async ({}, use) => {
    await use(await createOrderData());
  },
});

export { expect } from '@playwright/test';
