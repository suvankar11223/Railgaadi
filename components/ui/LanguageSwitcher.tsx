'use client';

import React from 'react';
import { Globe } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { cn } from '@/utils/cn';

export function LanguageSwitcher({ className }: { className?: string }) {
  const { locale, setLocale } = useI18n();

  return (
    <button
      onClick={() => setLocale(locale === 'en' ? 'hi' : 'en')}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-semibold transition-all',
        'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700',
        className
      )}
      aria-label={locale === 'en' ? 'Switch to Hindi' : 'Switch to English'}
      aria-pressed={locale === 'hi'}
      title={locale === 'en' ? 'हिन्दी में बदलें' : 'Switch to English'}
    >
      <Globe className="h-3.5 w-3.5" />
      {locale === 'en' ? 'हिन्दी' : 'EN'}
    </button>
  );
}
