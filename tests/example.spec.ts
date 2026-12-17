import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';

test('an unknown order returns 404', async ({ request }) => {
  // Arrange an order ID that does not exist.
  const orderId = randomUUID();

  // Act by fetching the unknown order.
  const response = await request.get(`/orders/${orderId}`);

  // Assert that the Orders API returns 404.
  expect(response.status()).toBe(404);
});
