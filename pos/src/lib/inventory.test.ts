import { describe, it, expect } from 'vitest';
import { applySaleToStock, findProductByCode, findStockShortages, restoreStockFromItems } from './inventory';
import { CartItem, Product } from '../types';

const product = (id: string, stock: number, extra: Partial<Product> = {}): Product => ({
  id,
  name: `Producto ${id}`,
  sku: `SKU-${id}`,
  barcode: `75000${id}`,
  category: 'General',
  price: 10,
  cost: 5,
  stock,
  minStock: 1,
  unit: 'pz',
  location: '',
  taxRate: 0.16,
  ...extra,
});

const item = (p: Product, quantity: number): CartItem => ({ product: p, quantity, discountPercentage: 0 });

describe('findStockShortages', () => {
  it('returns no shortages when stock covers the cart', () => {
    const products = [product('1', 5)];
    expect(findStockShortages([item(products[0], 5)], products)).toEqual([]);
  });

  it('reports items that exceed the current stock', () => {
    const products = [product('1', 3)];
    expect(findStockShortages([item(products[0], 10)], products)).toEqual([
      { productId: '1', name: 'Producto 1', requested: 10, available: 3 },
    ]);
  });

  it('uses the live stock, not the stale snapshot stored in the cart', () => {
    const stale = product('1', 50);
    const live = [product('1', 2)];
    expect(findStockShortages([item(stale, 5)], live)).toHaveLength(1);
  });

  it('reports products that were deleted from the catalog', () => {
    expect(findStockShortages([item(product('9', 5), 1)], [])).toEqual([
      { productId: '9', name: 'Producto 9', requested: 1, available: 0 },
    ]);
  });
});

describe('applySaleToStock / restoreStockFromItems', () => {
  it('deducts sold quantities without mutating the input', () => {
    const products = [product('1', 5), product('2', 8)];
    const result = applySaleToStock(products, [item(products[0], 2)]);
    expect(result.map(p => p.stock)).toEqual([3, 8]);
    expect(products[0].stock).toBe(5);
  });

  it('restoring a sale returns exactly what was deducted', () => {
    const products = [product('1', 5)];
    const items = [item(products[0], 5)];
    const afterSale = applySaleToStock(products, items);
    expect(restoreStockFromItems(afterSale, items)[0].stock).toBe(5);
  });
});

describe('findProductByCode', () => {
  const catalog = [
    product('1', 5, { name: 'Taza 750100010002 edición' }),
    product('2', 5, { barcode: '750100010002' }),
  ];

  it('prefers an exact barcode match over a partial name match', () => {
    expect(findProductByCode(catalog, '750100010002')?.id).toBe('2');
  });

  it('matches SKU case-insensitively', () => {
    expect(findProductByCode(catalog, 'sku-2')?.id).toBe('2');
  });

  it('falls back to a name search', () => {
    expect(findProductByCode(catalog, 'taza')?.id).toBe('1');
  });

  it('returns undefined for blank input', () => {
    expect(findProductByCode(catalog, '   ')).toBeUndefined();
  });
});
