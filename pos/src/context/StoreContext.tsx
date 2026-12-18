import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { Product, CartItem, Transaction, Customer, StoreProfile, PaymentMethod, Role } from '../types';
import { computeCartTotals, CartTotals } from '../lib/cartMath';
import { findStockShortages, sumQuantitiesById } from '../lib/inventory';
import { hasPermission, Permission } from '../lib/permissions';
import { createId, createOrderNumber } from '../lib/storage';
import { EMPTY_STORE_PROFILE } from '../lib/defaults';
import { useAuth } from './AuthContext';
import { WriteOp } from '../services/backend';

export interface AddToCartResult {
  added: boolean;
  message?: string;
}

export interface CurrentUser {
  id: string;
  name: string;
  role: Role;
}

interface StoreContextType {
  products: Product[];
  cart: CartItem[];
  transactions: Transaction[];
  customers: Customer[];
  currentUser: CurrentUser;
  /** null = venta a público general (sin puntos). */
  selectedCustomer: Customer | null;
  storeProfile: StoreProfile;
  cartTotals: CartTotals;
  /** Último error al guardar en la base de datos, para avisar al usuario. */
  syncError: string | null;
  dismissSyncError: () => void;

  addToCart: (product: Product, quantity?: number) => AddToCartResult;
  updateCartItemQty: (productId: string, quantity: number) => void;
  updateCartItemDiscount: (productId: string, discountPercentage: number) => void;
  removeFromCart: (productId: string) => void;
  clearCart: () => void;
  setSelectedCustomer: (customer: Customer | null) => void;

  processSale: (paymentMethod: PaymentMethod, amountTendered?: number, notes?: string) => Promise<Transaction>;
  voidTransaction: (transactionId: string) => boolean;

  // Devuelven false cuando el rol actual no tiene permiso.
  addProduct: (product: Omit<Product, 'id'>) => boolean;
  updateProduct: (id: string, updates: Partial<Product>) => boolean;
  deleteProduct: (id: string) => boolean;
  adjustStock: (id: string, quantityDelta: number, reason: string) => boolean;

  addCustomer: (customer: Omit<Customer, 'id' | 'loyaltyPoints' | 'totalSpent'>) => Customer;
  updateCustomer: (id: string, updates: Partial<Customer>) => void;

  can: (permission: Permission) => boolean;
  updateStoreProfile: (updates: Partial<StoreProfile>) => boolean;
}

const StoreContext = createContext<StoreContextType | undefined>(undefined);

const round2 = (n: number) => Math.round(n * 100) / 100;

const byNewest = (a: Transaction, b: Transaction) => b.timestamp.localeCompare(a.timestamp);

/** Requiere un AuthProvider con sesión lista (status === 'ready'). */
export const StoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { backend, profile, business } = useAuth();
  if (!profile || !business) {
    throw new Error('StoreProvider necesita una sesión activa con negocio');
  }
  const businessId = business.id;

  const [products, setProducts] = useState<Product[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);

  const storeProfile = useMemo(
    () => ({ ...EMPTY_STORE_PROFILE, ...business.profile }),
    [business.profile]
  );

  const currentUser = useMemo<CurrentUser>(
    () => ({ id: profile.uid, name: profile.name, role: profile.role }),
    [profile.uid, profile.name, profile.role]
  );

  const reportError = useCallback((error: unknown) => {
    console.error(error);
    setSyncError('No se pudo guardar el último cambio. Revisa tu conexión o tus permisos.');
  }, []);

  useEffect(() => {
    const onError = (e: Error) => reportError(e);
    const unsubs = [
      backend.subscribeCollection<Product>(businessId, 'products', items =>
        setProducts([...items].sort((a, b) => a.name.localeCompare(b.name))), onError),
      backend.subscribeCollection<Customer>(businessId, 'customers', items =>
        setCustomers([...items].sort((a, b) => a.name.localeCompare(b.name))), onError),
      backend.subscribeCollection<Transaction>(businessId, 'transactions', items =>
        setTransactions([...items].sort(byNewest)), onError),
    ];
    return () => unsubs.forEach(fn => fn());
  }, [backend, businessId, reportError]);

  // Sin esperar la respuesta del servidor: con la caché sin conexión la
  // escritura se aplica al instante y se sube cuando vuelve la señal.
  const commit = useCallback(
    (ops: WriteOp[]) => {
      backend.commit(businessId, ops).catch(reportError);
    },
    [backend, businessId, reportError]
  );

  const selectedCustomer = useMemo(
    () => customers.find(c => c.id === selectedCustomerId) ?? null,
    [customers, selectedCustomerId]
  );

  const can = useCallback(
    (permission: Permission) => hasPermission(currentUser.role, permission),
    [currentUser.role]
  );

  // El carrito sigue al catálogo: precios al día, productos borrados fuera y
  // cantidades nunca por encima del stock.
  useEffect(() => {
    setCart(prev => {
      const byId = new Map(products.map(p => [p.id, p]));
      let changed = false;
      const next: CartItem[] = [];
      for (const item of prev) {
        const live = byId.get(item.product.id);
        if (!live || live.stock <= 0) {
          changed = true;
          continue;
        }
        const quantity = Math.min(item.quantity, live.stock);
        if (live !== item.product || quantity !== item.quantity) changed = true;
        next.push({ ...item, product: live, quantity });
      }
      return changed ? next : prev;
    });
  }, [products]);

  const cartTotals = useMemo(
    () => computeCartTotals(cart, storeProfile.defaultTaxRate),
    [cart, storeProfile.defaultTaxRate]
  );

  const addToCart = useCallback((product: Product, quantity = 1): AddToCartResult => {
    const live = products.find(p => p.id === product.id);
    if (!live || live.stock <= 0) {
      return { added: false, message: `"${product.name}" está agotado.` };
    }
    const inCart = cart.find(item => item.product.id === live.id)?.quantity ?? 0;
    if (inCart + quantity > live.stock) {
      return {
        added: false,
        message: `Solo hay ${live.stock} ${live.unit} de "${live.name}" y ya tienes ${inCart} en el ticket.`,
      };
    }
    setCart(prev => {
      const existing = prev.find(item => item.product.id === live.id);
      if (existing) {
        return prev.map(item =>
          item.product.id === live.id
            ? { ...item, product: live, quantity: Math.min(item.quantity + quantity, live.stock) }
            : item
        );
      }
      return [...prev, { product: live, quantity, discountPercentage: 0 }];
    });
    return { added: true };
  }, [products, cart]);

  const updateCartItemQty = useCallback((productId: string, quantity: number) => {
    if (quantity <= 0) {
      setCart(prev => prev.filter(item => item.product.id !== productId));
      return;
    }
    const liveStock = products.find(p => p.id === productId)?.stock ?? 0;
    const capped = Math.min(quantity, liveStock);
    setCart(prev => prev.map(item => (item.product.id === productId ? { ...item, quantity: capped } : item)));
  }, [products]);

  const updateCartItemDiscount = useCallback((productId: string, discountPercentage: number) => {
    const safePct = Number.isFinite(discountPercentage) ? Math.max(0, Math.min(100, discountPercentage)) : 0;
    setCart(prev =>
      prev.map(item => (item.product.id === productId ? { ...item, discountPercentage: safePct } : item))
    );
  }, []);

  const removeFromCart = useCallback((productId: string) => {
    setCart(prev => prev.filter(item => item.product.id !== productId));
  }, []);

  const clearCart = useCallback(() => setCart([]), []);

  const setSelectedCustomer = useCallback((customer: Customer | null) => {
    setSelectedCustomerId(customer ? customer.id : null);
  }, []);

  const processSale = useCallback(async (
    paymentMethod: PaymentMethod,
    amountTendered?: number,
    notes?: string
  ): Promise<Transaction> => {
    if (cart.length === 0) throw new Error('El carrito está vacío.');

    const shortages = findStockShortages(cart, products);
    if (shortages.length > 0) {
      const detail = shortages.map(s => `${s.name} (pides ${s.requested}, hay ${s.available})`).join(', ');
      throw new Error(`Stock insuficiente: ${detail}.`);
    }

    const tendered = amountTendered ?? cartTotals.total;
    if (paymentMethod === 'cash' && tendered < cartTotals.total) {
      throw new Error('El monto recibido es menor al total.');
    }

    const transaction: Transaction = {
      id: createId('tx'),
      orderNumber: createOrderNumber(),
      timestamp: new Date().toISOString(),
      items: cart.map(item => ({ ...item })),
      subtotal: cartTotals.subtotal,
      tax: cartTotals.tax,
      discount: cartTotals.discount,
      total: cartTotals.total,
      paymentMethod,
      amountTendered: round2(tendered),
      change: round2(Math.max(0, tendered - cartTotals.total)),
      status: 'completed',
      cashierId: currentUser.id,
      cashierName: currentUser.name,
      customerId: selectedCustomer?.id,
      customerName: selectedCustomer?.name,
      notes: notes?.trim() || undefined,
    };

    const ops: WriteOp[] = [{ kind: 'set', col: 'transactions', id: transaction.id, data: transaction }];
    sumQuantitiesById(cart).forEach((qty, productId) => {
      ops.push({ kind: 'increment', col: 'products', id: productId, fields: { stock: -qty } });
    });
    if (selectedCustomer) {
      ops.push({
        kind: 'increment',
        col: 'customers',
        id: selectedCustomer.id,
        fields: { totalSpent: transaction.total, loyaltyPoints: Math.floor(transaction.total) },
      });
    }
    commit(ops);

    setCart([]);
    setSelectedCustomerId(null);
    return transaction;
  }, [cart, products, cartTotals, currentUser, selectedCustomer, commit]);

  // Anular: devuelve el stock y descuenta lo acumulado por el cliente.
  const voidTransaction = useCallback((transactionId: string): boolean => {
    if (!can('void_sale')) return false;
    const tx = transactions.find(t => t.id === transactionId);
    if (!tx || tx.status === 'voided') return false;

    const ops: WriteOp[] = [{ kind: 'update', col: 'transactions', id: tx.id, data: { status: 'voided' } }];
    sumQuantitiesById(tx.items).forEach((qty, productId) => {
      if (products.some(p => p.id === productId)) {
        ops.push({ kind: 'increment', col: 'products', id: productId, fields: { stock: qty } });
      }
    });
    if (tx.customerId && customers.some(c => c.id === tx.customerId)) {
      ops.push({
        kind: 'increment',
        col: 'customers',
        id: tx.customerId,
        fields: { totalSpent: -tx.total, loyaltyPoints: -Math.floor(tx.total) },
      });
    }
    commit(ops);
    return true;
  }, [can, transactions, products, customers, commit]);

  const addProduct = useCallback((productData: Omit<Product, 'id'>): boolean => {
    if (!can('manage_inventory')) return false;
    const id = createId('prod');
    commit([{ kind: 'set', col: 'products', id, data: { ...productData, id } }]);
    return true;
  }, [can, commit]);

  const updateProduct = useCallback((id: string, updates: Partial<Product>): boolean => {
    if (!can('manage_inventory')) return false;
    const { id: _ignored, ...data } = updates;
    commit([{ kind: 'update', col: 'products', id, data }]);
    return true;
  }, [can, commit]);

  const deleteProduct = useCallback((id: string): boolean => {
    if (!can('manage_inventory')) return false;
    commit([{ kind: 'delete', col: 'products', id }]);
    return true;
  }, [can, commit]);

  const adjustStock = useCallback((id: string, quantityDelta: number, _reason: string): boolean => {
    if (!can('manage_inventory') || !Number.isFinite(quantityDelta)) return false;
    const current = products.find(p => p.id === id);
    if (!current) return false;
    // Nunca por debajo de cero.
    const delta = Math.max(quantityDelta, -current.stock);
    commit([{ kind: 'increment', col: 'products', id, fields: { stock: delta } }]);
    return true;
  }, [can, products, commit]);

  const addCustomer = useCallback((customerData: Omit<Customer, 'id' | 'loyaltyPoints' | 'totalSpent'>) => {
    const customer: Customer = { ...customerData, id: createId('cust'), loyaltyPoints: 0, totalSpent: 0 };
    commit([{ kind: 'set', col: 'customers', id: customer.id, data: customer }]);
    return customer;
  }, [commit]);

  const updateCustomer = useCallback((id: string, updates: Partial<Customer>) => {
    const { id: _ignored, loyaltyPoints: _p, totalSpent: _t, ...data } = updates;
    commit([{ kind: 'update', col: 'customers', id, data }]);
  }, [commit]);

  const updateStoreProfile = useCallback((updates: Partial<StoreProfile>): boolean => {
    if (!can('manage_settings')) return false;
    backend.updateStoreProfile(businessId, { ...storeProfile, ...updates }).catch(reportError);
    return true;
  }, [can, backend, businessId, storeProfile, reportError]);

  return (
    <StoreContext.Provider
      value={{
        products,
        cart,
        transactions,
        customers,
        currentUser,
        selectedCustomer,
        storeProfile,
        cartTotals,
        syncError,
        dismissSyncError: () => setSyncError(null),
        addToCart,
        updateCartItemQty,
        updateCartItemDiscount,
        removeFromCart,
        clearCart,
        setSelectedCustomer,
        processSale,
        voidTransaction,
        addProduct,
        updateProduct,
        deleteProduct,
        adjustStock,
        addCustomer,
        updateCustomer,
        can,
        updateStoreProfile,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
};

export const useStore = () => {
  const context = useContext(StoreContext);
  if (!context) throw new Error('useStore debe ser usado dentro de un StoreProvider');
  return context;
};
