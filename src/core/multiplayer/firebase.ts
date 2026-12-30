import { getApps, initializeApp, type FirebaseApp, type FirebaseOptions } from 'firebase/app';
import { getAuth, type Auth } from 'firebase/auth';
import {
  getDatabase,
  onValue,
  ref,
  serverTimestamp,
  type Database,
} from 'firebase/database';

export const REQUIRED_FIREBASE_ENV_KEYS = [
  'VITE_FIREBASE_API_KEY',
  'VITE_FIREBASE_AUTH_DOMAIN',
  'VITE_FIREBASE_DATABASE_URL',
  'VITE_FIREBASE_PROJECT_ID',
  'VITE_FIREBASE_STORAGE_BUCKET',
  'VITE_FIREBASE_MESSAGING_SENDER_ID',
  'VITE_FIREBASE_APP_ID',
] as const;

function readEnvValue(key: (typeof REQUIRED_FIREBASE_ENV_KEYS)[number]): string {
  const raw = import.meta.env[key];
  return typeof raw === 'string' ? raw.trim() : '';
}

export function getMissingFirebaseEnvKeys(): string[] {
  return REQUIRED_FIREBASE_ENV_KEYS.filter((key) => readEnvValue(key).length === 0);
}

export function isFirebaseConfigured(): boolean {
  return getMissingFirebaseEnvKeys().length === 0;
}

function buildFirebaseConfig(): FirebaseOptions {
  return {
    apiKey: readEnvValue('VITE_FIREBASE_API_KEY'),
    authDomain: readEnvValue('VITE_FIREBASE_AUTH_DOMAIN'),
    databaseURL: readEnvValue('VITE_FIREBASE_DATABASE_URL'),
    projectId: readEnvValue('VITE_FIREBASE_PROJECT_ID'),
    storageBucket: readEnvValue('VITE_FIREBASE_STORAGE_BUCKET'),
    messagingSenderId: readEnvValue('VITE_FIREBASE_MESSAGING_SENDER_ID'),
    appId: readEnvValue('VITE_FIREBASE_APP_ID'),
  };
}

let cachedApp: FirebaseApp | null = null;
let cachedAuth: Auth | null = null;
let cachedDatabase: Database | null = null;
let serverTimeOffsetMs = 0;
let offsetListenerAttached = false;

export function getFirebaseApp(): FirebaseApp {
  if (!isFirebaseConfigured()) {
    throw new Error('Firebase environment variables are not configured.');
  }
  if (cachedApp) return cachedApp;
  const existing = getApps();
  cachedApp = existing.length > 0 ? existing[0] : initializeApp(buildFirebaseConfig());
  return cachedApp;
}

export function getFirebaseAuth(): Auth {
  if (!cachedAuth) {
    cachedAuth = getAuth(getFirebaseApp());
  }
  return cachedAuth;
}

function ensureServerTimeOffsetListener(db: Database): void {
  if (offsetListenerAttached) return;
  offsetListenerAttached = true;
  try {
    const offsetRef = ref(db, '.info/serverTimeOffset');
    onValue(
      offsetRef,
      (snapshot) => {
        const val = snapshot.val();
        if (typeof val === 'number' && Number.isFinite(val)) {
          serverTimeOffsetMs = val;
        }
      },
      () => {
        // Ignore transient offset read errors; keep last known offset.
      }
    );
  } catch {
    offsetListenerAttached = false;
  }
}

export function getFirebaseDatabase(): Database {
  if (!cachedDatabase) {
    cachedDatabase = getDatabase(getFirebaseApp());
    ensureServerTimeOffsetListener(cachedDatabase);
  }
  return cachedDatabase;
}

/** Current epoch milliseconds adjusted by Firebase's .info/serverTimeOffset. */
export function serverNow(): number {
  return Date.now() + serverTimeOffsetMs;
}

export function getServerTimeOffsetMs(): number {
  return serverTimeOffsetMs;
}

export { serverTimestamp };
