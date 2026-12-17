# Spec: from order to production

## How it works

```
POST /orders/:id/confirm
   -> orders service saves the change and a row in change_event (one transaction)
   -> dispatcher reads change_event and sends a message to production
   -> production answers "received", then does the planning
   -> rows appear in production_order
```

The message carries only the order's id. Production reads the current order from the orders service
when it does the planning.

## Rules

1. A confirmed order gets **one production order per order line**, with the same product and quantity.
2. A **draft** order is never sent to production.
3. Cancelling a confirmed order **cancels all its production orders**.
4. Rules 1 and 3 are fulfilled **within 15 seconds** of the request.
5. The same message can arrive more than once, for example after a lost answer. Messages with the same
   `requestId` are the same message, and a repeated one **must not change anything**.
6. Messages may arrive in a different order than they were sent.

## Orders service

| Method and path | Result |
|---|---|
| `POST /orders` | `201` and a new draft. Body: `{ customerId, deliveryDate: "YYYY-MM-DD", items: [{ productId, quantity }] }` |
| `GET /orders/:id` | the order, or `404` |
| `POST /orders/:id/confirm` | `200` and the order. `409` if it is not a draft |
| `POST /orders/:id/cancel` | `200` and the order. `409` if it is already cancelled |

Invalid input returns `400`. An unknown customer, or an unknown or inactive product, returns `422`.

Customers, categories and products come from an import in the real system. There is no API for them
here, so tests add them directly to the database. **Orders are created and changed only through the
API.** An order written straight into the database skips the queue.

## Production service

| Method and path | Result |
|---|---|
| `GET /production-orders?orderId=` | production orders of one order: `[{ id, orderId, orderItemId, productId, quantity, status }]`, status `planned` or `cancelled` |
| `POST /internal/events` | `202`. Body: `{ requestId, items: [{ id }] }`, where `id` is an order id. Needs the header `x-internal-secret: local-secret` |

## Useful tables

| Table | What it tells you |
|---|---|
| `orders_db.change_event` | the queue. `message_id` is the `requestId` of the message. **`sent` means production received the message, not that planning is finished** |
| `production_db.received_message` | one row per received message, repeated ones included. `processed_at` is filled in when production has finished with it |

A failed send is tried again for about 30 seconds, then the row becomes `expired`.

## The environment

The database already holds demo data, and you should assume other people use it at the same time. Tests
must not delete or change data they did not create.
