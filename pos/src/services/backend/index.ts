import { createLocalBackend } from './local';
import { Backend } from './types';

export type { Backend, WriteOp, CollectionName, SessionUser } from './types';

/**
 * Con las variables VITE_FIREBASE_* definidas (ver .env.example) usa Firebase.
 * Sin ellas arranca en modo local, útil para probar en un solo dispositivo.
 * Firebase se carga aparte para que el modo local no lo descargue.
 */
export async function loadBackend(): Promise<Backend> {
  const env = import.meta.env;
  if (env.VITE_BACKEND !== 'local' && env.VITE_FIREBASE_API_KEY && env.VITE_FIREBASE_PROJECT_ID) {
    const { createFirebaseBackend } = await import('./firebase');
    return createFirebaseBackend({
      apiKey: env.VITE_FIREBASE_API_KEY,
      authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
      projectId: env.VITE_FIREBASE_PROJECT_ID,
      storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET,
      messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
      appId: env.VITE_FIREBASE_APP_ID,
    });
  }
  return createLocalBackend();
}
