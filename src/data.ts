export type Product = {
  id: string;
  name: string;
  cat: string;
  price: number;
  stock: number;
  available: boolean;
  configurable: boolean;
  art: 'coffee' | 'iced' | 'tea' | 'food' | 'pastry';
};

export type CartItem = {
  key: string;
  productId: string;
  name: string;
  mod: string;
  unitPrice: number;
  qty: number;
};

export type Transaction = {
  id: string;
  time: string;
  cashier: string;
  type: string;
  method: string;
  status: 'Lunas' | 'Pending' | 'Batal';
  items: { name: string; qty: number; price: number }[];
  subtotal: number;
  discount: number;
  tax: number;
  total: number;
  paid: number;
  change: number;
};

export type Cashier = { id: string; name: string; role: string; initials: string };

export const cashiers: Cashier[] = [
  { id: 'rina', name: 'Rina Sari', role: 'Kasir Senior', initials: 'RS' },
  { id: 'budi', name: 'Budi Santoso', role: 'Barista & Kasir', initials: 'BS' },
  { id: 'sari', name: 'Sari Dewi', role: 'Supervisor Shift', initials: 'SD' },
];

export const DEMO_PIN = '123456';

export const initialProducts: Product[] = [
  { id: 'p1', name: 'Kopi Susu Gula Aren', cat: 'Kopi', price: 28000, stock: 24, available: true, configurable: true, art: 'iced' },
  { id: 'p2', name: 'Americano Arabika', cat: 'Kopi', price: 24000, stock: 30, available: true, configurable: true, art: 'coffee' },
  { id: 'p3', name: 'Caffe Latte', cat: 'Kopi', price: 32000, stock: 18, available: true, configurable: true, art: 'coffee' },
  { id: 'p4', name: 'Matcha Oat Latte', cat: 'Non-Kopi', price: 36000, stock: 3, available: true, configurable: true, art: 'tea' },
  { id: 'p5', name: 'Cokelat Signature', cat: 'Non-Kopi', price: 32000, stock: 15, available: true, configurable: true, art: 'iced' },
  { id: 'p6', name: 'Lychee Iced Tea', cat: 'Non-Kopi', price: 26000, stock: 12, available: true, configurable: false, art: 'tea' },
  { id: 'p7', name: 'Nasi Goreng Kampung', cat: 'Makanan', price: 42000, stock: 10, available: true, configurable: false, art: 'food' },
  { id: 'p8', name: 'Chicken Katsu Curry', cat: 'Makanan', price: 48000, stock: 2, available: true, configurable: false, art: 'food' },
  { id: 'p9', name: 'Butter Croissant', cat: 'Pastry', price: 25000, stock: 8, available: true, configurable: false, art: 'pastry' },
  { id: 'p10', name: 'Pain au Chocolat', cat: 'Pastry', price: 29000, stock: 0, available: false, configurable: false, art: 'pastry' },
];

export const initialCart: CartItem[] = [];

export const initialTransactions: Transaction[] = [];

export const categories = ['Semua', 'Kopi', 'Non-Kopi', 'Makanan', 'Pastry'];

export const tables = ['Meja 01', 'Meja 02', 'Meja 03', 'Meja 04', 'Meja 05', 'Meja 06'];

export const calcCart = (
  cart: CartItem[],
  promoActive: boolean,
): { subtotal: number; discount: number; tax: number; total: number; count: number } => {
  const subtotal = cart.reduce((s, i) => s + i.unitPrice * i.qty, 0);
  const discount = promoActive ? Math.round(subtotal * 0.1) : 0;
  const tax = Math.round((subtotal - discount) * 0.1);
  const total = subtotal - discount + tax;
  const count = cart.reduce((s, i) => s + i.qty, 0);
  return { subtotal, discount, tax, total, count };
};
