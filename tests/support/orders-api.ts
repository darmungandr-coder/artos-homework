import type { APIRequestContext } from '@playwright/test';

type OrderLine = {
  productId: string;
  quantity: number;
};

export function createDraftOrder(request: APIRequestContext, customerId: string, items: OrderLine[]) {
  return request.post('/orders', {
    data: { customerId, deliveryDate: new Date().toISOString().slice(0, 10), items },
  });
}

export function confirmOrder(request: APIRequestContext, orderId: string, timeout: number) {
  return request.post(`/orders/${orderId}/confirm`, { timeout });
}
