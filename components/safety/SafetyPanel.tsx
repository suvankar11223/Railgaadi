'use client';

import React, { useState, useCallback, useRef, useEffect } from 'react';
import { Shield, Share2, Check, ExternalLink } from 'lucide-react';
import { LiveJourney } from '@/types/train';
import { SOSButton } from './SOSButton';
import { EmergencyContacts } from './EmergencyContacts';
import { cn } from '@/utils/cn';

interface SafetyPanelProps {
  journey: LiveJourney;
  className?: string;
}

export function SafetyPanel({ journey, className }: SafetyPanelProps) {
  const [sosTriggered, setSosTriggered] = useState(false);
  const [sosCooldown, setSosCooldown] = useState(false);
  const [sosCountdown, setSosCountdown] = useState(0);
  const [shareCopied, setShareCopied] = useState(false);
  const sosTimerRef = useRef<NodeJS.Timeout | null>(null);
  const cooldownTimerRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    return () => {
      if (sosTimerRef.current) clearInterval(sosTimerRef.current);
      if (cooldownTimerRef.current) clearTimeout(cooldownTimerRef.current);
    };
  }, []);

  const buildSOSMessage = useCallback((coords?: { lat: number; lng: number }) => {
    const station = journey.currentStation?.name || journey.previousStation?.name || 'In Transit';
    const time = new Date().toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata' });
    let msg = `SOS! Train ${journey.number} ${journey.name} at ${station} (${journey.delayMinutes} min late). Time: ${time}`;
    if (coords) msg += `. Location: ${coords.lat},${coords.lng}`;
    return msg;
  }, [journey]);

  const sendSOS = useCallback((coords?: { lat: number; lng: number }) => {
    const msg = buildSOSMessage(coords);
    const contacts = JSON.parse(localStorage.getItem('railgaadi-emergency-contacts') || '[]') as { phone: string }[];

    if (contacts.length > 0) {
      window.open(`sms:${contacts[0].phone}?body=${encodeURIComponent(msg)}`, '_blank');
    } else {
      navigator.clipboard.writeText(msg).catch(() => {});
    }

    setSosTriggered(true);
    setSosCooldown(true);
    cooldownTimerRef.current = setTimeout(() => { setSosCooldown(false); setSosTriggered(false); }, 60_000);
  }, [buildSOSMessage]);

  const handleSOS = useCallback(() => {
    if (sosCooldown || sosCountdown > 0) return;

    setSosCooldown(true);
    setSosCountdown(5);
    sosTimerRef.current = setInterval(() => {
      setSosCountdown(prev => {
        if (prev <= 1) {
          clearInterval(sosTimerRef.current!);
          sosTimerRef.current = null;
          if (navigator.geolocation) {
            navigator.geolocation.getCurrentPosition(
              (pos) => sendSOS({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
              () => sendSOS(),
              { timeout: 8000 }
            );
          } else {
            sendSOS();
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  }, [sosCooldown, sosCountdown, sendSOS]);

  const cancelSOS = useCallback(() => {
    if (sosTimerRef.current) {
      clearInterval(sosTimerRef.current);
      sosTimerRef.current = null;
    }
    setSosCountdown(0);
    setSosCooldown(false);
  }, []);

  const handleShare = () => {
    const url = `${window.location.origin}/share/${journey.number}`;
    if (navigator.share) {
      navigator.share({ title: `Track ${journey.name}`, url }).catch(() => {});
    } else {
      navigator.clipboard.writeText(url).catch(() => {});
      setShareCopied(true);
      setTimeout(() => setShareCopied(false), 2000);
    }
  };

  return (
    <div className={cn('glass-panel rounded-2xl p-4 border border-slate-100 dark:border-slate-800 space-y-4', className)}>
      <div className="flex items-center gap-2">
        <Shield className="h-4 w-4 text-rail-blue" />
        <h4 className="text-sm font-bold text-slate-900 dark:text-white">Safety</h4>
      </div>

      {/* SOS Undo Overlay */}
      {sosCountdown > 0 && (
        <div className="rounded-xl bg-red-500/10 border border-red-500/30 p-3 flex items-center justify-between" role="alert" aria-live="assertive">
          <div>
            <p className="text-xs font-bold text-red-700 dark:text-red-400">Sending SOS in {sosCountdown}s...</p>
            <p className="text-[10px] text-red-500">Emergency contacts will be notified</p>
          </div>
          <button onClick={cancelSOS} className="rounded-lg bg-red-500 px-3 py-1.5 text-xs font-bold text-white hover:bg-red-600">
            Cancel
          </button>
        </div>
      )}

      {/* SOS + Share row */}
      <div className="flex items-center gap-2">
        <SOSButton onActivate={handleSOS} />
        <button
          onClick={handleShare}
          className="inline-flex items-center gap-2 rounded-xl bg-slate-100 px-3 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-200 transition-colors dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
        >
          {shareCopied ? <Check className="h-4 w-4" /> : <Share2 className="h-4 w-4" />}
          <span className="hidden sm:inline">{shareCopied ? 'Link Copied!' : 'Share Journey'}</span>
        </button>
        <a
          href="tel:139"
          className="inline-flex items-center gap-2 rounded-xl bg-slate-100 px-3 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-200 transition-colors dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
        >
          <ExternalLink className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Call 139</span>
        </a>
      </div>

      {sosTriggered && (
        <div className="rounded-xl bg-red-500/10 border border-red-500/20 px-3 py-2 text-[11px] text-red-700 dark:text-red-400" role="alert">
          SOS triggered — emergency message sent. Stay safe.
        </div>
      )}

      {/* Emergency Contacts */}
      <EmergencyContacts />
    </div>
  );
}
