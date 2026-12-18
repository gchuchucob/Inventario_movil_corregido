import React, { useEffect, useState } from 'react';
import { Clock, Ban, Loader2, AlertTriangle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export const LoadingScreen: React.FC = () => (
  <div className="min-h-dvh flex items-center justify-center bg-[#F8FAFC]" role="status">
    <Loader2 className="w-6 h-6 text-sky-600 animate-spin" />
    <span className="sr-only">Cargando</span>
  </div>
);

/** Pantallas para cuentas que todavía no pueden usar el POS. */
export const AccessStatusPage: React.FC<{ status: 'pending' | 'disabled' | 'no_profile' }> = ({ status }) => {
  const { backend, profile, signOut } = useAuth();
  const [businessName, setBusinessName] = useState<string | null>(null);

  useEffect(() => {
    if (status !== 'pending' || !profile?.joinCode) return;
    backend.lookupJoinCode(profile.joinCode).then(setBusinessName).catch(() => setBusinessName(null));
  }, [backend, status, profile?.joinCode]);

  const content = {
    pending: {
      icon: <Clock className="w-6 h-6 text-amber-600" />,
      title: 'Esperando aprobación',
      text: `Tu solicitud para unirte${businessName ? ` a ${businessName}` : ''} ya fue enviada. Cuando el encargado te asigne un rol, esta pantalla se abrirá sola.`,
    },
    disabled: {
      icon: <Ban className="w-6 h-6 text-rose-600" />,
      title: 'Acceso desactivado',
      text: 'El encargado del negocio desactivó tu acceso. Habla con él si crees que es un error.',
    },
    no_profile: {
      icon: <AlertTriangle className="w-6 h-6 text-amber-600" />,
      title: 'Cuenta sin negocio',
      text: 'Tu cuenta no está ligada a ningún negocio. Cierra sesión y crea la cuenta de nuevo con un código o como encargado.',
    },
  }[status];

  return (
    <div className="min-h-dvh flex items-center justify-center bg-[#F8FAFC] px-4">
      <div className="w-full max-w-sm bg-white border border-slate-200 rounded-2xl p-6 text-center">
        <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center mx-auto mb-3">{content.icon}</div>
        <h1 className="text-lg font-bold text-slate-900">{content.title}</h1>
        <p className="text-sm text-slate-600 mt-2">{content.text}</p>
        {profile?.email && <p className="text-xs text-slate-400 mt-3">{profile.email}</p>}
        <button
          type="button"
          onClick={() => void signOut()}
          className="mt-5 w-full py-2.5 rounded-lg border border-slate-300 text-sm font-semibold text-slate-700 hover:bg-slate-50"
        >
          Cerrar sesión
        </button>
      </div>
    </div>
  );
};
