export const ORDERS_URL = process.env.ORDERS_URL ?? 'http://localhost:3200';
export const PRODUCTION_URL = process.env.PRODUCTION_URL ?? 'http://localhost:3201';
export const ORDERS_DB_URL = process.env.ORDERS_DB_URL ?? 'postgres://qa:qa@localhost:55432/orders_db';
export const PRODUCTION_DB_URL = process.env.PRODUCTION_DB_URL ?? 'postgres://qa:qa@localhost:55432/production_db';
export const INTERNAL_SECRET = process.env.INTERNAL_SECRET ?? 'local-secret';
