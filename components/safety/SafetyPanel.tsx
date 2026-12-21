'use client';

import React, { useEffect, useState } from 'react';
import { AlertTriangle, Check, Copy, MessageSquare, Phone, Share2, Shield } from 'lucide-react';
import { loadContacts, saveContacts, smsLink, sosMessage, type EmergencyContact } from '@/lib/emergency';
import { useI18n } from '@/lib/i18n';
import type { LiveJourney } from '@/types/train';
import { cn } from '@/utils/cn';
import { shareLink } from '@/utils/share';
import { EmergencyContacts } from './EmergencyContacts';

const quiet =
  'inline-flex items-center gap-2 rounded-xl bg-slate-100 px-3 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700';
const urgent = 'flex min-h-12 items-center justify-center gap-2 rounded-xl bg-red-600 px-4 py-3 text-sm font-bold text-white hover:bg-red-700';

/**
 * A website cannot send a text or place a call by itself, so SOS opens large buttons
 * that start each one on the phone. The wording must never suggest help was already contacted.
 */
export function SafetyPanel({ journey, className }: { journey: LiveJourney; className?: string }) {
  const { t } = useI18n();
  const [contacts, setContacts] = useState<EmergencyContact[]>([]);
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{ lat: number; lng: number }>();
  const [copied, setCopied] = useState<'message' | 'link' | null>(null);

  // Saved contacts exist only in the browser, so they load after the first render.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setContacts(loadContacts()), []);

  const openSos = () => {
    setOpen(true);
    navigator.geolocation?.getCurrentPosition(
      ({ coords: c }) => setCoords({ lat: c.latitude, lng: c.longitude }),
      () => undefined,
      { timeout: 10_000, enableHighAccuracy: true },
    );
  };

  const flash = (what: 'message' | 'link') => {
    setCopied(what);
    setTimeout(() => setCopied(null), 2000);
  };
  const message = sosMessage(journey, coords);

  return (
    <section className={cn('glass-panel rounded-2xl p-4 border border-slate-100 dark:border-slate-800 space-y-4', className)}>
      <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
        <Shield className="h-4 w-4 text-rail-blue" /> {t('safety.title')}
      </h3>

      <div className="flex flex-wrap items-center gap-2">
        <button
          onClick={() => (open ? setOpen(false) : openSos())}
          aria-expanded={open}
          className="inline-flex items-center gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-xs font-bold text-red-700 hover:bg-red-500/20 dark:text-red-300"
        >
          <AlertTriangle className="h-4 w-4" /> {t('safety.sos')}
        </button>
        <a href="tel:139" className={quiet}>
          <Phone className="h-4 w-4" /> {t('safety.call139')}
        </a>
        <button
          className={quiet}
          onClick={async () => {
            if (await shareLink(`${window.location.origin}/share/${journey.number}`, `Track ${journey.name}`)) flash('link');
          }}
        >
          {copied === 'link' ? <Check className="h-4 w-4" /> : <Share2 className="h-4 w-4" />}
          {copied === 'link' ? 'Link copied' : t('safety.share')}
        </button>
      </div>

      {open && (
        <div className="space-y-3 rounded-xl border border-red-500/30 bg-red-500/5 p-3">
          <p className="text-sm font-semibold text-slate-900 dark:text-white">
            No one has been contacted yet. Tap a button below.
          </p>
          <div className="grid gap-2 sm:grid-cols-2">
            <a href="tel:112" className={urgent}><Phone className="h-4 w-4" /> Call 112 (emergency)</a>
            <a href="tel:139" className={urgent}><Phone className="h-4 w-4" /> Call 139 (railway helpline)</a>
            {contacts.map((c) => (
              <a key={c.id} href={smsLink(c.phone, message)} className={urgent}>
                <MessageSquare className="h-4 w-4" /> Text {c.name}
              </a>
            ))}
          </div>
          {contacts.length === 0 && (
            <p className="text-xs text-slate-600 dark:text-slate-300">Add contacts below to text them from here.</p>
          )}
          <div className="rounded-lg bg-white/70 p-3 text-xs text-slate-700 dark:bg-slate-900/60 dark:text-slate-200">
            <p>{message}</p>
            <p className="mt-1 text-slate-500 dark:text-slate-400">
              {coords ? 'Your location is included.' : 'Your location is added if you allow it.'}
            </p>
            <button
              className="mt-2 inline-flex items-center gap-1.5 font-semibold text-rail-blue"
              onClick={() => navigator.clipboard?.writeText(message).then(() => flash('message'), () => undefined)}
            >
              <Copy className="h-3.5 w-3.5" /> {copied === 'message' ? 'Copied' : 'Copy message'}
            </button>
          </div>
        </div>
      )}

      <EmergencyContacts
        contacts={contacts}
        onChange={(next) => {
          setContacts(next);
          saveContacts(next);
        }}
      />
    </section>
  );
}
