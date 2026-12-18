import React, { useState, useEffect } from 'react';
import { Product } from '../../types';
import { useStore } from '../../context/StoreContext';
import { X, ArrowUpCircle, ArrowDownCircle, Check } from 'lucide-react';

interface StockAdjustModalProps {
  product: Product | null;
  isOpen: boolean;
  onClose: () => void;
}

export const StockAdjustModal: React.FC<StockAdjustModalProps> = ({ product, isOpen, onClose }) => {
  const { adjustStock } = useStore();

  // Kept as text so the field can be cleared and retyped (a numeric state
  // snapped an empty field back to 1, so typing "20" produced "120").
  const [deltaText, setDeltaText] = useState<string>('5');
  const [direction, setDirection] = useState<'add' | 'remove'>('add');
  const [reason, setReason] = useState<string>('Reabastecimiento de Proveedor');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Fresh form for every product that is opened.
  useEffect(() => {
    if (!isOpen) return;
    setDeltaText('5');
    setDirection('add');
    setReason('Reabastecimiento de Proveedor');
    setErrorMsg(null);
  }, [isOpen, product?.id]);

  if (!isOpen || !product) return null;

  const delta = Number(deltaText);
  const isValidDelta = Number.isInteger(delta) && delta > 0;
  const exceedsStock = direction === 'remove' && isValidDelta && delta > product.stock;

  const handleAdjust = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidDelta) {
      setErrorMsg('Ingresa una cantidad entera mayor a 0.');
      return;
    }
    if (exceedsStock) {
      setErrorMsg(`No puedes retirar ${delta}: solo hay ${product.stock} ${product.unit} en existencia.`);
      return;
    }
    const finalDelta = direction === 'add' ? delta : -delta;
    if (!adjustStock(product.id, finalDelta, reason)) {
      setErrorMsg('No tienes permiso para ajustar el inventario.');
      return;
    }
    onClose();
  };

  const calculatedNewStock = isValidDelta
    ? Math.max(0, product.stock + (direction === 'add' ? delta : -delta))
    : product.stock;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/60 select-none">
      <div className="bg-white rounded-t-2xl sm:rounded-2xl shadow-2xl max-w-sm w-full max-h-[92dvh] overflow-y-auto border border-slate-200">
        <div className="p-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div>
            <h3 className="font-bold text-slate-900 text-sm">Ajuste Rápido de Stock</h3>
            <p className="text-xs text-slate-500 font-mono">{product.sku} • {product.name.slice(0, 24)}</p>
          </div>
          <button onClick={onClose} className="p-1 text-slate-400 hover:text-slate-700 rounded-md">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleAdjust} className="p-5 space-y-4">
          {/* Add or Remove Switch */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setDirection('add')}
              className={`py-2 px-3 rounded-xl border flex items-center justify-center gap-1.5 text-xs font-bold transition-all ${
                direction === 'add'
                  ? 'bg-emerald-50 border-emerald-400 text-emerald-800 ring-2 ring-emerald-300/40'
                  : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              <ArrowUpCircle className="w-4 h-4 text-emerald-600" />
              <span>Entrada (+)</span>
            </button>
            <button
              type="button"
              onClick={() => setDirection('remove')}
              className={`py-2 px-3 rounded-xl border flex items-center justify-center gap-1.5 text-xs font-bold transition-all ${
                direction === 'remove'
                  ? 'bg-rose-50 border-rose-400 text-rose-800 ring-2 ring-rose-300/40'
                  : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              <ArrowDownCircle className="w-4 h-4 text-rose-600" />
              <span>Salida (-)</span>
            </button>
          </div>

          {/* Quantity Input */}
          <div>
            <label className="text-xs font-semibold text-slate-700 block mb-1">
              Cantidad a {direction === 'add' ? 'Ingresar' : 'Retirar'}
            </label>
            <input
              type="number"
              min="1"
              step="1"
              max={direction === 'remove' ? product.stock : undefined}
              required
              value={deltaText}
              onChange={(e) => {
                setDeltaText(e.target.value);
                setErrorMsg(null);
              }}
              className="w-full px-3 py-2 text-base font-bold border border-slate-300 rounded-lg text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>

          {/* Reason Selection */}
          <div>
            <label className="text-xs font-semibold text-slate-700 block mb-1">
              Motivo del Movimiento
            </label>
            <select
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
            >
              <option value="Reabastecimiento de Proveedor">Reabastecimiento de Proveedor</option>
              <option value="Devolución de Cliente">Devolución de Cliente</option>
              <option value="Merma o Caducidad">Merma o Caducidad</option>
              <option value="Ajuste por Auditoría Física">Ajuste por Auditoría Física</option>
              <option value="Uso Interno / Muestra">Uso Interno / Muestra</option>
            </select>
          </div>

          {/* Projected Stock Preview */}
          <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex justify-between items-center text-xs">
            <span className="text-slate-600">Stock Actual: <strong className="text-slate-900">{product.stock}</strong></span>
            <span className="text-sky-700 font-bold">Nuevo Stock: {calculatedNewStock} {product.unit}</span>
          </div>

          {errorMsg && (
            <div className="p-2 bg-red-50 text-red-700 rounded-lg text-xs font-medium border border-red-200">
              {errorMsg}
            </div>
          )}

          <div className="pt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 text-xs border border-slate-300 text-slate-600 rounded-lg hover:bg-slate-100"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={!isValidDelta || exceedsStock}
              className="disabled:opacity-50 disabled:cursor-not-allowed px-4 py-1.5 text-xs bg-[#0284C7] hover:bg-[#0369A1] text-white font-bold rounded-lg flex items-center gap-1.5 shadow-sm"
            >
              <Check className="w-4 h-4" />
              <span>Confirmar Ajuste</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
