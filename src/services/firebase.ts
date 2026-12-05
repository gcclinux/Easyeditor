/**
 * Firebase initialization for EasyTeam and opt-in analytics.
 */

import { initializeApp, getApps } from 'firebase/app';
import { getAuth, signInAnonymously } from 'firebase/auth';
import { getDatabase } from 'firebase/database';

const firebaseConfig = {
  projectId: import.meta.env.VITE_EASYEDITOR_FIREBASE_PROJECT_ID || 'easyedit-cloud',
  databaseURL: import.meta.env.VITE_EASYEDITOR_FIREBASE_DATABASE_URL || 'https://easyeditor-app-rtdb.firebaseio.com',
  apiKey: import.meta.env.VITE_EASYEDITOR_FIREBASE_API_KEY || '',
  appId: import.meta.env.VITE_EASYEDITOR_FIREBASE_APP_ID || '',
};

const app = getApps().find(existing => existing.name === 'easyeditor') || initializeApp(firebaseConfig, 'easyeditor');

export const database = getDatabase(app);

let pendingSignIn: Promise<void> | null = null;

export async function ensureFirebaseUser(): Promise<string> {
  const auth = getAuth(app);
  await auth.authStateReady();
  if (!auth.currentUser) {
    if (!pendingSignIn) {
      pendingSignIn = signInAnonymously(auth)
        .then(() => undefined)
        .finally(() => { pendingSignIn = null; });
    }
    await pendingSignIn;
  }
  if (!auth.currentUser) throw new Error('Firebase authentication did not complete');
  return auth.currentUser.uid;
}

export default app;
