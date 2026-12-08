import './styles.css';
import { L, t } from './lib/i18n';
import { isApp } from './lib/platform';
import { prefs, setLang, setLockNorth } from './lib/prefs';
import { store, type MyPlace } from './lib/store';
import { isOpen, hoursFor, jakartaNow } from './lib/hours';
import { createMap } from './map/map';
import { icon } from './map/icons';
import { CATS, $, esc, rp, toast, modal, catOptions } from './ui';
import { type Place, allPlaces, pinOf } from './places';
import { mailFlow } from './views/mail';
import { onboarding } from './views/onboarding';

const app = $('#app');
const NAV = [
  ['pustaka', '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 5h14M5 12h14M5 19h14"/></svg>'],
  ['peta', '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3l8 9-8 9-8-9z"/><circle cx="12" cy="12" r="2"/></svg>'],
  ['pengaturan', '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.600 5.600l2 2M16.400 16.400l2 2M5.600 18.400l2-2M16.400 7.600l2-2"/></svg>'],
] as const;

app.innerHTML = `
<div class="views">
  <section class="view" id="v-pustaka"></section>
  <section class="view map-view" id="v-peta">
    <div id="map"></div>
    <div class="hud">
      <i class="corner tl"></i><i class="corner tr"></i><i class="corner bl"></i><i class="corner br"></i>
      <div class="tl-info"><span class="label">Keluyuran</span><span class="hud-text" id="hud-user"></span></div>
      <div class="tr-info"><span class="hud-text">${t('map.sunNow')}</span><div class="sunbar"><i id="sunfill"></i></div><span class="hud-text" id="hud-clock"></span></div>
      <div class="bl-btns"><button class="btn primary" id="b-suggest">${t('map.suggest')}</button></div>
      <div class="br-btns">
        <button class="sq" id="b-compass" aria-label="${t('map.compass')}"><svg id="needle" width="26" height="26" viewBox="0 0 26 26"><path d="M13 2l5 11H8z" fill="#d3202a"/><path d="M13 24l-5-11h10z" fill="#fff"/><circle cx="13" cy="13" r="1.6" fill="#0c0e0f"/></svg></button>
        <button class="sq" id="b-3d" aria-pressed="true" aria-label="${t('map.to2d')}">3D</button>
        <button class="sq" id="b-locate" aria-label="${t('map.center')}"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="6"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5"/></svg></button>
      </div>
    </div>
  </section>
  <section class="view" id="v-pengaturan"></section>
</div>
<nav>${NAV.map(([k, ic]) => `<button data-v="${k}">${ic}${t('nav.' + k)}</button>`).join('')}</nav>
<div class="sheet" id="sheet"></div>`;


// ---------- map ----------
const mapApi = createMap($('#map'), (id) => openPlace(id));
const refreshPins = () => mapApi.setPins(allPlaces().map(pinOf));
refreshPins();

const b3d = $('#b-3d');
b3d.onclick = () => { const v = !mapApi.is3d(); mapApi.set3d(v); b3d.textContent = v ? '3D' : '2D'; b3d.setAttribute('aria-pressed', String(v)); b3d.setAttribute('aria-label', t(v ? 'map.to2d' : 'map.to3d')); };
$('#b-compass').onclick = () => mapApi.resetNorth();
mapApi.map.on('rotate', () => { $('#needle').style.transform = `rotate(${-mapApi.map.getBearing()}deg)`; });
$('#b-locate').onclick = () => mapApi.locate(() => {}, (w) => toast(w === 'denied' ? t('map.locDenied') : t('map.locOut')));
$('#b-suggest').onclick = () => mailFlow('suggest');

function tickHud() {
  const { alt, now } = mapApi.sun();
  const j = jakartaNow(now);
  $('#hud-clock').textContent = `${String(Math.floor(j.min / 60)).padStart(2, '0')}:${String(j.min % 60).padStart(2, '0')} WIB`;
  $('#sunfill').style.width = Math.max(0, Math.min(100, (alt / 70) * 100)) + '%';
  $('#hud-user').textContent = isApp && store.get().username ? '// ' + store.get().username : '';
}
setInterval(tickHud, 5000); setTimeout(tickHud, 800);

// ---------- views ----------
let current = 'peta';
function go(v: string) {
  current = v;
  document.querySelectorAll('.view').forEach((e) => e.classList.toggle('on', e.id === 'v-' + v));
  document.querySelectorAll('nav button').forEach((e) => e.classList.toggle('on', (e as HTMLElement).dataset.v === v));
  if (v === 'pustaka') renderLib(); if (v === 'pengaturan') renderSettings(); if (v === 'peta') { mapApi.resize(); tickHud(); }
  if (v !== 'peta' && !sheetOpenFromLib) closeSheet(false);
}
let sheetOpenFromLib = false;
document.querySelectorAll('nav button').forEach((b) => ((b as HTMLElement).onclick = () => { sheetOpenFromLib = false; go((b as HTMLElement).dataset.v!); }));

// ---------- pustaka ----------
let q = '', cat = '';
function renderLib() {
  const v = $('#v-pustaka');
  if (!v.dataset.init) {
    v.dataset.init = '1';
    v.innerHTML = `<div class="pad"><h1 class="title">${t('lib.title')}</h1><input class="search" id="q" type="search" placeholder="${t('lib.search')}"><div class="chips" id="chips"></div><div id="list"></div></div>`;
    $<HTMLInputElement>('#q', v).oninput = (e) => { q = (e.target as HTMLInputElement).value.toLowerCase().trim(); renderLib(); };
  }
  $('#chips', v).innerHTML = [['', t('lib.all')], ...CATS.map((c) => [c, t('cat.' + c)])].map(([k, n]) => `<button class="chip ${cat === k ? 'on' : ''}" data-c="${k}">${n}</button>`).join('');
  v.querySelectorAll('.chip').forEach((c) => ((c as HTMLElement).onclick = () => { cat = (c as HTMLElement).dataset.c!; renderLib(); }));
  const hay = (p: Place) => [p.name, p.area, ...(p.tags || []), ...(p.menu || []).map((m) => m.item)].join(' ').toLowerCase();
  let list = allPlaces().filter((p) => (!cat || p.category === cat) && (!q || hay(p).includes(q)));
  list.sort((a, b) => Number(isApp && store.isFav(b.id)) - Number(isApp && store.isFav(a.id)) || a.name.localeCompare(b.name));
  $('#list', v).innerHTML = list.length ? list.map((p) => `<button class="card" data-id="${p.id}"><div class="ic">${icon(p.mine ? 'mine' : p.category, 22)}</div><div><b>${esc(p.name)}${isApp && store.isFav(p.id) ? ' ★' : ''}</b><span>${t('cat.' + p.category) !== 'cat.' + p.category ? t('cat.' + p.category) : ''} · ${esc(p.area)}</span></div></button>`).join('') : `<div class="empty">${t('lib.empty')}</div>`;
  v.querySelectorAll('.card').forEach((c) => ((c as HTMLElement).onclick = () => { sheetOpenFromLib = true; openPlace((c as HTMLElement).dataset.id!, false); }));
}

// ---------- place sheet (dossier) ----------
const sheet = $('#sheet');
function closeSheet(clearSel = true) { sheet.classList.remove('on'); if (clearSel) mapApi.select(null); }
function openPlace(id: string, fly = true) {
  const p = allPlaces().find((x) => x.id === id); if (!p) return;
  if (fly) mapApi.select(pinOf(p));
  const days = L.place.days as string[];
  const hrs = [1, 2, 3, 4, 5, 6, 0].map((d) => `${days[d]} ${hoursFor(p.hours as any, d) || t('place.closedDay')}`).join('<br>');
  const open = p.mine || !Object.keys(p.hours).length ? null : isOpen(p.hours as any); // no hours entered yet -> no BUKA/TUTUP badge
  const unit = p.block ? t('place.unit', { block: p.block, unit: p.unit }) + (p.section ? ' · ' + p.section : '') : '';
  const row = (k: string, v: string) => (v ? `<div class="row"><div class="k">${k}</div><div>${v}</div></div>` : '');
  sheet.innerHTML = `
    <div class="top"><div><span class="label">${p.mine ? t('lib.mine') : t('cat.' + p.category)}</span> ${open === null ? '' : `<span class="status ${open ? 'open' : 'closed'}">${open ? t('place.open') : t('place.closed')}</span>`}</div><button class="x" id="sx" aria-label="${t('map.close')}">×</button></div>
    <h2>${esc(p.name)}</h2><div class="hud-text">${esc(p.area)}${unit ? ' · ' + esc(unit) : ''}</div>
    <div class="thumb">FOTO CONTOH</div>
    ${p.summary ? `<p style="margin:0;font-size:14px;color:var(--c-muted)">${esc(p.summary)}</p>` : ''}
    <div class="facts">
      ${p.mine || !Object.keys(p.hours).length ? '' : row(t('place.hours'), `${days[jakartaNow().day]} ${hoursFor(p.hours as any, jakartaNow().day) || t('place.closedDay')}<details style="border:0;padding:0;margin:4px 0 0;background:none"><summary style="font-size:12px;font-weight:600">${t('place.allDays')}</summary>${hrs}</details>`)}
      ${p.price_tier ? row(t('place.price'), '●'.repeat(p.price_tier) + '○'.repeat(3 - p.price_tier)) : ''}
      ${p.menu?.length ? row(t('place.menu'), p.menu.map((m) => `${esc(m.item)} · ${rp(m.price)}`).join('<br>')) : ''}
      ${p.tags?.length ? row('Tag', p.tags.map(esc).join(', ')) : ''}
    </div>
    <div class="actions">
      ${fromLibBtn(p)}
      ${(p.links as any)?.google_maps ? `<a class="btn" style="display:grid;place-items:center;text-decoration:none;color:inherit" href="${(p.links as any).google_maps}" target="_blank" rel="noopener">${t('place.maps')}</a>` : p.mine ? `<a class="btn" style="display:grid;place-items:center;text-decoration:none;color:inherit" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lng}">${t('place.maps')}</a>` : ''}
      ${isApp && !p.mine ? `<button class="btn" id="sfav">${store.isFav(p.id) ? '★ ' + t('place.unfav') : '☆ ' + t('place.fav')}</button>` : ''}
      ${isApp && p.mine ? `<button class="btn red" id="ssend">${t('place.sendTeam')}</button>` : ''}
    </div>`;
  sheet.classList.add('on');
  $('#sx').onclick = () => { sheetOpenFromLib = false; closeSheet(); };
  const sm = $('#smap', sheet); if (sm) sm.onclick = () => { sheetOpenFromLib = false; go('peta'); setTimeout(() => openPlace(p.id), 150); };
  const sf = $('#sfav', sheet); if (sf) sf.onclick = () => { store.toggleFav(p.id); openPlace(p.id, false); if (current === 'pustaka') renderLib(); };
  const ss = $('#ssend', sheet); if (ss) ss.onclick = () => mailFlow('send', p);
}
const fromLibBtn = (p: Place) => (current === 'pustaka' ? `<button class="btn primary" id="smap">${t('place.showOnMap')}</button>` : '');

// ---------- settings ----------
function renderSettings() {
  const v = $('#v-pengaturan'); const s = store.get();
  v.innerHTML = `<div class="pad"><h1 class="title">${t('settings.title')}</h1>
  <div class="sec"><h3>${t('settings.language')}</h3><div class="seg" role="group"><button data-l="id" class="${prefs.lang === 'id' ? 'on' : ''}">Bahasa Indonesia</button><button data-l="en" class="${prefs.lang === 'en' ? 'on' : ''}">English</button></div></div>
  <div class="sec"><h3>${t('settings.map')}</h3><label class="switch"><span>${t('settings.lockNorth')}<small>${t('settings.lockNorthHint')}</small></span><input type="checkbox" id="lockn" ${prefs.lockNorth ? 'checked' : ''}><i></i></label></div>
  ${isApp ? `
  <div class="sec"><h3>${t('settings.profile')}</h3><div class="row2"><input class="search" id="un" maxlength="24" placeholder="${t('settings.username')}" value="${esc(s.username)}"><button class="btn primary" id="unsave">${t('settings.save')}</button></div><p class="note">${t('settings.usernameHint')}</p></div>
  <div class="sec"><h3>${t('settings.mine')}</h3>${s.mine.length ? s.mine.map((m) => `<button class="card" data-id="${m.id}"><div class="ic">${icon('mine', 22)}</div><div><b>${esc(m.name)}</b><span>${t('cat.' + m.category)}</span></div></button>`).join('') : `<p class="note">${t('settings.mineEmpty')}</p>`}<button class="btn primary" id="addmine" style="width:100%;margin-top:8px">${t('settings.mineAdd')}</button></div>
  <div class="sec"><h3>${t('settings.data')}</h3><div class="row2"><button class="btn" id="exp" style="flex:1">${t('settings.export')}</button><button class="btn" id="imp" style="flex:1">${t('settings.import')}</button></div><input type="file" id="impf" accept="application/json" hidden></div>` : `<p class="note" style="margin-bottom:18px">${t('settings.webNote')}</p>`}
  <div class="sec"><h3>${t('settings.faq')}</h3>${(L.faq as any[]).map((g) => `<details class="group"><summary>${g.section}</summary>${g.items.map((f: any) => `<details><summary>${f.q}</summary><p>${f.a}</p></details>`).join('')}</details>`).join('')}</div>
  <div class="sec"><h3>${t('settings.contact')}</h3><button class="btn" id="contact" style="width:100%">${t('suggest.contactTitle')}</button></div>
  <div class="sec"><h3>${t('settings.legal')}</h3>${(L.legal.items as any[]).map((f) => `<details><summary>${f.t}</summary><p>${f.d}</p></details>`).join('')}</div>
  <p class="hud-text" style="text-align:center">Keluyuran · v0.1 pratinjau · ${t('app.tagline')}</p></div>`;
  $('#contact', v).onclick = () => mailFlow('contact');
  v.querySelectorAll<HTMLElement>('.seg button').forEach((b) => (b.onclick = () => b.dataset.l !== prefs.lang && setLang(b.dataset.l as 'id' | 'en')));
  $<HTMLInputElement>('#lockn', v).onchange = (e) => { const on = (e.target as HTMLInputElement).checked; setLockNorth(on); mapApi.setLock(on); };
  if (!isApp) return;
  $('#unsave', v).onclick = () => { store.setUsername($<HTMLInputElement>('#un', v).value); tickHud(); toast(t('settings.save') + ' ✓'); };
  v.querySelectorAll('.card').forEach((c) => ((c as HTMLElement).onclick = () => { sheetOpenFromLib = false; go('peta'); setTimeout(() => openPlace((c as HTMLElement).dataset.id!), 150); }));
  $('#addmine', v).onclick = () => addMineModal();
  $('#exp', v).onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([store.exportJson()], { type: 'application/json' })); a.download = 'keluyuran-data.json'; a.click(); };
  const f = $<HTMLInputElement>('#impf', v); $('#imp', v).onclick = () => f.click();
  f.onchange = async () => { const ok = store.importJson(await f.files![0].text()); toast(ok ? t('settings.imported') : t('settings.importFail')); refreshPins(); renderSettings(); };
}


function addMineModal() {
  const c = mapApi.center();
  const m = modal(`<h2>${t('settings.mine')}</h2>
    <label>${t('suggest.name')}</label><input id="n" maxlength="60"><label>${t('suggest.cat')}</label><select id="c">${catOptions()}</select><label>${t('suggest.notes')}</label><textarea id="o" rows="3"></textarea>
    <div class="row2" style="margin-top:14px"><button class="btn ghost" id="x" style="flex:1">${t('suggest.cancel')}</button><button class="btn primary" id="ok" style="flex:1">${t('settings.save')}</button></div>`);
  $('#x', m).onclick = () => m.remove();
  $('#ok', m).onclick = () => {
    const name = $<HTMLInputElement>('#n', m).value.trim(); if (!name) return;
    store.addMine({ name, category: $<HTMLSelectElement>('#c', m).value, notes: $<HTMLTextAreaElement>('#o', m).value, lng: c.lng, lat: c.lat } as Omit<MyPlace, 'id'>);
    m.remove(); refreshPins(); renderSettings();
  };
}

go('peta');
if (!localStorage.getItem('keluyuran.onb')) onboarding(() => mapApi.resize());
