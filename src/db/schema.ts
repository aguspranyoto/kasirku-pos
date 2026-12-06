import { integer, real, text } from 'drizzle-orm/sqlite-core';
import { sqliteTable } from 'drizzle-orm/sqlite-core';

export const products = sqliteTable('products', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  cat: text('cat').notNull(),
  price: integer('price').notNull(),
  stock: integer('stock').notNull().default(0),
  available: integer('available').notNull().default(1),
  configurable: integer('configurable').notNull().default(0),
  art: text('art').notNull().default('coffee'),
  updatedAt: integer('updated_at').notNull(),
});

export const transactions = sqliteTable('transactions', {
  id: text('id').primaryKey(),
  orderNo: text('order_no').notNull(),
  time: integer('time').notNull(),
  cashier: text('cashier').notNull(),
  type: text('type').notNull(),
  method: text('method').notNull(),
  status: text('status').notNull().default('Lunas'),
  itemsJson: text('items_json').notNull().default('[]'),
  subtotal: integer('subtotal').notNull().default(0),
  discount: integer('discount').notNull().default(0),
  tax: integer('tax').notNull().default(0),
  total: integer('total').notNull().default(0),
  paid: integer('paid').notNull().default(0),
  change: integer('change').notNull().default(0),
  synced: integer('synced').notNull().default(0),
  createdAt: integer('created_at').notNull(),
});

export const cartDraft = sqliteTable('cart_draft', {
  key: text('key').primaryKey(),
  productId: text('product_id').notNull(),
  name: text('name').notNull(),
  mod: text('mod').notNull().default(''),
  unitPrice: integer('unit_price').notNull(),
  qty: integer('qty').notNull(),
});

export const shifts = sqliteTable('shifts', {
  id: text('id').primaryKey(),
  cashierId: text('cashier_id').notNull(),
  cashierName: text('cashier_name').notNull(),
  outletId: text('outlet_id').notNull(),
  openedAt: integer('opened_at').notNull(),
  closedAt: integer('closed_at'),
  openingCash: integer('opening_cash').notNull().default(0),
  actualCash: integer('actual_cash'),
  synced: integer('synced').notNull().default(0),
});

export const cashiersCache = sqliteTable('cashiers_cache', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  role: text('role').notNull().default(''),
  initials: text('initials').notNull().default(''),
  pinHash: text('pin_hash').notNull(),
  pinSalt: text('pin_salt').notNull(),
  updatedAt: integer('updated_at').notNull(),
});

export const syncOutbox = sqliteTable('sync_outbox', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  kind: text('kind').notNull(),
  refId: text('ref_id').notNull(),
  payloadJson: text('payload_json').notNull(),
  createdAt: integer('created_at').notNull(),
  attempts: integer('attempts').notNull().default(0),
});

export const meta = sqliteTable('meta', {
  key: text('key').primaryKey(),
  value: real('value'),
  textValue: text('text_value'),
});
