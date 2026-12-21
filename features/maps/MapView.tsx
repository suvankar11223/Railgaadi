'use client';

import React, { useEffect, useRef, useState } from 'react';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { Target, ZoomIn, ZoomOut, type LucideIcon } from 'lucide-react';
import type { DataFreshness, LiveJourney, Station } from '@/types/train';
import { useJourneyStore } from '@/store/journey';
import { cn } from '@/utils/cn';

// MapTiler key — NEXT_PUBLIC_ prefix means it is exposed to the browser safely
const MAPTILER_KEY = process.env.NEXT_PUBLIC_MAPTILER_API_KEY || '';

const FRESHNESS_RING_COLORS: Record<DataFreshness, string> = {
  live: 'bg-emerald-500',
  recent: 'bg-amber-500',
  estimated: 'bg-orange-500',
  stale: 'bg-rose-500',
  fallback: 'bg-slate-400',
};

interface MapViewProps {
  journey: LiveJourney;
  className?: string;
}

/** Popup text comes from outside services, so it is escaped before it is used as HTML. */
const esc = (value: string | number) =>
  String(value).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const FRESHNESS_LABEL: Record<DataFreshness, string> = {
  live: 'Live',
  recent: 'Updated recently',
  estimated: 'Estimated',
  stale: 'Old data',
  fallback: 'No live data',
};

const trainPopup = (j: LiveJourney) => `
  <div class="p-2 font-sans text-slate-900">
    <div class="font-bold text-xs">${esc(j.name)}</div>
    <div class="text-[11px]">#${esc(j.number)} · ${j.delayMinutes > 0 ? `${esc(j.delayMinutes)} min late` : 'On time'}</div>
    <div class="text-[11px]">${esc(FRESHNESS_LABEL[j.dataFreshness])}${j.positionSource === 'gps' ? '' : ' · position is approximate'}</div>
  </div>`;

const stationPopup = (s: Station, hasLive: boolean) => `
  <div class="p-2 font-sans text-slate-900">
    <div class="font-bold text-xs">${esc(s.name)} (${esc(s.code)})</div>
    <div class="text-[11px]">${esc(s.distanceKm)} km from origin</div>
    ${hasLive && s.delayMinutes !== null ? `<div class="text-[11px]">${s.delayMinutes > 0 ? `${esc(s.delayMinutes)} min late` : 'On time'}</div>` : ''}
    ${s.platform ? `<div class="text-[11px]">Platform ${esc(s.platform)}</div>` : ''}
  </div>`;

const stationDot = (s: Station) =>
  `rounded-full border-2 border-white shadow-sm cursor-pointer ${
    s.status === 'current' ? 'h-4 w-4 bg-sky-500 ring-4 ring-sky-500/30' : s.status === 'passed' ? 'h-2.5 w-2.5 bg-emerald-500' : 'h-2.5 w-2.5 bg-slate-400'
  }`;

function MapButton({ title, icon: Icon, active, onClick }: { title: string; icon: LucideIcon; active?: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      title={title}
      aria-label={title}
      className={cn(
        'flex h-10 w-10 items-center justify-center rounded-xl shadow-md transition-all hover:scale-105',
        active ? 'bg-rail-blue text-white' : 'glass-panel text-slate-700 dark:text-slate-200',
      )}
    >
      <Icon className="h-4 w-4" />
    </button>
  );
}

export default function MapView({ journey, className }: MapViewProps) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markerRef = useRef<maplibregl.Marker | null>(null);
  const stationMarkersRef = useRef<maplibregl.Marker[]>([]);
  const [mapLoaded, setMapLoaded] = useState(false);

  const followTrainMode = useJourneyStore((state) => state.followTrainMode);
  const setFollowTrainMode = useJourneyStore((state) => state.setFollowTrainMode);

  const { lat, lng } = journey.currentLocation;
  const hasPosition = !journey.isFallback && Boolean(lat && lng);

  // ─── Init map ─────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!mapContainerRef.current) return;

    const styleUrl = MAPTILER_KEY
      ? `https://api.maptiler.com/maps/dataviz-dark/style.json?key=${MAPTILER_KEY}`
      : {
          version: 8 as const,
          sources: {
            'carto-dark': {
              type: 'raster' as const,
              tiles: ['https://a.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}.png'],
              tileSize: 256,
              attribution: '© OpenStreetMap © CARTO',
            },
          },
          layers: [{ id: 'carto-layer', type: 'raster' as const, source: 'carto-dark' }],
        };

    const center: [number, number] = [
      journey.currentLocation?.lng || journey.stations[0]?.lng || 77.22,
      journey.currentLocation?.lat || journey.stations[0]?.lat || 28.64,
    ];

    const map = new maplibregl.Map({
      container: mapContainerRef.current,
      style: styleUrl,
      center,
      zoom: 7,
      attributionControl: false,
    });

    map.addControl(new maplibregl.AttributionControl({ compact: true }), 'bottom-right');

    map.on('load', () => {
      mapRef.current = map;
      setMapLoaded(true);
    });

    // Disable follow mode when user drags the map
    map.on('dragstart', () => setFollowTrainMode(false));

    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
      stationMarkersRef.current = [];
      setMapLoaded(false);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ─── Update map contents when journey or mapLoaded changes ─────────────────
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapLoaded) return;

    const placed = journey.stations.filter((s) => s.lat && s.lng);
    const line: [number, number][] = journey.routeGeometry ?? placed.map((s) => [s.lng, s.lat]);

    if (line.length >= 2) {
      const route: GeoJSON.Feature<GeoJSON.LineString> = {
        type: 'Feature',
        properties: {},
        geometry: { type: 'LineString', coordinates: line },
      };
      const source = map.getSource('route') as maplibregl.GeoJSONSource | undefined;
      if (source) {
        source.setData(route);
      } else {
        map.addSource('route', { type: 'geojson', data: route });
        map.addLayer({
          id: 'route-line',
          type: 'line',
          source: 'route',
          layout: { 'line-join': 'round', 'line-cap': 'round' },
          paint: { 'line-color': '#38bdf8', 'line-width': 3.5 },
        });
      }
    }

    // Stations: rebuild each time so colours and delays never go stale.
    stationMarkersRef.current.forEach((m) => m.remove());
    stationMarkersRef.current = placed.map((s) => {
      const el = document.createElement('div');
      el.innerHTML = `<div class="${stationDot(s)}"></div>`;
      return new maplibregl.Marker({ element: el })
        .setLngLat([s.lng, s.lat])
        .setPopup(new maplibregl.Popup({ offset: 10, closeButton: false }).setHTML(stationPopup(s, !journey.isFallback)))
        .addTo(map);
    });

    // Without live data the train's position is unknown, so show the whole route and no train.
    if (!hasPosition) {
      markerRef.current?.remove();
      markerRef.current = null;
      if (line.length >= 2) {
        const bounds = line.reduce((box, point) => box.extend(point), new maplibregl.LngLatBounds(line[0], line[0]));
        map.fitBounds(bounds, { padding: 50, duration: 0 });
      }
      return;
    }

    const at: [number, number] = [lng, lat];
    if (!markerRef.current) {
      const el = document.createElement('div');
      el.innerHTML = '<div class="flex h-9 w-9 items-center justify-center rounded-full bg-sky-500 border-2 border-white shadow-lg text-lg">🚆</div>';
      markerRef.current = new maplibregl.Marker({ element: el })
        .setLngLat(at)
        .setPopup(new maplibregl.Popup({ offset: 16, closeButton: false }))
        .addTo(map);
    }
    markerRef.current.setLngLat(at).getPopup()?.setHTML(trainPopup(journey));
    if (followTrainMode) map.easeTo({ center: at, duration: 800 });
  }, [journey, mapLoaded, followTrainMode, hasPosition, lat, lng]);

  // ─── Controls ──────────────────────────────────────────────────────────────
  const recenter = () => {
    setFollowTrainMode(true);
    if (hasPosition) mapRef.current?.easeTo({ center: [lng, lat], zoom: 9, duration: 800 });
  };

  return (
    <div className={cn('relative overflow-hidden rounded-3xl shadow-glass', className)}>
      <div ref={mapContainerRef} className="h-full w-full min-h-[420px]" />

      {/* Floating Controls */}
      <div className="absolute top-4 right-4 flex flex-col gap-2 z-10">
        <MapButton title="Zoom In" icon={ZoomIn} onClick={() => mapRef.current?.zoomIn()} />
        <MapButton title="Zoom Out" icon={ZoomOut} onClick={() => mapRef.current?.zoomOut()} />
        {hasPosition && <MapButton title="Center on Train" icon={Target} active={followTrainMode} onClick={recenter} />}
      </div>

      {/* Follow Mode Badge */}
      <div className="absolute bottom-4 left-4 z-10 flex items-center gap-2">
        {hasPosition && <button
          onClick={() => setFollowTrainMode(!followTrainMode)}
          className={cn(
            'glass-panel flex items-center gap-2 rounded-xl px-3 py-1.5 text-xs font-semibold shadow-md transition-all',
            followTrainMode ? 'text-rail-blue border-rail-blue/30' : 'text-slate-500'
          )}
        >
          <span className={cn('h-2 w-2 rounded-full', followTrainMode ? 'bg-rail-blue' : 'bg-slate-400')} />
          {followTrainMode ? 'Following Train' : 'Camera Free'}
        </button>}
        <span className="glass-panel flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-[10px] font-semibold shadow-md text-slate-600 dark:text-slate-300">
          <span className={cn('h-2 w-2 rounded-full', FRESHNESS_RING_COLORS[journey.dataFreshness], journey.dataFreshness === 'live' && 'animate-pulse')} />
          {FRESHNESS_LABEL[journey.dataFreshness]}
        </span>
      </div>
    </div>
  );
}
