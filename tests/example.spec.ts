import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';

test('an unknown order returns 404', async ({ request }) => {
  const response = await request.get(`/orders/${randomUUID()}`);

  expect(response.status()).toBe(404);
});
