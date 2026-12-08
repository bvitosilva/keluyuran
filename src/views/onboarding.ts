import { L, t } from '../lib/i18n';
import { $ } from '../ui';

export function onboarding(onDone: () => void) {
  const o = document.createElement('div'); o.className = 'onb';
  o.innerHTML = `<div class="brand"><span class="label">${t('app.name')}</span><span class="hud-text">Gading Serpong · BSD</span></div>
    <div class="slides">${(L.onboarding.slides as any[]).map((s) => `<div class="slide"><div class="art"></div><h2>${s.t}</h2><p>${s.d}</p></div>`).join('')}</div>
    <div class="dots">${(L.onboarding.slides as any[]).map((_, i) => `<i class="${i ? '' : 'on'}"></i>`).join('')}</div>
    <button class="btn red big" id="go">${t('onboarding.go')}</button><small>${t('onboarding.small')}</small>`;
  document.body.appendChild(o);
  const sl = $('.slides', o);
  sl.onscroll = () => { const i = Math.round(sl.scrollLeft / sl.clientWidth); o.querySelectorAll('.dots i').forEach((d, k) => d.classList.toggle('on', k === i)); };
  $('#go', o).onclick = () => { localStorage.setItem('keluyuran.onb', '1'); o.remove(); onDone(); };
}
