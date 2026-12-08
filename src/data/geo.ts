// Builds the unit boxes ("one unit = one place = one box") from the block sheets in ./blocks/*.json.
// To fix a unit, edit its sheet; no code change needed. Positions are anchored to owner-supplied coordinates (estimates).
import type { Feature, FeatureCollection, Polygon } from 'geojson';
import junction from './blocks/maggiore-junction.json';
import signature from './blocks/maggiore-signature-west.json';

const M_LAT = 1 / 110574; // degrees per metre
const mLng = (lat: number) => 1 / (111320 * Math.cos((lat * Math.PI) / 180));

export function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return ((h >>> 0) % 10000) / 10000;
}

type Row = { prefix: string; dir: 'h' | 'v' | 'slant'; x?: number; y?: number; start?: number[]; angle?: number; depth: number; h: number[]; units: (string | number)[][] };
type Sheet = { anchor: { lng: number; lat: number; x: number; y: number }; rows: Row[]; boxes?: { id: string; unit: string; x: number; y: number; w: number; d: number; h: number[] }[]; polys?: { id: string; h: number; pts: number[][] }[] };

function build(s: Sheet): Feature<Polygon>[] {
  const lat0 = s.anchor.lat - s.anchor.y * M_LAT, lng0 = s.anchor.lng - s.anchor.x * mLng(s.anchor.lat);
  const ll = (x: number, y: number): [number, number] => [lng0 + x * mLng(lat0), lat0 + y * M_LAT];
  const feat = (id: string, unit: string, height: number, ring: [number, number][]): Feature<Polygon> =>
    ({ type: 'Feature', properties: { id, unit, height, kind: 'poi' }, geometry: { type: 'Polygon', coordinates: [[...ring, ring[0]]] } });
  const hgt = (id: string, h: number[]) => Math.round(h[0] + hash(id) * (h[1] - h[0]));
  const rect = (x: number, y: number, w: number, d: number) => [ll(x, y), ll(x + w, y), ll(x + w, y + d), ll(x, y + d)];
  const out: Feature<Polygon>[] = [];
  for (const r of s.rows) {
    let c = r.dir === 'v' ? r.y! : r.x!; // running position along the row
    r.units.forEach(([num, w], i) => {
      const n = String(num), id = `${r.prefix}-${n}`, wm = Number(w);
      if (r.dir === 'h') { out.push(feat(id, n, hgt(id, r.h), rect(c, r.y!, wm - 0.3, r.depth - 0.3))); c += wm; }
      else if (r.dir === 'v') { c -= wm; out.push(feat(id, n, hgt(id, r.h), rect(r.x!, c, r.depth - 0.3, wm - 0.3))); }
      else { // slanted row: runs west-north-west from `start`, front faces north-east
        const a = (r.angle! * Math.PI) / 180, d = [-Math.cos(a), Math.sin(a)], nn = [Math.sin(a), Math.cos(a)];
        const cx = r.start![0] + d[0] * wm * i + nn[0] * 2.5, cy = r.start![1] + d[1] * wm * i + nn[1] * 2.5;
        const pt = (sd: number, sn: number) => ll(cx + d[0] * sd + nn[0] * sn, cy + d[1] * sd + nn[1] * sn);
        out.push(feat(id, n, hgt(id, r.h), [pt(-wm / 2, 0), pt(wm / 2, 0), pt(wm / 2, -r.depth), pt(-wm / 2, -r.depth)]));
      }
    });
  }
  for (const b of s.boxes ?? []) out.push(feat(b.id, b.unit, hgt(b.id, b.h), rect(b.x, b.y, b.w - 0.3, b.d - 0.3)));
  for (const p of s.polys ?? []) out.push(feat(p.id, p.id, p.h, p.pts.map(([x, y]) => ll(x, y))));
  return out;
}

export const buildings: FeatureCollection<Polygon> = { type: 'FeatureCollection', features: [...build(junction as Sheet), ...build(signature as Sheet)] };

export const MAGGIORE_CENTER: [number, number] = [106.6335, -6.2722];
export const ANIVA_CENTER: [number, number] = [106.6222, -6.2719];

/** Centroid of a building by id (for pins). */
export function centroid(id: string): [number, number] | null {
  const f = buildings.features.find((b) => b.properties!.id === id);
  if (!f) return null;
  const ring = f.geometry.coordinates[0].slice(0, 4);
  return [ring.reduce((s, p) => s + p[0], 0) / 4, ring.reduce((s, p) => s + p[1], 0) / 4];
}
