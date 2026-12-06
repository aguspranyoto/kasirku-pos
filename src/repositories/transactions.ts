import { desc, eq, like, or } from 'drizzle-orm';
import { getDb } from '../db';
import { products, syncOutbox, transactions } from '../db/schema';
import type { Transaction } from '../data';
import { ProductRepo } from './products';

type TxItem = { name: string; qty: number; price: number };

const toDomain = (r: typeof transactions.$inferSelect): Transaction => ({
  id: r.id,
  time: new Date(r.time).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
  cashier: r.cashier,
  type: r.type,
  method: r.method,
  status: (r.status ?? 'Lunas') as Transaction['status'],
  items: JSON.parse(r.itemsJson ?? '[]') as TxItem[],
  subtotal: r.subtotal ?? 0,
  discount: r.discount ?? 0,
  tax: r.tax ?? 0,
  total: r.total ?? 0,
  paid: r.paid ?? 0,
  change: r.change ?? 0,
});

const enqueue = async (kind: string, refId: string, payload: unknown) => {
  await getDb().insert(syncOutbox).values({
    kind,
    refId,
    payloadJson: JSON.stringify(payload),
    createdAt: Date.now(),
    attempts: 0,
  });
};

export const TransactionRepo = {
  async list(status: string, query: string): Promise<Transaction[]> {
    const db = getDb();
    const q = query.trim();
    const rows = await db.select().from(transactions).orderBy(desc(transactions.createdAt));
    return rows.map((r: any) => toDomain(r)).filter((tx: any) => {
      const mS = status === 'Semua' || tx.status === status;
      const mQ = !q || tx.id.toLowerCase().includes(q.toLowerCase()) || tx.method.toLowerCase().includes(q.toLowerCase());
      return mS && mQ;
    });
  },

  async get(id: string): Promise<Transaction | null> {
    const db = getDb();
    const rows = await db.select().from(transactions).where(eq(transactions.id, id));
    return rows.length ? toDomain(rows[0]) : null;
  },

  async create(input: {
    id: string;
    orderNo: string;
    cashier: string;
    type: string;
    method: string;
    items: TxItem[];
    productQty: { productId: string; qty: number }[];
    subtotal: number;
    discount: number;
    tax: number;
    total: number;
    paid: number;
    change: number;
  }): Promise<void> {
    const db = getDb();
    const now = Date.now();
    const row = {
      id: input.id,
      orderNo: input.orderNo,
      time: now,
      cashier: input.cashier,
      type: input.type,
      method: input.method,
      status: 'Lunas',
      itemsJson: JSON.stringify(input.items),
      subtotal: input.subtotal,
      discount: input.discount,
      tax: input.tax,
      total: input.total,
      paid: input.paid,
      change: input.change,
      synced: 0,
      createdAt: now,
    };
    await db.insert(transactions).values(row);
    for (const line of input.productQty) {
      const p = await ProductRepo.get(line.productId);
      if (!p) continue;
      const stock = Math.max(0, p.stock - line.qty);
      await db
        .update(products)
        .set({ stock, available: stock === 0 ? 0 : p.available ? 1 : 0, updatedAt: now })
        .where(eq(products.id, line.productId));
    }
    await enqueue('transaction', input.id, { ...row, items: input.items });
  },

  async refund(id: string): Promise<void> {
    const db = getDb();
    const rows = await db.select().from(transactions).where(eq(transactions.id, id));
    if (!rows.length || rows[0].status === 'Batal') return;
    const now = Date.now();
    await db.update(transactions).set({ status: 'Batal', synced: 0 }).where(eq(transactions.id, id));
    await enqueue('refund', id, { id, status: 'Batal', refundedAt: now });
    void like;
    void or;
  },
};
