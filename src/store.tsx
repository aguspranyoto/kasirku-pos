import * as Crypto from 'expo-crypto';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Platform } from 'react-native';
import {
  CartItem,
  Cashier,
  Product,
  Transaction,
  calcCart,
  cashiers as seedCashiers,
} from './data';
import { initDb } from './db';
import { isNativeDb, memDb, memSeedCashiersIfEmpty } from './db/memory';
import { CartRepo } from './repositories/cart';
import { ProductRepo } from './repositories/products';
import { CashierRepo, ShiftRepo } from './repositories/shifts';
import { TransactionRepo } from './repositories/transactions';
import { outletId } from './sync/firebase';

type Store = {
  ready: boolean;
  loggedIn: boolean;
  activeCashier: Cashier;
  openingCash: number;
  actualCash: number;
  orderNo: string;
  nextOrderSeq: number;
  orderType: string;
  table: string;
  category: string;
  searchQuery: string;
  promoActive: boolean;
  payMethod: string;
  cashGiven: number;
  qrisConfirmed: boolean;
  splitCash: number;
  historyStatus: string;
  historyQuery: string;
  selectedTxId: string;
  invFilter: string;
  invQuery: string;
  cart: CartItem[];
  cartTotals: ReturnType<typeof calcCart>;
  products: Product[];
  transactions: Transaction[];
  setActiveCashier: (c: Cashier) => void;
  verifyPin: (cashierId: string, pin: string) => Promise<boolean>;
  login: (cashier: Cashier, openingCash: number) => Promise<void>;
  logout: () => void;
  setOrderType: (v: string) => void;
  setTable: (v: string) => void;
  setCategory: (v: string) => void;
  setSearchQuery: (v: string) => void;
  setPromoActive: (v: boolean) => void;
  setPayMethod: (v: string) => void;
  setCashGiven: (v: number) => void;
  setQrisConfirmed: (v: boolean) => void;
  setSplitCash: (v: number) => void;
  setHistoryStatus: (v: string) => void;
  setHistoryQuery: (v: string) => void;
  setSelectedTxId: (v: string) => void;
  setInvFilter: (v: string) => void;
  setInvQuery: (v: string) => void;
  setActualCash: (v: number) => void;
  addToCart: (prod: Product, mod: string, extraPrice: number) => void;
  updateQty: (key: string, delta: number) => void;
  clearCart: () => void;
  completePayment: (input: {
    cashier: string;
    type: string;
    method: string;
    items: { name: string; qty: number; price: number }[];
    productQty: { productId: string; qty: number }[];
    subtotal: number;
    discount: number;
    tax: number;
    total: number;
    paid: number;
    change: number;
  }) => Promise<Transaction | null>;
  toggleAvailability: (id: string) => void;
  changeStock: (id: string, delta: number) => void;
  addProduct: (p: Product) => void;
  refundTx: (id: string) => void;
  closeShift: () => Promise<void>;
};

const StoreContext = createContext<Store | null>(null);

const saveCartSoon = (items: CartItem[]) => {
  if (isNativeDb) void CartRepo.saveAll(items);
  else void memDb.cart.saveAll(items);
};

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [loggedIn, setLoggedIn] = useState(false);
  const [shiftId, setShiftId] = useState<string | null>(null);
  const [activeCashier, setActiveCashier] = useState<Cashier>(seedCashiers[0]);
  const [openingCash, setOpeningCash] = useState(0);
  const [actualCash, setActualCash] = useState(0);
  const [orderSeq, setOrderSeq] = useState(1);
  const [orderType, setOrderType] = useState('Dine-In');
  const [table, setTable] = useState('');
  const [category, setCategory] = useState('Semua');
  const [searchQuery, setSearchQuery] = useState('');
  const [promoActive, setPromoActive] = useState(false);
  const [payMethod, setPayMethod] = useState('Tunai');
  const [cashGiven, setCashGiven] = useState(0);
  const [qrisConfirmed, setQrisConfirmed] = useState(false);
  const [splitCash, setSplitCash] = useState(0);
  const [historyStatus, setHistoryStatus] = useState('Semua');
  const [historyQuery, setHistoryQuery] = useState('');
  const [selectedTxId, setSelectedTxId] = useState('');
  const [invFilter, setInvFilter] = useState('Semua');
  const [invQuery, setInvQuery] = useState('');
  const [cart, setCartState] = useState<CartItem[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const cartRef = useRef(cart);
  cartRef.current = cart;

  const orderNo = `KSR-${String(orderSeq).padStart(4, '0')}`;

  const reloadProducts = useCallback(async () => {
    const list = isNativeDb
      ? await ProductRepo.list(invFilter, invQuery)
      : await memDb.products.list(invFilter, invQuery);
    setProducts(list);
  }, [invFilter, invQuery]);

  const reloadTransactions = useCallback(async () => {
    const list = isNativeDb
      ? await TransactionRepo.list(historyStatus, historyQuery)
      : await memDb.transactions.list(historyStatus, historyQuery);
    setTransactions(list);
  }, [historyStatus, historyQuery]);

  useEffect(() => {
    (async () => {
      if (isNativeDb && Platform.OS !== 'web') {
        try {
          await initDb();
          await CashierRepo.upsertSeed(
            seedCashiers.map((c) => ({ ...c, pin: '123456' })),
          );
        } catch {
          // Native init gagal (mis. Expo Go tanpa modul native) — lanjut mode memory.
        }
      } else {
        await memSeedCashiersIfEmpty(seedCashiers.map((c) => ({ id: c.id, pin: '123456' })));
      }
      const draft = isNativeDb && Platform.OS !== 'web' ? await CartRepo.load().catch(() => []) : await memDb.cart.load();
      setCartState(draft);
      await reloadProducts();
      await reloadTransactions();
      setReady(true);
    })();
  }, [reloadProducts, reloadTransactions]);

  useEffect(() => {
    void reloadProducts();
  }, [reloadProducts]);

  useEffect(() => {
    void reloadTransactions();
  }, [reloadTransactions]);

  const mutateProducts = useCallback(async (fn: () => Promise<unknown>) => {
    await fn();
    const list = isNativeDb
      ? await ProductRepo.list(invFilter, invQuery)
      : await memDb.products.list(invFilter, invQuery);
    setProducts(list);
  }, [invFilter, invQuery]);

  const verifyPin = useCallback(async (cashierId: string, pin: string) => {
    if (isNativeDb && Platform.OS !== 'web') {
      try {
        return await CashierRepo.verify(cashierId, pin);
      } catch {
        return pin === '123456';
      }
    }
    return memDb.cashiers.verify(cashierId, pin);
  }, []);

  const login = useCallback(async (cashier: Cashier, cash: number) => {
    setActiveCashier(cashier);
    setOpeningCash(cash);
    setLoggedIn(true);
    if (isNativeDb && Platform.OS !== 'web') {
      try {
        const id = await ShiftRepo.open(outletId(), cashier.id, cashier.name, cash);
        setShiftId(id);
      } catch {
        setShiftId(null);
      }
    }
  }, []);

  const logout = useCallback(() => {
    setLoggedIn(false);
    setShiftId(null);
    setCartState([]);
    void (isNativeDb ? CartRepo.clear().catch(() => {}) : memDb.cart.clear());
    setPromoActive(false);
    setCashGiven(0);
    setQrisConfirmed(false);
    setSplitCash(0);
  }, []);

  const setCart = useCallback((items: CartItem[]) => {
    setCartState(items);
    saveCartSoon(items);
  }, []);

  const addToCart = useCallback((prod: Product, mod: string, extraPrice: number) => {
    const key = `${prod.id}-${mod}`;
    setCartState((prev) => {
      const existing = prev.find((i) => i.key === key);
      const next = existing
        ? prev.map((i) => (i.key === key ? { ...i, qty: i.qty + 1 } : i))
        : [...prev, { key, productId: prod.id, name: prod.name, mod, unitPrice: prod.price + extraPrice, qty: 1 }];
      saveCartSoon(next);
      return next;
    });
  }, []);

  const updateQty = useCallback((key: string, delta: number) => {
    setCartState((prev) => {
      const next = prev
        .map((i) => (i.key === key ? { ...i, qty: i.qty + delta } : i))
        .filter((i) => i.qty > 0);
      saveCartSoon(next);
      return next;
    });
  }, []);

  const clearCart = useCallback(() => setCart([]), [setCart]);

  const completePayment = useCallback(async (input: {
    cashier: string;
    type: string;
    method: string;
    items: { name: string; qty: number; price: number }[];
    productQty: { productId: string; qty: number }[];
    subtotal: number;
    discount: number;
    tax: number;
    total: number;
    paid: number;
    change: number;
  }) => {
    const id = Crypto.randomUUID();
    const no = `KSR-${String(orderSeq).padStart(4, '0')}`;
    const payload = { id, orderNo: no, ...input };
    if (isNativeDb && Platform.OS !== 'web') {
      try {
        await TransactionRepo.create(payload);
      } catch {
        await memDb.transactions.create(payload);
      }
    } else {
      await memDb.transactions.create(payload);
    }
    setOrderSeq((s) => s + 1);
    setSelectedTxId(id);
    setCart([]);
    setPromoActive(false);
    await reloadTransactions();
    await reloadProducts();
    const created = isNativeDb
      ? await TransactionRepo.get(id).catch(() => null)
      : null;
    return (
      created ?? {
        id,
        time: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
        cashier: input.cashier,
        type: input.type,
        method: input.method,
        status: 'Lunas' as const,
        items: input.items,
        subtotal: input.subtotal,
        discount: input.discount,
        tax: input.tax,
        total: input.total,
        paid: input.paid,
        change: input.change,
      }
    );
  }, [orderSeq, reloadProducts, reloadTransactions, setCart]);

  const toggleAvailability = useCallback((id: string) => {
    void mutateProducts(() =>
      isNativeDb && Platform.OS !== 'web'
        ? ProductRepo.setAvailability(id, !(products.find((p) => p.id === id)?.available ?? true)).then(() => {})
        : memDb.products
            .setAvailability(id, !(products.find((p) => p.id === id)?.available ?? true))
            .then(() => {}),
    );
  }, [mutateProducts, products]);

  const changeStock = useCallback((id: string, delta: number) => {
    void mutateProducts(() =>
      isNativeDb && Platform.OS !== 'web'
        ? ProductRepo.adjustStock(id, delta).then(() => {})
        : memDb.products.adjustStock(id, delta).then(() => {}),
    );
  }, [mutateProducts]);

  const addProduct = useCallback((p: Product) => {
    void mutateProducts(() =>
      isNativeDb && Platform.OS !== 'web' ? ProductRepo.upsert(p).then(() => {}) : memDb.products.upsert(p).then(() => {}),
    );
  }, [mutateProducts]);

  const refundTx = useCallback(async (id: string) => {
    if (isNativeDb && Platform.OS !== 'web') {
      try {
        await TransactionRepo.refund(id);
      } catch {
        await memDb.transactions.refund(id);
      }
    } else {
      await memDb.transactions.refund(id);
    }
    await reloadTransactions();
  }, [reloadTransactions]);

  const closeShift = useCallback(async () => {
    if (shiftId && isNativeDb && Platform.OS !== 'web') {
      try {
        await ShiftRepo.close(shiftId, actualCash);
      } catch {
        /* abaikan — shift lokal tetap ditutup di bawah */
      }
    }
    logout();
  }, [shiftId, actualCash, logout]);

  const cartTotals = useMemo(() => calcCart(cart, promoActive), [cart, promoActive]);

  const value: Store = {
    ready,
    loggedIn,
    activeCashier,
    openingCash,
    actualCash,
    orderNo,
    nextOrderSeq: orderSeq,
    orderType,
    table,
    category,
    searchQuery,
    promoActive,
    payMethod,
    cashGiven,
    qrisConfirmed,
    splitCash,
    historyStatus,
    historyQuery,
    selectedTxId,
    invFilter,
    invQuery,
    cart,
    cartTotals,
    products,
    transactions,
    setActiveCashier,
    verifyPin,
    login,
    logout,
    setOrderType,
    setTable,
    setCategory,
    setSearchQuery,
    setPromoActive,
    setPayMethod,
    setCashGiven,
    setQrisConfirmed,
    setSplitCash,
    setHistoryStatus,
    setHistoryQuery,
    setSelectedTxId,
    setInvFilter,
    setInvQuery,
    setActualCash,
    addToCart,
    updateQty,
    clearCart,
    completePayment,
    toggleAvailability,
    changeStock,
    addProduct,
    refundTx,
    closeShift,
  };

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): Store {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used within StoreProvider');
  return ctx;
}
