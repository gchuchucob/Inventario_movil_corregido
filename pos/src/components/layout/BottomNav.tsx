import React, { useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { MoreHorizontal, LogOut, X } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { useAuth } from '../../context/AuthContext';
import { ROLE_LABEL } from '../../lib/permissions';
import { NAV_ITEMS } from './navItems';

const PRIMARY_COUNT = 4;

/** Barra inferior para el celular: las 4 pantallas de uso diario y "Más". */
export const BottomNav: React.FC = () => {
  const { can, cartTotals, currentUser } = useStore();
  const { signOut } = useAuth();
  const [isMoreOpen, setIsMoreOpen] = useState(false);
  const location = useLocation();

  const items = NAV_ITEMS.filter(item => !item.requires || can(item.requires));
  const primary = items.slice(0, PRIMARY_COUNT);
  const more = items.slice(PRIMARY_COUNT);
  const isMoreActive = more.some(item => location.pathname.startsWith(item.to));

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    `relative flex-1 flex flex-col items-center justify-center gap-0.5 min-h-14 text-[11px] font-medium ${
      isActive ? 'text-sky-700' : 'text-slate-500'
    }`;

  return (
    <>
      <nav
        className="md:hidden shrink-0 bg-white border-t border-slate-200 flex pb-[env(safe-area-inset-bottom)]"
        aria-label="Menú principal"
      >
        {primary.map(item => {
          const Icon = item.icon;
          return (
            <NavLink key={item.to} to={item.to} end={item.to === '/'} className={linkClass}>
              <Icon className="w-5 h-5" />
              {item.shortLabel}
              {item.to === '/' && cartTotals.itemCount > 0 && (
                <span className="absolute top-1.5 right-[calc(50%-1.25rem)] min-w-4 h-4 px-1 rounded-full bg-sky-600 text-white text-[10px] font-bold flex items-center justify-center">
                  {cartTotals.itemCount}
                </span>
              )}
            </NavLink>
          );
        })}
        <button
          type="button"
          onClick={() => setIsMoreOpen(true)}
          className={`flex-1 flex flex-col items-center justify-center gap-0.5 min-h-14 text-[11px] font-medium ${
            isMoreActive ? 'text-sky-700' : 'text-slate-500'
          }`}
        >
          <MoreHorizontal className="w-5 h-5" />
          Más
        </button>
      </nav>

      {isMoreOpen && (
        <div className="md:hidden fixed inset-0 z-50 bg-slate-900/50 flex items-end" onClick={() => setIsMoreOpen(false)}>
          <div
            className="w-full bg-white rounded-t-2xl p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] space-y-1"
            onClick={e => e.stopPropagation()}
            role="dialog"
            aria-label="Más opciones"
          >
            <div className="flex items-center justify-between pb-3 mb-1 border-b border-slate-100">
              <div>
                <div className="text-sm font-semibold text-slate-900">{currentUser.name}</div>
                <div className="text-xs text-slate-500">{ROLE_LABEL[currentUser.role]}</div>
              </div>
              <button type="button" onClick={() => setIsMoreOpen(false)} className="p-2 text-slate-400" aria-label="Cerrar">
                <X className="w-5 h-5" />
              </button>
            </div>
            {more.map(item => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={() => setIsMoreOpen(false)}
                  className="flex items-center gap-3 px-3 py-3 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  <Icon className="w-5 h-5 text-slate-500" />
                  {item.label}
                </NavLink>
              );
            })}
            <button
              type="button"
              onClick={() => void signOut()}
              className="w-full flex items-center gap-3 px-3 py-3 rounded-lg text-sm font-medium text-rose-700 hover:bg-rose-50"
            >
              <LogOut className="w-5 h-5" />
              Cerrar sesión
            </button>
          </div>
        </div>
      )}
    </>
  );
};
