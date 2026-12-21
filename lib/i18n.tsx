'use client';

import React, { createContext, useContext, useState, useEffect, useCallback, useMemo, ReactNode } from 'react';

type Locale = 'en' | 'hi';

const translations: Record<Locale, Record<string, string>> = {
  en: {
    'nav.search': 'Search',
    'nav.favorites': 'Favorites',
    'train.speed': 'Average speed (timetable)',
    'train.speed_now': 'Last reported speed',
    'train.last_station': 'Last seen at',
    'train.distance': 'Distance covered',
    'train.route': 'Route Timeline',
    'safety.title': 'Safety',
    'safety.sos': 'SOS',
    'safety.share': 'Share Journey',
    'safety.call139': 'Call 139',
    'safety.contacts': 'Emergency Contacts',
    'safety.add': 'Add',
    'safety.name': 'Name',
    'safety.phone': 'Phone',
    'safety.relation': 'Relation',
    'arrival.title': 'Arrival at destination',
    'weather.title': 'Weather',
  },
  hi: {
    'nav.search': 'खोजें',
    'nav.favorites': 'पसंदीदा',
    'train.speed': 'औसत गति (समयसारणी)',
    'train.speed_now': 'पिछली दर्ज गति',
    'train.last_station': 'आखिरी बार देखा गया',
    'train.distance': 'तय की गई दूरी',
    'train.route': 'मार्ग समयरेखा',
    'safety.title': 'सुरक्षा',
    'safety.sos': 'आपातकाल',
    'safety.share': 'यात्रा साझा करें',
    'safety.call139': '139 पर कॉल करें',
    'safety.contacts': 'आपातकालीन संपर्क',
    'safety.add': 'जोड़ें',
    'safety.name': 'नाम',
    'safety.phone': 'फ़ोन',
    'safety.relation': 'रिश्ता',
    'arrival.title': 'गंतव्य पर आगमन',
    'weather.title': 'मौसम',
  },
};

interface I18nContextValue {
  locale: Locale;
  setLocale: (l: Locale) => void;
  t: (key: string) => string;
}

const I18nContext = createContext<I18nContextValue>({ locale: 'en', setLocale: () => {}, t: (k) => k });

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>('en');

  useEffect(() => {
    const saved = localStorage.getItem('railgaadi-locale') as Locale;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- saved choice exists only in the browser
    if (saved === 'hi' || saved === 'en') setLocaleState(saved);
  }, []);

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  const setLocale = useCallback((l: Locale) => {
    setLocaleState(l);
    localStorage.setItem('railgaadi-locale', l);
  }, []);

  const t = useCallback((key: string): string => {
    return translations[locale]?.[key] || translations.en[key] || key;
  }, [locale]);

  const value = useMemo(() => ({ locale, setLocale, t }), [locale, setLocale, t]);

  return (
    <I18nContext.Provider value={value}>
      {children}
    </I18nContext.Provider>
  );
}

export function useI18n() {
  return useContext(I18nContext);
}
