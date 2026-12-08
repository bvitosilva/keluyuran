import placesData from './data/places.json';
import { store } from './lib/store';
import type { Pin } from './map/map';

export type Place = {
  id: string; name: string; category: string; area: string; section: string; block: string; unit: string; building: string;
  hours: Record<string, string>; price_tier: number; menu: { item: string; price: number }[]; summary: string;
  contact: Record<string, string>; links: { google_maps?: string; website?: string }; tags: string[];
  mine?: boolean; lng?: number; lat?: number;
};
export const allPlaces = (): Place[] => [...(placesData as unknown as Place[]), ...store.get().mine.map((m) => ({ id: m.id, name: m.name, category: m.category, area: 'Tempatku', summary: m.notes, mine: true, lng: m.lng, lat: m.lat, hours: {}, menu: [], contact: {}, links: {}, tags: [], price_tier: 0, section: '', block: '', unit: '', building: '' } as unknown as Place))];
export const pinOf = (p: Place): Pin => ({ id: p.id, name: p.name, category: p.category, building: p.building || undefined, lng: p.lng, lat: p.lat, mine: p.mine });
