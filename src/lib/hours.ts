// Opening hours -> "BUKA"/"TUTUP", evaluated in Jakarta time (WIB).
export function jakartaNow(d: Date = new Date()): { day: number; min: number } {
  const p = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Jakarta', weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(d);
  const g = (t: string) => p.find((x) => x.type === t)!.value;
  const day = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(g('weekday'));
  return { day, min: (Number(g('hour')) % 24) * 60 + Number(g('minute')) };
}
export function hoursFor(h: Record<string, string>, day: number): string { return h[String(day)] ?? h.default ?? ''; }
const toMin = (s: string) => { const [hh, mm] = s.split(':').map(Number); return hh * 60 + mm; };
export function isOpenAt(h: Record<string, string>, day: number, min: number): boolean {
  const range = (r: string) => { if (!r) return null; const [a, b] = r.split('-').map(toMin); return Number.isFinite(a) && Number.isFinite(b) ? [a, b] : null; };
  const today = range(hoursFor(h, day));
  if (today) { const [a, b] = today; if (b > a ? min >= a && min < b : min >= a) return true; }
  const prev = range(hoursFor(h, (day + 6) % 7)); // overnight range from yesterday
  return !!prev && prev[1] < prev[0] && min < prev[1];
}
export function isOpen(h: Record<string, string>): boolean { const { day, min } = jakartaNow(); return isOpenAt(h, day, min); }
