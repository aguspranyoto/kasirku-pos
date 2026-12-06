// Lazy native-only SQLite init — expo-sqlite tidak di-bundle di web
// (wa-sqlite.wasm tidak bisa di-resolve Metro web export). Web pakai memDb.
import { Platform } from 'react-native';

export const DB_NAME = 'kasirku.db';
export const SCHEMA_VERSION = 1;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
let db: any | null = null;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function getDb(): any {
  if (Platform.OS === 'web') throw new Error('SQLite hanya tersedia di native');
  if (db) return db;
  const { openDatabaseSync } = require('expo-sqlite') as typeof import('expo-sqlite');
  const { drizzle } = require('drizzle-orm/expo-sqlite') as typeof import('drizzle-orm/expo-sqlite');
  const schema = require('./schema') as typeof import('./schema');
  const sqlite = openDatabaseSync(DB_NAME);
  db = drizzle(sqlite, { schema });
  return db;
}

const CREATE_SQL = `
CREATE TABLE IF NOT EXISTS products (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, cat TEXT NOT NULL,
  price INTEGER NOT NULL, stock INTEGER NOT NULL DEFAULT 0,
  available INTEGER NOT NULL DEFAULT 1, configurable INTEGER NOT NULL DEFAULT 0,
  art TEXT NOT NULL DEFAULT 'coffee', updated_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS transactions (
  id TEXT PRIMARY KEY, order_no TEXT NOT NULL, time INTEGER NOT NULL,
  cashier TEXT NOT NULL, type TEXT NOT NULL, method TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Lunas', items_json TEXT NOT NULL DEFAULT '[]',
  subtotal INTEGER NOT NULL DEFAULT 0, discount INTEGER NOT NULL DEFAULT 0,
  tax INTEGER NOT NULL DEFAULT 0, total INTEGER NOT NULL DEFAULT 0,
  paid INTEGER NOT NULL DEFAULT 0, change INTEGER NOT NULL DEFAULT 0,
  synced INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_tx_synced ON transactions(synced);
CREATE TABLE IF NOT EXISTS cart_draft (
  key TEXT PRIMARY KEY, product_id TEXT NOT NULL, name TEXT NOT NULL,
  mod TEXT NOT NULL DEFAULT '', unit_price INTEGER NOT NULL, qty INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS shifts (
  id TEXT PRIMARY KEY, cashier_id TEXT NOT NULL, cashier_name TEXT NOT NULL,
  outlet_id TEXT NOT NULL, opened_at INTEGER NOT NULL, closed_at INTEGER,
  opening_cash INTEGER NOT NULL DEFAULT 0, actual_cash INTEGER, synced INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS cashiers_cache (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, role TEXT NOT NULL DEFAULT '',
  initials TEXT NOT NULL DEFAULT '', pin_hash TEXT NOT NULL, pin_salt TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS sync_outbox (
  id INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT NOT NULL, ref_id TEXT NOT NULL,
  payload_json TEXT NOT NULL, created_at INTEGER NOT NULL, attempts INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value REAL, text_value TEXT);
`;

export async function initDb(): Promise<void> {
  if (Platform.OS === 'web') return;
  const database = getDb();
  const { initialProducts } = await import('../data');
  const { eq } = await import('drizzle-orm');
  const schema = (await import('./schema')) as typeof import('./schema');
  const sqlite = (
    database as unknown as {
      session: { execute: (sql: string) => void };
    }
  ).session;
  sqlite.execute(CREATE_SQL);

  const existing = await database.select().from(schema.meta).where(eq(schema.meta.key, 'schema_version'));
  if (existing.length === 0) {
    await database.insert(schema.meta).values({ key: 'schema_version', value: SCHEMA_VERSION });
    const now = Date.now();
    for (const p of initialProducts) {
      await database
        .insert(schema.products)
        .values({
          id: p.id,
          name: p.name,
          cat: p.cat,
          price: p.price,
          stock: p.stock,
          available: p.available ? 1 : 0,
          configurable: p.configurable ? 1 : 0,
          art: p.art,
          updatedAt: now,
        })
        .onConflictDoNothing();
    }
    await database.insert(schema.meta).values({ key: 'seeded_catalog_v1', value: 1 });
  }
}
