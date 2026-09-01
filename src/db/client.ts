import 'dotenv/config';

import { neon, Pool } from '@neondatabase/serverless';
import { drizzle } from 'drizzle-orm/neon-http';
import { drizzle as drizzlePool } from 'drizzle-orm/neon-serverless';

import * as schema from './schema';

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error('DATABASE_URL is not set');
}

const sql = neon(databaseUrl);

// Single-statement reads/writes: stateless HTTP driver, cheaper and faster per query.
export const db = drizzle(sql, { schema });

// Multi-write actions that need real atomicity: WebSocket pool, supports db.transaction().
// Created once per module so serverless instances reuse the pool instead of opening one per request.
const pool = new Pool({ connectionString: databaseUrl });
export const dbTx = drizzlePool(pool, { schema });
