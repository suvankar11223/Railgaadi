'use client';

import React, { createContext, useContext, useState, useEffect, useCallback, useMemo, ReactNode } from 'react';

type Locale = 'en' | 'hi';

const translations: Record<Locale, Record<string, string>> = {
  en: {
    'app.name': 'RailGaadi',
    'nav.search': 'Search',
    'nav.favorites': 'Favorites',
    'train.live': 'Live',
    'train.recent': 'Recent',
    'train.estimated': 'Estimated',
    'train.stale': 'Stale',
    'train.schedule': 'Schedule',
    'train.delay': 'Delay',
    'train.on_time': 'On Time',
    'train.speed': 'Speed',
    'train.distance': 'Distance',
    'train.eta': 'ETA',
    'train.platform': 'Platform',
    'train.stations': 'Stations',
    'train.route': 'Route Timeline',
    'safety.sos': 'SOS',
    'safety.share': 'Share Journey',
    'safety.call139': 'Call 139',
    'safety.contacts': 'Emergency Contacts',
    'safety.add': 'Add',
    'safety.name': 'Name',
    'safety.phone': 'Phone',
    'safety.relation': 'Relation',
    'prediction.title': 'Delay Prediction',
    'prediction.confidence': 'Confidence',
    'prediction.high': 'High',
    'prediction.medium': 'Medium',
    'prediction.low': 'Low',
    'weather.title': 'Weather',
    'station.facilities': 'Facilities',
    'station.water': 'Drinking Water',
    'station.toilets': 'Toilets',
    'station.waiting': 'Waiting Room',
    'station.food': 'Food',
    'station.atm': 'ATM',
    'station.wifi': 'WiFi',
    'station.taxi': 'Taxi/Auto',
    'offline.banner': "You're offline — showing cached data",
    'fallback.banner': 'Live tracking unavailable — showing estimated position',
  },
  hi: {
    'app.name': 'रेलगाड़ी',
    'nav.search': 'खोजें',
    'nav.favorites': 'पसंदीदा',
    'train.live': 'लाइव',
    'train.recent': 'हाल का',
    'train.estimated': 'अनुमानित',
    'train.stale': 'पुराना',
    'train.schedule': 'समयसारणी',
    'train.delay': 'विलंब',
    'train.on_time': 'समय पर',
    'train.speed': 'गति',
    'train.distance': 'दूरी',
    'train.eta': 'अनुमानित आगमन',
    'train.platform': 'प्लेटफॉर्म',
    'train.stations': 'स्टेशन',
    'train.route': 'मार्ग समयरेखा',
    'safety.sos': 'आपातकाल',
    'safety.share': 'यात्रा साझा करें',
    'safety.call139': '139 पर कॉल करें',
    'safety.contacts': 'आपातकालीन संपर्क',
    'safety.add': 'जोड़ें',
    'safety.name': 'नाम',
    'safety.phone': 'फ़ोन',
    'safety.relation': 'रिश्ता',
    'prediction.title': 'विलंब भविष्यवाणी',
    'prediction.confidence': 'विश्वास',
    'prediction.high': 'उच्च',
    'prediction.medium': 'मध्यम',
    'prediction.low': 'कम',
    'weather.title': 'मौसम',
    'station.facilities': 'सुविधाएँ',
    'station.water': 'पीने का पानी',
    'station.toilets': 'शौचालय',
    'station.waiting': 'प्रतीक्षा कक्ष',
    'station.food': 'भोजन',
    'station.atm': 'ATM',
    'station.wifi': 'WiFi',
    'station.taxi': 'टैक्सी/ऑटो',
    'offline.banner': 'आप ऑफ़लाइन हैं — कैश्ड डेटा दिखा रहे हैं',
    'fallback.banner': 'लाइव ट्रैकिंग उपलब्ध नहीं — अनुमानित स्थिति दिखा रहे हैं',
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
    if (saved === 'hi' || saved === 'en') setLocaleState(saved);
  }, []);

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
