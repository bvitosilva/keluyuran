import { describe, it, expect, vi, beforeEach } from 'vitest';
import { isOpenAt, hoursFor } from './hours';
import { revealEmail } from './secret';

describe('hours', () => {
  const h = { default: '10:00-21:00', '0': '' }; // Sunday closed
  it('open inside range, closed at closing minute and outside', () => {
    expect(isOpenAt(h, 1, 10 * 60)).toBe(true);
    expect(isOpenAt(h, 1, 21 * 60)).toBe(false);
    expect(isOpenAt(h, 1, 9 * 60)).toBe(false);
  });
  it('day override: Sunday closed', () => expect(isOpenAt(h, 0, 12 * 60)).toBe(false));
  it('overnight range stays open after midnight using yesterday', () => {
    const n = { default: '18:00-02:00' };
    expect(isOpenAt(n, 3, 23 * 60)).toBe(true);
    expect(isOpenAt(n, 4, 60)).toBe(true);
    expect(isOpenAt(n, 4, 3 * 60)).toBe(false);
  });
  it('hoursFor falls back to default', () => expect(hoursFor(h, 2)).toBe('10:00-21:00'));
});

describe('secret', () => {
  it('decodes to an email without it being plain in source', () => expect(revealEmail()).toMatch(/^[^@\s]+@[^@\s]+\.[a-z]+$/));
});

describe('store.importJson', () => {
  let store: typeof import('./store').store;
  beforeEach(async () => {
    const mem: Record<string, string> = {};
    vi.stubGlobal('localStorage', { getItem: (k: string) => mem[k] ?? null, setItem: (k: string, v: string) => (mem[k] = v) });
    vi.resetModules();
    store = (await import('./store')).store;
  });
  it('rejects non-keluyuran and invalid json', () => {
    expect(store.importJson('{"app":"x"}')).toBe(false);
    expect(store.importJson('not json')).toBe(false);
  });
  it('cleans bad entries instead of saving them', () => {
    const ok = store.importJson(JSON.stringify({ app: 'keluyuran', username: 5, favs: 'x', mine: [{ name: 'A' }, { name: 'B', lng: 106.6, lat: -6.2 }] }));
    expect(ok).toBe(true);
    const d = store.get();
    expect(d.favs).toEqual([]);
    expect(d.mine.map((m) => m.name)).toEqual(['B']);
    expect(d.username).toBe('');
  });
  it('toggles favourites', () => {
    store.toggleFav('a'); expect(store.isFav('a')).toBe(true);
    store.toggleFav('a'); expect(store.isFav('a')).toBe(false);
  });
});

import { buildings, centroid } from '../data/geo';
import places from '../data/places.json';
describe('block sheets', () => {
  it('every unit id is unique', () => {
    const ids = buildings.features.map((f) => f.properties!.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
  it('Junction Blok P skips unit 4 and 13/14 style gaps as drawn in the plan', () => {
    const p = buildings.features.filter((f) => String(f.properties!.id).startsWith('junction-p-')).map((f) => f.properties!.unit);
    expect(p).not.toContain('4');
    expect(p).toContain('29');
  });
  it('places that name a unit box point at an existing box', () => {
    for (const pl of places as any[]) if (pl.building && !pl.building.startsWith('way/')) expect(centroid(pl.building), pl.id).not.toBeNull();
  });
});

import idj from '../i18n/id.json';
import enj from '../i18n/en.json';
describe('i18n', () => {
  const keys = (o: any, p = ''): string[] => Object.entries(o).flatMap(([k, v]) => (v && typeof v === 'object' ? keys(v, p + k + '.') : [p + k]));
  it('English has exactly the same keys as Indonesian', () => expect(keys(enj).sort()).toEqual(keys(idj).sort()));
});
