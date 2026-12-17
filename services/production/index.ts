import express from 'express';
import { env, errorHandler, IdSchema, pool, requireSecret } from '../shared.ts';
import { EventSchema, receiveEvent, resumeUnprocessed } from './events.ts';

const app = express();
app.use(express.json());

app.get('/health', (_req, res) => {
  res.json({ ok: true });
});

app.get('/production-orders', async (req, res) => {
  const orderId = IdSchema.parse(req.query.orderId);
  const { rows } = await pool.query(
    `SELECT id, order_id AS "orderId", order_item_id AS "orderItemId", product_id AS "productId", quantity, status
       FROM production_order
      WHERE order_id = $1
      ORDER BY created_at, id`,
    [orderId]
  );
  res.json(rows);
});

app.post('/internal/events', requireSecret, async (req, res) => {
  await receiveEvent(EventSchema.parse(req.body));
  res.status(202).json({ received: true });
});

app.use(errorHandler);

await resumeUnprocessed();
app.listen(Number(env('PORT')), () => console.log(`production listening on ${env('PORT')}`));
