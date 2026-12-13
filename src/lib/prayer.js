import { Coordinates, CalculationMethod, PrayerTimes } from 'adhan';
import { parse, hmOf } from './dates.js';

export const PRAYER_NAMES = { fajr: 'الفجر', sunrise: 'الشروق', dhuhr: 'الظهر', asr: 'العصر', maghrib: 'المغرب', isha: 'العشاء' };
const cache = new Map();

// أوقات الصلاة لليوم بتوقيت الرياض (أم القرى)
export function prayerTimes(iso, lat = 24.7136, lng = 46.6753) {
  const key = `${iso}|${lat}|${lng}`;
  if (cache.has(key)) return cache.get(key);
  const d = parse(iso);
  const date = new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
  const pt = new PrayerTimes(new Coordinates(lat, lng), date, CalculationMethod.UmmAlQura());
  const out = {};
  for (const k of Object.keys(PRAYER_NAMES)) out[k] = hmOf(pt[k]);
  cache.set(key, out);
  return out;
}
export const prayerList = (iso) => { const p = prayerTimes(iso); return Object.keys(PRAYER_NAMES).map((k) => ({ key: k, name: PRAYER_NAMES[k], time: p[k] })); };
