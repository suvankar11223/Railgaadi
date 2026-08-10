'use client';

import React from 'react';
import { MapPin, Droplets, DoorOpen, Utensils, CreditCard, Wifi, Car, Droplet } from 'lucide-react';
import { getStationFacility, StationFacility } from '@/lib/station-facilities';
import { useI18n } from '@/lib/i18n';
import { cn } from '@/utils/cn';

interface StationInfoProps {
  stationCode: string;
  stationName: string;
  className?: string;
}

function FacilityBadge({ icon: Icon, label, available }: { icon: React.ComponentType<{ className?: string }>; label: string; available: boolean }) {
  return (
    <div className={cn(
      'flex items-center gap-1.5 rounded-lg px-2 py-1 text-[10px] font-semibold',
      available ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400' : 'bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500'
    )}>
      <Icon className="h-3 w-3" />
      {label}
    </div>
  );
}

export function StationInfo({ stationCode, stationName, className }: StationInfoProps) {
  const { t } = useI18n();
  const facility = getStationFacility(stationCode);

  if (!facility) {
    return (
      <div className={cn('glass-panel rounded-2xl p-4 border border-slate-100 dark:border-slate-800', className)}>
        <div className="flex items-center gap-2 mb-2">
          <MapPin className="h-4 w-4 text-slate-400" />
          <h4 className="text-sm font-bold text-slate-900 dark:text-white">{stationName}</h4>
          <span className="text-[10px] font-mono text-slate-400">{stationCode}</span>
        </div>
        <p className="text-[11px] text-slate-400">Station facility data unavailable for this station.</p>
      </div>
    );
  }

  return (
    <div className={cn('glass-panel rounded-2xl p-4 border border-slate-100 dark:border-slate-800', className)}>
      <div className="flex items-center gap-2 mb-3">
        <MapPin className="h-4 w-4 text-rail-blue" />
        <h4 className="text-sm font-bold text-slate-900 dark:text-white">{stationName}</h4>
        <span className="text-[10px] font-mono text-slate-400">{stationCode}</span>
      </div>

      <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-2">{t('station.facilities')}</p>

      <div className="flex flex-wrap gap-1.5">
        <FacilityBadge icon={Droplets} label={t('station.water')} available={facility.hasDrinkingWater} />
        <FacilityBadge icon={Droplet} label={t('station.toilets')} available={facility.hasToilets} />
        <FacilityBadge icon={DoorOpen} label={t('station.waiting')} available={facility.hasWaitingRoom} />
        <FacilityBadge icon={Utensils} label={t('station.food')} available={facility.hasFoodStall} />
        <FacilityBadge icon={CreditCard} label={t('station.atm')} available={facility.hasATM} />
        <FacilityBadge icon={Wifi} label={t('station.wifi')} available={facility.hasWifi} />
        <FacilityBadge icon={Car} label={t('station.taxi')} available={facility.taxiStand || facility.autoStand} />
      </div>
    </div>
  );
}
