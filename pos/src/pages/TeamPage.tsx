import React, { useEffect, useState } from 'react';
import { Copy, Check, UsersRound } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useStore } from '../context/StoreContext';
import { PERMISSION_DENIED_MESSAGE, ROLE_DESCRIPTION, ROLE_LABEL } from '../lib/permissions';
import { Role, UserProfile } from '../types';

type EmployeeRole = Exclude<Role, 'owner'>;
const EMPLOYEE_ROLES: EmployeeRole[] = ['cashier', 'supervisor'];

const STATUS_LABEL: Record<UserProfile['status'], string> = {
  pending: 'Por aprobar',
  active: 'Activo',
  disabled: 'Desactivado',
};

const STATUS_STYLE: Record<UserProfile['status'], string> = {
  pending: 'bg-amber-50 text-amber-800 border-amber-200',
  active: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  disabled: 'bg-slate-100 text-slate-600 border-slate-200',
};

/** El encargado comparte el código, aprueba empleados y les asigna un rol. */
export const TeamPage: React.FC = () => {
  const { backend, business } = useAuth();
  const { can } = useStore();
  const [members, setMembers] = useState<UserProfile[]>([]);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!business) return;
    return backend.subscribeMembers(
      business.id,
      list => setMembers([...list].sort((a, b) => a.status.localeCompare(b.status) || a.name.localeCompare(b.name))),
      () => setError('No se pudo cargar el equipo.')
    );
  }, [backend, business]);

  if (!can('manage_team') || !business) {
    return <div className="p-6 text-sm text-slate-600">{PERMISSION_DENIED_MESSAGE.manage_team}</div>;
  }

  const update = (uid: string, changes: { role?: EmployeeRole; status?: UserProfile['status'] }) => {
    setError(null);
    backend.updateMember(uid, changes).catch(() => setError('No se pudo guardar el cambio. Revisa tu conexión.'));
  };

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(business.joinCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError('No se pudo copiar. Anota el código a mano.');
    }
  };

  const pending = members.filter(m => m.status === 'pending');
  const others = members.filter(m => m.status !== 'pending');

  return (
    <div className="h-full min-h-0 overflow-y-auto bg-[#F8FAFC] p-4 md:p-6">
      <div className="max-w-3xl mx-auto space-y-6">
        <div>
          <h2 className="text-xl md:text-2xl font-bold text-slate-900 flex items-center gap-2">
            <UsersRound className="w-6 h-6 text-sky-600" />
            Equipo
          </h2>
          <p className="text-sm text-slate-500 mt-1">Invita empleados y decide qué puede hacer cada uno.</p>
        </div>

        <section className="bg-white border border-slate-200 rounded-2xl p-4 md:p-5">
          <h3 className="text-sm font-semibold text-slate-900">Código para invitar empleados</h3>
          <p className="text-xs text-slate-500 mt-1">
            El empleado elige "Crear cuenta", luego "Soy empleado" y escribe este código. Después lo apruebas aquí.
          </p>
          <div className="mt-3 flex items-center gap-2">
            <span className="font-mono text-2xl font-bold tracking-[0.3em] text-blue-900 bg-slate-50 border border-slate-200 rounded-lg px-4 py-2">
              {business.joinCode}
            </span>
            <button
              type="button"
              onClick={copyCode}
              className="p-3 rounded-lg border border-slate-300 hover:bg-slate-50 text-slate-600"
              aria-label="Copiar código"
              title="Copiar código"
            >
              {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
            </button>
          </div>
        </section>

        {error && (
          <p role="alert" className="text-sm text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
            {error}
          </p>
        )}

        {pending.length > 0 && (
          <section className="space-y-2">
            <h3 className="text-sm font-semibold text-slate-900">Solicitudes por aprobar ({pending.length})</h3>
            {pending.map(m => (
              <div key={m.uid} className="bg-white border border-amber-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center gap-3">
                <div className="flex-1 min-w-0">
                  <div className="font-semibold text-slate-900 truncate">{m.name}</div>
                  <div className="text-xs text-slate-500 truncate">{m.email}</div>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => update(m.uid, { status: 'active', role: 'cashier' })}
                    className="flex-1 sm:flex-none px-3 py-2 rounded-lg bg-blue-900 text-white text-sm font-semibold"
                  >
                    Aprobar como cajero
                  </button>
                  <button
                    type="button"
                    onClick={() => update(m.uid, { status: 'disabled' })}
                    className="px-3 py-2 rounded-lg border border-slate-300 text-sm font-semibold text-slate-700"
                  >
                    Rechazar
                  </button>
                </div>
              </div>
            ))}
          </section>
        )}

        <section className="space-y-2">
          <h3 className="text-sm font-semibold text-slate-900">Miembros</h3>
          {others.map(m => {
            const isOwner = m.role === 'owner';
            return (
              <div key={m.uid} className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-slate-900 truncate">{m.name}</span>
                    <span className={`text-[11px] px-2 py-0.5 rounded-full border ${STATUS_STYLE[m.status]}`}>
                      {STATUS_LABEL[m.status]}
                    </span>
                  </div>
                  <div className="text-xs text-slate-500 truncate">{m.email}</div>
                </div>
                {isOwner ? (
                  <span className="text-sm font-medium text-slate-700">{ROLE_LABEL.owner}</span>
                ) : (
                  <div className="flex gap-2">
                    <label className="sr-only" htmlFor={`role-${m.uid}`}>Rol de {m.name}</label>
                    <select
                      id={`role-${m.uid}`}
                      value={m.role}
                      onChange={e => update(m.uid, { role: e.target.value as EmployeeRole })}
                      className="flex-1 sm:flex-none px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                    >
                      {EMPLOYEE_ROLES.map(r => (
                        <option key={r} value={r}>{ROLE_LABEL[r]}</option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => update(m.uid, { status: m.status === 'active' ? 'disabled' : 'active' })}
                      className="px-3 py-2 rounded-lg border border-slate-300 text-sm font-semibold text-slate-700"
                    >
                      {m.status === 'active' ? 'Desactivar' : 'Activar'}
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </section>

        <section className="bg-white border border-slate-200 rounded-2xl p-4 md:p-5">
          <h3 className="text-sm font-semibold text-slate-900 mb-2">Qué puede hacer cada rol</h3>
          <dl className="space-y-2 text-sm">
            {(['owner', 'supervisor', 'cashier'] as const).map(r => (
              <div key={r}>
                <dt className="font-medium text-slate-800">{ROLE_LABEL[r]}</dt>
                <dd className="text-slate-500">{ROLE_DESCRIPTION[r]}</dd>
              </div>
            ))}
          </dl>
        </section>
      </div>
    </div>
  );
};
