import { onAuthStateChanged, signInAnonymously } from 'firebase/auth';
import { getFirebaseAuth, isFirebaseConfigured } from './firebase';

let pendingSignIn: Promise<string> | null = null;

/**
 * Ensures the browser has an authenticated Firebase Anonymous UID without any login screen.
 * Concurrent calls share one in-flight sign-in promise.
 */
export async function ensureAnonymousAuth(): Promise<string> {
  if (!isFirebaseConfigured()) {
    throw new Error('Firebase is not configured.');
  }

  const auth = getFirebaseAuth();
  if (auth.currentUser?.uid) {
    return auth.currentUser.uid;
  }

  if (pendingSignIn) {
    return pendingSignIn;
  }

  pendingSignIn = (async () => {
    // Wait briefly for Firebase Auth persistence to hydrate an existing anonymous session before creating a new UID.
    const existingUid = await new Promise<string | null>((resolve) => {
      let settled = false;
      const timer = window.setTimeout(() => {
        if (!settled) {
          settled = true;
          unsubscribe();
          resolve(auth.currentUser?.uid ?? null);
        }
      }, 1200);

      const unsubscribe = onAuthStateChanged(
        auth,
        (user) => {
          if (!settled) {
            settled = true;
            window.clearTimeout(timer);
            unsubscribe();
            resolve(user?.uid ?? null);
          }
        },
        () => {
          if (!settled) {
            settled = true;
            window.clearTimeout(timer);
            unsubscribe();
            resolve(null);
          }
        }
      );
    });

    if (existingUid) {
      return existingUid;
    }

    const credential = await signInAnonymously(auth);
    return credential.user.uid;
  })();

  try {
    return await pendingSignIn;
  } finally {
    pendingSignIn = null;
  }
}

export function getCurrentAuthUid(): string | null {
  if (!isFirebaseConfigured()) return null;
  try {
    return getFirebaseAuth().currentUser?.uid ?? null;
  } catch {
    return null;
  }
}
