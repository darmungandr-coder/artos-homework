import type { NextFunction, Request, Response } from 'express';
import pg from 'pg';
import { z } from 'zod';

export function env(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable ${name}`);
  return value;
}

export const pool = new pg.Pool({ connectionString: env('DATABASE_URL') });

export async function inTransaction<T>(fn: (client: pg.PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

export class HttpError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export const IdSchema = z.uuid();

export function requireSecret(req: Request, res: Response, next: NextFunction): void {
  if (req.header('x-internal-secret') !== env('INTERNAL_SECRET')) {
    res.status(401).json({ error: 'unauthorized' });
    return;
  }
  next();
}

export function errorHandler(error: unknown, _req: Request, res: Response, _next: NextFunction): void {
  if (error instanceof z.ZodError) {
    res.status(400).json({ error: 'invalid request', issues: error.issues });
  } else if (error instanceof HttpError) {
    res.status(error.status).json({ error: error.message });
  } else if (error instanceof SyntaxError) {
    res.status(400).json({ error: 'invalid JSON' });
  } else {
    console.error(error);
    res.status(500).json({ error: 'internal error' });
  }
}

export interface OrderItem {
  id: string;
  productId: string;
  quantity: number;
}

export interface Order {
  id: string;
  number: string;
  customerId: string;
  status: 'draft' | 'confirmed' | 'cancelled';
  deliveryDate: string;
  items: OrderItem[];
}
