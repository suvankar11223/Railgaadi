import crypto from 'crypto';

// NTES encryption keys — loaded from env, falling back to known public values
const AES_KEY = Buffer.from(process.env.NTES_AES_KEY || '8EA4DB2CC1EB3DC5', 'hex');
const AES_IV = Buffer.from(process.env.NTES_AES_IV || '7DC5EB3BB4DB6EA8', 'hex');
const SECRET = process.env.NTES_SECRET || '645fbc1e56e23365f2f3c204ae0899f6';

const BASE_URL = 'https://enquiry.indianrail.gov.in/crisns/AppServAnd';

function encrypt(data: string): string {
  const cipher = crypto.createCipheriv('aes-128-cbc', AES_KEY, AES_IV);
  let encrypted = cipher.update(data, 'utf8', 'binary');
  encrypted += cipher.final('binary');
  const b64 = Buffer.from(encrypted, 'binary').toString('base64');
  const hex = Buffer.from(b64).toString('hex').toUpperCase();
  const md5 = crypto.createHash('md5').update(data + SECRET).digest('hex').toUpperCase();
  return `${md5}#${hex}`;
}

function decrypt(raw: string): any {
  const hex = raw.includes('#') ? raw.split('#')[1] : raw;
  const b64 = Buffer.from(hex, 'hex').toString('binary');
  const decipher = crypto.createDecipheriv('aes-128-cbc', AES_KEY, AES_IV);
  let decrypted = decipher.update(b64, 'binary', 'utf8');
  decrypted += decipher.final('utf8');
  return JSON.parse(decrypted);
}

// ─── Rate limiter (max 5 concurrent NTES calls) ───
let ntesActive = 0;
const NTES_MAX_CONCURRENT = 5;
const NTES_QUEUE: (() => void)[] = [];

function ntesAcquire(): Promise<void> {
  if (ntesActive < NTES_MAX_CONCURRENT) {
    ntesActive++;
    return Promise.resolve();
  }
  return new Promise((resolve) => NTES_QUEUE.push(resolve));
}

function ntesRelease(): void {
  ntesActive--;
  if (NTES_QUEUE.length > 0) {
    ntesActive++;
    NTES_QUEUE.shift()!();
  }
}

async function ntesFetch(service: string, subService: string, params: Record<string, string>): Promise<any> {
  const queryString = `service=${service}&subService=${subService}&${Object.entries(params).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&')}`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);

  await ntesAcquire();
  try {
    const res = await fetch(BASE_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'charset': 'utf-8',
        'User-Agent': 'Dalvik/2.1.0 (Linux; Android 11)',
      },
      body: JSON.stringify({ jsonIn: encrypt(queryString) }),
      signal: controller.signal,
    });

    if (!res.ok) throw new Error(`NTES HTTP ${res.status}`);

    const text = await res.text();
    const json = decrypt(text);
    return json;
  } finally {
    clearTimeout(timeout);
    ntesRelease();
  }
}

// ─── Public API ──────────────────────────────────────────────────────────

export interface NtesLiveStatus {
  trainNumber: string;
  trainName: string;
  currentStationCode: string;
  currentStationName: string;
  nextStationCode: string;
  nextStationName: string;
  scheduledArrival: string;
  scheduledDeparture: string;
  actualArrival: string;
  actualDeparture: string;
  delayMinutes: number;
  platform: string;
  lastUpdated: string;
  status: string; // 'Running', 'Not Started', 'Completed', 'Cancelled'
}

export async function getNtesLiveStatus(trainNumber: string): Promise<NtesLiveStatus | null> {
  try {
    const json = await ntesFetch('TrainRunningMob', 'ShowFullRunJson', {
      trainNo: trainNumber,
      startDate: new Date().toISOString().split('T')[0],
    });

    if (!json || json.error || !json.data) return null;

    const d = json.data;
    return {
      trainNumber: d.trainNo || trainNumber,
      trainName: d.trainName || '',
      currentStationCode: d.currentStation || '',
      currentStationName: d.currentStationName || '',
      nextStationCode: d.nextStation || '',
      nextStationName: d.nextStationName || '',
      scheduledArrival: d.sta || '',
      scheduledDeparture: d.std || '',
      actualArrival: d.ata || '',
      actualDeparture: d.atd || '',
      delayMinutes: parseInt(d.delayDep || d.delayArr || '0', 10) || 0,
      platform: d.platform || '',
      lastUpdated: d.lastUpdate || new Date().toISOString(),
      status: d.runningStatus || d.status || '',
    };
  } catch (err: any) {
    console.warn(`[ntes] getNtesLiveStatus failed for ${trainNumber}:`, err.message);
    return null;
  }
}

export interface NtesSchedule {
  trainNumber: string;
  stations: {
    code: string;
    name: string;
    arrival: string;
    departure: string;
    distance: number;
    day: number;
    halt: number;
  }[];
}

export async function getNtesSchedule(trainNumber: string): Promise<NtesSchedule | null> {
  try {
    const json = await ntesFetch('TrainRunningMob', 'GetTrainSchedule', {
      trainNo: trainNumber,
      startDate: new Date().toISOString().split('T')[0],
    });

    if (!json || json.error || !json.data) return null;

    const d = json.data;
    return {
      trainNumber,
      stations: (d.schedule || d.stationList || []).map((s: any) => ({
        code: s.stationCode || s.stnCode || '',
        name: s.stationName || s.stnName || '',
        arrival: s.arrivalTime || s.sta || '',
        departure: s.departureTime || s.std || '',
        distance: parseInt(s.distance || '0', 10) || 0,
        day: parseInt(s.day || '1', 10) || 1,
        halt: parseInt(s.halt || '0', 10) || 0,
      })),
    };
  } catch (err: any) {
    console.warn(`[ntes] getNtesSchedule failed for ${trainNumber}:`, err.message);
    return null;
  }
}
