import { getDb } from '../db';
import { cashiersCache, products } from '../db/schema';

export async function applyPulledCatalog(
  remoteProducts: Record<string, unknown>[],
  remoteCashiers: Record<string, unknown>[],
): Promise<void> {
  const db = getDb();
  const now = Date.now();
  for (const p of remoteProducts) {
    if (typeof p.id !== 'string' || typeof p.name !== 'string') continue;
    await db
      .insert(products)
      .values({
        id: p.id,
        name: p.name,
        cat: typeof p.cat === 'string' ? p.cat : 'Kopi',
        price: typeof p.price === 'number' ? p.price : 0,
        stock: typeof p.stock === 'number' ? p.stock : 0,
        available: p.available === false ? 0 : 1,
        configurable: p.configurable === true ? 1 : 0,
        art: typeof p.art === 'string' ? p.art : 'coffee',
        updatedAt: now,
      })
      .onConflictDoNothing();
  }
  for (const c of remoteCashiers) {
    if (typeof c.id !== 'string' || typeof c.pinHash !== 'string' || typeof c.pinSalt !== 'string') continue;
    await db
      .insert(cashiersCache)
      .values({
        id: c.id,
        name: typeof c.name === 'string' ? c.name : c.id,
        role: typeof c.role === 'string' ? c.role : '',
        initials: typeof c.initials === 'string' ? c.initials : '',
        pinHash: c.pinHash,
        pinSalt: c.pinSalt,
        updatedAt: now,
      })
      .onConflictDoNothing();
  }
}
