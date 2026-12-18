import { Role } from '../types';

export type Permission =
  | 'void_sale'
  | 'manage_inventory'
  | 'manage_settings'
  | 'manage_team'
  | 'view_reports';

const ROLE_PERMISSIONS: Record<Role, readonly Permission[]> = {
  cashier: [],
  supervisor: ['void_sale', 'manage_inventory', 'view_reports'],
  owner: ['void_sale', 'manage_inventory', 'view_reports', 'manage_settings', 'manage_team'],
};

/** Sin rol conocido no hay permisos. */
export function hasPermission(role: Role | undefined, permission: Permission): boolean {
  if (!role) return false;
  return ROLE_PERMISSIONS[role]?.includes(permission) ?? false;
}

export const ROLE_LABEL: Record<Role, string> = {
  owner: 'Encargado',
  supervisor: 'Supervisor',
  cashier: 'Cajero',
};

export const ROLE_DESCRIPTION: Record<Role, string> = {
  owner: 'Dueño del negocio. Acceso completo, incluido el equipo y la configuración.',
  supervisor: 'Vende, maneja inventario, anula ventas y ve reportes.',
  cashier: 'Solo vende y registra clientes.',
};

export const PERMISSION_DENIED_MESSAGE: Record<Permission, string> = {
  void_sale: 'Solo el encargado o un supervisor pueden anular ventas.',
  manage_inventory: 'Solo el encargado o un supervisor pueden modificar el inventario.',
  manage_settings: 'Solo el encargado puede modificar la configuración.',
  manage_team: 'Solo el encargado puede administrar el equipo.',
  view_reports: 'Solo el encargado o un supervisor pueden ver los reportes.',
};
