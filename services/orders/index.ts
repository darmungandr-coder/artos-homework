import express from 'express';
import { env, errorHandler, IdSchema, requireSecret } from '../shared.ts';
import { runDispatcher } from './dispatcher.ts';
import { cancelOrder, confirmOrder, createOrder, CreateOrderSchema, getOrder } from './orders.ts';

const app = express();
app.use(express.json());

app.get('/health', (_req, res) => {
  res.json({ ok: true });
});

app.post('/orders', async (req, res) => {
  res.status(201).json(await createOrder(CreateOrderSchema.parse(req.body)));
});

app.get('/orders/:id', async (req, res) => {
  res.json(await getOrder(IdSchema.parse(req.params.id)));
});

app.post('/orders/:id/confirm', async (req, res) => {
  res.json(await confirmOrder(IdSchema.parse(req.params.id)));
});

app.post('/orders/:id/cancel', async (req, res) => {
  res.json(await cancelOrder(IdSchema.parse(req.params.id)));
});

app.get('/internal/orders/:id', requireSecret, async (req, res) => {
  res.json(await getOrder(IdSchema.parse(req.params.id)));
});

app.use(errorHandler);

app.listen(Number(env('PORT')), () => console.log(`orders listening on ${env('PORT')}`));
void runDispatcher();
