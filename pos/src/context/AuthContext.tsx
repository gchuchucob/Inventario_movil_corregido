import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { Business, UserProfile } from '../types';
import { Backend, SessionUser } from '../services/backend';
import { RegisterEmployeeInput, RegisterOwnerInput } from '../services/backend/types';

export type AuthStatus =
  | 'loading'        // comprobando la sesión
  | 'signed_out'     // pantalla de iniciar sesión
  | 'no_profile'     // la cuenta existe pero no tiene perfil (registro incompleto)
  | 'pending'        // empleado esperando que el encargado lo apruebe
  | 'disabled'       // acceso retirado por el encargado
  | 'ready';         // puede usar el POS

interface AuthContextType {
  backend: Backend;
  status: AuthStatus;
  user: SessionUser | null;
  profile: UserProfile | null;
  business: Business | null;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  registerOwner: (input: RegisterOwnerInput) => Promise<void>;
  registerEmployee: (input: RegisterEmployeeInput) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ backend: Backend; children: React.ReactNode }> = ({ backend, children }) => {
  const [user, setUser] = useState<SessionUser | null | undefined>(undefined);
  const [profile, setProfile] = useState<UserProfile | null | undefined>(undefined);
  const [business, setBusiness] = useState<Business | null | undefined>(undefined);

  useEffect(() => backend.onSessionChange(setUser), [backend]);

  useEffect(() => {
    if (!user) {
      setProfile(user === null ? null : undefined);
      return;
    }
    setProfile(undefined);
    return backend.subscribeProfile(user.uid, setProfile, () => setProfile(null));
  }, [backend, user]);

  const businessId = profile?.status === 'active' ? profile.businessId : null;
  useEffect(() => {
    if (!businessId) {
      setBusiness(null);
      return;
    }
    setBusiness(undefined);
    return backend.subscribeBusiness(businessId, setBusiness, () => setBusiness(null));
  }, [backend, businessId]);

  const status: AuthStatus = useMemo(() => {
    if (user === undefined) return 'loading';
    if (user === null) return 'signed_out';
    if (profile === undefined) return 'loading';
    if (profile === null) return 'no_profile';
    if (profile.status === 'pending') return 'pending';
    if (profile.status === 'disabled') return 'disabled';
    if (business === undefined) return 'loading';
    if (business === null) return 'no_profile';
    return 'ready';
  }, [user, profile, business]);

  const value: AuthContextType = {
    backend,
    status,
    user: user ?? null,
    profile: profile ?? null,
    business: business ?? null,
    signIn: (email, password) => backend.signIn(email, password),
    signOut: () => backend.signOut(),
    resetPassword: email => backend.resetPassword(email),
    registerOwner: input => backend.registerOwner(input),
    registerEmployee: input => backend.registerEmployee(input),
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth debe usarse dentro de un AuthProvider');
  return context;
};

/** Traduce los códigos de error de autenticación a mensajes para el usuario. */
export function authErrorMessage(error: unknown): string {
  const code = (error as { code?: string; message?: string })?.code ?? (error as Error)?.message ?? '';
  const messages: Record<string, string> = {
    'auth/invalid-credential': 'Correo o contraseña incorrectos.',
    'auth/invalid-login-credentials': 'Correo o contraseña incorrectos.',
    'auth/wrong-password': 'Correo o contraseña incorrectos.',
    'auth/user-not-found': 'Correo o contraseña incorrectos.',
    'auth/invalid-email': 'El correo no es válido.',
    'auth/email-already-in-use': 'Ya existe una cuenta con ese correo. Inicia sesión.',
    'auth/weak-password': 'La contraseña debe tener al menos 6 caracteres.',
    'auth/too-many-requests': 'Demasiados intentos. Espera unos minutos e inténtalo de nuevo.',
    'auth/network-request-failed': 'Sin conexión a internet. Revisa tu señal e inténtalo de nuevo.',
    'local/reset-unavailable': 'En modo local no se puede recuperar la contraseña por correo.',
    JOIN_CODE_NOT_FOUND: 'Ese código de negocio no existe. Pídele el código correcto al encargado.',
  };
  return messages[code] ?? 'No se pudo completar. Inténtalo de nuevo.';
}
