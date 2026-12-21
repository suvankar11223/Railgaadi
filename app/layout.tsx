import type { Metadata, Viewport } from 'next';
import { Suspense } from 'react';
import '@fontsource-variable/inter';
import '@/styles/globals.css';
import QueryProvider from '@/providers/query-provider';
import { I18nProvider } from '@/lib/i18n';
import { Navbar } from '@/components/layout/Navbar';
import { BottomNav } from '@/components/layout/BottomNav';
import { OfflineIndicator } from '@/components/ui/OfflineIndicator';
import { ServiceWorker } from '@/components/ServiceWorker';
import { Skeleton } from '@/components/ui/Skeleton';

export const metadata: Metadata = {
  title: 'RailGaadi — Live Indian Train Tracker',
  description:
    'Search Indian trains and see their position, delay, weather and route on a map.',
  keywords: ['train tracking', 'RailGaadi', 'live train status', 'Indian Railways', 'train map', 'IRCTC train'],
  authors: [{ name: 'RailGaadi' }],
  manifest: '/manifest.json',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'RailGaadi',
  },
  openGraph: {
    title: 'RailGaadi — Live Indian Train Tracker',
    description: 'See where an Indian train is, how late it is, and the weather along its route.',
    type: 'website',
    locale: 'en_IN',
  },
};

export const viewport: Viewport = {
  themeColor: '#0284c7',
  colorScheme: 'dark light',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="h-full" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://api.maptiler.com" />
        <link rel="preconnect" href="https://a.basemaps.cartocdn.com" />
      </head>
      <body
        className={`min-h-full flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100`}
      >
        <QueryProvider>
          <I18nProvider>
            <OfflineIndicator />
            <ServiceWorker />
            <Navbar />
            <Suspense fallback={
              <div className="flex-1 px-4 py-6 max-w-7xl mx-auto w-full pb-24 md:pb-6 space-y-6">
                <Skeleton className="h-10 w-48 rounded-xl" />
                <Skeleton className="h-40 w-full rounded-3xl" />
                <Skeleton className="h-12 w-80 rounded-2xl" />
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                  <Skeleton className="lg:col-span-7 h-[480px] rounded-3xl" />
                  <Skeleton className="lg:col-span-5 h-[480px] rounded-3xl" />
                </div>
              </div>
            }>
              <main className="flex-1 px-4 py-6 max-w-7xl mx-auto w-full pb-24 md:pb-6">
                {children}
              </main>
            </Suspense>
            <BottomNav />
          </I18nProvider>
        </QueryProvider>
      </body>
    </html>
  );
}
