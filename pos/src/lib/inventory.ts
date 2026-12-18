import { CartItem, Product } from '../types';

export interface StockShortage {
  productId: string;
  name: string;
  requested: number;
  available: number;
}

/** Compares cart quantities against the live catalog (not the cart's product snapshot). */
export function findStockShortages(cart: CartItem[], products: Product[]): StockShortage[] {
  const byId = new Map(products.map(p => [p.id, p]));
  const shortages: StockShortage[] = [];

  for (const item of cart) {
    const live = byId.get(item.product.id);
    const available = live ? live.stock : 0;
    if (item.quantity > available) {
      shortages.push({
        productId: item.product.id,
        name: live ? live.name : item.product.name,
        requested: item.quantity,
        available,
      });
    }
  }
  return shortages;
}

/** Total quantity per product id (a product can appear on several lines). */
export function sumQuantitiesById(items: CartItem[]): Map<string, number> {
  const totals = new Map<string, number>();
  for (const item of items) {
    totals.set(item.product.id, (totals.get(item.product.id) ?? 0) + item.quantity);
  }
  return totals;
}

/** Returns a new product list with the sold quantities deducted. */
export function applySaleToStock(products: Product[], items: CartItem[]): Product[] {
  const sold = sumQuantitiesById(items);
  return products.map(p => (sold.has(p.id) ? { ...p, stock: Math.max(0, p.stock - (sold.get(p.id) ?? 0)) } : p));
}

/** Returns a new product list with the quantities of a voided sale put back. */
export function restoreStockFromItems(products: Product[], items: CartItem[]): Product[] {
  const returned = sumQuantitiesById(items);
  return products.map(p => (returned.has(p.id) ? { ...p, stock: p.stock + (returned.get(p.id) ?? 0) } : p));
}

/** Exact barcode first, then exact SKU, then a partial name match. */
export function findProductByCode(products: Product[], query: string): Product | undefined {
  const q = query.trim().toLowerCase();
  if (!q) return undefined;
  return (
    products.find(p => p.barcode.toLowerCase() === q) ??
    products.find(p => p.sku.toLowerCase() === q) ??
    products.find(p => p.name.toLowerCase().includes(q))
  );
}
