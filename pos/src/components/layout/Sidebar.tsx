import React from 'react';
import { NavLink } from 'react-router-dom';
import { useStore } from '../../context/StoreContext';
import { NAV_ITEMS } from './navItems';

/** Menú lateral para tablet y computadora. En el celular se usa BottomNav. */
export const Sidebar: React.FC = () => {
  const { cartTotals, products, can } = useStore();
  const lowStockCount = products.filter(p => p.stock <= p.minStock).length;

  const badgeFor = (to: string): number | null => {
    if (to === '/' && cartTotals.itemCount > 0) return cartTotals.itemCount;
    if (to === '/inventory' && lowStockCount > 0) return lowStockCount;
    return null;
  };

  return (
    <aside className="hidden md:flex w-56 lg:w-60 bg-[#1E3A8A] text-slate-100 flex-col shrink-0 select-none">
      <nav className="py-4 space-y-1 px-3" aria-label="Menú principal">
        {NAV_ITEMS.filter(item => !item.requires || can(item.requires)).map(item => {
          const Icon = item.icon;
          const badge = badgeFor(item.to);
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  isActive ? 'bg-[#0284C7] text-white font-semibold' : 'text-blue-100 hover:bg-blue-800/60 hover:text-white'
                }`
              }
            >
              <Icon className="w-5 h-5 shrink-0" />
              <span className="flex-1 truncate">{item.label}</span>
              {badge !== null && (
                <span className="inline-flex items-center justify-center min-w-5 px-1.5 py-0.5 text-xs font-bold rounded-full bg-white/90 text-blue-900">
                  {badge}
                </span>
              )}
            </NavLink>
          );
        })}
      </nav>
    </aside>
  );
};
