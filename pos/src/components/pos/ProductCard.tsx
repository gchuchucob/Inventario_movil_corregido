import React from 'react';
import { Product } from '../../types';
import { useStore } from '../../context/StoreContext';
import { initials } from '../../lib/format';
import { Plus, AlertCircle, Check } from 'lucide-react';

interface ProductCardProps {
  product: Product;
}

export const ProductCard: React.FC<ProductCardProps> = ({ product }) => {
  const { addToCart, storeProfile, cart } = useStore();

  const cartItem = cart.find(ci => ci.product.id === product.id);
  const isOutOfStock = product.stock <= 0;
  const isLowStock = product.stock > 0 && product.stock <= product.minStock;
  const isAtStockLimit = !isOutOfStock && (cartItem?.quantity ?? 0) >= product.stock;
  const isDisabled = isOutOfStock || isAtStockLimit;

  return (
    <div
      onClick={() => {
        if (!isDisabled) {
          addToCart(product);
        }
      }}
      title={isAtStockLimit ? `Ya tienes en el ticket todo el stock disponible (${product.stock})` : undefined}
      className={`group relative bg-white border rounded-xl overflow-hidden transition-all duration-200 select-none flex flex-col justify-between ${
        isDisabled
          ? 'opacity-60 border-slate-200 cursor-not-allowed bg-slate-50/50'
          : 'border-slate-200 hover:border-sky-400 hover:shadow-md cursor-pointer active:scale-[0.99]'
      }`}
    >
      {/* Product Image Area */}
      <div className="relative h-20 sm:h-24 w-full bg-slate-100 overflow-hidden">
        <div className="w-full h-full flex items-center justify-center bg-linear-to-br from-slate-100 to-slate-200">
          <span className="text-2xl font-bold text-slate-400 tracking-wide" aria-hidden="true">
            {initials(product.name)}
          </span>
        </div>

        {/* Stock Badge Pill */}
        <div className="absolute top-2 left-2">
          {isOutOfStock ? (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-red-50 text-red-800 border border-red-200 shadow-2xs">
              <AlertCircle className="w-3 h-3 text-red-600" />
              Agotado
            </span>
          ) : isLowStock ? (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200 shadow-2xs">
              Bajo Stock ({product.stock})
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-50 text-emerald-800 border border-emerald-200/80 shadow-2xs">
              Stock: {product.stock}
            </span>
          )}
        </div>

        {/* In-Cart Counter Pill */}
        {cartItem && (
          <div className="absolute bottom-2 right-2 bg-blue-900 text-white font-bold text-xs px-2 py-0.5 rounded-full shadow-md flex items-center gap-1">
            <Check className="w-3 h-3 text-sky-400" />
            {cartItem.quantity} en carrito
          </div>
        )}
      </div>

      {/* Content Area */}
      <div className="p-3 flex-1 flex flex-col justify-between gap-2">
        <div>
          <div className="flex items-center justify-between gap-1 text-[11px] text-slate-500 mb-1">
            <span className="uppercase font-medium tracking-wide truncate">
              {product.category}
            </span>
            <span className="font-mono text-slate-400 text-[10px]">
              {product.sku}
            </span>
          </div>

          <h3 className="font-semibold text-slate-900 text-sm leading-snug line-clamp-2">
            {product.name}
          </h3>
        </div>

        {/* Price & Action */}
        <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
          <div>
            <span className="text-xs text-slate-400 mr-0.5">{storeProfile.currencySymbol}</span>
            <span className="font-bold text-base text-slate-900 tabular-nums">
              {product.price.toFixed(2)}
            </span>
          </div>

          <button
            type="button"
            disabled={isDisabled}
            className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${
              isDisabled
                ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                : 'bg-sky-50 text-sky-700 hover:bg-[#0284C7] hover:text-white'
            }`}
            title="Agregar al carrito"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
