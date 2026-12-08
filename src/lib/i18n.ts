import id from '../i18n/id.json';
import en from '../i18n/en.json';
import { prefs } from './prefs';
export const L: any = prefs.lang === 'en' ? en : id;
document.documentElement.lang = prefs.lang;
export function t(path: string, vars: Record<string, string | number> = {}): string {
  let v: any = path.split('.').reduce((o, k) => (o == null ? o : o[k]), L);
  if (typeof v !== 'string') return path;
  for (const k in vars) v = v.replace(`{${k}}`, String(vars[k]));
  return v;
}
