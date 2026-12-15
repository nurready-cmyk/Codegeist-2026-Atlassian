/** Issue panel: did what this issue shipped actually reach the locations? */
import { invoke, view } from '@forge/bridge';
import { causeLabel, t, pickLang } from '../src/i18n.js';
import { UI } from './strings.js';

const root = document.getElementById('root');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let lang = 'en';
const u = (k) => UI[lang][k] ?? UI.en[k] ?? k;
const fill = (text, values) => text.replace(/\{(\w+)\}/g, (_, key) => values[key]);

function render(d) {
  const linked = d.linked.map((c) => `
    <div class="block">
      <b>${esc(c.name)}</b>
      <div><span class="big">${c.ver}%</span> ${u('u_pn_reached')} ${c.counts.verified} ${u('u_pn_of')} ${c.counts.total} ${u('u_pn_locations')}</div>
      <div class="bar"><i style="width:${c.ver}%"></i></div>
      ${c.doneGuard ? `<div class="bad"><b>${esc(fill(u('u_done_guard'), { k: d.issueKey, d: c.doneGuard.at.slice(0, 10), v: c.counts.verified, n: c.counts.total }))}</b></div>` : ''}
      <div class="dim">${u('u_k_submitted')}: ${c.counts.submitted} · ${u('u_k_silent')}: ${c.counts.silent + c.counts.rejected} · ${esc(t(lang, 'st_reaudit_failed'))}: ${c.counts.reauditFailed}</div>
      ${c.hqClusters.map((h) => `<div class="bad">${esc(causeLabel(lang, h.code))}: ${h.count}</div>`).join('')}
      ${c.canDetach ? `<button data-detach="${esc(c.id)}">${u('u_pn_detach')}</button>` : ''}
    </div>`).join('');
  const attach = d.attachable.length ? `
    <div class="block">
      <select id="pick" aria-label="campaign">${d.attachable.map((c) => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('')}</select>
      <button id="attach">${u('u_pn_attach')}</button>
    </div>` : '';
  root.className = '';
  root.innerHTML = (linked || `<div class="block dim">${u('u_pn_none')}</div>`) + attach + `<div class="dim">${u('u_pn_more')}</div>`;
}

const fail = (e) => { root.className = 'bad'; root.textContent = `${u('u_error')}: ${e.message}`; };
const load = async () => render(await invoke('getRollout'));

root.addEventListener('click', async (e) => {
  const detach = e.target.closest('[data-detach]')?.dataset.detach;
  try {
    if (e.target.id === 'attach') await invoke('attachRollout', { campaignId: document.getElementById('pick').value });
    else if (detach) await invoke('detachRollout', { campaignId: detach });
    else return;
    await load();
  } catch (err) { fail(err); }
});

(async () => {
  try {
    await view.theme.enable().catch(() => {});
    const context = await view.getContext();
    lang = pickLang(String(context.locale || '').slice(0, 2));
    await load();
  } catch (e) { fail(e); }
})();
