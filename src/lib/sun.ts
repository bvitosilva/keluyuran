import * as SunCalc from 'suncalc';
import { previewHour } from './platform';
const CENTER = { lat: -6.2722, lng: 106.6335 };
export function sunNow() {
  const now = new Date();
  if (previewHour !== null) { // ?jam=16.5 previews a time of day (Jakarta, UTC+7)
    const u = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) + (previewHour - 7) * 3600_000);
    now.setTime(u.getTime());
  }
  const p = SunCalc.getPosition(now, CENTER.lat, CENTER.lng);
  const alt = (p.altitude * 180) / Math.PI;
  const az = (p.azimuth * 180) / Math.PI + 180; // compass degrees from north
  return { alt, az, now };
}
