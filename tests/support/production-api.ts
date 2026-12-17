import { expect, type APIRequestContext } from '@playwright/test';
import { PRODUCTION_URL } from './env.ts';

type ProductionOrder = {
  id: string;
  orderId: string;
  orderItemId: string;
  productId: string;
  quantity: number;
  status: 'planned' | 'cancelled';
};

export async function getProductionOrders(
  request: APIRequestContext,
  orderId: string,
  timeout: number,
): Promise<ProductionOrder[]> {
  const response = await request.get(`${PRODUCTION_URL}/production-orders`, {
    params: { orderId },
    timeout,
  });
  expect(response.status(), 'read production orders').toBe(200);
  return response.json();
}
