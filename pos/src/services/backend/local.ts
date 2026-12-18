import { Business, UserProfile } from '../../types';
import { createStoreProfile } from '../../lib/defaults';
import { createId, createJoinCode, isArray, isObject, loadJSON, normalizeJoinCode } from '../../lib/storage';
import { Backend, CollectionName, SessionUser, WriteOp } from './types';

/**
 * Backend local: guarda todo en este navegador. Sirve para probar el sistema
 * sin configurar Firebase. No sincroniza entre dispositivos y las cuentas
 * solo existen en este equipo.
 */

const PREFIX = 'pos_local_';
const KEYS = {
  accounts: `${PREFIX}accounts`,
  session: `${PREFIX}session`,
  users: `${PREFIX}users`,
  businesses: `${PREFIX}businesses`,
  joinCodes: `${PREFIX}join_codes`,
  col: (businessId: string, col: CollectionName) => `${PREFIX}${businessId}_${col}`,
};

type Accounts = Record<string, { uid: string; passwordHash: string }>;
type Doc = Record<string, unknown> & { id: string };

const listeners = new Map<string, Set<() => void>>();

function emit(key: string) {
  listeners.get(key)?.forEach(fn => fn());
}

function watch(key: string, fn: () => void): () => void {
  if (!listeners.has(key)) listeners.set(key, new Set());
  listeners.get(key)!.add(fn);
  // Otras pestañas del mismo navegador.
  const onStorage = (e: StorageEvent) => {
    if (e.key === key) fn();
  };
  window.addEventListener('storage', onStorage);
  fn();
  return () => {
    listeners.get(key)?.delete(fn);
    window.removeEventListener('storage', onStorage);
  };
}

function read<T>(key: string, fallback: T): T {
  return loadJSON<T>(key, fallback, Array.isArray(fallback) ? isArray : isObject);
}

function write(key: string, value: unknown) {
  localStorage.setItem(key, JSON.stringify(value));
  emit(key);
}

async function hashPassword(email: string, password: string): Promise<string> {
  const data = new TextEncoder().encode(`${email}:${password}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
}

function authError(code: string): Error {
  const error = new Error(code);
  (error as Error & { code: string }).code = code;
  return error;
}

export function createLocalBackend(): Backend {
  const sessionListeners = new Set<(user: SessionUser | null) => void>();

  const currentSession = (): SessionUser | null =>
    loadJSON<SessionUser | null>(KEYS.session, null, isObject);

  const setSession = (user: SessionUser | null) => {
    if (user) localStorage.setItem(KEYS.session, JSON.stringify(user));
    else localStorage.removeItem(KEYS.session);
    sessionListeners.forEach(fn => fn(user));
  };

  async function createAccount(email: string, password: string): Promise<SessionUser> {
    const normalized = email.trim().toLowerCase();
    if (password.length < 6) throw authError('auth/weak-password');
    const accounts = read<Accounts>(KEYS.accounts, {});
    if (accounts[normalized]) throw authError('auth/email-already-in-use');
    const uid = createId('user');
    accounts[normalized] = { uid, passwordHash: await hashPassword(normalized, password) };
    write(KEYS.accounts, accounts);
    return { uid, email: normalized };
  }

  function saveUser(profile: UserProfile) {
    const users = read<Record<string, UserProfile>>(KEYS.users, {});
    users[profile.uid] = profile;
    write(KEYS.users, users);
  }

  return {
    mode: 'local',

    onSessionChange(cb) {
      sessionListeners.add(cb);
      cb(currentSession());
      return () => sessionListeners.delete(cb);
    },

    async signIn(email, password) {
      const normalized = email.trim().toLowerCase();
      const account = read<Accounts>(KEYS.accounts, {})[normalized];
      if (!account || account.passwordHash !== (await hashPassword(normalized, password))) {
        throw authError('auth/invalid-credential');
      }
      setSession({ uid: account.uid, email: normalized });
    },

    async signOut() {
      setSession(null);
    },

    async resetPassword() {
      throw authError('local/reset-unavailable');
    },

    async registerOwner({ name, email, password, businessName }) {
      const session = await createAccount(email, password);
      const businessId = createId('biz');
      const joinCode = createJoinCode();
      const now = new Date().toISOString();
      const businesses = read<Record<string, Business>>(KEYS.businesses, {});
      businesses[businessId] = {
        id: businessId,
        name: businessName,
        ownerId: session.uid,
        joinCode,
        profile: createStoreProfile(businessName),
        createdAt: now,
      };
      write(KEYS.businesses, businesses);
      write(KEYS.joinCodes, { ...read<Record<string, string>>(KEYS.joinCodes, {}), [joinCode]: businessId });
      saveUser({
        uid: session.uid,
        name,
        email: session.email,
        businessId,
        role: 'owner',
        status: 'active',
        createdAt: now,
      });
      setSession(session);
    },

    async registerEmployee({ name, email, password, joinCode }) {
      const code = normalizeJoinCode(joinCode);
      const businessId = read<Record<string, string>>(KEYS.joinCodes, {})[code];
      if (!businessId) throw authError('JOIN_CODE_NOT_FOUND');
      const session = await createAccount(email, password);
      saveUser({
        uid: session.uid,
        name,
        email: session.email,
        businessId,
        role: 'cashier',
        status: 'pending',
        joinCode: code,
        createdAt: new Date().toISOString(),
      });
      setSession(session);
    },

    async lookupJoinCode(code) {
      const businessId = read<Record<string, string>>(KEYS.joinCodes, {})[normalizeJoinCode(code)];
      if (!businessId) return null;
      return read<Record<string, Business>>(KEYS.businesses, {})[businessId]?.name ?? '';
    },

    subscribeProfile(uid, cb) {
      return watch(KEYS.users, () => cb(read<Record<string, UserProfile>>(KEYS.users, {})[uid] ?? null));
    },

    subscribeMembers(businessId, cb) {
      return watch(KEYS.users, () =>
        cb(Object.values(read<Record<string, UserProfile>>(KEYS.users, {})).filter(u => u.businessId === businessId))
      );
    },

    async updateMember(uid, changes) {
      const users = read<Record<string, UserProfile>>(KEYS.users, {});
      if (!users[uid] || users[uid].role === 'owner') return;
      users[uid] = { ...users[uid], ...changes };
      write(KEYS.users, users);
    },

    subscribeBusiness(businessId, cb) {
      return watch(KEYS.businesses, () => cb(read<Record<string, Business>>(KEYS.businesses, {})[businessId] ?? null));
    },

    async updateStoreProfile(businessId, profile) {
      const businesses = read<Record<string, Business>>(KEYS.businesses, {});
      if (!businesses[businessId]) return;
      businesses[businessId] = { ...businesses[businessId], profile, name: profile.storeName };
      write(KEYS.businesses, businesses);
    },

    subscribeCollection<T>(businessId: string, col: CollectionName, cb: (items: T[]) => void) {
      const key = KEYS.col(businessId, col);
      return watch(key, () => cb(read<Doc[]>(key, []) as unknown as T[]));
    },

    async commit(businessId, ops: WriteOp[]) {
      const touched = new Map<string, Doc[]>();
      const load = (col: CollectionName) => {
        const key = KEYS.col(businessId, col);
        if (!touched.has(key)) touched.set(key, read<Doc[]>(key, []));
        return touched.get(key)!;
      };
      for (const op of ops) {
        const docs = load(op.col);
        const index = docs.findIndex(d => d.id === op.id);
        switch (op.kind) {
          case 'set': {
            const next = { ...(op.data as Record<string, unknown>), id: op.id };
            if (index >= 0) docs[index] = next;
            else docs.unshift(next);
            break;
          }
          case 'update':
            if (index >= 0) docs[index] = { ...docs[index], ...(op.data as Record<string, unknown>), id: op.id };
            break;
          case 'increment':
            if (index >= 0) {
              const next = { ...docs[index] };
              for (const [field, delta] of Object.entries(op.fields)) {
                next[field] = Number(next[field] ?? 0) + delta;
              }
              docs[index] = next;
            }
            break;
          case 'delete':
            if (index >= 0) docs.splice(index, 1);
            break;
        }
      }
      touched.forEach((docs, key) => write(key, docs));
    },
  };
}
