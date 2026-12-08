// Hand-drawn PLACEHOLDER geometry (no OpenStreetMap data yet). Coordinates are approximate and will be replaced
// by real OSM outlines / owner-supplied corner points (see PRD section 23, "block sheet").
import type { Feature, FeatureCollection, Polygon, LineString } from 'geojson';

export type Origin = { lng: number; lat: number };
const M_LAT = 1 / 110574; // degrees per metre
const mLng = (lat: number) => 1 / (111320 * Math.cos((lat * Math.PI) / 180));

export function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return ((h >>> 0) % 10000) / 10000;
}

function rect(o: Origin, x: number, y: number, w: number, d: number): [number, number][] {
  const p = (dx: number, dy: number): [number, number] => [o.lng + dx * mLng(o.lat), o.lat + dy * M_LAT];
  return [p(x, y), p(x + w, y), p(x + w, y + d), p(x, y + d), p(x, y)];
}
const line = (o: Origin, pts: [number, number][]): [number, number][] =>
  pts.map(([x, y]) => [o.lng + x * mLng(o.lat), o.lat + y * M_LAT]);

const road = (o: Origin, pts: [number, number][], name: string, w: number): Feature<LineString> => ({
  type: 'Feature', properties: { name, w }, geometry: { type: 'LineString', coordinates: line(o, pts) },
});

type Unit = { id: string; unit: string; w: number };

/** One row of ruko units, unit list ordered west -> east, footprint grows north from y0. Random height per id. */
function row(o: Origin, x0: number, y0: number, depth: number, units: Unit[], hMin: number, hMax: number, tag: string): Feature<Polygon>[] {
  let x = x0;
  return units.map((u) => {
    const f: Feature<Polygon> = {
      type: 'Feature',
      properties: { id: u.id, unit: u.unit, height: Math.round(hMin + hash(u.id) * (hMax - hMin)), kind: tag },
      geometry: { type: 'Polygon', coordinates: [rect(o, x, y0, u.w - 0.3, depth)] },
    };
    x += u.w;
    return f;
  });
}

const nums = (list: number[], prefix: string, w: (n: number, i: number, a: number[]) => number): Unit[] =>
  list.map((n, i, a) => ({ id: `${prefix}-${n}`, unit: String(n), w: w(n, i, a) }));

// ---- Maggiore Vibes, Blok AC: units 1-3, 5-12, 15-22 (19 units), unit 1 at the EAST end (boulevard corner). ----
const MAG: Origin = { lng: 106.6286, lat: -6.2547 };
const magUnits = [1, 2, 3, 5, 6, 7, 8, 9, 10, 11, 12, 15, 16, 17, 18, 19, 20, 21, 22];
// drawn west->east, so reverse. corners (1 and 22) are 5 m wide, others 4.5 m.
const magWE = [...magUnits].reverse();
const magRow = row(MAG, -92, 0, 15, nums(magWE, 'maggiore-ac', (n) => (n === 1 || n === 22 ? 5 : 4.5)), 7, 14, 'poi');

// ---- Aniva Junction (placeholder): two facing rows, block A (north) and B (south), 5.5 m units ----
const ANI: Origin = { lng: 106.6262, lat: -6.2470 };
const aniA = row(ANI, -30, 14, 16, nums([1, 2, 3, 4, 5, 6, 7, 8], 'aniva-a', () => 5.5), 7, 16, 'poi');
const aniB = row(ANI, -30, -30, 16, nums([1, 2, 3, 4, 5, 6, 7, 8], 'aniva-b', () => 5.5), 7, 16, 'poi');

// ---- Maggiore Junction (from the developer's site plan, 2026-12-08). Local metres, x east, y north, origin ~ south-west of Blok Q. ----
// Coordinates of the origin are a GUESS (no map data); unit numbers, sizes and arrangement follow the brochure site plan.
const JUN: Origin = { lng: 106.6236, lat: -6.2598 };
const box = (o: Origin, id: string, unit: string, x: number, y: number, w: number, d: number, hMin: number, hMax: number, kind = 'poi'): Feature<Polygon> => ({
  type: 'Feature', properties: { id, unit, height: Math.round(hMin + hash(id) * (hMax - hMin)), kind },
  geometry: { type: 'Polygon', coordinates: [rect(o, x, y, w - 0.3, d - 0.3)] },
});
/** A run of units along x (horizontal) or y (vertical, listed top->bottom). */
function run(prefix: string, list: [string, number][], x: number, y: number, depth: number, vertical: boolean, h: [number, number]): Feature<Polygon>[] {
  const out: Feature<Polygon>[] = []; let c = vertical ? y : x;
  for (const [n, w] of list) {
    if (vertical) { c -= w; out.push(box(JUN, `${prefix}-${n}`, n, x, c, depth, w, h[0], h[1])); }
    else { out.push(box(JUN, `${prefix}-${n}`, n, c, y, w, depth, h[0], h[1])); c += w; }
  }
  return out;
}
const u = (nums: string[], w: number): [string, number][] => nums.map((n) => [n, w]);
function centerBlock(letter: string, x0: number, depth: number, cap: number[]): Feature<Polygon>[] {
  const p = `junction-${letter}`;
  const W = [22, 23, 25, 26, 27, 28, 29, 30], E = [16, 15, 12, 11, 10, 9, 8, 7].map(String);
  return [
    ...run(p, [['21', cap[0]], ['20', 5.5], ['19', 5.5], ['18', cap[1]], ['17', cap[0]]], x0, 47, 11, false, [10, 16]),
    ...run(p, u(W.map(String), 4.5), x0, 47, depth, true, [10, 16]),
    ...run(p, u(E, 4.5), x0 + depth, 47, depth, true, [10, 16]),
    ...run(p, [['1', cap[0]], ['2', 5.5], ['3', 5.5], ['5', cap[1]], ['6', cap[0]]], x0, 0, 11, false, [10, 16]),
  ];
}
const junction: Feature<Polygon>[] = [
  ...centerBlock('q', 0, 15, [6.5, 5]),
  ...centerBlock('r', 47.5, 14, [6.5, 5]),
  ...centerBlock('s', 95, 14, [6.5, 5]),
  // Blok T (north-east): two back-to-back rows
  ...run('junction-t', [['10', 6.5], ...u(['9', '8', '7', '6', '5', '3', '2'], 4.5), ['1', 6.5]], 80, 93, 17, false, [10, 16]),
  ...run('junction-t', [...u(['11', '12', '15', '16', '17', '18', '19'], 4.5), ['20', 6.5]], 86, 75, 15, false, [10, 16]),
  // Blok O (west column, faces east) and its Business Loft (approximate sizes)
  ...run('junction-o', [['21', 5], ...u(['20', '19', '18', '17', '16', '15', '12', '11', '10', '9'], 4.5), ['8', 5], ...u(['7', '6', '5', '3', '2', '1'], 4.5)], -32, 58, 12, true, [10, 16]),
  ...run('junction-o-loft', u(['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'], 82 / 12), -54, 58, 22, true, [14, 22]),
  // Blok P (south row) and its Business Loft (approximate sizes)
  ...run('junction-p', [['1', 5.5], ...u(['2', '3', '5', '6', '7', '8', '9', '10', '11', '12', '15', '16', '17'], 4.5)], 0, -38, 12, false, [10, 16]),
  ...run('junction-p', [['18', 5], ...u(['19', '20', '21', '22', '23', '25', '26', '27', '28'], 4.5), ['29', 6.5]], 71.5, -38, 12, false, [10, 16]),
  ...run('junction-p-loft', u(['15', '16', '17', '18', '19', '20', '21', '22', '23', '25'], 10.5), 1.6, -56, 18, false, [14, 22]),
  ...run('junction-p-loft', [['26', 10.5]], 115.5, -56, 18, false, [14, 22]),
  // Blok U: two anchor tenants
  box(JUN, 'junction-u-1', '1', -48, 78, 40, 32, 9, 10),
  box(JUN, 'junction-u-2', '2', -3, 78, 60, 32, 9, 10),
];
const junRoads: Feature<LineString>[] = [
  road(JUN, [[-80, -140], [-80, 220]], 'Jl. Boulevard Gading Serpong', 36),
  road(JUN, [[-80, -80], [220, -80]], 'Jl. Maggiore Boulevard', 30),
  road(JUN, [[-80, 148], [220, 148]], 'Jl. Maggiore Grande', 20),
  road(JUN, [[38.75, -80], [38.75, 148]], 'Jl. Dalam 1', 17),
  road(JUN, [[86, -26], [86, 148]], 'Jl. Dalam 2', 17),
  road(JUN, [[-10, -26], [-10, 148]], 'Jl. Dalam 0', 17),
  road(JUN, [[-80, 66.5], [140, 66.5]], 'Jl. Maggiore Junction', 17),
  road(JUN, [[-10, -13], [140, -13]], 'Jl. Dalam Selatan', 17),
];

// ---- Scenery: non-POI buildings so the map reads like a city ----
function scenery(): Feature<Polygon>[] {
  const out: Feature<Polygon>[] = [];
  const rows: [Origin, number, number, number, number, string][] = [
    [MAG, -92, 52, 15, 20, 'mag-n1'], [MAG, -92, 78, 15, 20, 'mag-n2'], [MAG, -92, -62, 14, 18, 'mag-s1'],
    [ANI, -30, 52, 14, 14, 'ani-n1'], [ANI, -30, -66, 14, 14, 'ani-s1'], [ANI, 40, -30, 20, 8, 'ani-e1'], [ANI, 40, 14, 20, 8, 'ani-e2'],
  ];
  for (const [o, x0, y0, d, count, tag] of rows) {
    const units: Unit[] = Array.from({ length: count }, (_, i) => ({ id: `${tag}-${i}`, unit: String(i), w: 5 + Math.round(hash(tag + i) * 3) }));
    out.push(...row(o, x0, y0, d, units, 5, 22, 'bg'));
  }
  return out;
}

export const buildings: FeatureCollection<Polygon> = {
  type: 'FeatureCollection',
  features: [...junction, ...magRow, ...aniA, ...aniB, ...scenery()],
};

export const roads: FeatureCollection<LineString> = {
  type: 'FeatureCollection',
  features: [
    ...junRoads,
    road(MAG, [[-260, -13], [140, -13]], 'Jl. Milano Raya', 16),
    road(MAG, [[18, -300], [18, 320]], 'Boulevard Gading Serpong', 30),
    road(MAG, [[-260, 40], [140, 40]], 'Jl. Contoh Utara', 10),
    road(ANI, [[-200, -10], [200, -10]], 'Jl. Contoh Aniva', 12),
    road(ANI, [[-200, 38], [200, 38]], 'Jl. Contoh Aniva 2', 10),
    road(ANI, [[30, -200], [30, 200]], 'Jl. Contoh Persimpangan', 12),
  ],
};

export const MAGGIORE_CENTER: [number, number] = [JUN.lng + 45 * mLng(JUN.lat), JUN.lat + 25 * M_LAT];
export const ANIVA_CENTER: [number, number] = [ANI.lng, ANI.lat];

/** Centroid of a building by id (for pins). */
export function centroid(id: string): [number, number] | null {
  const f = buildings.features.find((b) => b.properties!.id === id);
  if (!f) return null;
  const ring = f.geometry.coordinates[0].slice(0, 4);
  return [ring.reduce((s, p) => s + p[0], 0) / 4, ring.reduce((s, p) => s + p[1], 0) / 4];
}
