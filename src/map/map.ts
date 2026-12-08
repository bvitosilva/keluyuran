import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
maplibregl.setWorkerUrl(workerUrl);
import { buildings, roads, osmBuildings, osmRoads, centroid, MAGGIORE_CENTER } from '../data/geo';
import { sunNow } from '../lib/sun';
import { icon } from './icons';

export type Pin = { id: string; name: string; category: string; building?: string; lng?: number; lat?: number; mine?: boolean };
const css = (v: string) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
const hex = (h: string) => { const n = parseInt(h.replace('#', ''), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const mix = (a: string, b: string, t: number) => { const x = hex(a), y = hex(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join(''); };

export function createMap(el: HTMLElement, onPick: (id: string) => void) {
  const map = new maplibregl.Map({
    container: el, center: MAGGIORE_CENTER, zoom: 17.2, pitch: 55, bearing: -20, minZoom: 14, maxZoom: 19.5,
    style: { version: 8, sources: {}, layers: [{ id: 'bg', type: 'background', paint: { 'background-color': '#dfe4e6' } }] },
    attributionControl: false, dragRotate: true, touchPitch: true,
  });
  if (new URLSearchParams(location.search).get('debug')) (window as any).__map = map;
  let selectedBuilding = '';
  let night = 0;
  const markers: maplibregl.Marker[] = [];
  let diamond: maplibregl.Marker | null = null;
  let pinData: Pin[] = [];

  const paintBuildings = () => {
    if (!map.getLayer('bld')) return;
    const base = mix(css('--m-day-bld'), css('--m-night-bld'), night);
    map.setPaintProperty('bld', 'fill-extrusion-color', ['case', ['==', ['get', 'id'], selectedBuilding], css('--c-accent'), base]);
    if (map.getLayer('osmbld')) map.setPaintProperty('osmbld', 'fill-extrusion-color', ['case', ['==', ['get', 'id'], selectedBuilding], css('--c-accent'), mix('#c9d0d3', css('--m-night-bld'), night)]);
  };
  const applySun = () => {
    const { alt, az, now } = sunNow();
    const a = Math.max(0, Math.min(1, (alt + 6) / 18)); // 0 at night .. 1 in daylight
    night = 1 - a;
    const polar = Math.min(88, Math.max(5, 90 - Math.max(alt, 8)));
    map.setLight({ anchor: 'map', position: [1.5, ((az % 360) + 360) % 360, polar], color: mix('#8fa0b8', mix('#ffd9a8', '#ffffff', Math.min(1, alt / 25)), a), intensity: 0.22 + 0.2 * a } as any);
    map.setPaintProperty('bg', 'background-color', mix(css('--m-day-bg'), css('--m-night-bg'), night));
    for (const l of ['road', 'osmroad']) if (map.getLayer(l)) map.setPaintProperty(l, 'line-color', mix(css('--m-road-day'), css('--m-road-night'), night));
    paintBuildings();
    document.documentElement.style.setProperty('--night', String(night.toFixed(2)));
    return { alt, az, night, now };
  };
  let sunInfo = { alt: 0, az: 0, night: 0, now: new Date() };

  map.on('load', () => {
    map.addSource('roads', { type: 'geojson', data: roads });
    map.addSource('osmroads', { type: 'geojson', data: osmRoads });
    map.addSource('osmbld', { type: 'geojson', data: osmBuildings });
    map.addSource('bld', { type: 'geojson', data: buildings });
    map.addLayer({ id: 'osmroad', type: 'line', source: 'osmroads', layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': '#f4f6f7', 'line-width': ['interpolate', ['exponential', 2], ['zoom'], 14, ['*', ['get', 'w'], 0.21], 20, ['*', ['get', 'w'], 13.5]] } });
    map.addLayer({ id: 'osmbld', type: 'fill-extrusion', source: 'osmbld',
      paint: { 'fill-extrusion-color': '#c9d0d3', 'fill-extrusion-height': ['get', 'height'], 'fill-extrusion-base': 0, 'fill-extrusion-vertical-gradient': true } });
    map.addLayer({ id: 'road', type: 'line', source: 'roads', layout: { 'line-cap': 'butt' },
      paint: { 'line-color': '#f4f6f7', 'line-width': ['interpolate', ['exponential', 2], ['zoom'], 14, ['*', ['get', 'w'], 0.21], 20, ['*', ['get', 'w'], 13.5]] } });
    map.addLayer({ id: 'bld', type: 'fill-extrusion', source: 'bld',
      paint: { 'fill-extrusion-color': '#c4cbce', 'fill-extrusion-height': ['get', 'height'], 'fill-extrusion-base': 0, 'fill-extrusion-opacity': 1, 'fill-extrusion-vertical-gradient': true } });
    sunInfo = applySun()!;
    drawPins();
  });
  for (const L of ['bld', 'osmbld']) map.on('click', L, (e: any) => {
    const b = e.features?.[0]?.properties?.id as string | undefined;
    const p = pinData.find((x) => x.building === b);
    if (p) onPick(p.id);
  });
  map.on('mouseenter', 'bld', () => (map.getCanvas().style.cursor = 'pointer'));
  map.on('mouseleave', 'bld', () => (map.getCanvas().style.cursor = ''));
  setInterval(() => { if (map.loaded()) sunInfo = applySun()!; }, 60_000);

  function lngLat(p: Pin): [number, number] | null { return p.building ? centroid(p.building) : p.lng != null ? [p.lng, p.lat!] : null; }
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

  let userDot: maplibregl.Marker | null = null;
  return {
    map,
    sun: () => sunInfo,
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
      map.flyTo({ center: ll, zoom: Math.max(map.getZoom(), 18.2), pitch: 58, duration: 900, offset: [0, -110] });
    },
    center: () => map.getCenter(),
    resize: () => map.resize(),
    locate(ok: (ll: [number, number]) => void, fail: (why: 'denied' | 'out') => void) {
      navigator.geolocation?.getCurrentPosition((pos) => {
        const ll: [number, number] = [pos.coords.longitude, pos.coords.latitude];
        if (Math.abs(ll[0] - MAGGIORE_CENTER[0]) > 0.12 || Math.abs(ll[1] - MAGGIORE_CENTER[1]) > 0.12) return fail('out');
        if (!userDot) { const e = document.createElement('div'); e.className = 'me'; userDot = new maplibregl.Marker({ element: e }).setLngLat(ll).addTo(map); } else userDot.setLngLat(ll);
        map.flyTo({ center: ll, zoom: 18, duration: 800 }); ok(ll);
      }, () => fail('denied'), { enableHighAccuracy: true, timeout: 10000 });
    },
  };
}
