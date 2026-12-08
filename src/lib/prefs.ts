// Display preferences, kept on the device only (a language choice and a map setting; no personal data).
const get = (k: string) => localStorage.getItem('keluyuran.' + k);
export const prefs = {
  lang: (get('lang') === 'en' ? 'en' : 'id') as 'id' | 'en',
  lockNorth: get('lockNorth') === '1',
};
export function setLang(l: 'id' | 'en') { localStorage.setItem('keluyuran.lang', l); location.reload(); }
export function setLockNorth(on: boolean) { localStorage.setItem('keluyuran.lockNorth', on ? '1' : '0'); prefs.lockNorth = on; }
