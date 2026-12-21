'use client';

import React, { useState } from 'react';
import { Users, Plus, Trash2, Phone } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { cleanPhone, MAX_CONTACTS, type EmergencyContact } from '@/lib/emergency';
import { cn } from '@/utils/cn';

interface EmergencyContactsProps {
  contacts: EmergencyContact[];
  onChange: (contacts: EmergencyContact[]) => void;
  className?: string;
}

export function EmergencyContacts({ contacts, onChange, className }: EmergencyContactsProps) {
  const { t } = useI18n();
  const [error, setError] = useState('');
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ name: '', phone: '', relation: '' });

  const add = () => {
    const phone = cleanPhone(form.phone);
    if (!form.name.trim() || !phone) {
      setError('Enter a name and a valid phone number.');
      return;
    }
    onChange([...contacts, { id: crypto.randomUUID(), name: form.name.trim(), phone, relation: form.relation.trim() }]);
    setForm({ name: '', phone: '', relation: '' });
    setError('');
    setAdding(false);
  };

  return (
    <div className={cn('glass-panel rounded-2xl p-4 border border-slate-100 dark:border-slate-800', className)}>
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <Users className="h-4 w-4 text-rail-blue" />
          <h4 className="text-sm font-bold text-slate-900 dark:text-white">{t('safety.contacts')}</h4>
        </div>
        <button
          disabled={contacts.length >= MAX_CONTACTS}
          onClick={() => setAdding(!adding)}
          className="inline-flex items-center gap-1 rounded-lg bg-rail-blue/10 px-2 py-1 text-[10px] font-semibold text-rail-blue hover:bg-rail-blue/20 transition-colors"
        >
          <Plus className="h-3 w-3" />
          {t('safety.add')}
        </button>
      </div>

      {contacts.length === 0 && !adding && (
        <p className="text-[11px] text-slate-500 dark:text-slate-400">No emergency contacts added yet.</p>
      )}

      {contacts.length >= MAX_CONTACTS && !adding && (
        <p className="text-[10px] text-amber-500">You can save up to {MAX_CONTACTS} contacts.</p>
      )}

      {adding && (
        <div className="space-y-2 mb-3 p-2 rounded-xl bg-slate-50 dark:bg-slate-900">
          <input
            type="text"
            aria-label={t('safety.name')}
            placeholder="Name"
            value={form.name}
            onChange={e => setForm({ ...form, name: e.target.value })}
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
          />
          <input
            type="tel"
            aria-label={t('safety.phone')}
            placeholder="Phone number"
            value={form.phone}
            onChange={e => setForm({ ...form, phone: e.target.value })}
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
          />
          <input
            type="text"
            aria-label={t('safety.relation')}
            placeholder="Relation (e.g. Mother)"
            value={form.relation}
            onChange={e => setForm({ ...form, relation: e.target.value })}
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
          />
          {error && <p role="alert" className="text-xs text-rose-600 dark:text-rose-400">{error}</p>}
          <div className="flex gap-2">
            <button onClick={add} className="flex-1 rounded-lg bg-rail-blue px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-600">Save</button>
            <button onClick={() => setAdding(false)} className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300">Cancel</button>
          </div>
        </div>
      )}

      <div className="space-y-2">
        {contacts.map(c => (
          <div key={c.id} className="flex items-center justify-between rounded-xl bg-slate-50 dark:bg-slate-900 px-3 py-2">
            <div>
              <p className="text-xs font-semibold text-slate-900 dark:text-white">{c.name}</p>
              <p className="text-[10px] text-slate-500 dark:text-slate-400">{[c.relation, c.phone].filter(Boolean).join(' · ')}</p>
            </div>
            <div className="flex items-center gap-1">
              <a href={`tel:${c.phone}`} aria-label={`Call ${c.name}`} className="rounded-lg p-1.5 text-emerald-500 hover:bg-emerald-500/10">
                <Phone className="h-3.5 w-3.5" />
              </a>
              <button aria-label={`Remove ${c.name}`} onClick={() => onChange(contacts.filter((x) => x.id !== c.id))} className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-500/10">
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
