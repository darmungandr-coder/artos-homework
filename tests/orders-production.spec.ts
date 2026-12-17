import { INTERNAL_SECRET, PRODUCTION_URL } from './support/env.ts';
import { expect, test } from './support/fixtures.ts';
import { confirmOrder, createDraftOrder } from './support/orders-api.ts';
import { getProductionOrders } from './support/production-api.ts';
import {
  getOrderMessageId,
  getQueuedEventsForOrder,
  getReceivedMessages,
  getReceivedMessagesForOrder,
} from './support/production-messages.ts';

test('confirming an order plans one production order per line', async ({ request, orderData }) => {
  // Arrange a draft order with two products and build the expected production rows.
  const { customerId, productIds: [firstProductId, secondProductId] } = orderData;
  const items = [
    { productId: firstProductId, quantity: 2 },
    { productId: secondProductId, quantity: 5 },
  ];

  const created = await createDraftOrder(request, customerId, items);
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
  const confirmed = await confirmOrder(request, order.id, 15_000);

  // Assert that confirmation succeeds and Production plans both lines on time.
  expect(confirmed.status(), 'confirm the draft order').toBe(200);
  expect(await confirmed.json()).toMatchObject({ id: order.id, status: 'confirmed' });

  const remainingMs = Math.floor(deadline - performance.now());
  expect(remainingMs, `Time left to check production for order ${order.id}`).toBeGreaterThan(0);

  await expect.poll(async () => {
    const timeout = Math.max(1, Math.floor(deadline - performance.now()));
    const rows = await getProductionOrders(request, order.id, timeout);
    return rows.sort((a, b) => a.orderItemId.localeCompare(b.orderItemId));
  }, {
    timeout: remainingMs,
    message: `Order ${order.id} should have two matching production orders within 15 seconds of confirmation`,
  }).toMatchObject(expected);
});

test('cancelling an order cancels both existing production orders', async ({ request, orderData }) => {
  // Arrange a confirmed order and record its two planned production orders.
  const { customerId, productIds } = orderData;
  const created = await createDraftOrder(request, customerId, [
    { productId: productIds[0], quantity: 2 },
    { productId: productIds[1], quantity: 5 },
  ]);
  expect(created.status(), 'create the draft order').toBe(201);
  const { id: orderId } = await created.json();

  async function readProductionStatuses(deadline: number) {
    const timeout = Math.max(1, Math.floor(deadline - performance.now()));
    const rows = await getProductionOrders(request, orderId, timeout);
    return rows.map(({ id, status }) => ({ id, status })).sort((a, b) => a.id.localeCompare(b.id));
  }

  const confirmDeadline = performance.now() + 15_000;
  const confirmed = await confirmOrder(request, orderId, 15_000);
  expect(confirmed.status(), 'confirm the draft order').toBe(200);
  expect(await confirmed.json()).toMatchObject({ id: orderId, status: 'confirmed' });

  let plannedRows: Awaited<ReturnType<typeof readProductionStatuses>> = [];
  const confirmRemainingMs = Math.floor(confirmDeadline - performance.now());
  expect(confirmRemainingMs, `Time left to check planning for order ${orderId}`).toBeGreaterThan(0);
  await expect.poll(async () => {
    plannedRows = await readProductionStatuses(confirmDeadline);
    return plannedRows.map(row => row.status);
  }, {
    timeout: confirmRemainingMs,
    message: `Order ${orderId} should have two planned production orders before cancellation`,
  }).toEqual(['planned', 'planned']);
  expect(new Set(plannedRows.map(row => row.id)).size).toBe(2);
  const expected = plannedRows.map(({ id }) => ({ id, status: 'cancelled' }));

  // Act by cancelling the order and starting the 15-second deadline.
  const cancelDeadline = performance.now() + 15_000;
  const cancelled = await request.post(`/orders/${orderId}/cancel`, { timeout: 15_000 });

  // Assert that cancellation succeeds and the same two production orders become cancelled.
  expect(cancelled.status(), 'cancel the confirmed order').toBe(200);
  expect(await cancelled.json()).toMatchObject({ id: orderId, status: 'cancelled' });

  const cancelRemainingMs = Math.floor(cancelDeadline - performance.now());
  expect(cancelRemainingMs, `Time left to check cancellation for order ${orderId}`).toBeGreaterThan(0);
  await expect.poll(() => readProductionStatuses(cancelDeadline), {
    timeout: cancelRemainingMs,
    message: `Order ${orderId} should cancel the same two production orders within 15 seconds`,
  }).toEqual(expected);
});

test('replaying the same message leaves production orders unchanged', async ({ request, orderData }) => {
  // Arrange a confirmed order and record its original message and production rows.
  const { customerId, productIds } = orderData;
  const item = { productId: productIds[0], quantity: 2 };
  const created = await createDraftOrder(request, customerId, [item]);
  expect(created.status(), 'create the draft order').toBe(201);
  const { id: orderId } = await created.json();

  const confirmDeadline = performance.now() + 15_000;
  const confirmed = await confirmOrder(request, orderId, 15_000);
  expect(confirmed.status(), 'confirm the draft order').toBe(200);
  expect(await confirmed.json()).toMatchObject({ id: orderId, status: 'confirmed' });

  const remainingMs = Math.floor(confirmDeadline - performance.now());
  expect(remainingMs, `Time left to check planning for order ${orderId}`).toBeGreaterThan(0);
  let originalRows: Awaited<ReturnType<typeof getProductionOrders>> = [];
  await expect.poll(async () => {
    const timeout = Math.max(1, Math.floor(confirmDeadline - performance.now()));
    originalRows = await getProductionOrders(request, orderId, timeout);
    return originalRows;
  }, {
    timeout: remainingMs,
    message: `Order ${orderId} should have one planned production order before replay`,
  }).toMatchObject([{ ...item, orderId, status: 'planned' }]);

  const requestId = await getOrderMessageId(orderId);
  if (!requestId) throw new Error(`No dispatcher message ID found for order ${orderId}`);
  const originalMessages = await getReceivedMessages(requestId);
  expect(originalMessages, `Original delivery for message ${requestId}`).toMatchObject([
    { processed: true, result: 'processed' },
  ]);
  const originalReceiptId = originalMessages[0].id;

  // Act by delivering the same order ID and request ID a second time.
  const replay = await request.post(`${PRODUCTION_URL}/internal/events`, {
    headers: { 'x-internal-secret': INTERNAL_SECRET },
    data: { requestId, items: [{ id: orderId }] },
    timeout: 5_000,
  });

  // Assert that the replay finishes and leaves the original production rows unchanged.
  expect(replay.status(), 'accept the duplicate delivery').toBe(202);
  let replayReceipts: Awaited<ReturnType<typeof getReceivedMessages>> = [];
  await expect.poll(async () => {
    const messages = await getReceivedMessages(requestId);
    replayReceipts = messages.filter(message => message.id !== originalReceiptId);
    return replayReceipts;
  }, {
    timeout: 15_000,
    message: `Replay of message ${requestId} for order ${orderId} should finish processing`,
  }).toMatchObject([{ processed: true }]);

  expect(['processed', 'skipped'], `Replay of message ${requestId} for order ${orderId} should succeed or be skipped`)
    .toContain(replayReceipts[0].result);

  const rowsAfterReplay = await getProductionOrders(request, orderId, 5_000);
  expect(rowsAfterReplay, `Production orders changed after replaying message ${requestId}`).toEqual(originalRows);
});

test('creating a draft order does not send it to Production', async ({ request, orderData }) => {
  // Arrange one product from the test's own catalog.
  const { customerId, productIds } = orderData;
  const items = [{ productId: productIds[0], quantity: 2 }];

  // Act by creating an order and leaving it in draft.
  const created = await createDraftOrder(request, customerId, items);

  // Assert that the draft was never queued or received and has no production orders.
  expect(created.status(), 'create the draft order').toBe(201);
  const order = await created.json();
  expect(order).toMatchObject({ status: 'draft' });
  const orderId: string = order.id;

  const [queuedEvents, receivedMessages, productionOrders] = await Promise.all([
    getQueuedEventsForOrder(orderId),
    getReceivedMessagesForOrder(orderId),
    getProductionOrders(request, orderId, 5_000),
  ]);
  expect(queuedEvents, `Draft order ${orderId} should not create a queue event`).toEqual([]);
  expect(receivedMessages, `Production should not receive draft order ${orderId}`).toEqual([]);
  expect(productionOrders, `Draft order ${orderId} should not have production orders`).toEqual([]);
});
