import { PRODUCTION_URL } from './support/env.ts';
import { expect, test } from './support/fixtures.ts';

test('confirming an order plans one production order per line', async ({ request, orderData }) => {
  // Arrange a draft order with two products and build the expected production rows.
  const { customerId, productIds: [firstProductId, secondProductId] } = orderData;
  const items = [
    { productId: firstProductId, quantity: 2 },
    { productId: secondProductId, quantity: 5 },
  ];

  const created = await request.post('/orders', {
    data: { customerId, deliveryDate: new Date().toISOString().slice(0, 10), items },
  });
  expect(created.status(), 'create the draft order').toBe(201);
  const order = await created.json();
  expect(order).toMatchObject({ status: 'draft', items });

  const expected = items.map((item, index) => ({
    ...item,
    orderId: order.id,
    orderItemId: order.items[index].id,
    status: 'planned',
  })).sort((a, b) => a.orderItemId.localeCompare(b.orderItemId));

  // Act by confirming the draft and starting the 15-second deadline.
  const deadline = performance.now() + 15_000;
  const confirmed = await request.post(`/orders/${order.id}/confirm`, { timeout: 15_000 });

  // Assert that confirmation succeeds and Production plans both lines on time.
  expect(confirmed.status(), 'confirm the draft order').toBe(200);
  expect(await confirmed.json()).toMatchObject({ id: order.id, status: 'confirmed' });

  const remainingMs = Math.floor(deadline - performance.now());
  expect(remainingMs, `Time left to check production for order ${order.id}`).toBeGreaterThan(0);

  await expect.poll(async () => {
    const response = await request.get(`${PRODUCTION_URL}/production-orders`, {
      params: { orderId: order.id },
      timeout: Math.max(1, Math.floor(deadline - performance.now())),
    });
    expect(response.status(), 'read production orders').toBe(200);
    const rows: { orderItemId: string }[] = await response.json();
    return rows.sort((a, b) => a.orderItemId.localeCompare(b.orderItemId));
  }, {
    timeout: remainingMs,
    message: `Order ${order.id} should have two matching production orders within 15 seconds of confirmation`,
  }).toMatchObject(expected);
});
