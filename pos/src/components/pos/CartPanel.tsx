import React, { useState } from 'react';
import { useStore } from '../../context/StoreContext';
import { computeLine } from '../../lib/cartMath';
import { 
  Trash2, 
  Plus, 
  Minus, 
  Tag, 
  UserPlus, 
  ShoppingCart, 
  ArrowRight,
  Percent,
  X
} from 'lucide-react';

interface CartPanelProps {
  onOpenCheckout: () => void;
  onOpenCustomerSelect: () => void;
}

export const CartPanel: React.FC<CartPanelProps> = ({ onOpenCheckout, onOpenCustomerSelect }) => {
  const { 
    cart, 
    cartTotals, 
    updateCartItemQty, 
    updateCartItemDiscount, 
    removeFromCart, 
    clearCart,
    storeProfile,
    selectedCustomer,
    setSelectedCustomer
  } = useStore();

  const [activeDiscountItemId, setActiveDiscountItemId] = useState<string | null>(null);
  const [customDiscountVal, setCustomDiscountVal] = useState<number>(0);

  const handleApplyDiscount = (productId: string, pct: number) => {
    updateCartItemDiscount(productId, pct);
    setActiveDiscountItemId(null);
    setCustomDiscountVal(0);
  };

  const toggleDiscountEditor = (productId: string) => {
    setActiveDiscountItemId(prev => (prev === productId ? null : productId));
    setCustomDiscountVal(0);
  };

  return (
    <div className="h-full bg-white border-l border-slate-200 flex flex-col justify-between shadow-xs select-none">
      {/* Top Header: Customer Info & Clear Button */}
      <div className="p-3.5 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between gap-2">
        <div className="flex-1 min-w-0">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            Cliente Asignado
          </div>
          <div className="flex items-center gap-2 mt-0.5">
            <button
              onClick={onOpenCustomerSelect}
              className="flex items-center gap-1.5 text-xs font-medium text-slate-800 bg-white hover:bg-slate-100 px-2.5 py-1 rounded-md border border-slate-200 transition-colors truncate max-w-[180px]"
            >
              <UserPlus className="w-3.5 h-3.5 text-sky-600 shrink-0" />
              <span className="truncate">{selectedCustomer ? selectedCustomer.name : 'Público general'}</span>
            </button>
            {selectedCustomer && (
              <button
                onClick={() => setSelectedCustomer(null)}
                className="text-slate-400 hover:text-slate-600 p-1"
                title="Quitar cliente (público general)"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>

        {cart.length > 0 && (
          <button
            onClick={() => {
              if (window.confirm('¿Seguro que deseas vaciar el ticket actual?')) {
                clearCart();
              }
            }}
            className="flex items-center gap-1 px-2.5 py-1 text-xs text-rose-600 hover:text-rose-700 hover:bg-rose-50 rounded-md border border-rose-200 transition-colors"
            title="Vaciar ticket"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Vaciar</span>
          </button>
        )}
      </div>

      {/* Cart Items List */}
      <div className="flex-1 overflow-y-auto divide-y divide-slate-100 p-2">
        {cart.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center p-6 text-slate-400">
            <div className="w-16 h-16 rounded-full bg-slate-100 flex items-center justify-center mb-3">
              <ShoppingCart className="w-8 h-8 text-slate-300" />
            </div>
            <p className="font-medium text-slate-600 text-sm">El carrito está vacío</p>
            <p className="text-xs text-slate-400 mt-1 max-w-[200px]">
              Selecciona productos del catálogo o escanea un código para comenzar la venta.
            </p>
          </div>
        ) : (
          cart.map((item) => {
            const line = computeLine(item, storeProfile.defaultTaxRate);
            const lineBase = line.base;
            const lineFinal = line.net;
            const isEditingDiscount = activeDiscountItemId === item.product.id;
            const isAtStockLimit = item.quantity >= item.product.stock;

            return (
              <div
                key={item.product.id}
                className="py-2.5 px-2 hover:bg-sky-50/50 rounded-lg transition-colors group"
              >
                <div className="flex items-start justify-between gap-2">
                  {/* Name and SKU */}
                  <div className="flex-1 min-w-0">
                    <h4 className="text-xs font-semibold text-slate-900 leading-snug truncate">
                      {item.product.name}
                    </h4>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className="text-[10px] text-slate-400 font-mono">
                        {item.product.sku}
                      </span>
                      <span className="text-[10px] text-slate-500 tabular-nums">
                        {storeProfile.currencySymbol}{item.product.price.toFixed(2)} c/u
                      </span>
                      {item.discountPercentage > 0 && (
                        <span className="inline-flex items-center text-[10px] font-bold text-amber-700 bg-amber-50 px-1 rounded border border-amber-200">
                          -{item.discountPercentage}%
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Line Total */}
                  <div className="text-right shrink-0">
                    <div className="font-semibold text-sm text-slate-900 tabular-nums">
                      {storeProfile.currencySymbol}{lineFinal.toFixed(2)}
                    </div>
                    {item.discountPercentage > 0 && (
                      <div className="text-[10px] text-slate-400 line-through tabular-nums">
                        {storeProfile.currencySymbol}{lineBase.toFixed(2)}
                      </div>
                    )}
                  </div>
                </div>

                {/* Steppers & Discount Action */}
                <div className="flex items-center justify-between mt-2 pt-1.5 border-t border-slate-100/80">
                  <div className="flex items-center gap-1 bg-slate-100 rounded-md p-0.5 border border-slate-200">
                    <button
                      onClick={() => updateCartItemQty(item.product.id, item.quantity - 1)}
                      className="w-6 h-6 rounded flex items-center justify-center text-slate-600 hover:bg-white hover:text-slate-900 transition-colors"
                      title="Disminuir"
                    >
                      <Minus className="w-3 h-3" />
                    </button>
                    <span className="w-8 text-center text-xs font-semibold text-slate-800 tabular-nums">
                      {item.quantity}
                    </span>
                    <button
                      onClick={() => updateCartItemQty(item.product.id, item.quantity + 1)}
                      disabled={isAtStockLimit}
                      className="w-6 h-6 rounded flex items-center justify-center text-slate-600 hover:bg-white hover:text-slate-900 transition-colors disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent"
                      title={isAtStockLimit ? `Stock máximo disponible: ${item.product.stock}` : 'Aumentar'}
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => toggleDiscountEditor(item.product.id)}
                      className={`px-2 py-1 rounded text-[11px] font-medium flex items-center gap-1 border transition-colors ${
                        item.discountPercentage > 0
                          ? 'bg-amber-50 border-amber-200 text-amber-800'
                          : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <Tag className="w-3 h-3" />
                      {item.discountPercentage > 0 ? `${item.discountPercentage}%` : 'Desc.'}
                    </button>

                    <button
                      onClick={() => removeFromCart(item.product.id)}
                      className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded transition-colors"
                      title="Eliminar producto"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Inline Discount Selector */}
                {isEditingDiscount && (
                  <div className="mt-2 p-2 bg-slate-50 border border-slate-200 rounded-lg animate-in fade-in duration-150">
                    <div className="text-[10px] font-semibold text-slate-600 mb-1 flex items-center gap-1">
                      <Percent className="w-3 h-3 text-sky-600" />
                      Aplicar Descuento a Línea
                    </div>
                    <div className="flex items-center gap-1">
                      {[0, 5, 10, 15, 20].map((pct) => (
                        <button
                          key={pct}
                          onClick={() => handleApplyDiscount(item.product.id, pct)}
                          className={`flex-1 py-1 text-xs font-medium rounded border ${
                            item.discountPercentage === pct
                              ? 'bg-sky-600 text-white border-sky-600'
                              : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                          }`}
                        >
                          {pct}%
                        </button>
                      ))}
                    </div>
                    <div className="mt-1.5 flex items-center gap-1">
                      <input
                        type="number"
                        min="0"
                        max="100"
                        placeholder="Otro %"
                        value={customDiscountVal || ''}
                        onChange={(e) => setCustomDiscountVal(Number(e.target.value))}
                        className="w-20 px-2 py-0.5 text-xs border border-slate-200 rounded bg-white"
                      />
                      <button
                        onClick={() => handleApplyDiscount(item.product.id, customDiscountVal)}
                        className="px-2 py-0.5 text-xs bg-slate-800 text-white rounded font-medium"
                      >
                        Aplicar
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Cart Summary & Checkout Action */}
      <div className="p-4 bg-slate-50 border-t border-slate-200 space-y-3">
        {/* Subtotal, tax, discounts ledger */}
        <div className="space-y-1.5 text-xs">
          <div className="flex justify-between text-slate-600">
            <span>Subtotal ({cartTotals.itemCount} {cartTotals.itemCount === 1 ? 'artículo' : 'artículos'}):</span>
            <span className="font-semibold text-slate-800 tabular-nums">
              {storeProfile.currencySymbol}{cartTotals.subtotal.toFixed(2)}
            </span>
          </div>

          {cartTotals.discount > 0 && (
            <div className="flex justify-between text-amber-700">
              <span className="flex items-center gap-1">
                <Tag className="w-3 h-3" />
                Descuentos aplicados:
              </span>
              <span className="font-semibold tabular-nums">
                -{storeProfile.currencySymbol}{cartTotals.discount.toFixed(2)}
              </span>
            </div>
          )}

          <div className="flex justify-between text-slate-600">
            <span>Impuestos (IVA según artículo):</span>
            <span className="font-semibold text-slate-800 tabular-nums">
              {storeProfile.currencySymbol}{cartTotals.tax.toFixed(2)}
            </span>
          </div>

          <div className="pt-2 border-t border-slate-200 flex justify-between items-baseline">
            <span className="text-sm font-bold text-slate-900">Total a Cobrar:</span>
            <span className="text-2xl font-black text-[#1E293B] tabular-nums tracking-tight">
              {storeProfile.currencySymbol}{cartTotals.total.toFixed(2)}
            </span>
          </div>
        </div>

        {/* Big Checkout Trigger Button */}
        <button
          onClick={onOpenCheckout}
          disabled={cart.length === 0}
          className={`w-full py-3.5 px-4 rounded-xl font-bold text-sm text-white flex items-center justify-center gap-2 transition-all shadow-md ${
            cart.length === 0
              ? 'bg-slate-300 text-slate-500 cursor-not-allowed shadow-none'
              : 'bg-[#0284C7] hover:bg-[#0369A1] active:scale-[0.99] shadow-sky-500/20'
          }`}
        >
          <span>Cobrar {storeProfile.currencySymbol}{cartTotals.total.toFixed(2)}</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
