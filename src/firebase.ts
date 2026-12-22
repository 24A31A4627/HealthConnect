import { getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import {
  browserLocalPersistence,
  browserPopupRedirectResolver,
  getAuth,
  indexedDBLocalPersistence,
  initializeAuth,
  setPersistence,
  type Auth,
} from 'firebase/auth';
import { doc, getDocFromServer, getFirestore, type Firestore } from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

interface RuntimeFirebaseConfig {
  projectId: string;
  appId: string;
  apiKey: string;
  authDomain: string;
  firestoreDatabaseId?: string;
  storageBucket?: string;
  messagingSenderId?: string;
  measurementId?: string;
}

function getBuildTimeApiKey(): string {
  const raw = (firebaseConfig.apiKey || import.meta.env.VITE_FIREBASE_API_KEY || '').trim();
  return raw && raw !== 'MY_FIREBASE_API_KEY' ? raw : '';
}

function computeMissingFields(cfg: RuntimeFirebaseConfig): string[] {
  return [
    !cfg.projectId?.trim() ? 'projectId' : '',
    !cfg.appId?.trim() ? 'appId' : '',
    !cfg.apiKey?.trim() ? 'apiKey' : '',
    !cfg.authDomain?.trim() ? 'authDomain' : '',
  ].filter(Boolean);
}

let activeConfig: RuntimeFirebaseConfig = {
  projectId: (firebaseConfig.projectId || '').trim(),
  appId: (firebaseConfig.appId || '').trim(),
  apiKey: getBuildTimeApiKey(),
  authDomain: (firebaseConfig.authDomain || '').trim(),
  firestoreDatabaseId: (firebaseConfig.firestoreDatabaseId || '').trim() || '(default)',
  storageBucket: (firebaseConfig.storageBucket || '').trim(),
  messagingSenderId: (firebaseConfig.messagingSenderId || '').trim(),
  measurementId: (firebaseConfig.measurementId || '').trim(),
};

export const FIREBASE_PROJECT_ID = activeConfig.projectId;
export let missingFirebaseConfigFields: string[] = computeMissingFields(activeConfig);
export let isFirebaseConfigured = missingFirebaseConfigFields.length === 0;
export let hasExplicitDatabaseId = Boolean(activeConfig.firestoreDatabaseId?.trim());

let app: FirebaseApp | null = null;
let db: Firestore | null = null;
let auth: Auth | null = null;
let runtimeInitPromise: Promise<boolean> | null = null;

function initializeFromConfig(cfg: RuntimeFirebaseConfig): boolean {
  activeConfig = cfg;
  missingFirebaseConfigFields = computeMissingFields(cfg);
  isFirebaseConfigured = missingFirebaseConfigFields.length === 0;
  hasExplicitDatabaseId = Boolean(cfg.firestoreDatabaseId?.trim());

  if (!isFirebaseConfigured) {
    return false;
  }

  if (!app) {
    const existingApps = getApps();
    app =
      existingApps.length > 0
        ? existingApps[0]
        : initializeApp({
            projectId: cfg.projectId,
            appId: cfg.appId,
            apiKey: cfg.apiKey,
            authDomain: cfg.authDomain,
            storageBucket: cfg.storageBucket || undefined,
            messagingSenderId: cfg.messagingSenderId || undefined,
            measurementId: cfg.measurementId || undefined,
          });
  }

  if (!db) {
    db = getFirestore(app, cfg.firestoreDatabaseId?.trim() || '(default)');
  }

  if (!auth) {
    try {
      auth = initializeAuth(app, {
        persistence: [indexedDBLocalPersistence, browserLocalPersistence],
        popupRedirectResolver: browserPopupRedirectResolver,
      });
    } catch {
      auth = getAuth(app);
      void setPersistence(auth, indexedDBLocalPersistence).catch(() =>
        setPersistence(auth!, browserLocalPersistence).catch(() => undefined),
      );
    }
  }

  return true;
}

if (isFirebaseConfigured) {
  initializeFromConfig(activeConfig);
  void testConnection();
}

export async function ensureFirebaseInitialized(): Promise<boolean> {
  if (isFirebaseConfigured && app && db && auth) {
    return true;
  }
  if (typeof window === 'undefined') {
    return isFirebaseConfigured;
  }
  if (!runtimeInitPromise) {
    runtimeInitPromise = (async () => {
      const controller = new AbortController();
      const timer = window.setTimeout(() => controller.abort(), 3000);
      try {
        const res = await fetch('/api/firebase-config', {
          cache: 'no-store',
          signal: controller.signal,
        });
        if (!res.ok) return isFirebaseConfigured;
        const data = (await res.json()) as {
          config?: Partial<RuntimeFirebaseConfig>;
        };
        const runtimeCfg = data?.config;
        if (!runtimeCfg) return isFirebaseConfigured;

        const merged: RuntimeFirebaseConfig = {
          projectId: activeConfig.projectId || (runtimeCfg.projectId || '').trim(),
          appId: activeConfig.appId || (runtimeCfg.appId || '').trim(),
          apiKey:
            activeConfig.apiKey ||
            ((runtimeCfg.apiKey || '').trim() !== 'MY_FIREBASE_API_KEY'
              ? (runtimeCfg.apiKey || '').trim()
              : ''),
          authDomain: activeConfig.authDomain || (runtimeCfg.authDomain || '').trim(),
          firestoreDatabaseId:
            activeConfig.firestoreDatabaseId || (runtimeCfg.firestoreDatabaseId || '').trim() || '(default)',
          storageBucket: activeConfig.storageBucket || (runtimeCfg.storageBucket || '').trim(),
          messagingSenderId: activeConfig.messagingSenderId || (runtimeCfg.messagingSenderId || '').trim(),
          measurementId: activeConfig.measurementId || (runtimeCfg.measurementId || '').trim(),
        };

        const ready = initializeFromConfig(merged);
        if (ready) {
          void testConnection();
        }
        return ready;
      } catch {
        return isFirebaseConfigured;
      } finally {
        window.clearTimeout(timer);
      }
    })();
  }
  return runtimeInitPromise;
}

export { app, auth, db };

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth?.currentUser?.uid,
      email: auth?.currentUser?.email,
      emailVerified: auth?.currentUser?.emailVerified,
      isAnonymous: auth?.currentUser?.isAnonymous,
      tenantId: auth?.currentUser?.tenantId,
      providerInfo:
        auth?.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  if (!db || !isFirebaseConfigured) return;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
