import { LiveJourney } from '@/types/train';
import { WeatherData } from '@/lib/openweather';

export interface Prediction {
  predictedDelayMinutes: number;
  confidence: 'high' | 'medium' | 'low';
  factors: string[];
}

function isFogSeason(): boolean {
  const month = new Date().getMonth();
  return month >= 10 || month <= 1;
}

function isMonsoonSeason(): boolean {
  const month = new Date().getMonth();
  return month >= 5 && month <= 8;
}

function isRushHour(): boolean {
  const hour = new Date().getHours();
  return (hour >= 6 && hour <= 10) || (hour >= 16 && hour <= 21);
}

function getWeatherImpact(weather: WeatherData | null, isInNorth: boolean): { impact: number; reason: string } {
  if (!weather) return { impact: 1, reason: '' };

  // Fog (only in North India during winter)
  if (isInNorth && isFogSeason() && (weather.condition === 'Fog' || weather.condition === 'Mist' || weather.humidity > 85)) {
    return { impact: 1.25, reason: 'Fog conditions adding ~25% to delays' };
  }

  // Heavy rain / thunderstorm
  if (weather.condition === 'Thunderstorm' || (weather.rainChancePercent || 0) > 70) {
    return { impact: 1.2, reason: 'Heavy rain/thunderstorm adding ~20% to delays' };
  }

  // Light rain
  if (weather.condition === 'Rain' || (weather.rainChancePercent || 0) > 40) {
    return { impact: 1.1, reason: 'Rain adding ~10% to delays' };
  }

  // Extreme heat
  if (weather.tempC > 42) {
    return { impact: 1.1, reason: 'Extreme heat adding ~10% to delays' };
  }

  // Strong wind
  if (weather.windSpeedKmh > 50) {
    return { impact: 1.05, reason: 'Strong winds adding ~5% to delays' };
  }

  return { impact: 1, reason: '' };
}

export function predictDelay(journey: LiveJourney, weather: WeatherData | null): Prediction {
  const factors: string[] = [];
  let baseDelay = journey.delayMinutes;
  let confidence: Prediction['confidence'] = 'high';

  // Guard: only predict for active journeys
  if (journey.status === 'completed' || journey.status === 'cancelled') {
    return { predictedDelayMinutes: journey.delayMinutes, confidence: 'high', factors: ['Journey ended'] };
  }

  // Degrade confidence for stale/fallback data
  if (journey.isFallback || journey.dataFreshness === 'stale' || journey.dataFreshness === 'fallback') {
    confidence = 'low';
    factors.push('Based on low-quality data');
  }

  // If train is on time, predict small buffer
  if (baseDelay === 0) {
    baseDelay = 2;
  }

  // Rule 1: Limited recovery
  if (baseDelay > 10) {
    const recovery = Math.min(baseDelay * 0.2, 5);
    baseDelay -= recovery;
    factors.push(`Limited recovery expected (~${Math.round(recovery)}m)`);
  }

  // Rule 2: Weather impact (single multiplier, no double-counting)
  const isInNorth = journey.stations?.some(s => s.lat > 24) ?? false;
  const weatherImpact = getWeatherImpact(weather, isInNorth);
  if (weatherImpact.impact > 1) {
    baseDelay = Math.round(baseDelay * weatherImpact.impact);
    factors.push(weatherImpact.reason);
    if (confidence === 'high') confidence = 'medium';
  }

  // Rule 3: Monsoon season (only if weather didn't already cover rain)
  if (isMonsoonSeason() && weatherImpact.impact <= 1) {
    baseDelay = Math.round(baseDelay * 1.05);
    factors.push('Monsoon season — possible disruptions');
  }

  // Rule 4: Rush hour (additive, not multiplicative)
  if (isRushHour() && journey.completionPercentage < 50) {
    baseDelay += 2;
    factors.push('Peak hour congestion');
  }

  // Rule 5: Long remaining distance
  if (journey.remainingDistanceKm > 500) {
    baseDelay = Math.round(baseDelay * 1.05);
    factors.push('Long remaining distance');
    if (confidence === 'high') confidence = 'medium';
  }

  // Degrade confidence based on cumulative risk
  if (factors.length >= 3 && confidence !== 'low') {
    confidence = 'medium';
  }
  if (baseDelay > 60 && confidence !== 'low') {
    confidence = 'low';
  }

  // Cap
  baseDelay = Math.max(0, Math.min(baseDelay, 300));

  if (factors.length === 0) {
    factors.push('Based on current delay and schedule');
  }

  return {
    predictedDelayMinutes: Math.round(baseDelay),
    confidence,
    factors,
  };
}
