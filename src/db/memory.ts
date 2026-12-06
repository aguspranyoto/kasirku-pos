import { Platform } from 'react-native';
import { cashiers, initialProducts } from '../data';
import type { CartItem, Product, Transaction } from '../data';

type TxItem = { name: string; qty: number; price: number };

const mem = {
  products: new Map<string, Product>(initialProducts.map((p) => [p.id, { ...p }])),
  cart: new Map<string, CartItem>(),
  transactions: new Map<string, Transaction & { orderNo: string; createdAt: number; timeMs: number }>(),
  orderSeq: 1,
  cashiers: new Map(cashiers.map((c) => [c.id, { ...c, pinHash: '', pinSalt: '', updatedAt: Date.now() }])),
};

export const isNativeDb = Platform.OS !== 'web';

export async function memSeedCashiersIfEmpty(seeds: { id: string; pin: string }[]): Promise<void> {
  const { hashPin } = await import('../repositories/shifts');
  const Crypto = await import('expo-crypto');
  for (const s of seeds) {
    const row = mem.cashiers.get(s.id);
    if (row && !row.pinHash) {
      const salt = Crypto.randomUUID();
      row.pinSalt = salt;
      row.pinHash = await hashPin(s.pin, salt);
    }
  }
}

export const memDb = {
  products: {
    async list(filter: string, query: string): Promise<Product[]> {
      const q = query.trim().toLowerCase();
      return [...mem.products.values()]
        .map((p) => ({ ...p }))
        .filter((p) => {
          const mQ = !q || p.name.toLowerCase().includes(q) || p.cat.toLowerCase().includes(q);
          if (filter === 'Menipis') return mQ && p.available && p.stock > 0 && p.stock <= 5;
          if (filter === 'Habis') return mQ && (!p.available || p.stock === 0);
          return mQ;
        });
    },
    async get(id: string) {
      const p = mem.products.get(id);
      return p ? { ...p } : null;
    },
    async upsert(p: Product) {
      mem.products.set(p.id, { ...p });
    },
    async adjustStock(id: string, delta: number) {
      const p = mem.products.get(id);
      if (!p) return null;
      const stock = Math.max(0, p.stock + delta);
      const next = { ...p, stock, available: stock === 0 ? false : p.available };
      mem.products.set(id, next);
      return { ...next };
    },
    async setAvailability(id: string, available: boolean) {
      const p = mem.products.get(id);
      if (!p) return null;
      const next = { ...p, available, stock: available && p.stock === 0 ? 5 : p.stock };
      mem.products.set(id, next);
      return { ...next };
    },
  },
  cart: {
    async load(): Promise<CartItem[]> {
      return [...mem.cart.values()].map((c) => ({ ...c }));
    },
    async saveAll(items: CartItem[]) {
      mem.cart.clear();
      for (const i of items) mem.cart.set(i.key, { ...i });
    },
    async clear() {
      mem.cart.clear();
    },
  },
  transactions: {
    async list(status: string, query: string): Promise<Transaction[]> {
      const q = query.trim().toLowerCase();
      return [...mem.transactions.values()]
        .sort((a, b) => b.createdAt - a.createdAt)
        .filter((tx) => {
          const mS = status === 'Semua' || tx.status === status;
          const mQ = !q || tx.id.toLowerCase().includes(q) || tx.method.toLowerCase().includes(q);
          return mS && mQ;
        })
        .map(({ orderNo: _o, createdAt: _c, timeMs: _t, ...tx }) => ({ ...tx }));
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
    }) {
      const now = Date.now();
      mem.transactions.set(input.id, {
        id: input.id,
        orderNo: input.orderNo,
        time: new Date(now).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
        timeMs: now,
        cashier: input.cashier,
        type: input.type,
        method: input.method,
        status: 'Lunas',
        items: input.items,
        subtotal: input.subtotal,
        discount: input.discount,
        tax: input.tax,
        total: input.total,
        paid: input.paid,
        change: input.change,
        createdAt: now,
      });
      for (const line of input.productQty) {
        const p = mem.products.get(line.productId);
        if (!p) continue;
        const stock = Math.max(0, p.stock - line.qty);
        mem.products.set(line.productId, { ...p, stock, available: stock === 0 ? false : p.available });
      }
    },
    async refund(id: string) {
      const tx = mem.transactions.get(id);
      if (tx) tx.status = 'Batal';
    },
  },
  meta: {
    nextOrderNo(): string {
      const no = `KSR-${String(mem.orderSeq).padStart(4, '0')}`;
      mem.orderSeq += 1;
      return no;
    },
  },
  cashiers: {
    async verify(id: string, pin: string): Promise<boolean> {
      const { hashPin } = await import('../repositories/shifts');
      const row = mem.cashiers.get(id);
      if (!row || !row.pinHash) return pin === '123456';
      return (await hashPin(pin, row.pinSalt)) === row.pinHash;
    },
  },
};
