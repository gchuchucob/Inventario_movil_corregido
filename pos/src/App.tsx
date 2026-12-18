import { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { StoreProvider, useStore } from './context/StoreContext';
import { Backend } from './services/backend';
import { Navbar } from './components/layout/Navbar';
import { Sidebar } from './components/layout/Sidebar';
import { BottomNav } from './components/layout/BottomNav';
import { PosPage } from './pages/PosPage';
import { InventoryPage } from './pages/InventoryPage';
import { TransactionsPage } from './pages/TransactionsPage';
import { CustomersPage } from './pages/CustomersPage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { SettingsPage } from './pages/SettingsPage';
import { TeamPage } from './pages/TeamPage';
import { AuthPage } from './pages/AuthPage';
import { AccessStatusPage, LoadingScreen } from './pages/AccessStatusPage';
import { BarcodeScannerModal } from './components/pos/BarcodeScannerModal';
import { Permission } from './lib/permissions';

const Guard: React.FC<{ requires: Permission; children: React.ReactElement }> = ({ requires, children }) => {
  const { can } = useStore();
  return can(requires) ? children : <Navigate to="/" replace />;
};

function PosShell() {
  const [isBarcodeModalOpen, setIsBarcodeModalOpen] = useState(false);

  // F2 abre el lector de códigos desde cualquier pantalla.
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'F2') {
        e.preventDefault();
        setIsBarcodeModalOpen(true);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-[#F8FAFC] text-slate-800 antialiased">
      <Sidebar />
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <Navbar onOpenBarcodeModal={() => setIsBarcodeModalOpen(true)} />
        <main className="flex-1 min-h-0 overflow-hidden relative flex flex-col">
          <Routes>
            <Route path="/" element={<PosPage onOpenBarcodeModal={() => setIsBarcodeModalOpen(true)} />} />
            <Route path="/inventory" element={<InventoryPage />} />
            <Route path="/transactions" element={<TransactionsPage />} />
            <Route path="/customers" element={<CustomersPage />} />
            <Route path="/analytics" element={<Guard requires="view_reports"><AnalyticsPage /></Guard>} />
            <Route path="/team" element={<Guard requires="manage_team"><TeamPage /></Guard>} />
            <Route path="/settings" element={<Guard requires="manage_settings"><SettingsPage /></Guard>} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
        <BottomNav />
      </div>

      <BarcodeScannerModal isOpen={isBarcodeModalOpen} onClose={() => setIsBarcodeModalOpen(false)} />
    </div>
  );
}

function Gate() {
  const { status, business } = useAuth();
  switch (status) {
    case 'loading':
      return <LoadingScreen />;
    case 'signed_out':
      return <AuthPage />;
    case 'pending':
    case 'disabled':
    case 'no_profile':
      return <AccessStatusPage status={status} />;
    case 'ready':
      // key: al cambiar de negocio o de cuenta se reinicia el carrito y los datos.
      return (
        <StoreProvider key={business?.id}>
          <PosShell />
        </StoreProvider>
      );
  }
}

export default function App({ backend }: { backend: Backend }) {
  return (
    <AuthProvider backend={backend}>
      <BrowserRouter>
        <Gate />
      </BrowserRouter>
    </AuthProvider>
  );
}
