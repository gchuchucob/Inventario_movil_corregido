import { Business, Role, MemberStatus, StoreProfile, UserProfile } from '../../types';

/** Colecciones de datos que pertenecen a un negocio. */
export type CollectionName = 'products' | 'customers' | 'transactions';

/**
 * Una escritura atómica. `increment` suma sobre el valor guardado en la base,
 * así dos cajas que venden el mismo producto a la vez no se pisan el stock.
 */
export type WriteOp =
  | { kind: 'set'; col: CollectionName; id: string; data: object }
  | { kind: 'update'; col: CollectionName; id: string; data: object }
  | { kind: 'increment'; col: CollectionName; id: string; fields: Record<string, number> }
  | { kind: 'delete'; col: CollectionName; id: string };

export interface SessionUser {
  uid: string;
  email: string;
}

export interface RegisterOwnerInput {
  name: string;
  email: string;
  password: string;
  businessName: string;
}

export interface RegisterEmployeeInput {
  name: string;
  email: string;
  password: string;
  joinCode: string;
}

export type Unsubscribe = () => void;

export interface Backend {
  /** 'firebase' en producción; 'local' guarda todo en este dispositivo (pruebas). */
  readonly mode: 'firebase' | 'local';

  // Autenticación
  onSessionChange(cb: (user: SessionUser | null) => void): Unsubscribe;
  signIn(email: string, password: string): Promise<void>;
  signOut(): Promise<void>;
  resetPassword(email: string): Promise<void>;
  registerOwner(input: RegisterOwnerInput): Promise<void>;
  registerEmployee(input: RegisterEmployeeInput): Promise<void>;
  /** Nombre del negocio de un código, para confirmar antes de crear la cuenta. */
  lookupJoinCode(code: string): Promise<string | null>;

  // Perfil y equipo
  subscribeProfile(uid: string, cb: (profile: UserProfile | null) => void, onError: (e: Error) => void): Unsubscribe;
  subscribeMembers(businessId: string, cb: (members: UserProfile[]) => void, onError: (e: Error) => void): Unsubscribe;
  updateMember(uid: string, changes: { role?: Exclude<Role, 'owner'>; status?: MemberStatus }): Promise<void>;

  // Negocio
  subscribeBusiness(businessId: string, cb: (business: Business | null) => void, onError: (e: Error) => void): Unsubscribe;
  updateStoreProfile(businessId: string, profile: StoreProfile): Promise<void>;

  // Datos del negocio
  subscribeCollection<T>(businessId: string, col: CollectionName, cb: (items: T[]) => void, onError: (e: Error) => void): Unsubscribe;
  commit(businessId: string, ops: WriteOp[]): Promise<void>;
}
