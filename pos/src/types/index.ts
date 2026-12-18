export interface Product {
  id: string;
  name: string;
  sku: string;
  barcode: string;
  category: string;
  price: number;
  cost: number;
  stock: number;
  minStock: number;
  unit: string;
  location: string;
  taxRate: number;
  description?: string;
}

export interface CartItem {
  product: Product;
  quantity: number;
  discountPercentage: number;
  customPrice?: number;
  notes?: string;
}

export type PaymentMethod = 'cash' | 'card' | 'qr' | 'transfer';

export interface Transaction {
  id: string;
  orderNumber: string;
  timestamp: string;
  items: CartItem[];
  subtotal: number;
  tax: number;
  discount: number;
  total: number;
  paymentMethod: PaymentMethod;
  amountTendered?: number;
  change?: number;
  status: 'completed' | 'voided';
  cashierId: string;
  cashierName: string;
  customerId?: string;
  customerName?: string;
  notes?: string;
}

export interface Customer {
  id: string;
  name: string;
  email: string;
  phone: string;
  taxId?: string;
  loyaltyPoints: number;
  totalSpent: number;
  address?: string;
}

/** owner = encargado del negocio; supervisor y cashier son empleados. */
export type Role = 'owner' | 'supervisor' | 'cashier';

export type MemberStatus = 'pending' | 'active' | 'disabled';

export interface UserProfile {
  uid: string;
  name: string;
  email: string;
  businessId: string;
  role: Role;
  status: MemberStatus;
  joinCode?: string;
  createdAt: string;
}

export interface StoreProfile {
  storeName: string;
  legalName: string;
  taxNumber: string;
  address: string;
  phone: string;
  currency: string;
  currencySymbol: string;
  receiptFooter: string;
  defaultTaxRate: number;
}

export interface Business {
  id: string;
  name: string;
  ownerId: string;
  joinCode: string;
  profile: StoreProfile;
  createdAt: string;
}
