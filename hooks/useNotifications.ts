'use client';

import { useState, useEffect, useCallback } from 'react';
import { requestNotificationPermission, onForegroundMessage, revokeToken } from '@/lib/notifications';

const STORAGE_KEY = 'railgaadi-notification-token';

export function useNotifications() {
  const [token, setToken] = useState<string | null>(null);
  const [permission, setPermission] = useState<NotificationPermission>('default');
  const [supported, setSupported] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    setSupported(true);
    setPermission(Notification.permission);

    // Restore saved token
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved && Notification.permission === 'granted') {
      setToken(saved);
    }

    // Register Firebase messaging SW
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/firebase-messaging-sw.js').catch(() => {});
    }

    // Listen for foreground messages
    const unsub = onForegroundMessage((payload) => {
      const title = payload.notification?.title || 'RailGaadi';
      const body = payload.notification?.body || '';
      const trainNumber = payload.data?.trainNumber;
      try {
        new Notification(title, {
          body,
          icon: '/icons/icon-192.png',
          tag: trainNumber || 'railgaadi',
        });
      } catch {
        // Notification API unavailable — silent fail
      }
    });

    return () => { unsub?.(); };
  }, []);

  const requestPermission = useCallback(async () => {
    setLoading(true);
    try {
      const t = await requestNotificationPermission();
      if (t) {
        setToken(t);
        setPermission('granted');
        localStorage.setItem(STORAGE_KEY, t);
      } else {
        setPermission(Notification.permission);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  const disable = useCallback(async () => {
    await revokeToken();
    setToken(null);
    setPermission('default');
    localStorage.removeItem(STORAGE_KEY);
  }, []);

  return { token, permission, supported, loading, requestPermission, disable };
}
