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
// Not located yet: placed inside the owner's Maggiore span (east of Junction) as a stand-in.
const MAG: Origin = { lng: 106.6395, lat: -6.2737 };
const magUnits = [1, 2, 3, 5, 6, 7, 8, 9, 10, 11, 12, 15, 16, 17, 18, 19, 20, 21, 22];
// drawn west->east, so reverse. corners (1 and 22) are 5 m wide, others 4.5 m.
const magWE = [...magUnits].reverse();
const magRow = row(MAG, -92, 0, 15, nums(magWE, 'maggiore-ac', (n) => (n === 1 || n === 22 ? 5 : 4.5)), 7, 14, 'poi');

// ---- Aniva Junction (placeholder): two facing rows, block A (north) and B (south), 5.5 m units ----
// Stand-in rows at the middle of the owner's Aniva span (-6.2689,106.6257 to -6.2750,106.6188).
const ANI: Origin = { lng: 106.6222, lat: -6.2719 };
const aniA = row(ANI, -30, 14, 16, nums([1, 2, 3, 4, 5, 6, 7, 8], 'aniva-a', () => 5.5), 7, 16, 'poi');
const aniB = row(ANI, -30, -30, 16, nums([1, 2, 3, 4, 5, 6, 7, 8], 'aniva-b', () => 5.5), 7, 16, 'poi');

// ---- Maggiore Junction (from the developer's site plan, 2026-12-08). Local metres, x east, y north, origin ~ south-west of Blok Q. ----
// Coordinates of the origin are a GUESS (no map data); unit numbers, sizes and arrangement follow the brochure site plan.
// Anchor (owner, Google Maps, estimate): NW corner of unit 21, Blok O = (-6.272348, 106.633958) = local (-32, 58).
const JUN: Origin = { lng: 106.633958 + 32 * (1 / (111320 * Math.cos((-6.272348 * Math.PI) / 180))), lat: -6.272348 - 58 * M_LAT };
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

// ---- Maggiore Signature West (from the developer's site plan). Local metres from the plan: x east, y north, y=0 = front edge of Blok ZB. ----
// Origin is a GUESS (no coordinates in the brochure). Unit numbers/sizes follow the plan; the curved Blok ZA is approximated by 4 straight segments.
// Anchor (owner, Google Maps, estimate): Blok ZB unit 51 = (-6.270949, 106.632465) = local (3.15, 8).
const SIG: Origin = { lng: 106.632465 - 3.15 * (1 / (111320 * Math.cos((-6.270949 * Math.PI) / 180))), lat: -6.270949 - 8 * M_LAT };
const pxm = (px: number, py: number): [number, number] => [(px - 330) / 5.85, -(py - 245) / 5.85];
function slant(prefix: string, nums: string[], px: number, py: number, deg: number, w: number, depth: number, h: [number, number]): Feature<Polygon>[] {
  // units run west-north-west from the first unit's label point; the row's front faces north-east.
  const a = (deg * Math.PI) / 180, d: [number, number] = [-Math.cos(a), Math.sin(a)], n: [number, number] = [Math.sin(a), Math.cos(a)];
  const [x0, y0] = pxm(px, py);
  return nums.map((num, i) => {
    const cx = x0 + d[0] * w * i + n[0] * 2.5, cy = y0 + d[1] * w * i + n[1] * 2.5; // front-edge centre
    const pt = (sd: number, sn: number): [number, number] => [cx + d[0] * sd + n[0] * sn, cy + d[1] * sd + n[1] * sn];
    const c = [pt(-w / 2, 0), pt(w / 2, 0), pt(w / 2, -depth), pt(-w / 2, -depth), pt(-w / 2, 0)].map(([x, y]) => [SIG.lng + x * mLng(SIG.lat), SIG.lat + y * M_LAT]);
    return { type: 'Feature', properties: { id: `${prefix}-${num}`, unit: num, height: Math.round(h[0] + hash(prefix + num) * (h[1] - h[0])), kind: 'poi' }, geometry: { type: 'Polygon', coordinates: [c] } } as Feature<Polygon>;
  });
}
const poly = (id: string, pts: [number, number][], h: number): Feature<Polygon> => {
  const ring = pts.map(([px, py]) => { const [x, y] = pxm(px, py); return [SIG.lng + x * mLng(SIG.lat), SIG.lat + y * M_LAT]; });
  return { type: 'Feature', properties: { id, unit: id, height: h, kind: 'poi' }, geometry: { type: 'Polygon', coordinates: [[...ring, ring[0]]] } };
};
const sigPre = 'signature-zb';
const zbNums = ['51', '50', '39', '38', '37', '36', '35', '33', '32', '31', '30', '29', '28', '27', '26', '25', '23', '22', '21', '20', '19', '18', '17', '16', '15', '12', '11', '10', '9', '8'];
let zx = 0.9;
const zb: Feature<Polygon>[] = [...zbNums.map((n) => [n, 4.5] as [string, number]), ['7', 5], ['6', 5], ['5', 5]].map(([n, w]) => {
  const f = box(SIG, `${sigPre}-${n}`, n as string, zx, 0, w as number, 16, 10, 16); zx += w as number; return f;
});
const zbEnd: Feature<Polygon>[] = [['1', 5.5], ['2', 5.5], ['3', 6]].map(([n, w], i, arr) => {
  const yTop = 17.5 - arr.slice(0, i).reduce((t, a) => t + (a[1] as number), 0);
  return box(SIG, `${sigPre}-${n}`, n as string, 150, yTop - (w as number), 17, w as number, 10, 16);
});
const za: Feature<Polygon>[] = [
  ...slant('signature-za', ['5', '6', '7'], 1160, 900, 18.7, 4.5, 16, [10, 16]),
  ...slant('signature-za', ['8', '9', '10', '11', '12', '15', '16', '17', '18', '19', '20', '21'], 1075, 863, 18.7, 4.5, 16, [10, 16]),
  ...slant('signature-za', ['22', '23', '25', '26', '27', '28', '29', '30', '31', '32', '33'], 770, 757, 28.5, 4.5, 16, [10, 16]),
  ...slant('signature-za', ['35', '36', '37', '38', '39', '50', '51', '52', '53', '55', '56'], 510, 590, 35.5, 4.5, 16, [10, 16]),
  ...slant('signature-za', ['57', '58', '59', '60', '61'], 287, 421, 59, 4.5, 16, [10, 16]),
];
const signature: Feature<Polygon>[] = [
  ...zb, ...zbEnd, ...za,
  poly('signature-anchor-1', [[565, 440], [1330, 350], [1315, 540], [745, 580]], 9),
  poly('signature-anchor-2', [[945, 645], [1330, 620], [1285, 835], [1175, 760]], 9),
];
const sigRoads: Feature<LineString>[] = [
  road(SIG, [[191, -300], [191, 140]], 'Jl. Raya Serpong', 28),
  road(SIG, [[-60, -140], [260, -140]], 'Jl. Maggiore Grande', 20),
  ...[[[-60, -50], [40, -135], [150, -190]]].map((pts) => road(SIG, pts as [number, number][], 'Jl. Jenderal Soedirman', 36)),
  road(SIG, [[-6, 22], [191, 22]], 'Jl. Dalam ZB', 10),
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
  features: [...junction, ...signature, ...magRow, ...aniA, ...aniB, ...scenery()],
};

export const roads: FeatureCollection<LineString> = {
  type: 'FeatureCollection',
  features: [
    ...junRoads,
    ...sigRoads,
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
