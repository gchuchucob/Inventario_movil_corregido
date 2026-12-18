import React, { useState, useEffect, useRef } from 'react';
import { useStore } from '../../context/StoreContext';
import { findProductByCode } from '../../lib/inventory';
import { X, ScanBarcode, ArrowRight, CheckCircle2, AlertCircle } from 'lucide-react';

// One shared AudioContext: browsers cap how many can exist, so creating one per
// scan makes the beep (and eventually the page audio) stop working.
let sharedAudioCtx: AudioContext | null = null;

function playBeep() {
  try {
    const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    sharedAudioCtx ??= new Ctor();
    const audioCtx = sharedAudioCtx;
    if (audioCtx.state === 'suspended') void audioCtx.resume();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1200, audioCtx.currentTime);
    gain.gain.setValueAtTime(0.15, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.1);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + 0.1);
  } catch {
    // Audio is optional feedback; scanning keeps working without it.
  }
}

interface BarcodeScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const BarcodeScannerModal: React.FC<BarcodeScannerModalProps> = ({ isOpen, onClose }) => {
  const { products, addToCart, storeProfile } = useStore();
  const [query, setQuery] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  // Parents pass inline callbacks; a ref keeps the effect from re-running (and
  // wiping the feedback) every time the parent re-renders.
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!isOpen) return;
    setFeedback(null);
    setQuery('');
    const focusTimer = setTimeout(() => inputRef.current?.focus(), 100);
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current();
    };
    window.addEventListener('keydown', handleEscape);
    return () => {
      clearTimeout(focusTimer);
      window.removeEventListener('keydown', handleEscape);
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const handleScanOrSubmit = (codeToSearch: string) => {
    if (!codeToSearch.trim()) return;

    const matched = findProductByCode(products, codeToSearch);

    if (matched) {
      const result = addToCart(matched);
      if (!result.added) {
        setFeedback({
          type: 'error',
          message: result.message ?? `No se pudo agregar "${matched.name}".`
        });
      } else {
        playBeep();
        setFeedback({
          type: 'success',
          message: `¡Agregado!: ${matched.name} (${storeProfile.currencySymbol}${matched.price.toFixed(2)})`
        });
        setQuery('');
      }
    } else {
      setFeedback({
        type: 'error',
        message: `Código o SKU "${codeToSearch}" no encontrado en el catálogo.`
      });
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    handleScanOrSubmit(query);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/50 select-none">
      <div className="bg-white rounded-t-2xl sm:rounded-2xl shadow-2xl max-w-md w-full max-h-[92dvh] overflow-y-auto border border-slate-200">
        {/* Header */}
        <div className="p-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div className="flex items-center gap-2">
            <ScanBarcode className="w-5 h-5 text-sky-600" />
            <h3 className="font-bold text-slate-900 text-sm">Escáner de Código de Barras</h3>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scanner Simulation Graphics */}
        <div className="p-6 bg-slate-900 text-center relative overflow-hidden">
          <div className="w-52 h-24 mx-auto border-2 border-dashed border-sky-400/80 rounded-xl relative flex items-center justify-center">
            {/* Animated Laser line */}
            <div className="absolute left-2 right-2 h-0.5 bg-rose-500 shadow-[0_0_8px_#f43f5e] animate-pulse"></div>
            <div className="text-xs text-sky-200 font-mono">
              [ Lector Láser Activo ]
            </div>
          </div>
          <p className="text-slate-400 text-xs mt-3">
            Pasa el lector físico por el código o escribe manualmente el código / SKU
          </p>
        </div>

        {/* Input Form */}
        <div className="p-5 space-y-4">
          <form onSubmit={handleSubmit} className="flex gap-2">
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Ingresa código o SKU (ej. 750100010001)..."
              className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500 font-mono"
            />
            <button
              type="submit"
              className="px-4 py-2 bg-[#0284C7] text-white font-semibold text-xs rounded-lg hover:bg-[#0369A1] transition-colors flex items-center gap-1"
            >
              <span>Buscar</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </form>

          {/* Feedback Banner */}
          {feedback && (
            <div
              className={`p-3 rounded-lg text-xs font-medium flex items-center gap-2 border ${
                feedback.type === 'success'
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                  : 'bg-rose-50 text-rose-800 border-rose-200'
              }`}
            >
              {feedback.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              )}
              <span>{feedback.message}</span>
            </div>
          )}

          {/* Quick Demo Scan Buttons */}
          <div>
            <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-2">
              Códigos de Prueba Rápidos:
            </div>
            <div className="flex flex-wrap gap-1.5">
              {products.slice(0, 5).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => handleScanOrSubmit(p.barcode)}
                  className="px-2 py-1 text-[11px] font-medium bg-slate-100 hover:bg-sky-100 hover:text-sky-800 rounded border border-slate-200 transition-colors flex items-center gap-1"
                >
                  <span className="truncate max-w-[110px]">{p.name.split(' ')[0]}</span>
                  <span className="text-[10px] font-mono text-slate-400">({p.barcode.slice(-4)})</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-3 bg-slate-50 border-t border-slate-200 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-200"
          >
            Listo / Cerrar
          </button>
        </div>
      </div>
    </div>
  );
};
