import { readFileSync } from 'node:fs';
import { cert, getApps, initializeApp, type ServiceAccount } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { getMessaging } from 'firebase-admin/messaging';
import { getStorage } from 'firebase-admin/storage';
import { env } from './env.js';

function loadServiceAccount(): ServiceAccount | undefined {
  if (env.FIREBASE_SERVICE_ACCOUNT_JSON) {
    return JSON.parse(env.FIREBASE_SERVICE_ACCOUNT_JSON) as ServiceAccount;
  }
  if (env.FIREBASE_SERVICE_ACCOUNT_PATH) {
    return JSON.parse(readFileSync(env.FIREBASE_SERVICE_ACCOUNT_PATH, 'utf-8')) as ServiceAccount;
  }
  // Fall back to Application Default Credentials (e.g. on Cloud Run / GCE).
  return undefined;
}

const serviceAccount = loadServiceAccount();

const app =
  getApps()[0] ??
  initializeApp({
    ...(serviceAccount ? { credential: cert(serviceAccount) } : {}),
    projectId: env.FIREBASE_PROJECT_ID,
    storageBucket: env.FIREBASE_STORAGE_BUCKET,
  });

export const firebaseAuth = getAuth(app);
export const firestore = getFirestore(app);
export const storage = getStorage(app);
export const messaging = getMessaging(app);

firestore.settings({ ignoreUndefinedProperties: true });
