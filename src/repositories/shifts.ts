import { desc, eq } from 'drizzle-orm';
import * as Crypto from 'expo-crypto';
import { getDb } from '../db';
import { cashiersCache, shifts } from '../db/schema';

export type ShiftRow = typeof shifts.$inferSelect;
export type CashierRow = typeof cashiersCache.$inferSelect;

export const hashPin = async (pin: string, salt: string): Promise<string> =>
  Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, `${salt}:${pin}`);

export const ShiftRepo = {
  async open(outletId: string, cashierId: string, cashierName: string, openingCash: number): Promise<string> {
    const db = getDb();
    const id = Crypto.randomUUID();
    await db.insert(shifts).values({
      id,
      cashierId,
      cashierName,
      outletId,
      openedAt: Date.now(),
      closedAt: null,
      openingCash,
      actualCash: null,
      synced: 0,
    });
    return id;
  },

  async current(): Promise<ShiftRow | null> {
    const db = getDb();
    const rows = await db.select().from(shifts).orderBy(desc(shifts.openedAt));
    return rows.find((r: any) => r.closedAt == null) ?? null;
  },

  async close(id: string, actualCash: number): Promise<ShiftRow | null> {
    const db = getDb();
    await db.update(shifts).set({ closedAt: Date.now(), actualCash, synced: 0 }).where(eq(shifts.id, id));
    const rows = await db.select().from(shifts).where(eq(shifts.id, id));
    return rows[0] ?? null;
  },
};

export const CashierRepo = {
  async list(): Promise<CashierRow[]> {
    return getDb().select().from(cashiersCache);
  },

  async verify(id: string, pin: string): Promise<boolean> {
    const db = getDb();
    const rows = await db.select().from(cashiersCache).where(eq(cashiersCache.id, id));
    if (!rows.length) return false;
    const hash = await hashPin(pin, rows[0].pinSalt);
    return hash === rows[0].pinHash;
  },

  async upsertSeed(cashiers: { id: string; name: string; role: string; initials: string; pin: string }[]): Promise<void> {
    const db = getDb();
    const now = Date.now();
    for (const c of cashiers) {
      const salt = Crypto.randomUUID();
      const pinHash = await hashPin(c.pin, salt);
      await db
        .insert(cashiersCache)
        .values({ id: c.id, name: c.name, role: c.role, initials: c.initials, pinHash, pinSalt: salt, updatedAt: now })
        .onConflictDoNothing();
    }
  },
};
