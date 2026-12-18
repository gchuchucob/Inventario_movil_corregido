import React, { useState, useMemo, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useStore } from '../context/StoreContext';
import { ProductCard } from '../components/pos/ProductCard';
import { CartPanel } from '../components/pos/CartPanel';
import { CheckoutModal } from '../components/pos/CheckoutModal';
import { ReceiptModal } from '../components/pos/ReceiptModal';
import { CustomerSelectModal } from '../components/pos/CustomerSelectModal';
import { Transaction } from '../types';
import { 
  Search, 
  ScanBarcode,
  Filter,
  X,
  ShoppingCart,
  ChevronDown,
} from 'lucide-react';

interface PosPageProps {
  onOpenBarcodeModal: () => void;
}

export const PosPage: React.FC<PosPageProps> = ({ onOpenBarcodeModal }) => {
  const { products, cartTotals, storeProfile } = useStore();
  const [isCartSheetOpen, setIsCartSheetOpen] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [stockFilter, setStockFilter] = useState<'all' | 'in_stock' | 'low_stock'>('all');

  // Modal States
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [isCustomerSelectOpen, setIsCustomerSelectOpen] = useState(false);
  const [completedTx, setCompletedTx] = useState<Transaction | null>(null);
  const [isReceiptOpen, setIsReceiptOpen] = useState(false);

  const isAnyModalOpen = isCartSheetOpen || isCheckoutOpen || isCustomerSelectOpen || isReceiptOpen;

  // ESC clears the catalog search (F2 is handled globally in App).
  useEffect(() => {
    if (isAnyModalOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSearchQuery('');
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isAnyModalOpen]);

  // Extract distinct categories
  const categories = useMemo(() => {
    const list = Array.from(new Set(products.map(p => p.category)));
    return ['all', ...list];
  }, [products]);

  // Filtered Products
  const filteredProducts = useMemo(() => {
    return products.filter((prod) => {
      // Category filter
      if (selectedCategory !== 'all' && prod.category !== selectedCategory) {
        return false;
      }
      // Stock filter
      if (stockFilter === 'in_stock' && prod.stock <= 0) return false;
      if (stockFilter === 'low_stock' && (prod.stock > prod.minStock || prod.stock <= 0)) return false;

      // Search query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchesName = prod.name.toLowerCase().includes(q);
        const matchesSku = prod.sku.toLowerCase().includes(q);
        const matchesBarcode = prod.barcode.toLowerCase().includes(q);
        return matchesName || matchesSku || matchesBarcode;
      }

      return true;
    });
  }, [products, selectedCategory, stockFilter, searchQuery]);

  const handleSaleCompleted = (tx: Transaction) => {
    setIsCheckoutOpen(false);
    setIsCartSheetOpen(false);
    setCompletedTx(tx);
    setIsReceiptOpen(true);
  };

  return (
    <div className="flex-1 flex flex-col lg:flex-row h-full min-h-0 overflow-hidden bg-[#F8FAFC]">
      {/* LEFT 60%: Product Catalog Grid & Filtering */}
      <div className="flex-1 min-h-0 lg:w-[60%] flex flex-col overflow-hidden lg:border-r border-slate-200">
        {/* Top Control Bar: Search & Filters */}
        <div className="p-3 sm:p-4 bg-white border-b border-slate-200 space-y-3 shrink-0">
          <div className="flex items-center gap-3">
            {/* Search Input */}
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar producto o código"
                className="w-full pl-10 pr-9 py-2.5 text-base sm:text-sm border border-slate-300 rounded-xl bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-500 transition-all font-medium"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Barcode Quick Trigger */}
            <button
              onClick={onOpenBarcodeModal}
              className="px-3.5 py-2 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-200 font-semibold text-xs flex items-center gap-1.5 transition-colors shrink-0"
              title="Escanear Barcode (F2)"
            >
              <ScanBarcode className="w-4 h-4 text-sky-600" />
              <span className="hidden sm:inline">Escanear</span>
            </button>
          </div>

          {/* Categories Pill Scroller */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
            {categories.map((cat) => {
              const isSelected = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all border ${
                    isSelected
                      ? 'bg-blue-900 text-white border-blue-900 shadow-xs'
                      : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  {cat === 'all' ? 'Todos' : cat}
                </button>
              );
            })}
          </div>

          {/* Low Stock Indicator Filter */}
          <div className="flex items-center justify-between text-xs text-slate-500 pt-1">
            <span className="font-medium text-slate-600">
              Mostrando <strong className="text-slate-900">{filteredProducts.length}</strong> artículos
            </span>

            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setStockFilter(stockFilter === 'in_stock' ? 'all' : 'in_stock')}
                className={`px-2 py-0.5 rounded-md text-[11px] font-medium border transition-colors ${
                  stockFilter === 'in_stock'
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                    : 'text-slate-500 border-transparent hover:border-slate-200'
                }`}
              >
                Solo Disponibles
              </button>
              <button
                onClick={() => setStockFilter(stockFilter === 'low_stock' ? 'all' : 'low_stock')}
                className={`px-2 py-0.5 rounded-md text-[11px] font-medium border transition-colors ${
                  stockFilter === 'low_stock'
                    ? 'bg-amber-50 text-amber-800 border-amber-300'
                    : 'text-slate-500 border-transparent hover:border-slate-200'
                }`}
              >
                Bajo Stock
              </button>
            </div>
          </div>
        </div>

        {/* Catalog Grid View */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-4">
          {products.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center p-8">
              <p className="font-semibold text-slate-700 text-sm">Aún no hay productos</p>
              <p className="text-xs text-slate-500 mt-1 max-w-xs">
                Agrega tus productos en Inventario para empezar a vender.
              </p>
              <Link
                to="/inventory"
                className="mt-3 px-4 py-2 bg-blue-900 text-white rounded-lg text-sm font-semibold"
              >
                Ir a Inventario
              </Link>
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center p-8 text-slate-400">
              <div className="w-16 h-16 rounded-full bg-slate-100 flex items-center justify-center mb-3">
                <Filter className="w-8 h-8 text-slate-300" />
              </div>
              <p className="font-semibold text-slate-700 text-sm">No se encontraron productos</p>
              <p className="text-xs text-slate-400 mt-1 max-w-xs">
                Intenta con otro término de búsqueda o cambia el filtro de categoría.
              </p>
              <button
                onClick={() => {
                  setSearchQuery('');
                  setSelectedCategory('all');
                  setStockFilter('all');
                }}
                className="mt-3 px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Restablecer filtros
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-2.5 sm:gap-3.5">
              {filteredProducts.map((prod) => (
                <ProductCard key={prod.id} product={prod} />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Ticket fijo a la derecha en pantallas grandes */}
      <div className="hidden lg:flex lg:w-[40%] h-full shrink-0 flex-col">
        <CartPanel
          onOpenCheckout={() => setIsCheckoutOpen(true)}
          onOpenCustomerSelect={() => setIsCustomerSelectOpen(true)}
        />
      </div>

      {/* En el celular: barra con el total que abre el ticket */}
      {cartTotals.itemCount > 0 && (
        <button
          type="button"
          onClick={() => setIsCartSheetOpen(true)}
          className="lg:hidden shrink-0 m-3 mt-0 px-4 py-3 rounded-xl bg-blue-900 text-white flex items-center justify-between font-semibold shadow-lg"
        >
          <span className="flex items-center gap-2 text-sm">
            <ShoppingCart className="w-5 h-5" />
            Ver ticket ({cartTotals.itemCount})
          </span>
          <span className="tabular-nums">
            {storeProfile.currencySymbol}{cartTotals.total.toFixed(2)}
          </span>
        </button>
      )}

      {isCartSheetOpen && (
        <div className="lg:hidden fixed inset-0 z-40 bg-white flex flex-col" role="dialog" aria-label="Ticket de venta">
          <div className="flex items-center justify-between px-4 h-14 border-b border-slate-200 shrink-0">
            <span className="font-semibold text-slate-900">Ticket de venta</span>
            <button
              type="button"
              onClick={() => setIsCartSheetOpen(false)}
              className="flex items-center gap-1 text-sm text-slate-600 p-2"
            >
              Seguir vendiendo
              <ChevronDown className="w-4 h-4" />
            </button>
          </div>
          <div className="flex-1 min-h-0 flex flex-col">
            <CartPanel
              onOpenCheckout={() => setIsCheckoutOpen(true)}
              onOpenCustomerSelect={() => setIsCustomerSelectOpen(true)}
            />
          </div>
        </div>
      )}

      {/* Checkout Modal */}
      <CheckoutModal
        isOpen={isCheckoutOpen}
        onClose={() => setIsCheckoutOpen(false)}
        onCompleteSale={handleSaleCompleted}
      />

      {/* Receipt Modal */}
      <ReceiptModal
        transaction={completedTx}
        isOpen={isReceiptOpen}
        onClose={() => {
          setIsReceiptOpen(false);
          setCompletedTx(null);
        }}
      />

      {/* Customer Select Modal */}
      <CustomerSelectModal
        isOpen={isCustomerSelectOpen}
        onClose={() => setIsCustomerSelectOpen(false)}
      />
    </div>
  );
};
