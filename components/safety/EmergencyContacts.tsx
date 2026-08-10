'use client';

import React, { useState } from 'react';
import { Users, Plus, Trash2, Phone } from 'lucide-react';
import { cn } from '@/utils/cn';

const STORAGE_KEY = 'railgaadi-emergency-contacts';

export interface EmergencyContact {
  id: string;
  name: string;
  phone: string;
  relation: string;
}

function loadContacts(): EmergencyContact[] {
  if (typeof window === 'undefined') return [];
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
  } catch {
    return [];
  }
}

function saveContacts(contacts: EmergencyContact[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(contacts));
}

interface EmergencyContactsProps {
  className?: string;
}

export function EmergencyContacts({ className }: EmergencyContactsProps) {
  const [contacts, setContacts] = useState<EmergencyContact[]>(loadContacts);
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ name: '', phone: '', relation: '' });

  const add = () => {
    if (!form.name || !form.phone) return;
    if (contacts.length >= 5) return;
    const next = [...contacts, { ...form, id: Date.now().toString() }];
    setContacts(next);
    saveContacts(next);
    setForm({ name: '', phone: '', relation: '' });
    setAdding(false);
  };

  const remove = (id: string) => {
    const next = contacts.filter(c => c.id !== id);
    setContacts(next);
    saveContacts(next);
  };

  return (
    <div className={cn('glass-panel rounded-2xl p-4 border border-slate-100 dark:border-slate-800', className)}>
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <Users className="h-4 w-4 text-rail-blue" />
          <h4 className="text-sm font-bold text-slate-900 dark:text-white">Emergency Contacts</h4>
        </div>
        <button
          onClick={() => setAdding(!adding)}
          className="inline-flex items-center gap-1 rounded-lg bg-rail-blue/10 px-2 py-1 text-[10px] font-semibold text-rail-blue hover:bg-rail-blue/20 transition-colors"
        >
          <Plus className="h-3 w-3" />
          Add
        </button>
      </div>

      {contacts.length === 0 && !adding && (
        <p className="text-[11px] text-slate-400">No emergency contacts added yet.</p>
      )}

      {contacts.length >= 5 && !adding && (
        <p className="text-[10px] text-amber-500">Maximum 5 contacts reached.</p>
      )}

      {adding && (
        <div className="space-y-2 mb-3 p-2 rounded-xl bg-slate-50 dark:bg-slate-900">
          <input
            type="text"
            placeholder="Name"
            value={form.name}
            onChange={e => setForm({ ...form, name: e.target.value })}
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
          />
          <input
            type="tel"
            placeholder="Phone number"
            value={form.phone}
            onChange={e => setForm({ ...form, phone: e.target.value })}
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
          />
          <input
            type="text"
            placeholder="Relation (e.g. Mother)"
            value={form.relation}
            onChange={e => setForm({ ...form, relation: e.target.value })}
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
          />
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
              <p className="text-[10px] text-slate-400">{c.relation} · {c.phone}</p>
            </div>
            <div className="flex items-center gap-1">
              <a href={`tel:${c.phone}`} className="rounded-lg p-1.5 text-emerald-500 hover:bg-emerald-500/10">
                <Phone className="h-3.5 w-3.5" />
              </a>
              <button onClick={() => remove(c.id)} className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-500/10">
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
