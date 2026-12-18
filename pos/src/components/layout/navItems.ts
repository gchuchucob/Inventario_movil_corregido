import { ShoppingBag, Boxes, Receipt, Users, BarChart3, Settings, UsersRound, LucideIcon } from 'lucide-react';
import { Permission } from '../../lib/permissions';

export interface NavItem {
  to: string;
  label: string;
  shortLabel: string;
  icon: LucideIcon;
  /** Sin permiso la opción no aparece en el menú. */
  requires?: Permission;
}

export const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Vender', shortLabel: 'Vender', icon: ShoppingBag },
  { to: '/inventory', label: 'Inventario', shortLabel: 'Inventario', icon: Boxes },
  { to: '/transactions', label: 'Ventas y recibos', shortLabel: 'Ventas', icon: Receipt },
  { to: '/customers', label: 'Clientes', shortLabel: 'Clientes', icon: Users },
  { to: '/analytics', label: 'Reportes', shortLabel: 'Reportes', icon: BarChart3, requires: 'view_reports' },
  { to: '/team', label: 'Equipo', shortLabel: 'Equipo', icon: UsersRound, requires: 'manage_team' },
  { to: '/settings', label: 'Configuración', shortLabel: 'Ajustes', icon: Settings, requires: 'manage_settings' },
];
