import React from 'react';
import { Cloud, Sun, CloudRain, Wind, Droplets } from 'lucide-react';
import { WeatherData } from '@/lib/weather';
import { cn } from '@/utils/cn';

interface WeatherCardProps {
  label: string; // e.g. "Current Station", "Next Station", "Destination"
  weather: WeatherData | null;
  stationName: string;
  stationCode: string;
  className?: string;
}

export function WeatherCard({ label, weather, stationName, stationCode, className }: WeatherCardProps) {
  const isRain = weather?.isRaining;
  const isSun = weather?.condition === 'Clear';

  return (
    <div
      className={cn(
        'glass-panel relative overflow-hidden rounded-2xl p-5 shadow-glass space-y-3',
        className
      )}
    >
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-bold uppercase tracking-wider text-rail-blue">
          {label}
        </span>
        {isSun ? (
          <Sun className="h-6 w-6 text-amber-500" />
        ) : isRain ? (
          <CloudRain className="h-6 w-6 text-sky-500" />
        ) : (
          <Cloud className="h-6 w-6 text-slate-400" />
        )}
      </div>

      <div>
        <h4 className="font-bold text-slate-900 dark:text-white text-base">
          {stationName} ({stationCode})
        </h4>
        {!weather && <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Weather unavailable</p>}
        {weather && <div className="mt-1 flex items-baseline gap-2">
          <span className="font-mono text-3xl font-extrabold text-slate-900 dark:text-white">
            {weather.tempC}°C
          </span>
          <span className="text-xs text-slate-500">Feels like {weather.feelsLikeC}°C</span>
        </div>}
      </div>

      {weather && <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-200/60 dark:border-slate-800/60 text-xs font-semibold text-slate-600 dark:text-slate-300">
        <div className="flex items-center gap-1.5">
          <Wind className="h-3.5 w-3.5 text-slate-400" />
          <span>{weather.windSpeedKmh} km/h wind</span>
        </div>
        <div className="flex items-center gap-1.5">
          <Droplets className="h-3.5 w-3.5 text-sky-500" />
          <span>{weather.humidity}% humidity</span>
        </div>
      </div>}
    </div>
  );
}
