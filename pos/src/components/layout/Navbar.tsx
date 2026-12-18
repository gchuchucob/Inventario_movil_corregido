import React, { useEffect, useState } from 'react';
import { Wifi, WifiOff, ScanBarcode, Store, LogOut, AlertTriangle, X } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { useAuth } from '../../context/AuthContext';
import { ROLE_LABEL } from '../../lib/permissions';

function useOnline(): boolean {
  const [online, setOnline] = useState(() => navigator.onLine);
  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);
  return online;
}

interface NavbarProps {
  onOpenBarcodeModal: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({ onOpenBarcodeModal }) => {
  const { storeProfile, currentUser, syncError, dismissSyncError } = useStore();
  const { backend, signOut } = useAuth();
  const online = useOnline();

  return (
    <>
      <header className="h-14 md:h-16 bg-white border-b border-slate-200 px-3 md:px-6 flex items-center justify-between gap-2 shrink-0 select-none">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-lg bg-blue-900 text-white flex items-center justify-center shrink-0">
            <Store className="w-5 h-5 text-sky-300" />
          </div>
          <div className="min-w-0">
            <h1 className="font-semibold text-slate-900 text-sm md:text-base leading-tight truncate">
              {storeProfile.storeName || 'Mi negocio'}
            </h1>
            {backend.mode === 'local' && (
              <p className="text-[11px] text-amber-700 leading-tight">Modo local: los datos quedan solo en este equipo</p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs font-medium border ${
              online ? 'bg-emerald-50 text-emerald-800 border-emerald-200' : 'bg-amber-50 text-amber-800 border-amber-200'
            }`}
            title={online ? 'Conectado: los cambios se guardan en la nube' : 'Sin internet: las ventas se guardan y se suben al volver la señal'}
          >
            {online ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{online ? 'En línea' : 'Sin conexión'}</span>
          </span>

          <button
            type="button"
            onClick={onOpenBarcodeModal}
            className="flex items-center gap-1.5 p-2 md:px-3 md:py-1.5 rounded-lg border border-slate-300 hover:border-sky-500 hover:bg-sky-50 text-slate-700 text-xs font-medium"
            title="Escanear código (F2)"
            aria-label="Escanear código"
          >
            <ScanBarcode className="w-4 h-4 text-sky-600" />
            <span className="hidden lg:inline">Escanear</span>
          </button>

          <div className="hidden md:flex items-center gap-2 pl-2 border-l border-slate-200">
            <div className="text-right">
              <div className="text-xs font-semibold text-slate-800 leading-tight">{currentUser.name}</div>
              <div className="text-[11px] text-slate-500">{ROLE_LABEL[currentUser.role]}</div>
            </div>
            <button
              type="button"
              onClick={() => void signOut()}
              className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg"
              title="Cerrar sesión"
              aria-label="Cerrar sesión"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {syncError && (
        <div role="alert" className="bg-rose-50 border-b border-rose-200 text-rose-800 text-xs px-4 py-2 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span className="flex-1">{syncError}</span>
          <button type="button" onClick={dismissSyncError} className="p-1" aria-label="Cerrar aviso">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </>
  );
};
