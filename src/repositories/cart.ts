import { getDb } from '../db';
import { cartDraft } from '../db/schema';
import type { CartItem } from '../data';

const toDomain = (r: typeof cartDraft.$inferSelect): CartItem => ({
  key: r.key,
  productId: r.productId,
  name: r.name,
  mod: r.mod ?? '',
  unitPrice: r.unitPrice,
  qty: r.qty,
});

export const CartRepo = {
  async load(): Promise<CartItem[]> {
    const db = getDb();
    return (await db.select().from(cartDraft)).map(toDomain);
  },

  async saveAll(items: CartItem[]): Promise<void> {
    const db = getDb();
    await db.delete(cartDraft);
    if (items.length === 0) return;
    await db.insert(cartDraft).values(
      items.map((i) => ({
        key: i.key,
        productId: i.productId,
        name: i.name,
        mod: i.mod,
        unitPrice: i.unitPrice,
        qty: i.qty,
      })),
    );
  },

  async clear(): Promise<void> {
    await getDb().delete(cartDraft);
  },
};
