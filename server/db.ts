import { Pool } from 'pg';
import { drizzle } from 'drizzle-orm/node-postgres';

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

export const db = drizzle(pool);

// Create the tables the app needs if they don't exist yet.
// On a fresh database (e.g. a new Render Postgres) these tables may never
// have been created, which made every database-backed endpoint fail —
// promo code redemption, trial tracking, and subscriptions.
export async function ensureTables(): Promise<void> {
  if (!process.env.DATABASE_URL) return; // local dev: in-memory fallback
  await pool.query(`
    CREATE TABLE IF NOT EXISTS usage_records (
      id text PRIMARY KEY,
      daily_count integer NOT NULL DEFAULT 0,
      monthly_count integer NOT NULL DEFAULT 0,
      last_day_reset text NOT NULL,
      last_month_reset text NOT NULL,
      updated_at timestamp DEFAULT now()
    );
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS subscriptions (
      id text PRIMARY KEY,
      tier text NOT NULL,
      stripe_customer_id text,
      stripe_subscription_id text,
      expires_at timestamp NOT NULL,
      created_at timestamp DEFAULT now()
    );
  `);
}
