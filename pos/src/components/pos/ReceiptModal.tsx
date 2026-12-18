import React from 'react';
import { Transaction } from '../../types';
import { useStore } from '../../context/StoreContext';
import { computeLine } from '../../lib/cartMath';
import { X, Printer, Check, Copy } from 'lucide-react';

const PAYMENT_LABELS: Record<string, string> = {
  cash: 'Efectivo',
  card: 'Tarjeta',
  qr: 'QR Digital',
  transfer: 'Transferencia',
};

interface ReceiptModalProps {
  transaction: Transaction | null;
  isOpen: boolean;
  onClose: () => void;
}

export const ReceiptModal: React.FC<ReceiptModalProps> = ({ transaction, isOpen, onClose }) => {
  const { storeProfile } = useStore();

  if (!isOpen || !transaction) return null;

  const handlePrint = () => {
    window.print();
  };

  const lineTotal = (item: Transaction['items'][number]) => computeLine(item, storeProfile.defaultTaxRate).net;

  const handleCopyText = async () => {
    const text = `
========================================
${[
  storeProfile.storeName,
  storeProfile.address,
  storeProfile.taxNumber && `ID fiscal: ${storeProfile.taxNumber}`,
  storeProfile.phone && `Tel: ${storeProfile.phone}`,
].filter(Boolean).map(line => `       ${line}`).join('\n')}
========================================
TICKET: ${transaction.orderNumber}
FECHA: ${new Date(transaction.timestamp).toLocaleString()}
CAJERO: ${transaction.cashierName}
CLIENTE: ${transaction.customerName || 'Público general'}
----------------------------------------
${transaction.items.map(i => `${i.quantity}x ${i.product.name.slice(0, 20)}${i.discountPercentage > 0 ? ` (-${i.discountPercentage}%)` : ''} - ${storeProfile.currencySymbol}${lineTotal(i).toFixed(2)}`).join('\n')}
----------------------------------------
SUBTOTAL: ${storeProfile.currencySymbol}${transaction.subtotal.toFixed(2)}
DESCUENTOS: -${storeProfile.currencySymbol}${transaction.discount.toFixed(2)}
IMPUESTOS: ${storeProfile.currencySymbol}${transaction.tax.toFixed(2)}
TOTAL: ${storeProfile.currencySymbol}${transaction.total.toFixed(2)}
MÉTODO: ${(PAYMENT_LABELS[transaction.paymentMethod] ?? transaction.paymentMethod).toUpperCase()}
RECIBIDO: ${storeProfile.currencySymbol}${(transaction.amountTendered ?? transaction.total).toFixed(2)}
CAMBIO: ${storeProfile.currencySymbol}${(transaction.change ?? 0).toFixed(2)}${transaction.notes ? `\nNOTA: ${transaction.notes}` : ''}
========================================
${storeProfile.receiptFooter}
========================================
    `.trim();

    try {
      await navigator.clipboard.writeText(text);
      alert('Ticket copiado al portapapeles');
    } catch {
      alert('No se pudo copiar el ticket. Revisa los permisos del portapapeles del navegador.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/50 select-none">
      <div className="bg-white rounded-t-2xl sm:rounded-2xl shadow-2xl max-w-sm w-full max-h-[92dvh] overflow-y-auto border border-slate-200 flex flex-col">
        {/* Modal Top Bar */}
        <div className="p-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div className={`flex items-center gap-2 font-semibold text-sm ${transaction.status === 'voided' ? 'text-rose-600' : 'text-emerald-600'}`}>
            <Check className="w-4 h-4" />
            <span>{transaction.status === 'voided' ? 'Ticket de Venta Anulada' : `Ticket ${transaction.orderNumber}`}</span>
          </div>
          <button
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-700 rounded-md"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Thermal Receipt Visual Paper */}
        <div className="flex-1 overflow-y-auto p-6 bg-slate-100 flex justify-center">
          <div className="receipt-print-area w-full bg-white p-5 shadow-sm border border-slate-200 text-slate-800 font-mono text-xs rounded-xs">
            {/* Header */}
            <div className="text-center pb-4 border-b border-dashed border-slate-300">
              <div className="font-bold text-sm uppercase text-slate-900 font-sans tracking-wide">
                {storeProfile.storeName}
              </div>
              {storeProfile.legalName && <div className="text-[11px] text-slate-500 mt-0.5">{storeProfile.legalName}</div>}
              {storeProfile.address && <div className="text-[10px] text-slate-500">{storeProfile.address}</div>}
              {storeProfile.taxNumber && <div className="text-[10px] text-slate-500">ID fiscal: {storeProfile.taxNumber}</div>}
              {storeProfile.phone && <div className="text-[10px] text-slate-500">Tel: {storeProfile.phone}</div>}
            </div>

            {/* Ticket Info */}
            <div className="py-3 border-b border-dashed border-slate-300 text-[11px] space-y-0.5">
              <div className="flex justify-between">
                <span>Ticket:</span>
                <span className="font-bold">{transaction.orderNumber}</span>
              </div>
              <div className="flex justify-between">
                <span>Fecha:</span>
                <span>{new Date(transaction.timestamp).toLocaleDateString()} {new Date(transaction.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
              </div>
              <div className="flex justify-between">
                <span>Cajero:</span>
                <span>{transaction.cashierName}</span>
              </div>
              <div className="flex justify-between">
                <span>Cliente:</span>
                <span>{transaction.customerName || 'Público general'}</span>
              </div>
            </div>

            {/* Line Items */}
            <div className="py-3 border-b border-dashed border-slate-300 space-y-2">
              <div className="text-[10px] uppercase font-bold text-slate-400 flex justify-between">
                <span>Cant • Descripción</span>
                <span>Importe</span>
              </div>
              {transaction.items.map((item, idx) => (
                <div key={idx} className="flex justify-between text-[11px] leading-tight">
                  <div className="pr-2">
                    <span className="font-bold">{item.quantity}x</span> {item.product.name}
                    {item.discountPercentage > 0 && (
                      <span className="text-[10px] text-amber-700 block">(-{item.discountPercentage}%)</span>
                    )}
                  </div>
                  <div className="tabular-nums font-semibold shrink-0">
                    {storeProfile.currencySymbol}
                    {lineTotal(item).toFixed(2)}
                  </div>
                </div>
              ))}
            </div>

            {/* Totals */}
            <div className="py-3 border-b border-dashed border-slate-300 space-y-1 text-[11px]">
              <div className="flex justify-between">
                <span>Subtotal:</span>
                <span className="tabular-nums">{storeProfile.currencySymbol}{transaction.subtotal.toFixed(2)}</span>
              </div>
              {transaction.discount > 0 && (
                <div className="flex justify-between text-amber-700">
                  <span>Descuento:</span>
                  <span className="tabular-nums">-{storeProfile.currencySymbol}{transaction.discount.toFixed(2)}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span>Impuestos:</span>
                <span className="tabular-nums">{storeProfile.currencySymbol}{transaction.tax.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-sm font-bold pt-1 border-t border-slate-300 text-slate-900">
                <span>TOTAL:</span>
                <span className="tabular-nums">{storeProfile.currencySymbol}{transaction.total.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-[10px] text-slate-500 pt-1">
                <span>Forma de Pago:</span>
                <span className="uppercase font-semibold">{PAYMENT_LABELS[transaction.paymentMethod] ?? transaction.paymentMethod}</span>
              </div>
              {transaction.amountTendered !== undefined && transaction.amountTendered > 0 && (
                <div className="flex justify-between text-[10px] text-slate-500">
                  <span>Importe Entregado:</span>
                  <span className="tabular-nums">{storeProfile.currencySymbol}{transaction.amountTendered.toFixed(2)}</span>
                </div>
              )}
              {transaction.change !== undefined && transaction.change > 0 && (
                <div className="flex justify-between text-[10px] font-semibold text-emerald-700">
                  <span>Cambio Entregado:</span>
                  <span className="tabular-nums">{storeProfile.currencySymbol}{transaction.change.toFixed(2)}</span>
                </div>
              )}
            </div>

            {transaction.notes && (
              <div className="py-2 border-b border-dashed border-slate-300 text-[10px] text-slate-600">
                Nota: {transaction.notes}
              </div>
            )}

            {transaction.status === 'voided' && (
              <div className="py-2 text-center text-sm font-black text-rose-700 border-b border-dashed border-slate-300">
                *** VENTA ANULADA ***
              </div>
            )}

            {/* Barcode & Footer */}
            <div className="pt-4 text-center">
              {/* Simulated Code 128 Barcode */}
              <div className="h-9 w-44 mx-auto flex items-center justify-center gap-[2px] bg-white py-1">
                {[4, 2, 6, 2, 4, 8, 2, 4, 2, 6, 4, 2, 8, 4, 2, 6, 2, 4, 6, 4].map((w, i) => (
                  <div
                    key={i}
                    className="h-full bg-slate-900"
                    style={{ width: `${w}px` }}
                  />
                ))}
              </div>
              <div className="text-[9px] tracking-widest text-slate-500 mt-1 font-mono">
                *{transaction.orderNumber}*
              </div>
              <div className="text-[10px] text-slate-500 mt-3 italic leading-tight">
                {storeProfile.receiptFooter}
              </div>
            </div>
          </div>
        </div>

        {/* Actions Footer */}
        <div className="p-4 bg-white border-t border-slate-200 flex gap-2">
          <button
            onClick={handleCopyText}
            className="p-2.5 border border-slate-200 rounded-xl text-slate-700 hover:bg-slate-50"
            title="Copiar texto del ticket"
          >
            <Copy className="w-4 h-4" />
          </button>
          <button
            onClick={handlePrint}
            className="flex-1 py-2.5 px-3 rounded-xl border border-slate-300 text-slate-800 font-semibold text-xs flex items-center justify-center gap-1.5 hover:bg-slate-50 transition-colors"
          >
            <Printer className="w-4 h-4 text-slate-600" />
            <span>Imprimir</span>
          </button>
          <button
            onClick={onClose}
            className="flex-1 py-2.5 px-3 rounded-xl bg-[#0284C7] text-white font-bold text-xs flex items-center justify-center gap-1.5 hover:bg-[#0369A1] transition-colors shadow-sm"
          >
            <span>Nueva Venta</span>
          </button>
        </div>
      </div>
    </div>
  );
};
