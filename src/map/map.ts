import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import area from '../data/area.json';
import districts from '../data/districts.json';
import { Protocol } from 'pmtiles';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
maplibregl.setWorkerUrl(workerUrl);
maplibregl.addProtocol('pmtiles', new Protocol().tile);
const WAY0 = 2 ** 45; // Protomaps feature id of a building = 2^45 + OSM way id
// Light mode for weak phones: `?ringan=1`, or automatically on devices reporting <= 2 GB RAM. No 3D buildings when zoomed out, 1x pixel ratio.
const LITE = new URLSearchParams(location.search).get('ringan') === '1' || ((navigator as any).deviceMemory ?? 8) <= 2;
const AREA = [area.west, area.south, area.east, area.north]; // same file feeds the 'Ambil peta' workflow
import { buildings, centroid, MAGGIORE_CENTER } from '../data/geo';
import { icon } from './icons';
import { prefs } from '../lib/prefs';

export type Pin = { id: string; name: string; category: string; building?: string; lng?: number; lat?: number; mine?: boolean };
const css = (v: string) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();

export function createMap(el: HTMLElement, onPick: (id: string) => void) {
  const map = new maplibregl.Map({
    container: el, center: MAGGIORE_CENTER, zoom: 17.2, pitch: 55, bearing: 0, minZoom: 12, maxZoom: 19.5, fadeDuration: 0, pixelRatio: LITE ? 1 : window.devicePixelRatio, maxBounds: [[AREA[0], AREA[1]], [AREA[2], AREA[3]]],
    style: { version: 8, sources: {}, layers: [{ id: 'bg', type: 'background', paint: { 'background-color': '#dfe4e6' } }] },
    attributionControl: false, dragRotate: false, touchPitch: true,
  });
  if (new URLSearchParams(location.search).get('debug')) (window as any).__map = map;
  let selectedBuilding = '';
  const markers: maplibregl.Marker[] = [];
  let diamond: maplibregl.Marker | null = null;
  let pinData: Pin[] = [];

  const paintBuildings = () => {
    if (!map.getLayer('bld')) return;
    const base = css('--m-bld');
    map.setPaintProperty('bld', 'fill-extrusion-color', ['case', ['==', ['get', 'id'], selectedBuilding], css('--c-accent'), base]);
    if (map.getLayer('a-bld')) map.setPaintProperty('a-bld', 'fill-extrusion-color', ['case', ['==', ['id'], WAY0 + Number(selectedBuilding.replace('way/', ''))], css('--c-accent'), css('--m-bld-area')]);
  };
  // Static look (no day/night): pale blue-grey like the Hitman briefing map, one fixed light from the north-west.
  const applyLook = () => {
    map.setLight({ anchor: 'map', position: [1.5, 315, 55], color: '#ffffff', intensity: 0.55 } as any);
    map.setPaintProperty('bg', 'background-color', css('--m-bg'));
    if (map.getLayer('a-water')) map.setPaintProperty('a-water', 'fill-color', css('--m-water'));
    if (map.getLayer('a-road')) map.setPaintProperty('a-road', 'line-color', css('--m-road'));
    paintBuildings();
  };


  /** Whole-area base map from public/data/area.pmtiles (Protomaps schema, OSM data). Skipped if the file is not there yet. */
  async function addAreaTiles() {
    const url = new URL('data/area.pmtiles', location.href).href;
    if (!(await fetch(url, { method: 'HEAD' }).then((r) => r.ok, () => false))) return;
    map.addSource('area', { type: 'vector', url: 'pmtiles://' + url, attribution: '© OpenStreetMap' });
    const kinds = (a: number, b: number, c: number, d: number): any => ['match', ['get', 'kind'], 'highway', a, 'major_road', b, 'medium_road', c, d];
    map.addLayer({ id: 'a-water', type: 'fill', source: 'area', 'source-layer': 'water', paint: { 'fill-color': '#bccad0' } }, 'bld');
    map.addLayer({ id: 'a-road', type: 'line', source: 'area', 'source-layer': 'roads', filter: ['!in', 'kind', 'path', 'rail', 'ferry'],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': '#f4f6f7', 'line-width': ['interpolate', ['exponential', 2], ['zoom'], 14, kinds(3, 2.5, 2, 1), 20, kinds(220, 150, 100, 50)] } }, 'bld');
    map.addLayer({ id: 'a-bld', type: 'fill-extrusion', source: 'area', 'source-layer': 'buildings', minzoom: LITE ? 16 : 14,
      paint: { 'fill-extrusion-color': '#c9d0d3', 'fill-extrusion-height': ['coalesce', ['get', 'height'], ['+', 6, ['%', ['to-number', ['id'], 0], 9]]], 'fill-extrusion-base': 0, 'fill-extrusion-vertical-gradient': !LITE } }, 'bld');
    applyLook();
  }

  /** Soft fade at the real edge of the map data: stacked translucent rings (a hole that shrinks) in the land colour, opaque outside. */
  function addEdgeFade() {
    const [w, so, e, n] = AREA, step = 0.0006, rings = 11, big = 5;
    for (let i = 0; i < rings; i++) {
      const d = i * step, hole = [[w + d, so + d], [e - d, so + d], [e - d, n - d], [w + d, n - d], [w + d, so + d]];
      map.addSource('fade' + i, { type: 'geojson', data: { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [[[w - big, so - big], [e + big, so - big], [e + big, n + big], [w - big, n + big], [w - big, so - big]], hole.slice().reverse()] } } });
      map.addLayer({ id: 'fade' + i, type: 'fill', source: 'fade' + i, paint: { 'fill-color': css('--m-fade'), 'fill-opacity': i === 0 ? 1 : 0.2 } });
    }
  }
  map.on('load', () => {
    map.addSource('bld', { type: 'geojson', data: buildings });
    addAreaTiles();
    map.addLayer({ id: 'bld', type: 'fill-extrusion', source: 'bld',
      paint: { 'fill-extrusion-color': '#c4cbce', 'fill-extrusion-height': ['get', 'height'], 'fill-extrusion-base': 0, 'fill-extrusion-opacity': 1, 'fill-extrusion-vertical-gradient': true } });
    addEdgeFade();
    applyLook();
    drawPins();
  });
  for (const L of ['bld', 'a-bld']) map.on('click', L, (e: any) => {
    const f = e.features?.[0]; const b = L === 'a-bld' ? 'way/' + (f?.id - WAY0) : (f?.properties?.id as string | undefined);
    const p = pinData.find((x) => x.building === b);
    if (p) onPick(p.id);
  });
  map.on('mouseenter', 'bld', () => (map.getCanvas().style.cursor = 'pointer'));
  map.on('mouseleave', 'bld', () => (map.getCanvas().style.cursor = ''));
  setInterval(() => { if (map.loaded()) applyLook(); }, 60_000);

  function lngLat(p: Pin): [number, number] | null { return (p.building && centroid(p.building)) || (p.lng != null ? [p.lng, p.lat!] : null); }
  function drawPins() {
    markers.splice(0).forEach((m) => m.remove());
    for (const p of pinData) {
      const ll = lngLat(p); if (!ll) continue;
      const d = document.createElement('button');
      d.className = 'pin' + (p.mine ? ' pin-mine' : ''); d.setAttribute('aria-label', p.name);
      d.innerHTML = icon(p.mine ? 'mine' : p.category, 16);
      d.onclick = (ev) => { ev.stopPropagation(); onPick(p.id); };
      markers.push(new maplibregl.Marker({ element: d, anchor: 'bottom', offset: [0, -2] }).setLngLat(ll).addTo(map));
    }
  }

  // District names floating over the map when zoomed out (Far Cry style); they fade out when you zoom in.
  const labels = districts.map((d) => {
    const e = document.createElement('button'); e.className = 'district'; e.innerHTML = `<b>${d.name}</b><i></i>`;
    e.onclick = () => map.flyTo({ center: [d.lng, d.lat], zoom: 17, pitch: 55, duration: 1200 });
    return new maplibregl.Marker({ element: e, anchor: 'bottom' }).setLngLat([d.lng, d.lat]).addTo(map);
  });
  // Fade smoothly with zoom (fully visible below 14.8, gone at 15.8) so boxes never pop or sit over the places.
  const showLabels = () => { const o = Math.max(0, Math.min(1, 15.8 - map.getZoom())); labels.forEach((m) => { const e = m.getElement(); e.style.opacity = String(o); e.style.pointerEvents = o < 0.3 ? 'none' : ''; }); };
  map.on('zoom', showLabels); showLabels();
  let is3d = true;
  let userDot: maplibregl.Marker | null = null;
  const lock = (on: boolean) => {
    locked = on;
    if (on) { map.touchZoomRotate.disableRotation(); map.easeTo({ bearing: 0, duration: 400 }); }
    else map.touchZoomRotate.enableRotation();
  };
  // Own right-drag orbit (MapLibre's turns the wrong way for the owner): left-right inverted, up-down as usual.
  let locked = prefs.lockNorth, orbit: { x: number; y: number } | null = null;
  const cv = map.getCanvasContainer();
  cv.addEventListener('contextmenu', (e) => e.preventDefault());
  cv.addEventListener('mousedown', (e) => { if (e.button === 2 || (e.button === 0 && e.ctrlKey)) { orbit = { x: e.clientX, y: e.clientY }; e.preventDefault(); } });
  window.addEventListener('mouseup', () => { orbit = null; });
  window.addEventListener('mousemove', (e) => {
    if (!orbit) return;
    const dx = e.clientX - orbit.x, dy = e.clientY - orbit.y; orbit = { x: e.clientX, y: e.clientY };
    if (!locked) map.setBearing(map.getBearing() - dx * 0.5);
    if (is3d) map.setPitch(Math.max(0, Math.min(60, map.getPitch() - dy * 0.5)));
  });
  if (prefs.lockNorth) map.touchZoomRotate.disableRotation();
  return {
    map,
    is3d: () => is3d,
    set3d(v: boolean) { is3d = v; map.setMaxPitch(v ? 60 : 0); map.easeTo({ pitch: v ? 55 : 0, duration: 400 }); },
    resetNorth: () => map.easeTo({ bearing: 0, duration: 400 }),
    setLock: lock,
    setPins(p: Pin[]) { pinData = p; if (map.loaded()) drawPins(); },
    select(p: Pin | null) {
      diamond?.remove(); diamond = null;
      selectedBuilding = p?.building ?? '';
      paintBuildings();
      if (!p) return;
      const ll = lngLat(p); if (!ll) return;
      const d = document.createElement('div'); d.className = 'diamond';
      d.innerHTML = '<svg width="54" height="54" viewBox="0 0 54 54"><rect x="12" y="12" width="30" height="30" transform="rotate(45 27 27)" fill="none" stroke="currentColor" stroke-width="2"/><rect x="21" y="21" width="12" height="12" transform="rotate(45 27 27)" fill="none" stroke="currentColor" stroke-width="1.500"/><circle cx="27" cy="27" r="2.500" fill="currentColor"/></svg>';
      diamond = new maplibregl.Marker({ element: d, anchor: 'center' }).setLngLat(ll).addTo(map);
      map.flyTo({ center: ll, zoom: Math.max(map.getZoom(), 18.2), pitch: is3d ? 58 : 0, duration: 900, offset: [0, -110] });
    },
    center: () => map.getCenter(),
    resize: () => map.resize(),
    locate(ok: (ll: [number, number]) => void, fail: (why: 'denied' | 'out') => void) {
      navigator.geolocation?.getCurrentPosition((pos) => {
        const ll: [number, number] = [pos.coords.longitude, pos.coords.latitude];
        if (ll[0] < AREA[0] || ll[0] > AREA[2] || ll[1] < AREA[1] || ll[1] > AREA[3]) return fail('out');
        if (!userDot) { const e = document.createElement('div'); e.className = 'me'; userDot = new maplibregl.Marker({ element: e }).setLngLat(ll).addTo(map); } else userDot.setLngLat(ll);
        map.flyTo({ center: ll, zoom: 18, duration: 800 }); ok(ll);
      }, () => fail('denied'), { enableHighAccuracy: true, timeout: 10000 });
    },
  };
}
