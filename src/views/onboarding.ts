import { L, t } from '../lib/i18n';
import { $ } from '../ui';
import { prefs, setLang } from '../lib/prefs';

export function onboarding(onDone: () => void) {
  const o = document.createElement('div'); o.className = 'onb';
  o.innerHTML = `<div class="brand"><span class="label">${t('app.name')}</span><button class="chip" id="lang" style="border-color:var(--c-accent)">${prefs.lang === 'id' ? 'EN' : 'ID'}</button></div>
    <div class="slides">${(L.onboarding.slides as any[]).map((s) => `<div class="slide"><div class="art"></div><h2>${s.t}</h2><p>${s.d}</p></div>`).join('')}</div>
    <div class="dots">${(L.onboarding.slides as any[]).map((_, i) => `<i class="${i ? '' : 'on'}"></i>`).join('')}</div>
    <button class="btn red big" id="go">${t('onboarding.go')}</button><small>${t('onboarding.small')}</small>`;
  document.body.appendChild(o);
  $('#lang', o).onclick = () => setLang(prefs.lang === 'id' ? 'en' : 'id');
  const sl = $('.slides', o);
  sl.onscroll = () => { const i = Math.round(sl.scrollLeft / sl.clientWidth); o.querySelectorAll('.dots i').forEach((d, k) => d.classList.toggle('on', k === i)); };
  $('#go', o).onclick = () => { localStorage.setItem('keluyuran.onb', '1'); o.remove(); onDone(); };
}
