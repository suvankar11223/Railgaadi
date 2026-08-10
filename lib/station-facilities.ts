export interface StationFacility {
  code: string;
  name: string;
  hasWaitingRoom: boolean;
  hasACWaitingRoom: boolean;
  hasDrinkingWater: boolean;
  hasToilets: boolean;
  hasFootbridge: boolean;
  hasEscalator: boolean;
  hasLift: boolean;
  hasFoodStall: boolean;
  hasATM: boolean;
  hasWifi: boolean;
  hasPharmacy: boolean;
  autoStand: boolean;
  taxiStand: boolean;
}

export const STATION_FACILITIES: Record<string, StationFacility> = {
  NDLS: { code: 'NDLS', name: 'New Delhi', hasWaitingRoom: true, hasACWaitingRoom: true, hasDrinkingWater: true, hasToilets: true, hasFootbridge: true, hasEscalator: true, hasLift: true, hasFoodStall: true, hasATM: true, hasWifi: true, hasPharmacy: true, autoStand: true, taxiStand: true },
  MAS: { code: 'MAS', name: 'Chennai Central', hasWaitingRoom: true, hasACWaitingRoom: true, hasDrinkingWater: true, hasToilets: true, hasFootbridge: true, hasEscalator: true, hasLift: true, hasFoodStall: true, hasATM: true, hasWifi: true, hasPharmacy: true, autoStand: true, taxiStand: true },
  BCT: { code: 'BCT', name: 'Mumbai Central', hasWaitingRoom: true, hasACWaitingRoom: true, hasDrinkingWater: true, hasToilets: true, hasFootbridge: true, hasEscalator: true, hasLift: true, hasFoodStall: true, hasATM: true, hasWifi: true, hasPharmacy: false, autoStand: true, taxiStand: true },
  HWH: { code: 'HWH', name: 'Howrah Junction', hasWaitingRoom: true, hasACWaitingRoom: true, hasDrinkingWater: true, hasToilets: true, hasFootbridge: true, hasEscalator: false, hasLift: true, hasFoodStall: true, hasATM: true, hasWifi: false, hasPharmacy: false, autoStand: true, taxiStand: true },
  SBC: { code: 'SBC', name: 'KSR Bengaluru', hasWaitingRoom: true, hasACWaitingRoom: true, hasDrinkingWater: true, hasToilets: true, hasFootbridge: true, hasEscalator: true, hasLift: true, hasFoodStall: true, hasATM: true, hasWifi: true, hasPharmacy: true, autoStand: true, taxiStand: true },
  AJE: { code: 'AJE', name: 'Agra Cantt', hasWaitingRoom: true, hasACWaitingRoom: false, hasDrinkingWater: true, hasToilets: true, hasFootbridge: true, hasEscalator: false, hasLift: false, hasFoodStall: true, hasATM: true, hasWifi: false, hasPharmacy: false, autoStand: true, taxiStand: true },
  JP: { code: 'JP', name: 'Jaipur Junction', hasWaitingRoom: true, hasACWaitingRoom: true, hasDrinkingWater: true, hasToilets: true, hasFootbridge: true, hasEscalator: true, hasLift: true, hasFoodStall: true, hasATM: true, hasWifi: true, hasPharmacy: true, autoStand: true, taxiStand: true },
  LKO: { code: 'LKO', name: 'Lucknow NR', hasWaitingRoom: true, hasACWaitingRoom: true, hasDrinkingWater: true, hasToilets: true, hasFootbridge: true, hasEscalator: true, hasLift: true, hasFoodStall: true, hasATM: true, hasWifi: false, hasPharmacy: false, autoStand: true, taxiStand: true },
  PUNE: { code: 'PUNE', name: 'Pune Junction', hasWaitingRoom: true, hasACWaitingRoom: true, hasDrinkingWater: true, hasToilets: true, hasFootbridge: true, hasEscalator: true, hasLift: true, hasFoodStall: true, hasATM: true, hasWifi: true, hasPharmacy: true, autoStand: true, taxiStand: true },
  HYB: { code: 'HYB', name: 'Hyderabad Deccan', hasWaitingRoom: true, hasACWaitingRoom: true, hasDrinkingWater: true, hasToilets: true, hasFootbridge: true, hasEscalator: true, hasLift: true, hasFoodStall: true, hasATM: true, hasWifi: true, hasPharmacy: true, autoStand: true, taxiStand: true },
  NGP: { code: 'NGP', name: 'Nagpur Junction', hasWaitingRoom: true, hasACWaitingRoom: false, hasDrinkingWater: true, hasToilets: true, hasFootbridge: true, hasEscalator: false, hasLift: false, hasFoodStall: true, hasATM: true, hasWifi: false, hasPharmacy: false, autoStand: true, taxiStand: true },
  BPL: { code: 'BPL', name: 'Bhopal Junction', hasWaitingRoom: true, hasACWaitingRoom: true, hasDrinkingWater: true, hasToilets: true, hasFootbridge: true, hasEscalator: false, hasLift: true, hasFoodStall: true, hasATM: true, hasWifi: false, hasPharmacy: false, autoStand: true, taxiStand: true },
  KANP: { code: 'KANP', name: 'Kanpur Central', hasWaitingRoom: true, hasACWaitingRoom: true, hasDrinkingWater: true, hasToilets: true, hasFootbridge: true, hasEscalator: false, hasLift: false, hasFoodStall: true, hasATM: true, hasWifi: false, hasPharmacy: false, autoStand: true, taxiStand: true },
  PNBE: { code: 'PNBE', name: 'Patna Junction', hasWaitingRoom: true, hasACWaitingRoom: true, hasDrinkingWater: true, hasToilets: true, hasFootbridge: true, hasEscalator: false, hasLift: true, hasFoodStall: true, hasATM: true, hasWifi: false, hasPharmacy: false, autoStand: true, taxiStand: true },
  ADI: { code: 'ADI', name: 'Ahmedabad Junction', hasWaitingRoom: true, hasACWaitingRoom: true, hasDrinkingWater: true, hasToilets: true, hasFootbridge: true, hasEscalator: true, hasLift: true, hasFoodStall: true, hasATM: true, hasWifi: true, hasPharmacy: true, autoStand: true, taxiStand: true },
  JHS: { code: 'JHS', name: 'Jhansi Junction', hasWaitingRoom: true, hasACWaitingRoom: false, hasDrinkingWater: true, hasToilets: true, hasFootbridge: true, hasEscalator: false, hasLift: false, hasFoodStall: true, hasATM: true, hasWifi: false, hasPharmacy: false, autoStand: true, taxiStand: true },
  KOTA: { code: 'KOTA', name: 'Kota Junction', hasWaitingRoom: true, hasACWaitingRoom: false, hasDrinkingWater: true, hasToilets: true, hasFootbridge: true, hasEscalator: false, hasLift: false, hasFoodStall: true, hasATM: true, hasWifi: false, hasPharmacy: false, autoStand: true, taxiStand: true },
  ALY: { code: 'ALY', name: 'Allahabad Junction', hasWaitingRoom: true, hasACWaitingRoom: true, hasDrinkingWater: true, hasToilets: true, hasFootbridge: true, hasEscalator: false, hasLift: false, hasFoodStall: true, hasATM: true, hasWifi: false, hasPharmacy: false, autoStand: true, taxiStand: true },
};

export function getStationFacility(code: string): StationFacility | null {
  return STATION_FACILITIES[code.toUpperCase()] || null;
}
