import React, { useState, useMemo } from 'react';
import { useStore } from '../context/StoreContext';
import { Transaction } from '../types';
import { ReceiptModal } from '../components/pos/ReceiptModal';
import { downloadCsv } from '../lib/csv';
import { PERMISSION_DENIED_MESSAGE } from '../lib/permissions';
import {
  Receipt,
  Search,
  Eye,
  RotateCcw,
  CreditCard,
  Banknote,
  QrCode,
  Building2,
  CheckCircle2,
  XCircle,
  Download,
} from 'lucide-react';

export const TransactionsPage: React.FC = () => {
  const { transactions, voidTransaction, storeProfile, can } = useStore();

  const [search, setSearch] = useState('');
  const [methodFilter, setMethodFilter] = useState('all');
  const [selectedTxForReceipt, setSelectedTxForReceipt] = useState<Transaction | null>(null);

  const filteredTransactions = useMemo(() => {
    return transactions.filter((tx) => {
      if (methodFilter !== 'all' && tx.paymentMethod !== methodFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase().trim();
        return (
          tx.orderNumber.toLowerCase().includes(q) ||
          tx.cashierName.toLowerCase().includes(q) ||
          (tx.customerName && tx.customerName.toLowerCase().includes(q))
        );
      }
      return true;
    });
  }, [transactions, methodFilter, search]);

  const completedCount = useMemo(
    () => transactions.filter(t => t.status === 'completed').length,
    [transactions]
  );

  const totalVolume = useMemo(() => {
    return transactions
      .filter(t => t.status === 'completed')
      .reduce((sum, t) => sum + t.total, 0);
  }, [transactions]);

  // Selected transaction is looked up live, so a reprint shows "voided" after a void.
  const receiptTx = selectedTxForReceipt
    ? transactions.find(t => t.id === selectedTxForReceipt.id) ?? selectedTxForReceipt
    : null;

  const handleVoid = (tx: Transaction) => {
    if (!can('void_sale')) {
      alert(PERMISSION_DENIED_MESSAGE.void_sale);
      return;
    }
    if (window.confirm(`¿Confirmas la anulación del ticket ${tx.orderNumber}? Los productos se reincorporarán automáticamente al inventario y se descontarán los puntos del cliente.`)) {
      voidTransaction(tx.id);
    }
  };

  const exportSalesCSV = () => {
    const headers = ['Ticket', 'Fecha', 'Cajero', 'Cliente', 'Metodo', 'Subtotal', 'Impuesto', 'Descuento', 'Total', 'Estado', 'Nota'];
    const rows = transactions.map(t => [
      t.orderNumber,
      new Date(t.timestamp).toLocaleString(),
      t.cashierName,
      t.customerName || 'Público general',
      t.paymentMethod,
      t.subtotal,
      t.tax,
      t.discount,
      t.total,
      t.status,
      t.notes ?? '',
    ]);
    downloadCsv(`Ventas_${new Date().toISOString().slice(0, 10)}.csv`, [headers, ...rows]);
  };

  return (
    <div className="flex-1 flex flex-col h-full min-h-0 overflow-y-auto bg-[#F8FAFC] p-4 md:p-6 space-y-6">
      {/* Header & KPI Summary */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl md:text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <Receipt className="w-6 h-6 text-[#0284C7]" />
            Historial de Ventas & Tickets Fiscales
          </h2>
          <p className="text-xs md:text-sm text-slate-500 mt-0.5">
            Registro de cobros, reimpresión de comprobantes y devoluciones auditadas
          </p>
        </div>

        <button
          onClick={exportSalesCSV}
          className="px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold flex items-center gap-1.5 transition-colors shadow-2xs self-start sm:self-auto"
        >
          <Download className="w-4 h-4 text-slate-500" />
          <span>Exportar Libro de Ventas</span>
        </button>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
          <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
            Total Recaudado
          </div>
          <div className="text-2xl font-black text-slate-900 tabular-nums mt-1">
            {storeProfile.currencySymbol}{totalVolume.toFixed(2)}
          </div>
          <div className="text-[11px] text-emerald-600 font-medium mt-0.5">
            Ventas cobradas, impuestos incluidos
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
          <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
            Tickets Emitidos
          </div>
          <div className="text-2xl font-bold text-blue-900 tabular-nums mt-1">
            {completedCount}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            Transacciones cerradas
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
          <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
            Ticket Promedio
          </div>
          <div className="text-2xl font-bold text-slate-700 tabular-nums mt-1">
            {storeProfile.currencySymbol}
            {completedCount > 0 ? (totalVolume / completedCount).toFixed(2) : '0.00'}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            Gasto medio por cliente
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
          <div className="text-[11px] font-semibold text-rose-700 uppercase tracking-wider">
            Ventas Anuladas
          </div>
          <div className="text-2xl font-bold text-rose-800 tabular-nums mt-1">
            {transactions.filter(t => t.status === 'voided').length}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            Reversadas a stock
          </div>
        </div>
      </div>

      {/* Filter toolbar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs flex flex-col md:flex-row gap-3 items-center justify-between">
        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por ticket (REC-...), cajero, cliente..."
            className="w-full pl-9 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500"
          />
        </div>

        <div className="flex items-center gap-2 w-full md:w-auto">
          <span className="text-xs text-slate-500 font-medium">Método:</span>
          <select
            value={methodFilter}
            onChange={(e) => setMethodFilter(e.target.value)}
            className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white text-slate-700"
          >
            <option value="all">Todos los métodos</option>
            <option value="cash">Efectivo</option>
            <option value="card">Tarjeta</option>
            <option value="qr">QR Digital</option>
            <option value="transfer">Transferencia</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/80 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-3 px-4">Ticket</th>
                <th className="py-3 px-3">Fecha & Hora</th>
                <th className="py-3 px-3">Cajero</th>
                <th className="py-3 px-3">Cliente</th>
                <th className="py-3 px-3">Artículos</th>
                <th className="py-3 px-3">Método</th>
                <th className="py-3 px-3 text-right">Total</th>
                <th className="py-3 px-3">Estado</th>
                <th className="py-3 px-4 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs text-slate-700">
              {filteredTransactions.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-400">
                    {transactions.length === 0
                      ? 'Aún no hay transacciones registradas. Realiza tu primera venta en el Punto de Venta.'
                      : 'Ninguna venta coincide con la búsqueda o el filtro aplicado.'}
                  </td>
                </tr>
              ) : (
                filteredTransactions.map((tx) => {
                  const isVoided = tx.status === 'voided';
                  const dateObj = new Date(tx.timestamp);

                  return (
                    <tr key={tx.id} className={`hover:bg-sky-50/40 transition-colors ${isVoided ? 'opacity-50 bg-rose-50/20' : ''}`}>
                      <td className="py-3 px-4 font-mono font-bold text-slate-900">
                        {tx.orderNumber}
                      </td>
                      <td className="py-3 px-3 text-slate-500 whitespace-nowrap">
                        {dateObj.toLocaleDateString()} {dateObj.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </td>
                      <td className="py-3 px-3 font-medium text-slate-800">
                        {tx.cashierName}
                      </td>
                      <td className="py-3 px-3 text-slate-600 truncate max-w-[140px]">
                        {tx.customerName || 'Público general'}
                      </td>
                      <td className="py-3 px-3 font-mono text-slate-500">
                        {tx.items.reduce((s, i) => s + i.quantity, 0)} pz
                      </td>
                      <td className="py-3 px-3 uppercase font-medium text-[11px]">
                        <span className="inline-flex items-center gap-1">
                          {tx.paymentMethod === 'cash' && <Banknote className="w-3.5 h-3.5 text-emerald-600" />}
                          {tx.paymentMethod === 'card' && <CreditCard className="w-3.5 h-3.5 text-sky-600" />}
                          {tx.paymentMethod === 'qr' && <QrCode className="w-3.5 h-3.5 text-purple-600" />}
                          {tx.paymentMethod === 'transfer' && <Building2 className="w-3.5 h-3.5 text-amber-600" />}
                          {tx.paymentMethod}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-right font-bold text-slate-900 tabular-nums">
                        {storeProfile.currencySymbol}{tx.total.toFixed(2)}
                      </td>
                      <td className="py-3 px-3">
                        {isVoided ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-rose-50 text-rose-800 border border-rose-200">
                            <XCircle className="w-3 h-3 text-rose-600" />
                            Anulada
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
                            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                            Cobrada
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            onClick={() => setSelectedTxForReceipt(tx)}
                            className="p-1.5 text-slate-600 hover:text-sky-600 hover:bg-sky-50 rounded-lg transition-colors"
                            title="Ver e Imprimir Ticket"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          {!isVoided && can('void_sale') && (
                            <button
                              onClick={() => handleVoid(tx)}
                              className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                              title="Anular venta y reponer inventario"
                            >
                              <RotateCcw className="w-4 h-4" />
                            </button>
                          )}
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

      {/* Printable Receipt Modal */}
      <ReceiptModal
        transaction={receiptTx}
        isOpen={receiptTx !== null}
        onClose={() => setSelectedTxForReceipt(null)}
      />
    </div>
  );
};
