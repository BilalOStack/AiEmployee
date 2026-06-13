import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getMessaging, isSupported, type Messaging } from 'firebase/messaging';

/**
 * Client Firebase SDK. Used for:
 *  - Firebase Auth sign-in (credentials are exchanged for API JWTs)
 *  - Real-time notification subscription (Firestore onSnapshot)
 *  - FCM web push
 * All business reads/writes go through the REST API, not Firestore directly.
 */
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

export const firebaseApp: FirebaseApp = getApps()[0] ?? initializeApp(firebaseConfig);
export const firebaseAuth = getAuth(firebaseApp);
export const firestoreClient = getFirestore(firebaseApp);

export async function getMessagingIfSupported(): Promise<Messaging | null> {
  try {
    return (await isSupported()) ? getMessaging(firebaseApp) : null;
  } catch {
    return null;
  }
}
