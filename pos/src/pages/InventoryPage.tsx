import React, { useState, useMemo } from 'react';
import { useStore } from '../context/StoreContext';
import { initials } from '../lib/format';
import { Product } from '../types';
import { ProductFormModal } from '../components/inventory/ProductFormModal';
import { StockAdjustModal } from '../components/inventory/StockAdjustModal';
import { downloadCsv } from '../lib/csv';
import { PERMISSION_DENIED_MESSAGE } from '../lib/permissions';
import {
  Boxes,
  Plus,
  Search,
  Download,
  Edit3,
  Trash2,
  ArrowUpDown,
  AlertCircle,
  MapPin,
  Barcode,
} from 'lucide-react';

export const InventoryPage: React.FC = () => {
  const { products, deleteProduct, storeProfile, can } = useStore();
  const canManage = can('manage_inventory');

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [stockStatusFilter, setStockStatusFilter] = useState<'all' | 'in' | 'low' | 'out'>('all');

  // Modals
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [adjustingProduct, setAdjustingProduct] = useState<Product | null>(null);

  // Sorting
  const [sortBy, setSortBy] = useState<'name' | 'stock' | 'price'>('name');
  const [sortAsc, setSortAsc] = useState(true);

  const categories = useMemo(() => {
    return ['all', ...Array.from(new Set(products.map(p => p.category)))];
  }, [products]);

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      if (categoryFilter !== 'all' && p.category !== categoryFilter) return false;
      if (stockStatusFilter === 'in' && (p.stock <= p.minStock || p.stock === 0)) return false;
      if (stockStatusFilter === 'low' && (p.stock > p.minStock || p.stock === 0)) return false;
      if (stockStatusFilter === 'out' && p.stock > 0) return false;

      if (search.trim()) {
        const q = search.toLowerCase().trim();
        return (
          p.name.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          p.barcode.toLowerCase().includes(q) ||
          p.location.toLowerCase().includes(q)
        );
      }
      return true;
    }).sort((a, b) => {
      let valA = a[sortBy];
      let valB = b[sortBy];
      if (typeof valA === 'string') {
        valA = (valA as string).toLowerCase();
        valB = (valB as string).toLowerCase();
      }
      if (valA < valB) return sortAsc ? -1 : 1;
      if (valA > valB) return sortAsc ? 1 : -1;
      return 0;
    });
  }, [products, categoryFilter, stockStatusFilter, search, sortBy, sortAsc]);

  const totalInventoryValue = useMemo(() => {
    return products.reduce((acc, p) => acc + p.stock * p.price, 0);
  }, [products]);

  const totalCostValue = useMemo(() => {
    return products.reduce((acc, p) => acc + p.stock * p.cost, 0);
  }, [products]);

  const toggleSort = (field: 'name' | 'stock' | 'price') => {
    if (sortBy === field) {
      setSortAsc(prev => !prev);
    } else {
      setSortBy(field);
      setSortAsc(true);
    }
  };

  const guard = (action: () => void) => {
    if (!canManage) {
      alert(PERMISSION_DENIED_MESSAGE.manage_inventory);
      return;
    }
    action();
  };

  const handleExportCSV = () => {
    const headers = ['ID', 'Nombre', 'SKU', 'Codigo_Barras', 'Categoria', 'Precio', 'Costo', 'Stock', 'Min_Stock', 'Ubicacion', 'IVA'];
    const rows = products.map(p => [
      p.id, p.name, p.sku, p.barcode, p.category, p.price, p.cost, p.stock, p.minStock, p.location, p.taxRate,
    ]);
    downloadCsv(`Inventario_${new Date().toISOString().slice(0, 10)}.csv`, [headers, ...rows]);
  };

  return (
    <div className="flex-1 flex flex-col h-full min-h-0 overflow-y-auto bg-[#F8FAFC] p-4 md:p-6 space-y-6">
      {/* Top Banner & KPI Cards */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl md:text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <Boxes className="w-6 h-6 text-[#0284C7]" />
            Control de Inventario & Almacén
          </h2>
          <p className="text-xs md:text-sm text-slate-500 mt-0.5">
            Monitoreo en tiempo real de existencias, ubicaciones y umbrales de reabastecimiento
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleExportCSV}
            className="px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold flex items-center gap-1.5 transition-colors shadow-2xs"
          >
            <Download className="w-4 h-4 text-slate-500" />
            <span>Exportar CSV</span>
          </button>
          <button
            onClick={() => guard(() => {
              setEditingProduct(null);
              setIsFormModalOpen(true);
            })}
            disabled={!canManage}
            title={canManage ? undefined : PERMISSION_DENIED_MESSAGE.manage_inventory}
            className="disabled:opacity-50 disabled:cursor-not-allowed px-4 py-2 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-bold flex items-center gap-1.5 transition-colors shadow-sm"
          >
            <Plus className="w-4 h-4" />
            <span>Nuevo Artículo</span>
          </button>
        </div>
      </div>

      {/* KPI Cards Row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
          <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
            Total de SKUs Activos
          </div>
          <div className="text-2xl font-extrabold text-slate-900 tabular-nums mt-1">
            {products.length}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            Catálogo completo
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
          <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
            Valor de Venta en Almacén
          </div>
          <div className="text-2xl font-extrabold text-blue-900 tabular-nums mt-1">
            {storeProfile.currencySymbol}{totalInventoryValue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            Valor comercial estimado
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
          <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
            Inversión en Costo
          </div>
          <div className="text-2xl font-extrabold text-slate-700 tabular-nums mt-1">
            {storeProfile.currencySymbol}{totalCostValue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
          <div className="text-[11px] text-emerald-600 font-medium mt-0.5">
            Margen bruto: {totalInventoryValue > 0 ? Math.round(((totalInventoryValue - totalCostValue) / totalInventoryValue) * 100) : 0}%
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
          <div className="text-[11px] font-semibold text-amber-700 uppercase tracking-wider flex items-center gap-1">
            <AlertCircle className="w-3.5 h-3.5 text-amber-600" />
            Alertas de Stock
          </div>
          <div className="text-2xl font-extrabold text-amber-900 tabular-nums mt-1">
            {products.filter(p => p.stock <= p.minStock).length}
          </div>
          <div className="text-[11px] text-rose-600 mt-0.5">
            {products.filter(p => p.stock === 0).length} agotados sin existencias
          </div>
        </div>
      </div>

      {/* Filtering Toolbar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs flex flex-col md:flex-row gap-3 items-center justify-between">
        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por SKU, nombre, código..."
            className="w-full pl-9 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500"
          />
        </div>

        {!canManage && (
          <div className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-2 py-1">
            Modo consulta: {PERMISSION_DENIED_MESSAGE.manage_inventory}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
          {/* Category Dropdown */}
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white text-slate-700"
          >
            {categories.map((c) => (
              <option key={c} value={c}>
                {c === 'all' ? 'Todas las categorías' : c}
              </option>
            ))}
          </select>

          {/* Stock Status Pills */}
          <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-lg border border-slate-200 text-xs">
            <button
              onClick={() => setStockStatusFilter('all')}
              className={`px-2 py-1 rounded font-medium ${stockStatusFilter === 'all' ? 'bg-white shadow-2xs text-slate-900' : 'text-slate-600'}`}
            >
              Todos
            </button>
            <button
              onClick={() => setStockStatusFilter('in')}
              className={`px-2 py-1 rounded font-medium ${stockStatusFilter === 'in' ? 'bg-emerald-100 text-emerald-900' : 'text-slate-600'}`}
            >
              Óptimo
            </button>
            <button
              onClick={() => setStockStatusFilter('low')}
              className={`px-2 py-1 rounded font-medium ${stockStatusFilter === 'low' ? 'bg-amber-100 text-amber-900' : 'text-slate-600'}`}
            >
              Bajo Stock
            </button>
            <button
              onClick={() => setStockStatusFilter('out')}
              className={`px-2 py-1 rounded font-medium ${stockStatusFilter === 'out' ? 'bg-rose-100 text-rose-900' : 'text-slate-600'}`}
            >
              Agotados
            </button>
          </div>
        </div>
      </div>

      {/* Main High-Density Data Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/80 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th
                  className="py-3 px-4 cursor-pointer hover:text-slate-900"
                  onClick={() => toggleSort('name')}
                >
                  <div className="flex items-center gap-1">
                    <span>Artículo</span>
                    <ArrowUpDown className="w-3 h-3" />
                  </div>
                </th>
                <th className="py-3 px-3">SKU & Barcode</th>
                <th className="py-3 px-3">Categoría</th>
                <th className="py-3 px-3">Ubicación</th>
                <th 
                  className="py-3 px-3 cursor-pointer hover:text-slate-900"
                  onClick={() => toggleSort('price')}
                >
                  <div className="flex items-center gap-1">
                    <span>Precio Venta</span>
                    <ArrowUpDown className="w-3 h-3" />
                  </div>
                </th>
                <th className="py-3 px-3">Costo</th>
                <th 
                  className="py-3 px-3 cursor-pointer hover:text-slate-900"
                  onClick={() => toggleSort('stock')}
                >
                  <div className="flex items-center gap-1">
                    <span>Stock Actual</span>
                    <ArrowUpDown className="w-3 h-3" />
                  </div>
                </th>
                <th className="py-3 px-3">Estado</th>
                <th className="py-3 px-4 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs text-slate-700">
              {filteredProducts.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-400">
                    No se encontraron artículos con los filtros aplicados.
                  </td>
                </tr>
              ) : (
                filteredProducts.map((p) => {
                  const isOutOfStock = p.stock <= 0;
                  const isLowStock = p.stock > 0 && p.stock <= p.minStock;

                  return (
                    <tr key={p.id} className="hover:bg-sky-50/40 transition-colors group">
                      {/* Product Thumbnail & Name */}
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-lg bg-slate-100 border border-slate-200 shrink-0 flex items-center justify-center text-xs font-bold text-slate-500" aria-hidden="true">
                            {initials(p.name)}
                          </div>
                          <div className="min-w-0">
                            <div className="font-semibold text-slate-900 truncate max-w-[220px]">
                              {p.name}
                            </div>
                            <div className="text-[10px] text-slate-400">
                              Unidad: {p.unit}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* SKU & Barcode */}
                      <td className="py-3 px-3 font-mono">
                        <div className="font-medium text-slate-800 text-[11px]">{p.sku}</div>
                        <div className="text-[10px] text-slate-400 flex items-center gap-1">
                          <Barcode className="w-3 h-3" />
                          {p.barcode}
                        </div>
                      </td>

                      {/* Category */}
                      <td className="py-3 px-3">
                        <span className="inline-block px-2 py-0.5 rounded text-[11px] bg-slate-100 text-slate-700 font-medium">
                          {p.category}
                        </span>
                      </td>

                      {/* Location */}
                      <td className="py-3 px-3 text-slate-600 text-[11px]">
                        <div className="flex items-center gap-1">
                          <MapPin className="w-3 h-3 text-slate-400" />
                          <span>{p.location}</span>
                        </div>
                      </td>

                      {/* Price */}
                      <td className="py-3 px-3 font-semibold text-slate-900 tabular-nums">
                        {storeProfile.currencySymbol}{p.price.toFixed(2)}
                      </td>

                      {/* Cost */}
                      <td className="py-3 px-3 text-slate-500 tabular-nums">
                        {storeProfile.currencySymbol}{p.cost.toFixed(2)}
                      </td>

                      {/* Stock Stepper */}
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-slate-900 tabular-nums text-sm">
                            {p.stock}
                          </span>
                          <button
                            onClick={() => guard(() => setAdjustingProduct(p))}
                            disabled={!canManage}
                            className="px-1.5 py-0.5 rounded bg-slate-100 hover:bg-sky-100 text-sky-800 text-[10px] font-bold border border-slate-200"
                            title="Ajuste rápido de existencias"
                          >
                            +/-
                          </button>
                        </div>
                      </td>

                      {/* Status Badges */}
                      <td className="py-3 px-3">
                        {isOutOfStock ? (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-red-50 text-red-800 border border-red-200">
                            Agotado (0)
                          </span>
                        ) : isLowStock ? (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                            Bajo Stock ({p.stock}/{p.minStock})
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium bg-emerald-50 text-emerald-800 border border-emerald-200">
                            Óptimo
                          </span>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            onClick={() => guard(() => {
                              setEditingProduct(p);
                              setIsFormModalOpen(true);
                            })}
                            disabled={!canManage}
                            className="p-1.5 text-slate-500 hover:text-sky-600 hover:bg-sky-50 rounded-lg transition-colors"
                            title="Editar artículo"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => guard(() => {
                              if (window.confirm(`¿Seguro que deseas eliminar "${p.name}"? Esta acción no se puede deshacer.`)) {
                                deleteProduct(p.id);
                              }
                            })}
                            disabled={!canManage}
                            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                            title="Eliminar producto"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Form Modal (Add / Edit) */}
      <ProductFormModal
        isOpen={isFormModalOpen}
        onClose={() => {
          setIsFormModalOpen(false);
          setEditingProduct(null);
        }}
        productToEdit={editingProduct}
      />

      {/* Stock Adjustment Modal */}
      <StockAdjustModal
        product={adjustingProduct}
        isOpen={adjustingProduct !== null}
        onClose={() => setAdjustingProduct(null)}
      />
    </div>
  );
};
