import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { Clock, LogOut, Store, Loader2 } from 'lucide-react';

/**
 * Se muestra cuando la persona inició sesión pero no tiene tienda:
 * puede esperar a que un dueño la invite o crear su propio negocio.
 */
export default function PendingAccess() {
  const { firebaseUser, logout, createStoreForCurrentUser } = useAuth();
  const [storeName, setStoreName] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!storeName.trim()) { setError('Escribe el nombre de tu negocio.'); return; }
    setError('');
    setSaving(true);
    try {
      await createStoreForCurrentUser(storeName.trim());
    } catch {
      setError('No se pudo crear el negocio. Revisa tu conexión e intenta de nuevo.');
      setSaving(false);
    }
  }

  return (
    <div className="min-h-screen bg-surface flex flex-col items-center justify-center px-6 py-12">
      <div className="w-16 h-16 bg-surface-container-highest rounded-2xl flex items-center justify-center mb-6">
        <Clock className="w-9 h-9 text-on-surface-variant" />
      </div>
      <h1 className="text-2xl font-extrabold text-on-surface text-center mb-2">Aún no tienes un negocio</h1>
      <p className="text-sm text-on-surface-variant text-center max-w-xs leading-relaxed mb-8">
        Entraste como <strong>{firebaseUser?.email}</strong>. Si trabajas en un negocio, pide al dueño que
        te añada en <strong>Configuración → Gestionar empleados</strong> y vuelve a entrar.
      </p>

      <form onSubmit={handleCreate} className="w-full max-w-sm bg-surface-container-lowest rounded-3xl p-6 space-y-3 mb-8">
        <label htmlFor="storeName" className="block text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
          ¿Eres dueño? Crea tu negocio
        </label>
        <div className="relative">
          <Store className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-outline" />
          <input id="storeName" value={storeName} onChange={e => setStoreName(e.target.value)}
            placeholder="Ej. Tienda Doña Rosa"
            className="w-full h-12 pl-9 pr-4 rounded-xl bg-surface-container-highest border-none focus:ring-2 focus:ring-primary/40 outline-none text-sm text-on-surface" />
        </div>
        {error && <p className="text-xs text-error">{error}</p>}
        <button type="submit" disabled={saving}
          className="w-full h-12 bg-primary text-on-primary font-bold rounded-xl flex items-center justify-center gap-2 disabled:opacity-60">
          {saving && <Loader2 className="w-4 h-4 animate-spin" />}
          Crear mi negocio
        </button>
      </form>

      <button onClick={() => logout()} className="flex items-center gap-2 text-error font-bold text-sm">
        <LogOut className="w-4 h-4" />
        Cerrar sesión y usar otro correo
      </button>
    </div>
  );
}
