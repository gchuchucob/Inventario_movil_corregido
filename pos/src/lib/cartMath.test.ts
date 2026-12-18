import { describe, it, expect } from 'vitest';
import { computeCartTotals, computeLine, effectiveTaxRate } from './cartMath';
import { CartItem, Product } from '../types';

const makeProduct = (overrides: Partial<Product> = {}): Product => ({
  id: 'p1',
  name: 'Producto',
  sku: 'SKU-1',
  barcode: '0001',
  category: 'General',
  price: 10,
  cost: 5,
  stock: 10,
  minStock: 1,
  unit: 'pz',
  location: '',
  taxRate: 0.16,
  ...overrides,
});

const makeItem = (product: Product, quantity = 1, discountPercentage = 0): CartItem => ({
  product,
  quantity,
  discountPercentage,
});

describe('effectiveTaxRate', () => {
  it('keeps a 0% tax rate instead of falling back to the default', () => {
    expect(effectiveTaxRate(makeProduct({ taxRate: 0 }), 0.16)).toBe(0);
  });

  it('falls back to the default when the product has no valid rate', () => {
    const product = makeProduct();
    (product as { taxRate?: number }).taxRate = undefined;
    expect(effectiveTaxRate(product, 0.16)).toBe(0.16);
  });
});

describe('computeLine', () => {
  it('applies the line discount before tax', () => {
    const line = computeLine(makeItem(makeProduct({ price: 100, taxRate: 0.16 }), 1, 10), 0.16);
    expect(line).toEqual({ base: 100, discount: 10, net: 90, tax: 14.4 });
  });
});

describe('computeCartTotals', () => {
  it('returns zeros for an empty cart', () => {
    expect(computeCartTotals([], 0.16)).toEqual({ subtotal: 0, tax: 0, discount: 0, total: 0, itemCount: 0 });
  });

  it('does not charge tax on tax-exempt (0%) products', () => {
    const totals = computeCartTotals([makeItem(makeProduct({ price: 50, taxRate: 0 }), 2)], 0.16);
    expect(totals.tax).toBe(0);
    expect(totals.total).toBe(100);
  });

  it('keeps total equal to subtotal - discount + tax to the cent', () => {
    const cart = [
      makeItem(makeProduct({ id: 'a', price: 18.5, taxRate: 0.16 }), 3, 5),
      makeItem(makeProduct({ id: 'b', price: 4.8, taxRate: 0.08 }), 7, 15),
      makeItem(makeProduct({ id: 'c', price: 0.1, taxRate: 0.16 }), 3),
    ];
    const t = computeCartTotals(cart, 0.16);
    expect(Math.round((t.subtotal - t.discount + t.tax) * 100)).toBe(Math.round(t.total * 100));
    expect(t.itemCount).toBe(13);
  });

  it('avoids floating point drift (0.1 x 3)', () => {
    const t = computeCartTotals([makeItem(makeProduct({ price: 0.1, taxRate: 0 }), 3)], 0);
    expect(t.total).toBe(0.3);
  });
});
