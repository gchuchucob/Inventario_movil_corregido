import { initializeApp, FirebaseOptions } from 'firebase/app';
import {
  getAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signOut as fbSignOut,
  updateProfile,
  deleteUser,
} from 'firebase/auth';
import {
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  doc,
  collection,
  getDoc,
  onSnapshot,
  query,
  where,
  writeBatch,
  increment,
  updateDoc,
} from 'firebase/firestore';
import { Business, StoreProfile, UserProfile } from '../../types';
import { createStoreProfile } from '../../lib/defaults';
import { createId, createJoinCode, normalizeJoinCode } from '../../lib/storage';
import { Backend, CollectionName, WriteOp } from './types';

/**
 * Backend de producción: Firebase Auth + Firestore.
 *
 * Estructura en Firestore:
 *   users/{uid}                         perfil, negocio y rol
 *   businesses/{businessId}             nombre, encargado, código y perfil de tienda
 *   businesses/{businessId}/products    inventario
 *   businesses/{businessId}/customers   clientes (CRM)
 *   businesses/{businessId}/transactions ventas
 *   joinCodes/{code}                    código de invitación -> negocio
 *
 * La caché persistente permite vender sin internet: las ventas se guardan en
 * el dispositivo y se suben solas cuando vuelve la conexión.
 */
export function createFirebaseBackend(options: FirebaseOptions): Backend {
  const app = initializeApp(options);
  const auth = getAuth(app);
  const db = initializeFirestore(app, {
    ignoreUndefinedProperties: true,
    localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
  });

  const colRef = (businessId: string, col: CollectionName) =>
    collection(db, 'businesses', businessId, col);

  async function createAccount(email: string, password: string, name: string) {
    const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
    await updateProfile(cred.user, { displayName: name });
    return cred.user;
  }

  return {
    mode: 'firebase',

    onSessionChange(cb) {
      return onAuthStateChanged(auth, user =>
        cb(user ? { uid: user.uid, email: user.email ?? '' } : null)
      );
    },

    async signIn(email, password) {
      await signInWithEmailAndPassword(auth, email.trim(), password);
    },

    async signOut() {
      await fbSignOut(auth);
    },

    async resetPassword(email) {
      await sendPasswordResetEmail(auth, email.trim());
    },

    async registerOwner({ name, email, password, businessName }) {
      const user = await createAccount(email, password, name);
      const businessId = createId('biz');
      const joinCode = createJoinCode();
      const now = new Date().toISOString();
      const business: Omit<Business, 'id'> = {
        name: businessName,
        ownerId: user.uid,
        joinCode,
        profile: createStoreProfile(businessName),
        createdAt: now,
      };
      const profile: UserProfile = {
        uid: user.uid,
        name,
        email: user.email ?? email.trim(),
        businessId,
        role: 'owner',
        status: 'active',
        createdAt: now,
      };
      const batch = writeBatch(db);
      batch.set(doc(db, 'businesses', businessId), business);
      batch.set(doc(db, 'joinCodes', joinCode), { businessId, businessName });
      batch.set(doc(db, 'users', user.uid), profile);
      try {
        await batch.commit();
      } catch (error) {
        // Sin negocio la cuenta queda inservible: se borra para poder reintentar.
        await deleteUser(user).catch(() => undefined);
        throw error;
      }
    },

    async registerEmployee({ name, email, password, joinCode }) {
      const code = normalizeJoinCode(joinCode);
      const codeSnap = await getDoc(doc(db, 'joinCodes', code));
      if (!codeSnap.exists()) throw new Error('JOIN_CODE_NOT_FOUND');
      const { businessId } = codeSnap.data() as { businessId: string };
      const user = await createAccount(email, password, name);
      const profile: UserProfile = {
        uid: user.uid,
        name,
        email: user.email ?? email.trim(),
        businessId,
        role: 'cashier',
        status: 'pending',
        joinCode: code,
        createdAt: new Date().toISOString(),
      };
      const batch = writeBatch(db);
      batch.set(doc(db, 'users', user.uid), profile);
      try {
        await batch.commit();
      } catch (error) {
        await deleteUser(user).catch(() => undefined);
        throw error;
      }
    },

    async lookupJoinCode(code) {
      const snap = await getDoc(doc(db, 'joinCodes', normalizeJoinCode(code)));
      return snap.exists() ? String((snap.data() as { businessName?: string }).businessName ?? '') : null;
    },

    subscribeProfile(uid, cb, onError) {
      return onSnapshot(
        doc(db, 'users', uid),
        snap => cb(snap.exists() ? (snap.data() as UserProfile) : null),
        onError
      );
    },

    subscribeMembers(businessId, cb, onError) {
      return onSnapshot(
        query(collection(db, 'users'), where('businessId', '==', businessId)),
        snap => cb(snap.docs.map(d => d.data() as UserProfile)),
        onError
      );
    },

    async updateMember(uid, changes) {
      await updateDoc(doc(db, 'users', uid), changes);
    },

    subscribeBusiness(businessId, cb, onError) {
      return onSnapshot(
        doc(db, 'businesses', businessId),
        snap => cb(snap.exists() ? ({ id: snap.id, ...snap.data() } as Business) : null),
        onError
      );
    },

    async updateStoreProfile(businessId, profile: StoreProfile) {
      await updateDoc(doc(db, 'businesses', businessId), { profile, name: profile.storeName });
    },

    subscribeCollection<T>(businessId: string, col: CollectionName, cb: (items: T[]) => void, onError: (e: Error) => void) {
      return onSnapshot(
        colRef(businessId, col),
        snap => cb(snap.docs.map(d => ({ ...d.data(), id: d.id }) as T)),
        onError
      );
    },

    async commit(businessId, ops: WriteOp[]) {
      const batch = writeBatch(db);
      for (const op of ops) {
        const ref = doc(colRef(businessId, op.col), op.id);
        switch (op.kind) {
          case 'set':
            batch.set(ref, op.data);
            break;
          case 'update':
            batch.update(ref, op.data as Record<string, unknown>);
            break;
          case 'increment':
            batch.update(
              ref,
              Object.fromEntries(Object.entries(op.fields).map(([k, v]) => [k, increment(v)]))
            );
            break;
          case 'delete':
            batch.delete(ref);
            break;
        }
      }
      await batch.commit();
    },
  };
}
