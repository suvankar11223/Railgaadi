importScripts('https://www.gstatic.com/firebasejs/10.7.0/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.7.0/firebase-messaging-compat.js');

const FIREBASE_CONFIG_URL = '/api/firebase-config';

let messagingInitialized = false;

async function initFirebase() {
  if (messagingInitialized) return;

  try {
    const res = await fetch(FIREBASE_CONFIG_URL);
    if (!res.ok) {
      console.warn('[SW] Firebase config fetch failed:', res.status);
      return;
    }

    const config = await res.json();
    if (!config?.apiKey) {
      console.warn('[SW] Firebase config missing apiKey');
      return;
    }

    if (!firebase.apps.length) {
      firebase.initializeApp(config);
    }

    const messaging = firebase.messaging();
    messagingInitialized = true;

    messaging.onBackgroundMessage((payload) => {
      const title = payload.notification?.title || 'RailGaadi';
      const options = {
        body: payload.notification?.body || '',
        icon: '/icons/icon-192.png',
        badge: '/icons/icon-192.png',
        data: payload.data,
        tag: payload.data?.trainNumber || 'railgaadi',
      };
      self.registration.showNotification(title, options);
    });
  } catch (err) {
    console.error('[SW] Firebase init failed:', err);
  }
}

self.addEventListener('install', (event) => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    self.clients.claim().then(() => initFirebase())
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const trainNumber = event.notification.data?.trainNumber;
  const url = trainNumber ? `/train/${trainNumber}` : '/';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if (client.url.includes(url) && 'focus' in client) {
          return client.focus();
        }
      }
      return self.clients.openWindow(url);
    })
  );
});
