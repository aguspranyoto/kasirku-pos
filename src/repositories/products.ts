import { desc, eq, like, or } from 'drizzle-orm';
import { getDb } from '../db';
import { products } from '../db/schema';
import type { Product } from '../data';

const toDomain = (r: typeof products.$inferSelect): Product => ({
  id: r.id,
  name: r.name,
  cat: r.cat,
  price: r.price,
  stock: r.stock,
  available: r.available === 1,
  configurable: r.configurable === 1,
  art: (r.art ?? 'coffee') as Product['art'],
});

export const ProductRepo = {
  async list(filter: string, query: string): Promise<Product[]> {
    const db = getDb();
    if (filter === 'Menipis') {
      const rows = await db.select().from(products);
      const q = query.trim().toLowerCase();
      return rows
        .map((r: any) => toDomain(r))
        .filter(
          (p: any) =>
            p.available &&
            p.stock > 0 &&
            p.stock <= 5 &&
            (!q || p.name.toLowerCase().includes(q) || p.cat.toLowerCase().includes(q)),
        );
    }
    if (filter === 'Habis') {
      const rows = await db.select().from(products);
      const q = query.trim().toLowerCase();
      return rows
        .map((r: any) => toDomain(r))
        .filter(
          (p: any) =>
            (!p.available || p.stock === 0) &&
            (!q || p.name.toLowerCase().includes(q) || p.cat.toLowerCase().includes(q)),
        );
    }
    const q = query.trim();
    const rows = q
      ? await db
          .select()
          .from(products)
          .where(or(like(products.name, `%${q}%`), like(products.cat, `%${q}%`)))
      : await db.select().from(products);
    return rows.map((r: any) => toDomain(r));
  },

  async get(id: string): Promise<Product | null> {
    const db = getDb();
    const rows = await db.select().from(products).where(eq(products.id, id));
    return rows.length ? toDomain(rows[0]) : null;
  },

  async upsert(p: Product): Promise<void> {
    const db = getDb();
    await db
      .insert(products)
      .values({
        id: p.id,
        name: p.name,
        cat: p.cat,
        price: p.price,
        stock: p.stock,
        available: p.available ? 1 : 0,
        configurable: p.configurable ? 1 : 0,
        art: p.art,
        updatedAt: Date.now(),
      })
      .onConflictDoUpdate({
        target: products.id,
        set: {
          name: p.name,
          cat: p.cat,
          price: p.price,
          stock: p.stock,
          available: p.available ? 1 : 0,
          configurable: p.configurable ? 1 : 0,
          art: p.art,
          updatedAt: Date.now(),
        },
      });
  },

  async adjustStock(id: string, delta: number): Promise<Product | null> {
    const current = await this.get(id);
    if (!current) return null;
    const stock = Math.max(0, current.stock + delta);
    await this.upsert({ ...current, stock, available: stock === 0 ? false : current.available });
    return this.get(id);
  },

  async setAvailability(id: string, available: boolean): Promise<Product | null> {
    const current = await this.get(id);
    if (!current) return null;
    const stock = available && current.stock === 0 ? 5 : current.stock;
    await this.upsert({ ...current, available, stock });
    return this.get(id);
  },

  async recent(): Promise<Product[]> {
    const db = getDb();
    const rows = await db.select().from(products).orderBy(desc(products.updatedAt));
    return rows.map((r: any) => toDomain(r));
  },
};
