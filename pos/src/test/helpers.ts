import { createLocalBackend } from '../services/backend/local';
import { Backend } from '../services/backend';
import { Product } from '../types';

// Node trae un `localStorage` global experimental que tapa al de jsdom.
export function useJsdomStorage() {
  const jsdomStorage = (globalThis as unknown as { jsdom: { window: Window } }).jsdom.window.localStorage;
  Object.defineProperty(globalThis, 'localStorage', { value: jsdomStorage, configurable: true });
}

export const OWNER = { name: 'Encargado Prueba', email: 'encargado@prueba.test', password: 'secreto1', businessName: 'Tienda Prueba' };
export const EMPLOYEE = { name: 'Empleado Prueba', email: 'empleado@prueba.test', password: 'secreto2' };

export function testProduct(id: string, stock: number, extra: Partial<Product> = {}): Product {
  return {
    id,
    name: `Producto ${id}`,
    sku: `SKU-${id}`,
    barcode: '',
    category: 'General',
    price: 10,
    cost: 5,
    stock,
    minStock: 1,
    unit: 'pz',
    location: '',
    taxRate: 0,
    ...extra,
  };
}

/** Crea un negocio en modo local y devuelve su id, el uid del encargado y el código. */
export async function setupBusiness(backend: Backend = createLocalBackend()) {
  await backend.registerOwner(OWNER);
  const session = JSON.parse(localStorage.getItem('pos_local_session')!) as { uid: string };
  const users = JSON.parse(localStorage.getItem('pos_local_users')!) as Record<string, { businessId: string }>;
  const businessId = users[session.uid].businessId;
  const businesses = JSON.parse(localStorage.getItem('pos_local_businesses')!) as Record<string, { joinCode: string }>;
  return { backend, businessId, ownerUid: session.uid, joinCode: businesses[businessId].joinCode };
}
