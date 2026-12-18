import React, { useState, useEffect } from 'react';
import { Product } from '../../types';
import { useStore } from '../../context/StoreContext';
import {
  X,
  Save,
} from 'lucide-react';

interface ProductFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  productToEdit?: Product | null;
}


export const ProductFormModal: React.FC<ProductFormModalProps> = ({ isOpen, onClose, productToEdit }) => {
  const { addProduct, updateProduct, storeProfile, products } = useStore();
  const [formError, setFormError] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [sku, setSku] = useState('');
  const [barcode, setBarcode] = useState('');
  const [category, setCategory] = useState('');
  const [price, setPrice] = useState<number>(0);
  const [cost, setCost] = useState<number>(0);
  const [stock, setStock] = useState<number>(0);
  const [minStock, setMinStock] = useState<number>(0);
  const [unit, setUnit] = useState('pz');
  const [location, setLocation] = useState('');
  const [taxRate, setTaxRate] = useState<number>(0);
  const [description, setDescription] = useState('');

  useEffect(() => {
    setFormError(null);
    if (productToEdit) {
      setName(productToEdit.name);
      setSku(productToEdit.sku);
      setBarcode(productToEdit.barcode);
      setCategory(productToEdit.category);
      setPrice(productToEdit.price);
      setCost(productToEdit.cost);
      setStock(productToEdit.stock);
      setMinStock(productToEdit.minStock);
      setUnit(productToEdit.unit);
      setLocation(productToEdit.location);
      setTaxRate(Number.isFinite(productToEdit.taxRate) ? productToEdit.taxRate : storeProfile.defaultTaxRate);
      setDescription(productToEdit.description || '');
    } else {
      // SKU sugerido; el código de barras se escanea o se deja vacío.
      setName('');
      setSku(`ART-${Date.now().toString(36).slice(-5).toUpperCase()}`);
      setBarcode('');
      setCategory('');
      setPrice(0);
      setCost(0);
      setStock(0);
      setMinStock(0);
      setUnit('pz');
      setLocation('');
      setTaxRate(storeProfile.defaultTaxRate);
      setDescription('');
    }
  }, [productToEdit, isOpen, storeProfile.defaultTaxRate]);

  if (!isOpen) return null;

  const categoryOptions = Array.from(new Set(products.map(p => p.category).filter(Boolean))).sort();
  const taxOptions = Array.from(new Set([0, storeProfile.defaultTaxRate, taxRate])).map(value => ({
    value,
    label: value === 0 ? 'Exento (0%)' : `${Math.round(value * 10000) / 100}%`,
  }));

  const validate = (): string | null => {
    const cleanSku = sku.trim().toUpperCase();
    const cleanBarcode = barcode.trim();
    if (!name.trim()) return 'El nombre es obligatorio.';
    if (!cleanSku) return 'El SKU es obligatorio.';
    if (!category.trim()) return 'La categoría es obligatoria.';
    if (!Number.isFinite(price) || price <= 0) return 'El precio de venta debe ser mayor a 0.';
    if (!Number.isFinite(cost) || cost < 0) return 'El costo no puede ser negativo.';
    if (!Number.isInteger(stock) || stock < 0) return 'El stock debe ser un número entero mayor o igual a 0.';
    if (!Number.isInteger(minStock) || minStock < 0) return 'El stock mínimo debe ser un número entero mayor o igual a 0.';
    const others = products.filter(p => p.id !== productToEdit?.id);
    const skuOwner = others.find(p => p.sku.toUpperCase() === cleanSku);
    if (skuOwner) return `El SKU ${cleanSku} ya lo usa "${skuOwner.name}".`;
    const barcodeOwner = cleanBarcode ? others.find(p => p.barcode === cleanBarcode) : undefined;
    if (barcodeOwner) return `El código de barras ${cleanBarcode} ya lo usa "${barcodeOwner.name}".`;
    return null;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    const error = validate();
    if (error) {
      setFormError(error);
      return;
    }

    const data = {
      name: name.trim(),
      sku: sku.trim().toUpperCase(),
      barcode: barcode.trim(),
      category: category.trim(),
      price,
      cost,
      stock,
      minStock,
      unit,
      location: location.trim(),
      taxRate,
      description: description.trim(),
    };

    const saved = productToEdit ? updateProduct(productToEdit.id, data) : addProduct(data);
    if (!saved) {
      setFormError('No tienes permiso para modificar el inventario.');
      return;
    }

    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/60 select-none">
      <div className="bg-white rounded-t-2xl sm:rounded-2xl shadow-2xl max-w-2xl w-full max-h-[92dvh] overflow-y-auto border border-slate-200 flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div>
            <h3 className="font-bold text-slate-900 text-base">
              {productToEdit ? 'Editar Producto del Catálogo' : 'Nuevo Producto para Inventario'}
            </h3>
            <p className="text-xs text-slate-500">
              Registra los parámetros fiscales, existencias y precio de venta
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Form Body */}
        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-4 flex-1">
          {/* Main Info */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2">
              <label className="text-xs font-semibold text-slate-700 block mb-1">
                Nombre del Producto *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ej. Café Espresso Artesanal 1kg"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">
                Código SKU *
              </label>
              <input
                type="text"
                required
                value={sku}
                onChange={(e) => setSku(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500 uppercase"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">
                Código de barras (opcional)
              </label>
              <input
                type="text"
                inputMode="numeric"
                value={barcode}
                onChange={(e) => setBarcode(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">
                Categoría *
              </label>
              <input
                type="text"
                list="product-categories"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="Ej. Abarrotes"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500 bg-white"
              />
              <datalist id="product-categories">
                {categoryOptions.map(c => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">
                Impuesto (IVA)
              </label>
              <select
                value={taxRate}
                onChange={(e) => setTaxRate(Number(e.target.value))}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500 bg-white"
              >
                {taxOptions.map(o => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">
                Ubicación en Tienda
              </label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Ej. Pasillo 3 / Estante A"
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>
          </div>

          {/* Pricing & Stock Row */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 bg-slate-50 p-4 rounded-xl border border-slate-200">
            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">
                Precio Venta ({storeProfile.currencySymbol}) *
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                value={price}
                onChange={(e) => setPrice(Number(e.target.value))}
                className="w-full px-3 py-1.5 text-sm font-bold border border-slate-300 rounded-lg bg-white tabular-nums"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">
                Costo Compra ({storeProfile.currencySymbol})
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={cost}
                onChange={(e) => setCost(Number(e.target.value))}
                className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-lg bg-white tabular-nums"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">
                {productToEdit ? 'Stock Actual *' : 'Stock Inicial *'}
              </label>
              <input
                type="number"
                min="0"
                step="1"
                required
                value={stock}
                onChange={(e) => setStock(Number(e.target.value))}
                className="w-full px-3 py-1.5 text-sm font-semibold border border-slate-300 rounded-lg bg-white tabular-nums"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">
                Alerta Stock Mínimo
              </label>
              <input
                type="number"
                min="0"
                step="1"
                value={minStock}
                onChange={(e) => setMinStock(Number(e.target.value))}
                className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-lg bg-white tabular-nums"
              />
            </div>
          </div>

          {/* Description */}
          <div>
            <label className="text-xs font-semibold text-slate-700 block mb-1">
              Descripción o Características
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Notas sobre el producto, empaque o garantía..."
              className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
            />
          </div>

          {formError && (
            <div className="p-3 bg-red-50 text-red-700 rounded-lg text-xs font-medium border border-red-200">
              {formError}
            </div>
          )}

          {/* Footer Save Button */}
          <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border border-slate-300 text-slate-700 rounded-xl text-xs font-semibold hover:bg-slate-100"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-5 py-2 bg-[#0284C7] hover:bg-[#0369A1] text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-sm"
            >
              <Save className="w-4 h-4" />
              <span>{productToEdit ? 'Guardar Cambios' : 'Registrar Producto'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
