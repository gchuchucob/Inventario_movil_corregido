/**
 * AppContext — gestiona productos, movimientos y finanzas.
 *
 * Modo Firestore: activo cuando VITE_FIREBASE_API_KEY está configurado
 *                 y el usuario tiene storeId. Los datos se sincronizan
 *                 en tiempo real entre todos los dispositivos.
 *
 * Modo localStorage: fallback para desarrollo sin Firebase configurado.
 */
import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
  collection, onSnapshot, addDoc, updateDoc, deleteDoc,
  doc, query, orderBy, serverTimestamp, writeBatch, increment, limit,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from './AuthContext';
import type { Product, Movement, FinanceTransaction, Sale, SaleItem, PaymentMethod } from '../types';

// ─── Helpers ──────────────────────────────────────────────────────────────────

function genId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

function computeStatus(stock: number): Product['status'] {
  if (stock <= 0)  return 'OUT OF STOCK';
  if (stock <= 10) return 'LOW STOCK';
  return 'IN STOCK';
}

/** Fecha local YYYY-MM-DD (no UTC), para agrupar ventas por día de caja. */
export function localDay(d = new Date()) {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export type NewSale = {
  items: SaleItem[];
  paymentMethod: PaymentMethod;
  cashReceived?: number;
  customerName?: string;
};

const isFirebaseReady = () =>
  import.meta.env.VITE_FIREBASE_API_KEY &&
  import.meta.env.VITE_FIREBASE_API_KEY !== 'REEMPLAZA_AQUI';

const LS = {
  get: <T,>(key: string, fallback: T): T => {
    try { return JSON.parse(localStorage.getItem(key) ?? 'null') ?? fallback; } catch { return fallback; }
  },
  set: <T,>(key: string, val: T) => {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch { /* noop */ }
  },
};

// ─── Tipos del contexto ───────────────────────────────────────────────────────

interface AppContextType {
  products: Product[];
  movements: Movement[];
  finances: FinanceTransaction[];
  sales: Sale[];
  isLoadingData: boolean;
  /** Registra una venta completa: ticket, movimiento y descuento de stock. */
  registerSale: (sale: NewSale) => Promise<Sale>;
  addProduct:         (product:  Omit<Product, 'id'>)             => Promise<void>;
  updateProduct:      (id: string, updates: Partial<Product>)      => Promise<void>;
  deleteProduct:      (id: string)                                  => Promise<void>;
  addMovement:        (movement: Omit<Movement, 'id'>)             => Promise<void>;
  addFinance:         (finance:  Omit<FinanceTransaction, 'id'>)   => Promise<void>;
  findProductByBarcode: (barcode: string) => Product | undefined;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

// ─── Provider ─────────────────────────────────────────────────────────────────

export function AppProvider({ children }: { children: React.ReactNode }) {
  const { appUser } = useAuth();
  const userName    = appUser?.displayName ?? appUser?.email ?? '';
  const userUid     = appUser?.uid ?? '';
  const storeId     = appUser?.storeId ?? null;
  const useFirebase = isFirebaseReady() && !!storeId;

  const [products,      setProducts]      = useState<Product[]>           (() => LS.get('inven_products',  []));
  const [movements,     setMovements]     = useState<Movement[]>          (() => LS.get('inven_movements', []));
  const [finances,      setFinances]      = useState<FinanceTransaction[]>(() => LS.get('inven_finances',  []));
  const [sales,         setSales]         = useState<Sale[]>              (() => LS.get('inven_sales',     []));
  const [isLoadingData, setIsLoadingData] = useState(useFirebase);

  // ── Firestore listeners (tiempo real) ────────────────────────────────────
  useEffect(() => {
    if (!useFirebase) { setIsLoadingData(false); return; }
    setIsLoadingData(true);

    const prodCol = collection(db, 'stores', storeId!, 'products');
    const movCol  = collection(db, 'stores', storeId!, 'movements');

    const unsubProd = onSnapshot(prodCol, snap => {
      setProducts(snap.docs.map(d => ({ id: d.id, ...d.data() } as Product)));
      setIsLoadingData(false);
    });

    const unsubMov = onSnapshot(
      query(movCol, orderBy('createdAtTs', 'desc')),
      snap => setMovements(snap.docs.map(d => ({ id: d.id, ...d.data() } as Movement)))
    );

    // Últimas 500 ventas: suficiente para el día y la semana sin cargar todo el historial.
    const unsubSales = onSnapshot(
      query(collection(db, 'stores', storeId!, 'sales'), orderBy('createdAt', 'desc'), limit(500)),
      snap => setSales(snap.docs.map(d => ({ id: d.id, ...d.data() } as Sale)))
    );

    // Finanzas solo las puede leer el dueño (reglas de Firestore).
    const unsubFin = appUser?.role === 'owner'
      ? onSnapshot(
          collection(db, 'stores', storeId!, 'finances'),
          snap => setFinances(snap.docs.map(d => ({ id: d.id, ...d.data() } as FinanceTransaction)))
        )
      : () => {};

    return () => { unsubProd(); unsubMov(); unsubSales(); unsubFin(); };
  }, [useFirebase, storeId, appUser?.role]);

  // ── Sync localStorage (fallback) ─────────────────────────────────────────
  useEffect(() => { if (!useFirebase) LS.set('inven_products',  products);  }, [products,  useFirebase]);
  useEffect(() => { if (!useFirebase) LS.set('inven_movements', movements); }, [movements, useFirebase]);
  useEffect(() => { if (!useFirebase) LS.set('inven_finances',  finances);  }, [finances,  useFirebase]);
  useEffect(() => { if (!useFirebase) LS.set('inven_sales',     sales);     }, [sales,     useFirebase]);

  // ── Operaciones ───────────────────────────────────────────────────────────

  const addProduct = useCallback(async (product: Omit<Product, 'id'>) => {
    const enriched = { ...product, status: computeStatus(product.stock) };
    if (useFirebase) {
      await addDoc(collection(db, 'stores', storeId!, 'products'), enriched);
    } else {
      setProducts(prev => [...prev, { ...enriched, id: genId() }]);
    }
  }, [useFirebase, storeId]);

  const updateProduct = useCallback(async (id: string, updates: Partial<Product>) => {
    const statusUpdate = updates.stock !== undefined
      ? { status: computeStatus(updates.stock) }
      : {};
    if (useFirebase) {
      await updateDoc(doc(db, 'stores', storeId!, 'products', id), { ...updates, ...statusUpdate });
    } else {
      setProducts(prev => prev.map(p =>
        p.id !== id ? p : { ...p, ...updates, ...statusUpdate } as Product
      ));
    }
  }, [useFirebase, storeId]);

  const deleteProduct = useCallback(async (id: string) => {
    if (useFirebase) {
      await deleteDoc(doc(db, 'stores', storeId!, 'products', id));
    } else {
      setProducts(prev => prev.filter(p => p.id !== id));
    }
  }, [useFirebase, storeId]);

  const addMovement = useCallback(async (movement: Omit<Movement, 'id'>) => {
    if (useFirebase) {
      await addDoc(collection(db, 'stores', storeId!, 'movements'), {
        ...movement,
        createdAtTs: serverTimestamp(),
        date: movement.date || new Date().toISOString().slice(0, 10),
      });
    } else {
      setMovements(prev => [{ ...movement, id: genId() }, ...prev]);
    }

    // Ajustar stock automáticamente
    if (movement.productId && movement.units) {
      const prod = products.find(p => p.id === movement.productId);
      if (prod) {
        const delta   = movement.type === 'ENTRADA' ? movement.units : -movement.units;
        const newSold = movement.type === 'SALIDA'
          ? (prod.unitsSold ?? 0) + movement.units
          : prod.unitsSold ?? 0;
        await updateProduct(movement.productId, {
          stock: Math.max(0, prod.stock + delta),
          unitsSold: newSold,
        });
      }
    }
  }, [useFirebase, storeId, products, updateProduct]);

  const addFinance = useCallback(async (finance: Omit<FinanceTransaction, 'id'>) => {
    if (useFirebase) {
      await addDoc(collection(db, 'stores', storeId!, 'finances'), finance);
    } else {
      setFinances(prev => [{ ...finance, id: genId() }, ...prev]);
    }
  }, [useFirebase, storeId]);

  const registerSale = useCallback(async (input: NewSale): Promise<Sale> => {
    const items = input.items.filter(i => i.qty > 0);
    if (items.length === 0) throw new Error('La venta no tiene productos.');

    const round = (n: number) => Math.round(n * 100) / 100;
    const total  = round(items.reduce((acc, i) => acc + i.price * i.qty, 0));
    const profit = round(items.reduce((acc, i) => acc + (i.price - i.cost) * i.qty, 0));
    const now    = new Date();
    const isCash = input.paymentMethod === 'EFECTIVO';
    const cashReceived = isCash ? (input.cashReceived ?? total) : undefined;
    if (isCash && cashReceived! < total) throw new Error('El efectivo recibido no alcanza.');

    const data: Omit<Sale, 'id'> = {
      number: now.getTime().toString(36).slice(-6).toUpperCase(),
      items, total, profit,
      paymentMethod: input.paymentMethod,
      ...(isCash ? { cashReceived, change: round(cashReceived! - total) } : {}),
      ...(input.customerName ? { customerName: input.customerName } : {}),
      createdAt: now.toISOString(),
      day: localDay(now),
      createdBy: userUid,
      createdByName: userName,
    };
    const units = items.reduce((acc, i) => acc + i.qty, 0);
    const movement: Omit<Movement, 'id'> = {
      type: 'SALIDA',
      title: `Venta #${data.number} (${units} ${units === 1 ? 'artículo' : 'artículos'})`,
      date: now.toLocaleDateString('es', { day: '2-digit', month: 'short', year: 'numeric' }),
      reference: `VENTA-${data.number}`,
      amount: total,
      units,
      createdBy: userUid,
      createdByName: userName,
    };

    if (useFirebase) {
      // Todo en un solo lote: o se guarda la venta completa o no se guarda nada.
      const batch   = writeBatch(db);
      const saleRef = doc(collection(db, 'stores', storeId!, 'sales'));
      batch.set(saleRef, data);
      batch.set(doc(collection(db, 'stores', storeId!, 'movements')), { ...movement, saleId: saleRef.id, createdAtTs: serverTimestamp() });
      for (const item of items) {
        const prod = products.find(p => p.id === item.productId);
        if (!prod) continue;
        batch.update(doc(db, 'stores', storeId!, 'products', item.productId), {
          stock: increment(-item.qty),
          unitsSold: increment(item.qty),
          status: computeStatus(prod.stock - item.qty),
        });
      }
      await batch.commit();
      return { ...data, id: saleRef.id };
    }

    const sale: Sale = { ...data, id: genId() };
    setSales(prev => [sale, ...prev]);
    setMovements(prev => [{ ...movement, id: genId() }, ...prev]);
    setProducts(prev => prev.map(p => {
      const item = items.find(i => i.productId === p.id);
      if (!item) return p;
      const stock = Math.max(0, p.stock - item.qty);
      return { ...p, stock, status: computeStatus(stock), unitsSold: (p.unitsSold ?? 0) + item.qty };
    }));
    return sale;
  }, [useFirebase, storeId, products, userUid, userName]);

  const findProductByBarcode = useCallback((barcode: string) =>
    products.find(p => p.barcode === barcode || p.sku === barcode),
  [products]);

  return (
    <AppContext.Provider value={{
      products, movements, finances, sales, isLoadingData, registerSale,
      addProduct, updateProduct, deleteProduct,
      addMovement, addFinance, findProductByBarcode,
    }}>
      {children}
    </AppContext.Provider>
  );
}

export function useAppContext() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useAppContext must be used inside AppProvider');
  return ctx;
}
