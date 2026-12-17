import pg from 'pg';
import { ORDERS_DB_URL, PRODUCTION_DB_URL } from './env.ts';

async function readRows<T extends pg.QueryResultRow>(connectionString: string, sql: string, id: string) {
  const db = new pg.Client({ connectionString, connectionTimeoutMillis: 2_000, query_timeout: 2_000 });
  try {
    await db.connect();
    return (await db.query<T>(sql, [id])).rows;
  } finally {
    await db.end();
  }
}

export async function getOrderMessageId(orderId: string) {
  const rows = await readRows<{ message_id: string | null }>(
    ORDERS_DB_URL,
    'SELECT message_id FROM change_event WHERE entity_id = $1 AND message_id IS NOT NULL',
    orderId,
  );
  return rows[0]?.message_id;
}

export function getReceivedMessages(requestId: string) {
  return readRows<{ id: string; processed: boolean; result: string | null }>(
    PRODUCTION_DB_URL,
    'SELECT id, processed_at IS NOT NULL AS processed, result FROM received_message WHERE request_id = $1',
    requestId,
  );
}

export function getQueuedEventsForOrder(orderId: string) {
  return readRows<{ id: string; status: string }>(
    ORDERS_DB_URL,
    'SELECT id, status FROM change_event WHERE entity_id = $1',
    orderId,
  );
}

export function getReceivedMessagesForOrder(orderId: string) {
  return readRows<{ request_id: string }>(
    PRODUCTION_DB_URL,
    'SELECT request_id FROM received_message WHERE order_ids @> ARRAY[$1::uuid]',
    orderId,
  );
}
