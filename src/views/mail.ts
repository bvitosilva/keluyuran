import { t } from '../lib/i18n';
import { revealEmail } from '../lib/secret';
import { $, esc, modal, catOptions } from '../ui';
import type { Place } from '../places';

/** "Usulkan Tempat", "Kirim ke Tim", "Hubungi Kami": a prefilled email, behind a simple human check. */
export function mailFlow(kind: 'suggest' | 'send' | 'contact', p?: Place) {
  const a = 2 + Math.floor(Math.random() * 8), b = 2 + Math.floor(Math.random() * 8);
  const title = kind === 'suggest' ? t('suggest.title') : kind === 'send' ? t('suggest.sendTitle') : t('suggest.contactTitle');
  const form = kind === 'contact'
    ? `<label>${t('suggest.msg')}</label><textarea id="o" rows="4"></textarea>`
    : `<label>${t('suggest.name')}</label><input id="n" maxlength="80" value="${esc(p?.name || '')}"><label>${t('suggest.cat')}</label><select id="c">${catOptions()}</select>
       <label>${t('suggest.addr')}</label><input id="ad" maxlength="120"><label>${t('suggest.notes')}</label><textarea id="o" rows="3">${esc(p?.summary || '')}</textarea>`;
  const m = modal(`<h2>${title}</h2><p class="note">${t('suggest.hint')}</p>${form}
    <label>${t('suggest.anon')}</label><input id="an" maxlength="40">
    <input class="hp" id="web" tabindex="-1" autocomplete="off" aria-hidden="true">
    <label>${t('suggest.check', { a, b })}</label><input id="chk" inputmode="numeric" autocomplete="off">
    <div class="err" id="err"></div><div id="out"></div>
    <div class="row2" style="margin-top:14px"><button class="btn ghost" id="x" style="flex:1">${t('suggest.cancel')}</button><button class="btn primary" id="go" style="flex:1">${t('suggest.next')}</button></div>`);
  if (p && kind === 'send') $<HTMLSelectElement>('#c', m).value = p.category;
  $('#x', m).onclick = () => m.remove();
  $('#go', m).onclick = () => {
    const ok = $<HTMLInputElement>('#chk', m).value.trim() === String(a + b) && !$<HTMLInputElement>('#web', m).value;
    if (!ok) { $('#err', m).textContent = t('suggest.checkBad'); return; }
    $('#err', m).textContent = '';
    const g = (id: string) => (m.querySelector('#' + id) as HTMLInputElement | null)?.value.trim() || '';
    const name = g('n');
    const subject = kind === 'contact' ? t('suggest.subjectContact') : t('suggest.subject', { name: name || '-' });
    const body = kind === 'contact' ? `${g('o')}\n\n— ${g('an') || 'Anonim'}`
      : `Nama tempat: ${name}\nKategori: ${t('cat.' + g('c'))}\nAlamat / patokan: ${g('ad')}\nCatatan: ${g('o')}\n${p?.mine ? `Lokasi: ${p.lat},${p.lng}\n` : ''}\nDikirim oleh: ${g('an') || 'Anonim'}`;
    const to = revealEmail();
    const href = `mailto:${to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    $('#out', m).innerHTML = `<p class="note" style="margin-top:12px">${t('suggest.revealed')}<br><b>${to}</b></p><a class="btn red" style="display:grid;place-items:center;text-decoration:none;margin-top:8px" href="${href}">${t('suggest.openMail')}</a><button class="btn ghost" id="cp" style="width:100%;margin-top:8px">${t('suggest.copy')}</button>`;
    $('#go', m).remove();
    $('#cp', m).onclick = () => { navigator.clipboard?.writeText(to); $('#cp', m).textContent = t('suggest.copied'); };
  };
}

