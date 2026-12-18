import { CartItem, Product } from '../types';

export interface CartTotals {
  subtotal: number;
  tax: number;
  discount: number;
  total: number;
  itemCount: number;
}

export interface LineAmounts {
  base: number;
  discount: number;
  net: number;
  tax: number;
}

const toCents = (amount: number): number => Math.round(amount * 100);
const fromCents = (cents: number): number => cents / 100;

/**
 * Uses the product's own rate when it is a valid number (0 included),
 * otherwise the store default. `||` would wrongly turn a 0% rate into the default.
 */
export function effectiveTaxRate(product: Product, defaultTaxRate: number): number {
  const rate = product.taxRate;
  return typeof rate === 'number' && Number.isFinite(rate) && rate >= 0 ? rate : defaultTaxRate;
}

function computeLineCents(item: CartItem, defaultTaxRate: number) {
  const discountPct = Math.max(0, Math.min(100, item.discountPercentage || 0));
  const base = toCents(item.product.price * item.quantity);
  const discount = Math.round(base * (discountPct / 100));
  const net = base - discount;
  const tax = Math.round(net * effectiveTaxRate(item.product, defaultTaxRate));
  return { base, discount, net, tax };
}

/** Amounts for one cart line, rounded to cents. */
export function computeLine(item: CartItem, defaultTaxRate: number): LineAmounts {
  const c = computeLineCents(item, defaultTaxRate);
  return { base: fromCents(c.base), discount: fromCents(c.discount), net: fromCents(c.net), tax: fromCents(c.tax) };
}

/** Cart totals computed in integer cents so that total === subtotal - discount + tax exactly. */
export function computeCartTotals(cart: CartItem[], defaultTaxRate: number): CartTotals {
  let subtotal = 0;
  let discount = 0;
  let tax = 0;
  let itemCount = 0;

  for (const item of cart) {
    const line = computeLineCents(item, defaultTaxRate);
    subtotal += line.base;
    discount += line.discount;
    tax += line.tax;
    itemCount += item.quantity;
  }

  return {
    subtotal: fromCents(subtotal),
    tax: fromCents(tax),
    discount: fromCents(discount),
    total: fromCents(subtotal - discount + tax),
    itemCount,
  };
}
