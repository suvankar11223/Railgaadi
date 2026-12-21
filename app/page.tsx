'use client';

import React, { useState, useRef, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Train, ArrowRight, History, MapPin, Search, Loader2, AlertCircle, X, Globe, Shield,
  Cloud, Navigation, ChevronRight, Map, Timer, Star, Ticket, CircleDot, Footprints
} from 'lucide-react';
import { useTrainSearch } from '@/hooks/useTrainSearch';
import { loadTrains } from '@/lib/client-trains-db';
import { toSearchResult } from '@/lib/train-search';
import { useSearchStore } from '@/store/search';
import { SearchResult } from '@/types/train';
import { cn } from '@/utils/cn';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';

const POPULAR_TRAINS = [
  { number: '12951', name: 'Mumbai Rajdhani', from: 'Mumbai Central', to: 'New Delhi' },
  { number: '12301', name: 'Howrah Rajdhani', from: 'Howrah', to: 'New Delhi' },
  { number: '12621', name: 'Tamil Nadu Express', from: 'Chennai Central', to: 'New Delhi' },
  { number: '12001', name: 'Bhopal Shatabdi', from: 'Bhopal', to: 'New Delhi' },
  { number: '12259', name: 'Sealdah Duronto', from: 'Kolkata Sealdah', to: 'New Delhi' },
];

const STATS = [
  { value: '5,207', label: 'Trains you can search', icon: Train },
  { value: '8,697', label: 'Stations with a map position', icon: MapPin },
  { value: 'None', label: 'Login needed', icon: Shield },
];

const FEATURES = [
  { icon: Navigation, title: 'Train position', desc: 'See the last reported position on a map, with a label showing how fresh it is.', bgColor: 'bg-blue-500/10', textColor: 'text-blue-600' },
  { icon: Timer, title: 'Delays by stop', desc: 'How late the train was at each stop, and a rough estimate for the destination.', bgColor: 'bg-amber-500/10', textColor: 'text-amber-600' },
  { icon: Cloud, title: 'Weather', desc: 'Current weather at the last stop, the next stop and the destination.', bgColor: 'bg-emerald-500/10', textColor: 'text-emerald-600' },
  { icon: Map, title: 'Route details', desc: 'Elevation along the line, and the rivers, cities and peaks near it.', bgColor: 'bg-rose-500/10', textColor: 'text-rose-600' },
  { icon: Shield, title: 'Safety shortcuts', desc: 'Call 112 or 139, or text your contacts with your train and location filled in.', bgColor: 'bg-violet-500/10', textColor: 'text-violet-600' },
  { icon: Globe, title: 'Share a train', desc: 'Send a link so family can follow the same train.', bgColor: 'bg-sky-500/10', textColor: 'text-sky-600' },
];

const FAQ_ITEMS = [
  {
    question: 'Where does the live data come from?',
    answer: 'Position and delay come from the RailRadar API. The page checks for updates every minute, and results are shared between visitors for about two minutes to stay within the API limit.',
  },
  {
    question: 'What happens when live data is unavailable?',
    answer: 'You see the route and end stations with a clear "No live data" label. RailGaadi does not guess where the train is.',
  },
  {
    question: 'Can I look up any train?',
    answer: 'Search covers 5,207 trains from an open dataset that is several years old, so some newer trains are missing from search. You can still open a train by typing its number.',
  },
  {
    question: 'How accurate is the delay estimate?',
    answer: 'It is a rough guess from simple rules about the current delay, weather and time of day. It has not been checked against past delays.',
  },
  {
    question: 'Is RailGaadi affiliated with Indian Railways?',
    answer: 'No. It is an independent project and is not connected to Indian Railways or IRCTC.',
  },
];

function useDebounce<T>(value: T, delay: number): T {
  const [debouncedValue, setDebouncedValue] = useState<T>(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedValue(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debouncedValue;
}

export default function HomePage() {
  const router = useRouter();
  const { recentSearches, addRecentSearch, clearRecentSearches } = useSearchStore();
  const [inputValue, setInputValue] = useState('');
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const debouncedQuery = useDebounce(inputValue, 150);
  const inputRef = useRef<HTMLInputElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const { data: searchResults, isLoading, isError } = useTrainSearch(debouncedQuery);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
        setIsSearchOpen(true);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target as Node) &&
        !inputRef.current?.contains(e.target as Node)
      ) {
        setIsSearchOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  // Warm the train index in the background so search + the /train/[id] page
  // prefill resolve instantly (never blocks the main thread at bundle load).
  useEffect(() => {
    const t = setTimeout(() => {
      loadTrains().catch(() => {});
    }, 1200);
    return () => clearTimeout(t);
  }, []);

  const handleSelect = (train: SearchResult) => {
    addRecentSearch(train);
    setIsSearchOpen(false);
    setInputValue('');
    router.push(`/train/${train.number}`);
  };

  // Search for exactly what is typed now. The list on screen can be a moment behind.
  const submit = async () => {
    const text = inputValue.trim();
    if (/^\d{4,5}$/.test(text)) {
      const known = (await loadTrains().catch(() => null))?.get(text);
      if (known) handleSelect(toSearchResult(known));
      else router.push(`/train/${text}`);
      return;
    }
    if (!text) return;
    const first = (await loadTrains().catch(() => null))?.search(text, 1)[0];
    if (first) handleSelect(toSearchResult(first));
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') void submit();
    if (e.key === 'Escape') {
      setIsSearchOpen(false);
      inputRef.current?.blur();
    }
  };

  const showDropdown = isSearchOpen && (inputValue || debouncedQuery);

  return (
    <div className="pb-8">

      {/* Hero */}
      <section className="relative -mx-4 -mt-6 overflow-hidden min-h-[520px] md:min-h-[600px] flex items-center">
        <div className="absolute inset-0">
          <Image
            src="/railway-hero.jpg"
            alt="Indian Railways — The Lifeline of India"
            fill
            className="object-cover object-center"
            priority
            sizes="100vw"
          />
          <div className="absolute inset-0 hero-gradient" />
        </div>

        <div className="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-6 py-16 md:py-20">
          <div className="max-w-3xl mx-auto text-center">
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
            >
              <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 backdrop-blur-md px-4 py-1.5 text-xs font-semibold text-white/90 mb-6">
                <span className="flex h-1.5 w-1.5 rounded-full bg-emerald-400" />
                Indian train tracker
              </span>
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.1 }}
              className="text-4xl sm:text-5xl md:text-6xl font-extrabold tracking-tight text-white leading-[1.1]"
            >
              Where is
              <br />
              <span className="text-cyan-300">my train?</span>
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.2 }}
              className="mt-5 text-base sm:text-lg text-white/75 max-w-xl mx-auto leading-relaxed"
            >
              See where a train was last reported, how late it is, and the weather
              along its route.
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.35 }}
              className="mt-8 max-w-2xl mx-auto"
            >
              <div className="relative">
                <div
                  className={cn(
                    'flex items-center gap-3 rounded-2xl bg-white/95 backdrop-blur-xl px-5 py-4 shadow-2xl transition-all duration-300',
                    isSearchOpen ? 'ring-2 ring-cyan-400/50 shadow-[0_0_30px_rgba(34,211,238,0.15)]' : ''
                  )}
                >
                  {isLoading && inputValue ? (
                    <Loader2 className="h-5 w-5 flex-shrink-0 text-rail-blue animate-spin" />
                  ) : (
                    <Search className="h-5 w-5 flex-shrink-0 text-slate-400" />
                  )}

                  <input
                    ref={inputRef}
                    type="text"
                    value={inputValue}
                    onChange={(e) => {
                      setInputValue(e.target.value);
                      setIsSearchOpen(true);
                    }}
                    onFocus={() => setIsSearchOpen(true)}
                    onKeyDown={handleInputKeyDown}
                    placeholder="Enter train number or name..."
                    aria-label="Search trains"
                    className="w-full bg-transparent text-sm font-medium text-slate-900 placeholder-slate-400 outline-none"
                  />

                  {inputValue && (
                    <button
                      aria-label="Clear search"
                      onClick={() => { setInputValue(''); setIsSearchOpen(false); }}
                      className="flex h-6 w-6 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 transition-colors"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}

                  <kbd className="hidden sm:inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-500 flex-shrink-0">
                    ⌘ K
                  </kbd>
                </div>

                <AnimatePresence>
                  {showDropdown && (
                    <motion.div
                      ref={dropdownRef}
                      initial={{ opacity: 0, y: 8, scale: 0.98 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 8, scale: 0.98 }}
                      transition={{ duration: 0.15 }}
                      className="absolute left-0 right-0 top-full mt-2 z-50 max-h-[360px] overflow-y-auto rounded-2xl bg-white dark:bg-slate-900 shadow-2xl border border-slate-200 dark:border-slate-700 p-3"
                    >
                      {isError && (
                        <div className="flex items-center gap-2 py-4 text-center justify-center text-xs text-rose-500">
                          <AlertCircle className="h-4 w-4" />
                          <span>Error loading trains. Please try again.</span>
                        </div>
                      )}

                      {isLoading && !searchResults && (
                        <div className="space-y-2 py-1">
                          {[1, 2, 3].map((i) => (
                            <div key={i} className="h-16 rounded-xl bg-slate-100 dark:bg-slate-800 animate-pulse" />
                          ))}
                        </div>
                      )}

                      {!isLoading && !isError && searchResults && searchResults.length === 0 && (
                        <div className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                          No trains found. Try <strong>12951</strong> or <strong>Rajdhani</strong>.
                        </div>
                      )}

                      {inputValue && /^\d{4,5}$/.test(inputValue.trim()) && (
                        <button
                          onClick={() => router.push(`/train/${inputValue.trim()}`)}
                          className="w-full flex items-center gap-3 rounded-xl px-3 py-2.5 mb-2 bg-rail-blue/10 dark:bg-rail-blue/20 text-rail-blue text-xs font-bold hover:bg-rail-blue hover:text-white transition-all"
                        >
                          <Train className="h-4 w-4" />
                          <span>Open train #{inputValue.trim()} →</span>
                        </button>
                      )}

                      {searchResults && searchResults.length > 0 && (
                        <div className="space-y-1.5">
                          <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400 px-1 pb-1">
                            {inputValue ? 'Matching Trains' : 'Popular Trains'}
                          </p>
                          {searchResults.map((train) => (
                            <button
                              key={train.id}
                              onClick={() => handleSelect(train)}
                              onPointerEnter={() => router.prefetch(`/train/${train.number}`)}
                              onFocus={() => router.prefetch(`/train/${train.number}`)}
                              className="w-full group flex items-center justify-between rounded-xl p-3 transition-all duration-150 hover:bg-rail-blue/5 dark:hover:bg-rail-blue/10 text-left"
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl bg-rail-blue/10 text-rail-blue group-hover:bg-rail-blue group-hover:text-white transition-colors">
                                  <Train className="h-4 w-4" />
                                </div>
                                <div className="min-w-0">
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <span className="rounded-md bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 font-mono text-[11px] font-bold text-slate-700 dark:text-slate-300 flex-shrink-0">
                                      {train.number}
                                    </span>
                                    <span className="font-semibold text-slate-900 dark:text-white text-sm truncate">
                                      {train.name}
                                    </span>
                                  </div>
                                  {(train.origin.name || train.destination.name) && (
                                    <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                      <span>{train.origin.name} ({train.origin.code})</span>
                                      <ArrowRight className="h-2.5 w-2.5 flex-shrink-0" />
                                      <span>{train.destination.name} ({train.destination.code})</span>
                                    </div>
                                  )}
                                </div>
                              </div>
                              <ArrowRight className="h-4 w-4 text-slate-400 flex-shrink-0 group-hover:text-rail-blue group-hover:translate-x-0.5 transition-all" />
                            </button>
                          ))}
                        </div>
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-center gap-2 text-xs">
                <span className="text-white/50 font-medium">Popular:</span>
                {POPULAR_TRAINS.slice(0, 4).map((train) => (
                  <button
                    key={train.number}
                    onClick={() => {
                      setInputValue(train.number);
                      setIsSearchOpen(true);
                      inputRef.current?.focus();
                    }}
                    className="rounded-lg bg-white/10 backdrop-blur-sm border border-white/10 px-3 py-1.5 font-medium text-white/80 hover:bg-white/20 hover:text-white transition-all"
                  >
                    <span className="font-mono text-[11px] font-bold">{train.number}</span>
                    <span className="ml-1.5 text-white/60">{train.name}</span>
                  </button>
                ))}
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.6, delay: 0.6 }}
              className="mt-6 flex items-center justify-center gap-2 text-xs text-white/50"
            >
              <Shield className="h-3.5 w-3.5" />
              <span>Live data from RailRadar · No login</span>
            </motion.div>
          </div>
        </div>

        <div className="absolute bottom-0 left-0 right-0 h-24 bg-gradient-to-t from-background to-transparent" />
      </section>

      {/* Stats */}
      <section className="relative -mt-8 z-20">
        <div className="glass-panel rounded-2xl p-6 shadow-glass">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            {STATS.map((stat, i) => (
              <motion.div
                key={stat.label}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: 0.1 * i }}
                className="flex items-center gap-3"
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-rail-blue/10 text-rail-blue flex-shrink-0">
                  <stat.icon className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-xl font-extrabold text-slate-900 dark:text-white tracking-tight stat-glow">
                    {stat.value}
                  </div>
                  <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    {stat.label}
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Recent Searches */}
      {recentSearches.length > 0 && (
        <section className="mt-16 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <History className="h-4.5 w-4.5 text-rail-blue" />
              <h2 className="text-base font-bold text-slate-900 dark:text-white">Recent Searches</h2>
            </div>
            <button
              onClick={clearRecentSearches}
              className="text-xs font-semibold text-slate-400 hover:text-rose-500 transition-colors"
            >
              Clear All
            </button>
          </div>

          <ScrollArea className="w-full whitespace-nowrap">
            <div className="flex gap-3 pb-3">
              {recentSearches.map((train) => (
                <Link
                  key={train.id}
                  href={`/train/${train.number}`}
                  onPointerEnter={() => router.prefetch(`/train/${train.number}`)}
                  className="glass-panel group flex items-center gap-3 rounded-xl px-4 py-3 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-glass-hover flex-shrink-0 min-w-[240px]"
                >
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-rail-blue/10 text-rail-blue group-hover:bg-rail-blue group-hover:text-white transition-colors flex-shrink-0">
                    <Train className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <span className="font-mono text-[11px] font-bold text-rail-blue block">#{train.number}</span>
                    <h4 className="font-semibold text-slate-900 dark:text-white text-sm truncate">{train.name}</h4>
                  </div>
                </Link>
              ))}
            </div>
            <ScrollBar orientation="horizontal" />
          </ScrollArea>
        </section>
      )}

      {/* Popular Trains */}
      <section className="mt-16 space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              Popular Trains
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Well-known trains to try
            </p>
          </div>
        </div>

        <ScrollArea className="w-full whitespace-nowrap">
          <div className="flex gap-4 pb-4">
            {POPULAR_TRAINS.map((train, i) => (
              <motion.div
                key={train.number}
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.4, delay: 0.08 * i }}
              >
                <Link
                  href={`/train/${train.number}`}
                  className="glass-panel group block rounded-2xl p-5 transition-all duration-200 hover:-translate-y-1 hover:shadow-glass-hover min-w-[280px] w-[280px]"
                >
                  <div className="flex items-start justify-between mb-3">
                    <span className="rounded-lg bg-rail-blue/10 px-2.5 py-1 font-mono text-xs font-bold text-rail-blue">
                      #{train.number}
                    </span>
                  </div>

                  <h3 className="font-bold text-sm text-slate-900 dark:text-white mb-2 truncate">
                    {train.name}
                  </h3>

                  <div className="flex items-center gap-2 text-xs text-slate-500 mb-3">
                    <span>{train.from}</span>
                    <ArrowRight className="h-3 w-3 text-rail-blue flex-shrink-0" />
                    <span>{train.to}</span>
                  </div>

                  <div className="flex items-center justify-between pt-3 border-t border-slate-200/60 dark:border-slate-800/60">
                    <div className="flex items-center gap-1 text-xs font-semibold text-rail-blue ">
                      Open
                      <ArrowRight className="h-3 w-3" />
                    </div>
                  </div>
                </Link>
              </motion.div>
            ))}
          </div>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      </section>

      {/* Image Break */}
      <section className="mt-24 relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 p-8 md:p-14">
        <div className="grid md:grid-cols-2 gap-8 items-center">
          <div className="space-y-5">
            <h2 className="text-2xl md:text-3xl font-extrabold text-white leading-tight">
              Every journey,
              <br />
              <span className="text-cyan-300">beautifully tracked.</span>
            </h2>
            <p className="text-sm text-white/60 leading-relaxed max-w-md">
              Save the trains you take often, share one with family, and open the last
              live status you saw even without a connection.
            </p>
            <div className="flex items-center gap-3">
              <Button
                onClick={() => inputRef.current?.focus()}
                className="bg-white text-slate-900 hover:bg-white/90 font-semibold"
              >
                <Search className="h-4 w-4 mr-2" />
                Track a Train
              </Button>
              <Button variant="outline" className="border-white/30 bg-transparent text-white hover:bg-white/10 hover:text-white" asChild>
                <Link href="/favorites">
                  <Star className="h-4 w-4 mr-2" />
                  Saved Trains
                </Link>
              </Button>
            </div>
          </div>
          <div className="relative h-[240px] md:h-[300px] rounded-2xl overflow-hidden">
            <Image
              src="/train-anime.jpg"
              alt="WAP 7 engine with LHB coaches — Indian Railways"
              fill
              className="object-cover object-center"
              sizes="(max-width: 768px) 100vw, 50vw"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-slate-900/40 to-transparent" />
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="mt-24 space-y-6">
        <div className="text-center max-w-lg mx-auto">
          <h2 className="text-xl md:text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Everything you need to track trains
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-2">
            Status, weather and route details on one page.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {FEATURES.map((feature, i) => (
            <motion.div
              key={feature.title}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.06 * i }}
            >
              <Card className="glass-panel border-0 shadow-glass hover:shadow-glass-hover transition-all duration-300 hover:-translate-y-0.5 h-full">
                <CardContent className="p-6 space-y-3">
                  <div className={cn('h-10 w-10 rounded-xl flex items-center justify-center', feature.bgColor, feature.textColor)}>
                    <feature.icon className="h-5 w-5" />
                  </div>
                  <h3 className="font-bold text-sm text-slate-900 dark:text-white">{feature.title}</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">{feature.desc}</p>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>
      </section>

      {/* How It Works */}
      <section className="mt-24">
        <div className="glass-panel rounded-2xl p-8 md:p-12">
          <div className="text-center mb-8">
            <h2 className="text-xl md:text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              How it works
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-2">
              Track any train in three simple steps
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-10">
            {[
              {
                step: '01',
                icon: Ticket,
                title: 'Enter Train Number',
                desc: 'Type the 5-digit train number or name in the search bar above.',
              },
              {
                step: '02',
                icon: CircleDot,
                title: 'Check the Status',
                desc: 'See the last reported position, the delay and the next stop.',
              },
              {
                step: '03',
                icon: Footprints,
                title: 'Explore the Route',
                desc: 'Check the weather, elevation and stop-by-stop timeline.',
              },
            ].map((item, i) => (
              <div key={item.step} className="relative flex flex-col items-center text-center">
                <div className="relative mb-4">
                  <div className="h-14 w-14 rounded-2xl bg-rail-blue/10 flex items-center justify-center text-rail-blue">
                    <item.icon className="h-6 w-6" />
                  </div>
                  <span className="absolute -top-2 -right-2 h-6 w-6 rounded-full bg-rail-blue text-[10px] font-bold text-white flex items-center justify-center">
                    {item.step}
                  </span>
                </div>
                <h3 className="font-bold text-sm text-slate-900 dark:text-white mb-1">{item.title}</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-[200px]">{item.desc}</p>
                {i < 2 && (
                  <ChevronRight className="hidden md:block absolute top-6 -right-4 h-5 w-5 text-slate-300 dark:text-slate-700" />
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="mt-24 space-y-5">
        <div className="text-center">
          <h2 className="text-xl md:text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Frequently Asked Questions
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-2">
            Everything you need to know about RailGaadi
          </p>
        </div>

        <div className="max-w-2xl mx-auto">
          <Accordion type="single" collapsible className="space-y-3">
            {FAQ_ITEMS.map((item, i) => (
              <AccordionItem
                key={i}
                value={`faq-${i}`}
                className="glass-panel rounded-xl px-5 border-0"
              >
                <AccordionTrigger className="text-sm font-semibold text-slate-900 dark:text-white hover:no-underline py-4">
                  {item.question}
                </AccordionTrigger>
                <AccordionContent className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed pb-4">
                  {item.answer}
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </div>
      </section>

    </div>
  );
}
