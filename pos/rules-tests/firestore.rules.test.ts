// Pruebas de las reglas de Firestore. Se corren con el emulador:
//   npm run test:rules
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc, deleteDoc, writeBatch, collection, query, where, getDocs } from 'firebase/firestore';

let env: RulesTestEnvironment;
const BIZ = 'biz-1';
const CODE = 'ABC234';

const profile = (uid: string, role: string, status: string, extra: object = {}) => ({
  uid, name: uid, email: `${uid}@test.dev`, businessId: BIZ, role, status, createdAt: '', ...extra,
});

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-pos-rules',
    firestore: { rules: readFileSync('firestore.rules', 'utf8') },
  });
});

afterAll(async () => env.cleanup());

beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async ctx => {
    const db = ctx.firestore();
    await setDoc(doc(db, 'businesses', BIZ), { name: 'Tienda', ownerId: 'owner', joinCode: CODE, profile: {} });
    await setDoc(doc(db, 'joinCodes', CODE), { businessId: BIZ, businessName: 'Tienda' });
    await setDoc(doc(db, 'users', 'owner'), profile('owner', 'owner', 'active'));
    await setDoc(doc(db, 'users', 'sup'), profile('sup', 'supervisor', 'active'));
    await setDoc(doc(db, 'users', 'cashier'), profile('cashier', 'cashier', 'active'));
    await setDoc(doc(db, 'users', 'pending'), profile('pending', 'cashier', 'pending', { joinCode: CODE }));
    await setDoc(doc(db, 'businesses', BIZ, 'products', 'p1'), { name: 'P', price: 10, stock: 5 });
    await setDoc(doc(db, 'businesses', BIZ, 'transactions', 't1'), { cashierId: 'cashier', status: 'completed', total: 10 });
  });
});

const as = (uid: string) => env.authenticatedContext(uid).firestore();

describe('registro', () => {
  it('un encargado crea negocio, código y perfil en un solo lote', async () => {
    const db = as('new-owner');
    const batch = writeBatch(db);
    batch.set(doc(db, 'businesses', 'biz-2'), { name: 'Nueva', ownerId: 'new-owner', joinCode: 'XYZ789', profile: {} });
    batch.set(doc(db, 'joinCodes', 'XYZ789'), { businessId: 'biz-2', businessName: 'Nueva' });
    batch.set(doc(db, 'users', 'new-owner'), { ...profile('new-owner', 'owner', 'active'), businessId: 'biz-2' });
    await assertSucceeds(batch.commit());
  });

  it('nadie se hace encargado de un negocio ajeno', async () => {
    await assertFails(setDoc(doc(as('intruso'), 'users', 'intruso'), profile('intruso', 'owner', 'active')));
  });

  it('un empleado con código válido entra como cajero pendiente', async () => {
    await assertSucceeds(setDoc(doc(as('emp'), 'users', 'emp'), profile('emp', 'cashier', 'pending', { joinCode: CODE })));
  });

  it('un empleado no puede darse un rol ni activarse solo', async () => {
    await assertFails(setDoc(doc(as('emp'), 'users', 'emp'), profile('emp', 'supervisor', 'pending', { joinCode: CODE })));
    await assertFails(setDoc(doc(as('emp'), 'users', 'emp'), profile('emp', 'cashier', 'active', { joinCode: CODE })));
    await assertFails(updateDoc(doc(as('pending'), 'users', 'pending'), { status: 'active' }));
  });

  it('un código se consulta sin sesión pero no se listan', async () => {
    const anon = env.unauthenticatedContext().firestore();
    await assertSucceeds(getDoc(doc(anon, 'joinCodes', CODE)));
    await assertFails(getDocs(collection(anon, 'joinCodes')));
  });
});

describe('equipo', () => {
  it('el encargado aprueba y cambia el rol; el supervisor no', async () => {
    await assertSucceeds(updateDoc(doc(as('owner'), 'users', 'pending'), { status: 'active', role: 'cashier' }));
    await assertFails(updateDoc(doc(as('sup'), 'users', 'cashier'), { role: 'supervisor' }));
  });

  it('nadie convierte a un empleado en encargado', async () => {
    await assertFails(updateDoc(doc(as('owner'), 'users', 'cashier'), { role: 'owner' }));
  });

  it('el encargado lista a su equipo; un cajero no', async () => {
    await assertSucceeds(getDocs(query(collection(as('owner'), 'users'), where('businessId', '==', BIZ))));
    await assertFails(getDocs(query(collection(as('cashier'), 'users'), where('businessId', '==', BIZ))));
  });
});

describe('datos del negocio', () => {
  it('un pendiente o un extraño no leen nada', async () => {
    await assertFails(getDoc(doc(as('pending'), 'businesses', BIZ, 'products', 'p1')));
    await assertFails(getDoc(doc(as('extraño'), 'businesses', BIZ, 'products', 'p1')));
    await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(), 'businesses', BIZ)));
  });

  it('un cajero vende: mueve stock y registra su venta', async () => {
    const db = as('cashier');
    await assertSucceeds(updateDoc(doc(db, 'businesses', BIZ, 'products', 'p1'), { stock: 4 }));
    await assertSucceeds(setDoc(doc(db, 'businesses', BIZ, 'transactions', 't2'), { cashierId: 'cashier', status: 'completed', total: 10 }));
  });

  it('un cajero no cambia precios, no borra productos ni anula ventas', async () => {
    const db = as('cashier');
    await assertFails(updateDoc(doc(db, 'businesses', BIZ, 'products', 'p1'), { price: 1 }));
    await assertFails(deleteDoc(doc(db, 'businesses', BIZ, 'products', 'p1')));
    await assertFails(updateDoc(doc(db, 'businesses', BIZ, 'transactions', 't1'), { status: 'voided' }));
  });

  it('un cajero no registra ventas a nombre de otro', async () => {
    await assertFails(setDoc(doc(as('cashier'), 'businesses', BIZ, 'transactions', 't3'), { cashierId: 'owner', status: 'completed' }));
  });

  it('un supervisor maneja inventario y anula ventas, pero no edita el negocio', async () => {
    const db = as('sup');
    await assertSucceeds(updateDoc(doc(db, 'businesses', BIZ, 'products', 'p1'), { price: 12 }));
    await assertSucceeds(updateDoc(doc(db, 'businesses', BIZ, 'transactions', 't1'), { status: 'voided' }));
    await assertFails(updateDoc(doc(db, 'businesses', BIZ), { name: 'Otro' }));
  });

  it('nadie cambia el total de una venta', async () => {
    await assertFails(updateDoc(doc(as('owner'), 'businesses', BIZ, 'transactions', 't1'), { total: 1 }));
  });

  it('el encargado edita los datos del negocio pero no cambia de dueño', async () => {
    await assertSucceeds(updateDoc(doc(as('owner'), 'businesses', BIZ), { name: 'Nuevo', profile: { storeName: 'Nuevo' } }));
    await assertFails(updateDoc(doc(as('owner'), 'businesses', BIZ), { ownerId: 'sup' }));
  });

  it('un empleado desactivado pierde el acceso', async () => {
    await env.withSecurityRulesDisabled(ctx => updateDoc(doc(ctx.firestore(), 'users', 'cashier'), { status: 'disabled' }));
    await assertFails(getDoc(doc(as('cashier'), 'businesses', BIZ, 'products', 'p1')));
  });
});
