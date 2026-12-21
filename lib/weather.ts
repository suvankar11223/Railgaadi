import 'server-only';
import { env } from '@/config/env';

export interface WeatherData {
  tempC: number;
  feelsLikeC: number;
  humidity: number;
  windSpeedKmh: number;
  condition: string; // OpenWeather group, e.g. "Clear", "Rain", "Mist"
  isRaining: boolean;
}

/** Current weather. Throws when it is unavailable: never invent a reading. */
export async function getWeather(lat: number, lng: number): Promise<WeatherData> {
  if (!env.OPENWEATHER_API_KEY) throw new Error('OPENWEATHER_API_KEY is not set');
  const params = new URLSearchParams({ lat: String(lat), lon: String(lng), units: 'metric', appid: env.OPENWEATHER_API_KEY });
  const res = await fetch(`https://api.openweathermap.org/data/2.5/weather?${params}`, { signal: AbortSignal.timeout(6000) });
  if (!res.ok) throw new Error(`OpenWeather responded ${res.status}`);
  const data = await res.json();
  const condition: string = data.weather?.[0]?.main ?? 'Unknown';
  return {
    tempC: Math.round(data.main.temp),
    feelsLikeC: Math.round(data.main.feels_like),
    humidity: data.main.humidity,
    windSpeedKmh: Math.round((data.wind?.speed ?? 0) * 3.6),
    condition,
    isRaining: Boolean(data.rain) || ['Rain', 'Drizzle', 'Thunderstorm'].includes(condition),
  };
}
