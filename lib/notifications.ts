import { initializeApp, getApps, FirebaseApp } from 'firebase/app';
import { getMessaging, getToken, onMessage, deleteToken, Messaging } from 'firebase/messaging';

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

// Single Firebase app instance — reuse across hot reloads
export const firebaseApp: FirebaseApp =
  getApps().length === 0
    ? initializeApp(firebaseConfig)
    : getApps()[0];

let messaging: Messaging | null = null;

export function getMessagingInstance(): Messaging | null {
  if (messaging) return messaging;
  if (typeof window === 'undefined') return null;
  if (!firebaseConfig.apiKey) return null;
  try {
    messaging = getMessaging(firebaseApp);
    return messaging;
  } catch {
    return null;
  }
}

export async function requestNotificationPermission(): Promise<string | null> {
  const m = getMessagingInstance();
  if (!m) return null;

  const permission = await Notification.requestPermission();
  if (permission !== 'granted') return null;

  try {
    const token = await getToken(m, {
      vapidKey: process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY || undefined,
    });
    return token;
  } catch (err) {
    console.warn('[notifications] Failed to get FCM token:', err);
    return null;
  }
}

export function onForegroundMessage(cb: (payload: any) => void): (() => void) | null {
  const m = getMessagingInstance();
  if (!m) return null;
  return onMessage(m, cb);
}

export async function revokeToken(): Promise<boolean> {
  const m = getMessagingInstance();
  if (!m) return false;
  try {
    return await deleteToken(m);
  } catch (err) {
    console.warn('[notifications] Failed to revoke token:', err);
    return false;
  }
}
