// Local-only storage (Android app). Nothing leaves the device.
const K = 'keluyuran.v1';
export type MyPlace = { id: string; name: string; category: string; notes: string; lng: number; lat: number };
type Data = { username: string; favs: string[]; mine: MyPlace[] };
function load(): Data { try { return { username: '', favs: [], mine: [], ...JSON.parse(localStorage.getItem(K) || '{}') }; } catch { return { username: '', favs: [], mine: [] }; } }
let d = load();
const save = () => localStorage.setItem(K, JSON.stringify(d));
export const store = {
  get: () => d,
  setUsername(v: string) { d.username = v.trim().slice(0, 24); save(); },
  isFav: (id: string) => d.favs.includes(id),
  toggleFav(id: string) { d.favs = d.favs.includes(id) ? d.favs.filter((x) => x !== id) : [...d.favs, id]; save(); },
  addMine(p: Omit<MyPlace, 'id'>) { d.mine.push({ ...p, id: 'my_' + Math.random().toString(36).slice(2, 9) }); save(); },
  exportJson: () => JSON.stringify({ app: 'keluyuran', version: 1, ...d }, null, 2),
  importJson(s: string): boolean {
    try {
      const j = JSON.parse(s); if (j?.app !== 'keluyuran') return false;
      const str = (v: unknown) => (typeof v === 'string' ? v : '');
      const mine: MyPlace[] = (Array.isArray(j.mine) ? j.mine : []).filter((m: any) => m && typeof m.name === 'string' && Number.isFinite(m.lng) && Number.isFinite(m.lat))
        .map((m: any) => ({ id: str(m.id) || 'my_' + Math.random().toString(36).slice(2, 9), name: m.name.slice(0, 80), category: str(m.category) || 'toko-jasa', notes: str(m.notes), lng: m.lng, lat: m.lat }));
      d = { username: str(j.username).slice(0, 24), favs: (Array.isArray(j.favs) ? j.favs : []).filter((x: unknown) => typeof x === 'string'), mine };
      save(); return true;
    } catch { return false; }
  },
};
