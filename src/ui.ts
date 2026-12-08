import { L, t } from './lib/i18n';
export const CATS = Object.keys(L.cat);
export const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
export const rp = (n: number) => 'Rp ' + n.toLocaleString('id-ID');
export const $ = <T extends HTMLElement>(s: string, r: ParentNode = document) => r.querySelector(s) as T;
export function toast(msg: string) {
  const e = document.createElement('div'); e.className = 'toast'; e.textContent = msg; document.body.appendChild(e); setTimeout(() => e.remove(), 3000);
}
export function modal(html: string): HTMLElement {
  const m = document.createElement('div'); m.className = 'modal'; m.innerHTML = `<div class="box">${html}</div>`;
  m.onclick = (e) => { if (e.target === m) m.remove(); };
  document.body.appendChild(m); return m;
}
export const catOptions = () => CATS.map((c) => `<option value="${c}">${t('cat.' + c)}</option>`).join('');
