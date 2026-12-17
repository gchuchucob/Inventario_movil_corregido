// ─── Inventario ───────────────────────────────────────────────────────────────

export type Product = {
  id: string;
  sku: string;
  barcode?: string;
  name: string;
  category: string;
  description: string;
  price: number;
  /** Costo de compra por unidad (para calcular ganancia). */
  cost?: number;
  stock: number;
  maxStock: number;
  imageUrl: string;
  status: 'IN STOCK' | 'LOW STOCK' | 'OUT OF STOCK';
  unitsSold?: number;
  badge?: string;
};

export type Movement = {
  id: string;
  type: 'ENTRADA' | 'SALIDA' | 'AJUSTE';
  title: string;
  date: string;
  reference: string;
  productId?: string;
  barcode?: string;
  amount?: number;
  units?: number;
  createdBy?: string;       // uid del usuario que registró
  createdByName?: string;   // nombre para mostrar
};

export type FinanceTransaction = {
  id: string;
  title: string;
  type: 'Inversión' | 'Ganancias' | 'Cripto';
  date: string;
  amount: number;
  status: 'COMPLETADO' | 'RECIBIDO';
};

// ─── Ventas (POS) ─────────────────────────────────────────────────────────────

export type PaymentMethod = 'EFECTIVO' | 'TRANSFERENCIA' | 'TARJETA' | 'FIADO';

export type SaleItem = {
  productId: string;
  name: string;
  price: number;
  cost: number;
  qty: number;
};

/** Documento /stores/{storeId}/sales/{saleId} — un ticket de venta. */
export type Sale = {
  id: string;
  number: string;           // folio corto para el ticket
  items: SaleItem[];
  total: number;
  profit: number;           // total - costo de lo vendido
  paymentMethod: PaymentMethod;
  cashReceived?: number;    // solo efectivo
  change?: number;          // vuelto
  customerName?: string;
  createdAt: string;        // ISO
  day: string;              // YYYY-MM-DD local, para el cierre de caja
  createdBy?: string;
  createdByName?: string;
};

// ─── Usuarios y tiendas ───────────────────────────────────────────────────────

/** Rol dentro de una tienda */
export type UserRole = 'owner' | 'worker';

/** Documento guardado en Firestore: /users/{uid} */
export type AppUser = {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  role: UserRole;
  storeId: string;
  createdAt: string;
};

/** Documento guardado en Firestore: /stores/{storeId} */
export type Store = {
  id: string;
  name: string;
  ownerUid: string;
  ownerEmail: string;
  /** Correos que el dueño ha autorizado como empleados */
  allowedEmails: string[];
  address?: string;
  phone?: string;
  createdAt: string;
};
