import type { LiveJourney } from '@/types/train';

export interface EmergencyContact {
  id: string;
  name: string;
  phone: string;
  relation: string;
}

const STORAGE_KEY = 'railgaadi-emergency-contacts';
export const MAX_CONTACTS = 5;

export function loadContacts(): EmergencyContact[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]');
    return Array.isArray(saved) ? saved.filter((c) => c && typeof c.phone === 'string') : [];
  } catch {
    return [];
  }
}

export function saveContacts(contacts: EmergencyContact[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(contacts));
  } catch {
    // Storage is blocked or full. The list still works until the page closes.
  }
}

/** Digits with an optional leading +, or null when it is not a phone number. */
export function cleanPhone(input: string): string | null {
  const phone = input.trim().replace(/[\s().-]/g, '');
  return /^\+?\d{3,15}$/.test(phone) ? phone : null;
}

export function sosMessage(journey: LiveJourney, coords?: { lat: number; lng: number }, now = new Date()): string {
  const near = journey.isFallback ? undefined : (journey.currentStation ?? journey.previousStation)?.name;
  const time = now.toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit' });
  const parts = [`I need help. I am on train ${journey.number} ${journey.name}.`];
  if (near) parts.push(`Last station: ${near}.`);
  parts.push(`Time: ${time}.`);
  if (coords) parts.push(`My location: https://maps.google.com/?q=${coords.lat.toFixed(5)},${coords.lng.toFixed(5)}`);
  return parts.join(' ');
}

export const smsLink = (phone: string, message: string) => `sms:${phone}?body=${encodeURIComponent(message)}`;
