import { LiveJourney } from '@/types/train';
import { WeatherData } from '@/lib/weather';

/**
 * A rough estimate from hand-written rules. It is not a trained model and has not
 * been checked against past delays, so the UI must say so.
 */
export interface Prediction {
  predictedDelayMinutes: number;
  factors: string[];
}

const HEAVY_RAIN = ['Thunderstorm'];
const FOG = ['Fog', 'Mist', 'Haze'];

/** Month (0-11) and hour in India, whatever time zone the viewer is in. */
function indiaNow(now: Date) {
  const ist = new Date(now.getTime() + 5.5 * 3600_000);
  return { month: ist.getUTCMonth(), hour: ist.getUTCHours() };
}

function weatherRule(weather: WeatherData, month: number, isNorth: boolean): { factor: number; reason: string } | null {
  if (isNorth && (month >= 10 || month <= 1) && FOG.includes(weather.condition)) return { factor: 1.25, reason: 'Winter fog: +25%' };
  if (HEAVY_RAIN.includes(weather.condition)) return { factor: 1.2, reason: 'Thunderstorm: +20%' };
  if (weather.isRaining) return { factor: 1.1, reason: 'Rain: +10%' };
  if (weather.windSpeedKmh > 50) return { factor: 1.05, reason: 'Strong wind: +5%' };
  return null;
}

/** Estimated delay at the destination, or null when there is no live delay to start from. */
export function predictDelay(journey: LiveJourney, weather: WeatherData | null, now = new Date()): Prediction | null {
  if (journey.isFallback || !['running', 'delayed', 'on_time'].includes(journey.status)) return null;

  const { month, hour } = indiaNow(now);
  const factors: string[] = [];
  let delay = journey.delayMinutes;

  if (delay > 10) {
    const recovery = Math.min(delay * 0.2, 5);
    delay -= recovery;
    factors.push(`Usual time made up: -${Math.round(recovery)} min`);
  }
  const rule = weather && weatherRule(weather, month, journey.stations.some((s) => s.lat > 24));
  if (rule) {
    delay *= rule.factor;
    factors.push(rule.reason);
  }
  if (((hour >= 6 && hour <= 10) || (hour >= 16 && hour <= 21)) && journey.completionPercentage < 50) {
    delay += 2;
    factors.push('Peak hours: +2 min');
  }
  if (factors.length === 0) factors.push('Same as the current delay');

  return { predictedDelayMinutes: Math.max(0, Math.round(delay)), factors };
}
