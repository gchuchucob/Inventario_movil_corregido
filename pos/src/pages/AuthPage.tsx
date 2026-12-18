import React, { useState } from 'react';
import { Store, Loader2, Eye, EyeOff } from 'lucide-react';
import { useAuth, authErrorMessage } from '../context/AuthContext';
import { normalizeJoinCode } from '../lib/storage';

type Mode = 'login' | 'register';
type AccountType = 'owner' | 'employee';

const inputClass =
  'w-full px-3 py-2.5 text-base sm:text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-sky-500';

const Field: React.FC<{ id: string; label: string; hint?: string; children: React.ReactNode }> = ({ id, label, hint, children }) => (
  <div>
    <label htmlFor={id} className="block text-sm font-medium text-slate-700 mb-1">
      {label}
    </label>
    {children}
    {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
  </div>
);

export const AuthPage: React.FC = () => {
  const { backend, signIn, registerOwner, registerEmployee, resetPassword } = useAuth();
  const [mode, setMode] = useState<Mode>('login');
  const [accountType, setAccountType] = useState<AccountType>('owner');

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [businessName, setBusinessName] = useState('');
  const [joinCode, setJoinCode] = useState('');

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const switchMode = (next: Mode) => {
    setMode(next);
    setError(null);
    setNotice(null);
  };

  const validate = (): string | null => {
    if (!email.trim()) return 'Escribe tu correo.';
    if (password.length < 6) return 'La contraseña debe tener al menos 6 caracteres.';
    if (mode === 'register') {
      if (!name.trim()) return 'Escribe tu nombre.';
      if (accountType === 'owner' && !businessName.trim()) return 'Escribe el nombre de tu negocio.';
      if (accountType === 'employee' && normalizeJoinCode(joinCode).length < 4) return 'Escribe el código que te dio el encargado.';
    }
    return null;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const problem = validate();
    if (problem) {
      setError(problem);
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      if (mode === 'login') {
        await signIn(email, password);
      } else if (accountType === 'owner') {
        await registerOwner({ name: name.trim(), email, password, businessName: businessName.trim() });
      } else {
        await registerEmployee({ name: name.trim(), email, password, joinCode });
      }
    } catch (err) {
      setError(authErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleReset = async () => {
    if (!email.trim()) {
      setError('Escribe tu correo arriba y vuelve a tocar "Olvidé mi contraseña".');
      return;
    }
    setError(null);
    try {
      await resetPassword(email);
      setNotice('Te enviamos un correo para crear una nueva contraseña.');
    } catch (err) {
      setError(authErrorMessage(err));
    }
  };

  return (
    <div className="min-h-dvh bg-[#F8FAFC] flex flex-col items-center justify-center px-4 py-8">
      <div className="w-full max-w-sm">
        <div className="flex flex-col items-center text-center mb-6">
          <div className="w-12 h-12 rounded-xl bg-blue-900 flex items-center justify-center mb-3">
            <Store className="w-6 h-6 text-sky-300" />
          </div>
          <h1 className="text-xl font-bold text-slate-900">Punto de venta</h1>
          <p className="text-sm text-slate-500 mt-1">Ventas, inventario y clientes de tu negocio</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6">
          <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg mb-5" role="tablist">
            {(['login', 'register'] as const).map(m => (
              <button
                key={m}
                type="button"
                role="tab"
                aria-selected={mode === m}
                onClick={() => switchMode(m)}
                className={`py-2 rounded-md text-sm font-semibold transition-colors ${
                  mode === m ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
                }`}
              >
                {m === 'login' ? 'Iniciar sesión' : 'Crear cuenta'}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            {mode === 'register' && (
              <>
                <fieldset>
                  <legend className="block text-sm font-medium text-slate-700 mb-2">¿Cómo vas a usar el sistema?</legend>
                  <div className="grid grid-cols-2 gap-2">
                    {([
                      ['owner', 'Soy encargado', 'Creo mi negocio'],
                      ['employee', 'Soy empleado', 'Tengo un código'],
                    ] as const).map(([value, title, subtitle]) => (
                      <label
                        key={value}
                        className={`cursor-pointer rounded-lg border p-3 text-left ${
                          accountType === value ? 'border-sky-500 bg-sky-50 ring-1 ring-sky-500' : 'border-slate-200'
                        }`}
                      >
                        <input
                          type="radio"
                          name="accountType"
                          value={value}
                          checked={accountType === value}
                          onChange={() => setAccountType(value)}
                          className="sr-only"
                        />
                        <span className="block text-sm font-semibold text-slate-900">{title}</span>
                        <span className="block text-xs text-slate-500">{subtitle}</span>
                      </label>
                    ))}
                  </div>
                </fieldset>

                <Field id="name" label="Tu nombre">
                  <input id="name" className={inputClass} value={name} onChange={e => setName(e.target.value)} autoComplete="name" />
                </Field>

                {accountType === 'owner' ? (
                  <Field id="businessName" label="Nombre del negocio">
                    <input
                      id="businessName"
                      className={inputClass}
                      value={businessName}
                      onChange={e => setBusinessName(e.target.value)}
                      autoComplete="organization"
                    />
                  </Field>
                ) : (
                  <Field id="joinCode" label="Código del negocio" hint="Pídeselo al encargado. Él aprobará tu acceso.">
                    <input
                      id="joinCode"
                      className={`${inputClass} font-mono uppercase tracking-widest`}
                      value={joinCode}
                      onChange={e => setJoinCode(e.target.value)}
                      autoCapitalize="characters"
                      autoComplete="off"
                    />
                  </Field>
                )}
              </>
            )}

            <Field id="email" label="Correo">
              <input
                id="email"
                type="email"
                inputMode="email"
                className={inputClass}
                value={email}
                onChange={e => setEmail(e.target.value)}
                autoComplete="email"
              />
            </Field>

            <Field id="password" label="Contraseña" hint={mode === 'register' ? 'Mínimo 6 caracteres.' : undefined}>
              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  className={`${inputClass} pr-10`}
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(v => !v)}
                  className="absolute inset-y-0 right-0 px-3 text-slate-400 hover:text-slate-600"
                  aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </Field>

            {error && (
              <p role="alert" className="text-sm text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
                {error}
              </p>
            )}
            {notice && (
              <p role="status" className="text-sm text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
                {notice}
              </p>
            )}

            <button
              type="submit"
              disabled={busy}
              className="w-full py-3 rounded-lg bg-blue-900 hover:bg-blue-800 text-white font-semibold text-sm flex items-center justify-center gap-2 disabled:opacity-70"
            >
              {busy && <Loader2 className="w-4 h-4 animate-spin" />}
              {mode === 'login' ? 'Iniciar sesión' : accountType === 'owner' ? 'Crear mi negocio' : 'Solicitar acceso'}
            </button>

            {mode === 'login' && backend.mode === 'firebase' && (
              <button type="button" onClick={handleReset} className="w-full text-sm text-sky-700 hover:underline">
                Olvidé mi contraseña
              </button>
            )}
          </form>
        </div>

        {backend.mode === 'local' && (
          <p className="mt-4 text-xs text-center text-amber-700">
            Modo local: las cuentas y los datos se guardan solo en este navegador. Configura Firebase para usarlo en varios equipos.
          </p>
        )}
      </div>
    </div>
  );
};
