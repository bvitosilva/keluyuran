// Opening hours -> "BUKA"/"TUTUP", evaluated in Jakarta time (WIB).
export function jakartaNow(d: Date = new Date()): { day: number; min: number } {
  const p = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Jakarta', weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(d);
  const g = (t: string) => p.find((x) => x.type === t)!.value;
  const day = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(g('weekday'));
  return { day, min: (Number(g('hour')) % 24) * 60 + Number(g('minute')) };
}
export function hoursFor(h: Record<string, string>, day: number): string { return day in h || String(day) in h ? h[String(day)] : h.default ?? ''; }
export function isOpen(h: Record<string, string>): boolean {
  const { day, min } = jakartaNow();
  const r = hoursFor(h, day);
  if (!r) return false;
  const [a, b] = r.split('-').map((s) => { const [hh, mm] = s.split(':').map(Number); return hh * 60 + mm; });
  return b > a ? min >= a && min <= b : min >= a || min <= b;
}
