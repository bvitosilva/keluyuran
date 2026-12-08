// Fetch OpenStreetMap buildings + roads for the Maggiore and Aniva areas (run by the "Ambil data OSM" workflow).
// Data (c) OpenStreetMap contributors, ODbL.
import { writeFileSync } from 'node:fs';
const AREAS = {
  maggiore: [-6.2790, 106.6320, -6.2695, 106.6450], // south, west, north, east
  aniva: [-6.2765, 106.6165, -6.2675, 106.6275],
};
const MIRRORS = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter', 'https://lz4.overpass-api.de/api/interpreter'];
async function overpass(q) {
  for (let round = 0; round < 3; round++) for (const m of MIRRORS) {
    try {
      const r = await fetch(m, { method: 'POST', body: 'data=' + encodeURIComponent(q), headers: { 'content-type': 'application/x-www-form-urlencoded', 'user-agent': 'keluyuran-osm-fetch/0.1 (github.com/bvitosilva/keluyuran)' } });
      if (r.ok) return await r.json();
      console.log(m, r.status);
    } catch (e) { console.log(m, String(e)); }
    await new Promise((r) => setTimeout(r, 4000));
  }
  throw new Error('Overpass unavailable');
}
for (const [name, [s, w, n, e]] of Object.entries(AREAS)) {
  const j = await overpass(`[out:json][timeout:90];(way["building"](${s},${w},${n},${e});way["highway"](${s},${w},${n},${e});way["landuse"~"retail|commercial"](${s},${w},${n},${e}););out tags geom;`);
  const features = [];
  for (const el of j.elements) {
    if (el.type !== 'way' || !el.geometry) continue;
    const coords = el.geometry.map((p) => [+p.lon.toFixed(7), +p.lat.toFixed(7)]);
    const t = el.tags || {};
    if (t.building) {
      if (coords.length < 4) continue;
      const ring = coords[0][0] === coords.at(-1)[0] && coords[0][1] === coords.at(-1)[1] ? coords : [...coords, coords[0]];
      features.push({ type: 'Feature', properties: { osm: `way/${el.id}`, kind: 'building', levels: t['building:levels'] ? +t['building:levels'] : null, height: t.height ? +t.height : null, name: t.name || null, shop: t.shop || t.amenity || null }, geometry: { type: 'Polygon', coordinates: [ring] } });
    } else if (t.highway) {
      features.push({ type: 'Feature', properties: { osm: `way/${el.id}`, kind: 'road', highway: t.highway, name: t.name || null, lanes: t.lanes ? +t.lanes : null }, geometry: { type: 'LineString', coordinates: coords } });
    }
  }
  writeFileSync(`src/data/osm/${name}.json`, JSON.stringify({ type: 'FeatureCollection', fetched: new Date().toISOString(), bbox: [s, w, n, e], features }));
  console.log(name, features.length, 'features');
}
