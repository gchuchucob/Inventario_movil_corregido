import React, { useState, useEffect } from 'react';
import { useStore } from '../../context/StoreContext';
import { PaymentMethod, Transaction } from '../../types';
import {
  X,
  Banknote,
  CreditCard,
  QrCode,
  Building2,
  CheckCircle2,
} from 'lucide-react';

interface CheckoutModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCompleteSale: (transaction: Transaction) => void;
}

export const CheckoutModal: React.FC<CheckoutModalProps> = ({ isOpen, onClose, onCompleteSale }) => {
  const { cartTotals, storeProfile, processSale } = useStore();

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [amountTendered, setAmountTendered] = useState<number>(cartTotals.total);
  const [cardAuthCode, setCardAuthCode] = useState<string>('');
  const [saleNotes, setSaleNotes] = useState<string>('');
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // The modal stays mounted, so start every checkout from a clean state
  // (otherwise the previous sale's notes, method and amount carry over).
  useEffect(() => {
    if (!isOpen) return;
    setPaymentMethod('cash');
    setAmountTendered(cartTotals.total);
    setCardAuthCode('');
    setSaleNotes('');
    setIsProcessing(false);
    setErrorMsg(null);
    // Only when the modal opens, not on every total change.
  }, [isOpen]);

  if (!isOpen) return null;

  const totalDue = cartTotals.total;
  const changeDue = Math.max(0, amountTendered - totalDue);
  const isCashInsufficient = paymentMethod === 'cash' && amountTendered < totalDue;

  // Quick cash bill suggestions based on total
  const quickBills = [
    totalDue,
    Math.ceil(totalDue / 10) * 10,
    Math.ceil(totalDue / 20) * 20,
    Math.ceil(totalDue / 50) * 50,
    Math.ceil(totalDue / 100) * 100,
  ].filter((v, idx, arr) => arr.indexOf(v) === idx && v >= totalDue).slice(0, 4);

  const formatBill = (amount: number) => (Number.isInteger(amount) ? amount.toFixed(0) : amount.toFixed(2));

  const handleConfirmPayment = async () => {
    if (isProcessing) return;
    if (isCashInsufficient) {
      setErrorMsg(`El monto recibido debe ser al menos de ${storeProfile.currencySymbol}${totalDue.toFixed(2)}`);
      return;
    }

    setIsProcessing(true);
    setErrorMsg(null);

    try {
      const authNote = paymentMethod === 'card' && cardAuthCode.trim() ? `Autorización: ${cardAuthCode.trim()}` : '';
      const tx = await processSale(
        paymentMethod,
        paymentMethod === 'cash' ? amountTendered : totalDue,
        [saleNotes.trim(), authNote].filter(Boolean).join(' · ')
      );

      setIsProcessing(false);
      onCompleteSale(tx);
    } catch (err: unknown) {
      setIsProcessing(false);
      setErrorMsg((err as Error).message || 'Error al procesar la venta');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/50 select-none">
      <div className="bg-white rounded-t-2xl sm:rounded-2xl shadow-2xl max-w-lg w-full max-h-[92dvh] overflow-y-auto border border-slate-200">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Terminal de Cobro
            </h2>
            <p className="text-xs text-slate-500">
              Selecciona el método de pago y confirma la transacción
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-200 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Total Banner */}
        <div className="p-6 bg-gradient-to-br from-blue-900 to-indigo-950 text-white text-center">
          <div className="text-xs uppercase tracking-wider font-semibold text-sky-300">
            Total a Liquidar
          </div>
          <div className="text-4xl font-extrabold tracking-tight tabular-nums mt-1 text-white">
            {storeProfile.currencySymbol}{totalDue.toFixed(2)}
          </div>
          <div className="text-xs text-blue-200 mt-1 font-medium">
            {cartTotals.itemCount} {cartTotals.itemCount === 1 ? 'producto' : 'productos'} en ticket
          </div>
        </div>

        {/* Content Body */}
        <div className="p-6 space-y-5">
          {/* Payment Method Selector Grid */}
          <div>
            <label className="text-xs font-semibold text-slate-700 block mb-2">
              Método de Pago
            </label>
            <div className="grid grid-cols-4 gap-2">
              {[
                { id: 'cash', label: 'Efectivo', icon: Banknote },
                { id: 'card', label: 'Tarjeta', icon: CreditCard },
                { id: 'qr', label: 'QR Digital', icon: QrCode },
                { id: 'transfer', label: 'Transfer.', icon: Building2 },
              ].map((m) => {
                const Icon = m.icon;
                const isSelected = paymentMethod === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      setPaymentMethod(m.id as PaymentMethod);
                      if (m.id === 'cash') setAmountTendered(totalDue);
                    }}
                    className={`p-3 rounded-xl flex flex-col items-center gap-1.5 border text-xs font-semibold transition-all ${
                      isSelected
                        ? 'border-sky-500 bg-sky-50 text-sky-900 ring-2 ring-sky-400/30'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <Icon className={`w-5 h-5 ${isSelected ? 'text-[#0284C7]' : 'text-slate-500'}`} />
                    <span>{m.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Conditional Method Form */}
          {paymentMethod === 'cash' && (
            <div className="space-y-3 bg-slate-50 p-4 rounded-xl border border-slate-200">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-slate-700">
                  Monto Recibido
                </label>
                <span className="text-xs text-slate-500">Billetes sugeridos:</span>
              </div>

              {/* Quick bill chips */}
              <div className="flex items-center gap-2">
                {quickBills.map((bill) => (
                  <button
                    key={bill}
                    type="button"
                    onClick={() => setAmountTendered(bill)}
                    className={`flex-1 py-1 px-2 rounded-lg text-xs font-bold border transition-colors tabular-nums ${
                      amountTendered === bill
                        ? 'bg-blue-900 text-white border-blue-900'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                    }`}
                  >
                    {storeProfile.currencySymbol}{formatBill(bill)}
                  </button>
                ))}
              </div>

              {/* Amount Input */}
              <div className="relative mt-2">
                <span className="absolute left-3 top-2.5 font-bold text-slate-500">
                  {storeProfile.currencySymbol}
                </span>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={amountTendered || ''}
                  onChange={(e) => setAmountTendered(Number(e.target.value))}
                  className="w-full pl-8 pr-4 py-2 border border-slate-300 rounded-lg text-lg font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500 bg-white tabular-nums"
                  placeholder="0.00"
                />
              </div>

              {/* Change calculation */}
              <div className="pt-2 border-t border-slate-200 flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-600">
                  Cambio a Devolver:
                </span>
                <span className={`text-xl font-black tabular-nums ${changeDue > 0 ? 'text-emerald-600' : 'text-slate-700'}`}>
                  {storeProfile.currencySymbol}{changeDue.toFixed(2)}
                </span>
              </div>
            </div>
          )}

          {paymentMethod === 'card' && (
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                <CreditCard className="w-4 h-4 text-sky-600" />
                Terminal Punto de Venta Conectada
              </div>
              <p className="text-xs text-slate-500 leading-relaxed">
                Inserta, desliza o acerca la tarjeta al lector contactless.
              </p>
              <div className="pt-2 flex items-center justify-between text-xs text-slate-600">
                <span>Código de autorización (opcional):</span>
                <input
                  type="text"
                  value={cardAuthCode}
                  onChange={(e) => setCardAuthCode(e.target.value)}
                  placeholder="------"
                  className="font-mono text-xs border border-slate-300 rounded px-2 py-1 bg-white w-24 text-center"
                />
              </div>
            </div>
          )}

          {paymentMethod === 'qr' && (
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 text-center space-y-2">
              <div className="w-28 h-28 mx-auto bg-white p-2 border border-slate-300 rounded-lg flex items-center justify-center shadow-xs">
                <QrCode className="w-24 h-24 text-slate-800" />
              </div>
              <p className="text-xs text-slate-600 font-medium">
                Escanea el código con CoDi / Mercado Pago / SPEI
              </p>
            </div>
          )}

          {paymentMethod === 'transfer' && (
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-1.5 text-xs">
              <div className="font-semibold text-slate-700">Datos para Transferencia Directa</div>
              <div className="text-slate-600 flex justify-between">
                <span>Banco:</span>
                <span className="font-medium text-slate-900">BBVA Empresas</span>
              </div>
              <div className="text-slate-600 flex justify-between">
                <span>CLABE:</span>
                <span className="font-mono font-medium text-slate-900">012180004492817293</span>
              </div>
            </div>
          )}

          {/* Optional notes */}
          <div>
            <label className="text-[11px] font-semibold text-slate-600 block mb-1">
              Nota o Referencia en Ticket (Opcional)
            </label>
            <input
              type="text"
              value={saleNotes}
              onChange={(e) => setSaleNotes(e.target.value)}
              placeholder="Ej. Facturar a cliente, entrega posterior, etc."
              className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-1 focus:ring-sky-500"
            />
          </div>

          {errorMsg && (
            <div className="p-3 bg-red-50 text-red-700 rounded-lg text-xs font-medium border border-red-200">
              {errorMsg}
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="p-4 bg-slate-50 border-t border-slate-200 flex items-center gap-3">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-2.5 px-4 rounded-xl border border-slate-300 text-slate-700 font-semibold text-xs hover:bg-slate-100 transition-colors"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={isProcessing || isCashInsufficient || cartTotals.itemCount === 0}
            onClick={handleConfirmPayment}
            className={`flex-2 py-2.5 px-4 rounded-xl font-bold text-xs text-white flex items-center justify-center gap-2 transition-all shadow-md ${
              isProcessing || isCashInsufficient
                ? 'bg-slate-400 cursor-not-allowed'
                : 'bg-[#0284C7] hover:bg-[#0369A1] active:scale-[0.99] shadow-sky-500/20'
            }`}
          >
            {isProcessing ? (
              <span>Procesando pago...</span>
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4 text-sky-200" />
                <span>Confirmar y Emitir Ticket</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
