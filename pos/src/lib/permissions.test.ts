import { describe, it, expect } from 'vitest';
import { hasPermission } from './permissions';

describe('hasPermission', () => {
  it('a cashier can only sell', () => {
    expect(hasPermission('cashier', 'void_sale')).toBe(false);
    expect(hasPermission('cashier', 'manage_inventory')).toBe(false);
    expect(hasPermission('cashier', 'manage_settings')).toBe(false);
    expect(hasPermission('cashier', 'manage_team')).toBe(false);
  });

  it('a supervisor manages stock and sales but not the team or settings', () => {
    expect(hasPermission('supervisor', 'void_sale')).toBe(true);
    expect(hasPermission('supervisor', 'manage_inventory')).toBe(true);
    expect(hasPermission('supervisor', 'manage_settings')).toBe(false);
    expect(hasPermission('supervisor', 'manage_team')).toBe(false);
  });

  it('the owner can do everything', () => {
    expect(hasPermission('owner', 'manage_settings')).toBe(true);
    expect(hasPermission('owner', 'manage_team')).toBe(true);
  });

  it('denies unknown or missing roles', () => {
    expect(hasPermission('intruder' as never, 'void_sale')).toBe(false);
    expect(hasPermission(undefined, 'void_sale')).toBe(false);
  });
});
