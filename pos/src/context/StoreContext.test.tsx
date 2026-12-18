// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, beforeEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { StoreProvider, useStore } from './StoreContext';
import { AuthProvider, useAuth } from './AuthContext';
import { Backend } from '../services/backend';
import { EMPLOYEE, setupBusiness, testProduct, useJsdomStorage } from '../test/helpers';

useJsdomStorage();

beforeEach(() => localStorage.clear());

function renderStore(backend: Backend) {
  const wrapper = ({ children }: { children: React.ReactNode }) => {
    const Inner = () => {
      const { status } = useAuth();
      return status === 'ready' ? <StoreProvider>{children}</StoreProvider> : null;
    };
    return (
      <AuthProvider backend={backend}>
        <Inner />
      </AuthProvider>
    );
  };
  return renderHook(() => useStore(), { wrapper });
}

async function ownerStore(products = [testProduct('a', 5), testProduct('b', 3)]) {
  const ctx = await setupBusiness();
  await ctx.backend.commit(
    ctx.businessId,
    products.map(p => ({ kind: 'set' as const, col: 'products' as const, id: p.id, data: p }))
  );
  const hook = renderStore(ctx.backend);
  await waitFor(() => expect(hook.result.current?.products).toHaveLength(products.length));
  return { ...ctx, ...hook };
}

/** Registra un empleado con el código, lo aprueba con el rol dado y entra con su cuenta. */
async function employeeStore(role: 'cashier' | 'supervisor') {
  const ctx = await ownerStore();
  ctx.unmount();
  await ctx.backend.signOut();
  await ctx.backend.registerEmployee({ ...EMPLOYEE, joinCode: ctx.joinCode });
  const session = JSON.parse(localStorage.getItem('pos_local_session')!) as { uid: string };
  await ctx.backend.updateMember(session.uid, { role, status: 'active' });
  const hook = renderStore(ctx.backend);
  await waitFor(() => expect(hook.result.current?.currentUser.role).toBe(role));
  return { ...ctx, ...hook };
}

describe('StoreContext – carrito y venta', () => {
  it('no agrega más unidades que el stock disponible', async () => {
    const { result } = await ownerStore();
    const product = result.current.products.find(p => p.id === 'a')!;
    act(() => {
      expect(result.current.addToCart(product, 5).added).toBe(true);
    });
    act(() => {
      expect(result.current.addToCart(product, 1).added).toBe(false);
    });
    expect(result.current.cart[0].quantity).toBe(5);
  });

  it('una venta descuenta stock, registra la venta, suma puntos y vuelve a público general', async () => {
    const { result } = await ownerStore();
    let customerId = '';
    act(() => {
      customerId = result.current.addCustomer({ name: 'Cliente', email: '', phone: '' }).id;
    });
    await waitFor(() => expect(result.current.customers).toHaveLength(1));
    act(() => {
      result.current.setSelectedCustomer(result.current.customers[0]);
      result.current.addToCart(result.current.products.find(p => p.id === 'a')!, 2);
    });
    await act(async () => {
      await result.current.processSale('card');
    });

    await waitFor(() => expect(result.current.transactions).toHaveLength(1));
    expect(result.current.products.find(p => p.id === 'a')!.stock).toBe(3);
    expect(result.current.transactions[0].total).toBe(20);
    expect(result.current.cart).toHaveLength(0);
    expect(result.current.selectedCustomer).toBeNull();
    const customer = result.current.customers.find(c => c.id === customerId)!;
    expect(customer.loyaltyPoints).toBe(20);
    expect(customer.totalSpent).toBe(20);
  });

  it('rechaza un cobro en efectivo menor al total', async () => {
    const { result } = await ownerStore();
    act(() => {
      result.current.addToCart(result.current.products[0]);
    });
    await expect(
      act(async () => {
        await result.current.processSale('cash', 0.01);
      })
    ).rejects.toThrow('menor al total');
    expect(result.current.transactions).toHaveLength(0);
  });

  it('quita del carrito un producto borrado del catálogo', async () => {
    const { result } = await ownerStore();
    act(() => {
      result.current.addToCart(result.current.products.find(p => p.id === 'b')!);
    });
    act(() => {
      result.current.deleteProduct('b');
    });
    await waitFor(() => expect(result.current.cart).toHaveLength(0));
  });

  it('da a cada venta un número único', async () => {
    const { result } = await ownerStore();
    for (let i = 0; i < 3; i++) {
      act(() => {
        result.current.addToCart(result.current.products.find(p => p.id === 'a')!);
      });
      await act(async () => {
        await result.current.processSale('card');
      });
    }
    await waitFor(() => expect(result.current.transactions).toHaveLength(3));
    expect(new Set(result.current.transactions.map(t => t.orderNumber)).size).toBe(3);
  });

  it('no deja el stock en negativo al ajustar', async () => {
    const { result } = await ownerStore();
    act(() => {
      result.current.adjustStock('a', -50, 'merma');
    });
    await waitFor(() => expect(result.current.products.find(p => p.id === 'a')!.stock).toBe(0));
  });
});

describe('StoreContext – roles', () => {
  it('un cajero vende pero no anula, ni edita inventario, ni cambia la configuración', async () => {
    const { result } = await employeeStore('cashier');
    act(() => {
      result.current.addToCart(result.current.products.find(p => p.id === 'a')!);
    });
    await act(async () => {
      await result.current.processSale('card');
    });
    await waitFor(() => expect(result.current.transactions).toHaveLength(1));

    let results: boolean[] = [];
    act(() => {
      results = [
        result.current.voidTransaction(result.current.transactions[0].id),
        result.current.deleteProduct('a'),
        result.current.updateStoreProfile({ storeName: 'Otro' }),
      ];
    });
    expect(results).toEqual([false, false, false]);
    expect(result.current.transactions[0].cashierName).toBe(EMPLOYEE.name);
    expect(result.current.products.find(p => p.id === 'a')!.stock).toBe(4);
  });

  it('un supervisor anula una venta y se devuelve el stock', async () => {
    const { result } = await employeeStore('supervisor');
    act(() => {
      result.current.addToCart(result.current.products.find(p => p.id === 'b')!, 3);
    });
    await act(async () => {
      await result.current.processSale('card');
    });
    await waitFor(() => expect(result.current.transactions).toHaveLength(1));
    act(() => {
      expect(result.current.voidTransaction(result.current.transactions[0].id)).toBe(true);
    });
    await waitFor(() => expect(result.current.transactions[0].status).toBe('voided'));
    expect(result.current.products.find(p => p.id === 'b')!.stock).toBe(3);
  });
});
