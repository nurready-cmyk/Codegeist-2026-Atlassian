/** Dashboard source. `npm run build` bundles it into static/app/main.js. */
import { invoke, router, view } from '@forge/bridge';
import { t, causeLabel, money, CURRENCIES, pickLang } from '../src/i18n.js';
import { UI } from './strings.js';
import { waveLayout, REACH_RADIUS, WAVE_SIZE } from './wave.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const LANG_KEY = 'wavefront.lang';
const readLang = () => { try { return localStorage.getItem(LANG_KEY); } catch { return null; } };
let lang = pickLang(readLang());
const u = (k) => UI[lang][k] ?? UI.en[k] ?? k;
/** Fills {name} slots of a string: fill('{a} of {b}', { a: 1, b: 2 }). */
const fill = (text, values) => text.replace(/\{(\w+)\}/g, (_, key) => values[key]);

let boot = null;
let dash = null;
let pending = null; // { campaignId, ids } of a campaign whose locations are not all added yet
let reference = ''; // data URI of the campaign's reference photo

let activeButton = null; // the button whose action is running; its status is shown next to it

/** Shows a status at the top and next to the pressed button: the top may be scrolled out of view. */
const say = (text, isError = false) => {
  for (const el of [$('msg'), nearButton()]) {
    if (!el) continue;
    el.textContent = text;
    el.classList.toggle('error', isError);
    el.hidden = !text;
  }
};
function nearButton() {
  if (!activeButton?.isConnected) return null;
  // In a table cell the status goes under the row's buttons, so they do not jump.
  const cell = activeButton.closest('td, .item');
  let el = cell ? cell.querySelector(':scope > .near') : activeButton.nextElementSibling;
  if (!el?.classList.contains('near')) {
    el = document.createElement('div');
    el.className = 'near';
    el.setAttribute('role', 'status');
    if (cell) cell.append(el); else activeButton.after(el);
  }
  return el;
}
/** One action at a time per button; errors are shown on the page (alert() is blocked in the Forge sandbox). */
async function act(button, fn) {
  // The ready-message panel stays while its own Copy button is used.
  const keep = button?.closest('.compose');
  document.querySelectorAll('.near').forEach((el) => { if (el !== keep) el.remove(); });
  activeButton = keep ? null : button;
  if (button) button.disabled = true;
  say('');
  try { await fn(); } catch (e) { say(`${u('u_error')}: ${e.message}`, true); } finally { if (button) button.disabled = false; }
}

function applyStrings() {
  document.documentElement.lang = lang;
  document.querySelectorAll('[data-i]').forEach((el) => { el.textContent = u(el.dataset.i); });
  $('createBtn').textContent = pending ? u('u_retry_add') : u('u_create');
}

async function load(selectId) {
  boot = await invoke('getBootstrap');
  const sel = $('campaignSelect');
  const current = selectId || sel.value;
  sel.innerHTML = boot.campaigns.map((c) => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('');
  if (boot.campaigns.some((c) => c.id === current)) sel.value = current;
  else if (boot.campaigns.length) sel.value = boot.campaigns.at(-1).id;
  sel.hidden = !boot.campaigns.length;
  $('empty').hidden = boot.campaigns.length > 0;
  $('dash').hidden = !boot.campaigns.length;
  for (const id of ['btnReaudit', 'importBtn', 'demoBtn', 'resetDemoBtn']) $(id).disabled = !boot.isAdmin;
  renderPicks();
  if (boot.campaigns.length) await loadDash();
}

function renderPicks() {
  $('locPick').innerHTML = boot.locations.map((l) =>
    `<label><input type="checkbox" class="locc" value="${esc(l.id)}" ${l.demo ? '' : 'checked'}/> ${esc(l.name)}</label>`).join('') || '—';
}

async function loadDash() {
  const campaignId = $('campaignSelect').value;
  dash = await invoke('getDashboard', { campaignId });
  reference = dash.campaign.hasReference ? (await invoke('getReference', { campaignId })).photo : '';
  render();
}

const WAVE_KINDS = ['done', 'recheck', 'review', 'blocked', 'silent'];
const shortDate = (day) => new Date(`${day}T00:00:00Z`).toLocaleDateString(lang, { day: 'numeric', month: 'short', timeZone: 'UTC' });
const meter = (label, n, max, value = n, cls = '') =>
  `<div class="meter ${cls}"><span>${label}</span><span class="track"><i style="width:${max ? Math.round((n / max) * 100) : 0}%"></i></span><b>${value}</b></div>`;

function renderStats() {
  const d = dash;
  const k = d.kpi;
  const cash = (n) => money(n, d.campaign.currency, lang);
  const left = Math.round((Date.parse(d.campaign.deadline) - Date.parse(new Date().toISOString().slice(0, 10))) / 864e5);
  const low = d.queue.reduce((sum, p) => sum + p.exposure.low, 0);
  const high = d.queue.reduce((sum, p) => sum + p.exposure.high, 0);
  const stat = (label, value, cls = '') => `<div class="stat ${cls}"><span>${label}</span><b>${value}</b></div>`;
  $('stats').innerHTML = stat(u('u_reached'), `${k.verified} / ${k.total}`, k.total && k.verified === k.total ? 'good' : '')
    + stat(u(left < 0 ? 'u_days_over' : 'u_days_left'), Math.abs(left), left < 0 && k.verified < k.total ? 'bad' : '')
    + (high ? stat(u('u_money'), `${cash(low)} – ${cash(high)}`, 'bad money') : '');
}

function renderWave() {
  const { rings, dots } = waveLayout(dash.points);
  const c = WAVE_SIZE / 2;
  const circle = (radius, extra) => `<circle cx="${c}" cy="${c}" r="${radius}" fill="none" ${extra}/>`;
  const name = Object.fromEntries(dash.points.map((p) => [p.aKey, p]));
  $('wave').innerHTML = rings.map((ring) => circle(ring.radius, 'stroke="var(--line)" stroke-width="1.5"')
      + `<text x="${c}" y="${c - ring.radius - 12}" text-anchor="middle">${esc(shortDate(ring.day))}</text>`).join('')
    + circle(REACH_RADIUS, 'stroke="var(--ok)" stroke-width="2"')
    + `<circle cx="${c}" cy="${c}" r="30" fill="var(--text)"/><text x="${c}" y="${c + 4}" text-anchor="middle" style="fill:var(--card);font-weight:700">${u('u_hq_center')}</text>`
    + dots.map((dot) => `<circle class="dot ${dot.kind}" cx="${dot.x}" cy="${dot.y}" r="${dot.r}" tabindex="0" role="button" data-act="dot" data-key="${esc(dot.aKey)}"><title>${esc(name[dot.aKey].location)}</title></circle>`).join('');
  const present = Object.fromEntries(WAVE_KINDS.map((kind) => [kind, dots.filter((d) => d.kind === kind).length]));
  renderStrip(present, dots.length);
  $('legend').innerHTML = WAVE_KINDS.filter((kind) => present[kind])
    .map((kind) => `<span><i class="${kind}"></i>${u(`u_w_${kind}`)} ${present[kind]}</span>`).join('');
  $('waveInfo').textContent = u('u_wave_hint');
}

function renderToday() {
  const d = dash;
  const todo = (cls, title, button) => `<div class="todo ${cls}"><span>${title}</span>${button}</div>`;
  const show = (target) => `<button class="small" data-act="goto" data-target="${target}">${u('u_td_show')}</button>`;
  const count = (n, label) => `<b class="n">${n}</b>${label}`;
  const waiting = d.points.filter((p) => p.waitingForLocation).length;
  const reviews = d.points.filter((p) => p.status === 'submitted').length;
  const rechecks = d.points.filter((p) => p.status === 'reaudit_pending').length;
  const items = [...d.hqClusters].sort((x, y) => y.count - x.count).slice(0, 2).map((cl) => todo('bad',
      `<b class="n">${cl.count}</b>${esc(causeLabel(lang, cl.code))}`,
      cl.taskKey ? `<button class="small primary" data-act="issue" data-issue="${esc(cl.taskKey)}">${u('u_td_open')}</button>` : '')).join('')
    + (reviews ? todo('warn', count(reviews, u('u_td_review')), show('reviewCard')) : '')
    + (waiting ? todo('', count(waiting, u('u_td_silent')), show('waitingCard')) : '')
    + (rechecks ? todo('info', count(rechecks, u('u_td_reaudit')), show('reauditCard')) : '');
  $('today').innerHTML = items || `<div class="dim">${u('u_td_none')}</div>`;
  return $('today').querySelector('.todo > span')?.innerHTML || '';
}

/** One friendly line on top: how far the decision got and the first thing to do. */
function renderHello(next) {
  const k = dash.kpi;
  const all = k.total > 0 && k.verified === k.total;
  $('hello').textContent = all ? u('u_hello_all') : fill(u('u_hello'), { v: k.verified, n: k.total });
  // `next` is markup renderToday already escaped.
  $('helloSub').innerHTML = next ? `${esc(u('u_hello_next'))} ${next}` : esc(u('u_hello_none'));
}

/** The same counts as the wave legend, as one bar. */
function renderStrip(present, total) {
  $('strip').innerHTML = WAVE_KINDS.filter((kind) => present[kind])
    .map((kind) => `<i class="${kind}" style="width:${(present[kind] / total) * 100}%"></i>`).join('');
  $('strip').setAttribute('aria-label', WAVE_KINDS.filter((kind) => present[kind]).map((kind) => `${u(`u_w_${kind}`)} ${present[kind]}`).join(', '));
}

function renderReference() {
  const button = (label) => (dash.canManage ? `<button class="small" data-act="pickReference">${label}</button>` : '');
  $('reference').innerHTML = reference
    ? `<img data-act="zoom" alt="${esc(u('u_reference'))}" src="${esc(reference)}" />${button(u('u_ref_replace'))}`
    : `<div class="none dim">${u('u_ref_none')}</div>${button(u('u_ref_add'))}`;
}

function render() {
  const d = dash;
  const cash = (n) => money(n, d.campaign.currency, lang);
  const manage = (html) => (d.canManage ? html : `<span class="dim">${u('u_admin_only')}</span>`);
  const byStatus = (s) => d.points.filter((p) => p.status === s);
  const none = (key) => `<div class="dim">${u(key)}</div>`;

  renderStats();
  renderWave();
  renderHello(renderToday());
  renderReference();

  const waiting = byStatus('submitted');
  $('verify').innerHTML = waiting.map((p) => `
    <div class="proof ${p.causeCode ? 'blockedProof' : ''}" data-card="${esc(p.aKey)}">
      <div class="photo dim">${u('u_loading')}</div>
      <div class="body">
        <div><b>${esc(p.location)}</b> <span class="dim">${esc(p.region || '')}</span></div>
        <div class="${p.causeCode ? 'check no' : 'dim'}">${esc(p.causeCode ? causeLabel(lang, p.causeCode) : u('u_everything_done'))}</div>
        <div class="detail"></div>
        <div class="actions">${manage(`<button class="primary small" data-act="accept">${u('u_accept')}</button><button class="small" data-act="askReject">${u('u_reject')}</button>`)}
          <button class="small" data-act="issue" data-issue="${esc(p.issueKey)}">${u('u_open_issue')}</button></div>
      </div>
    </div>`).join('') || none('u_no_review');
  loadEvidence(waiting);

  const source = d.campaign.sourceIssueKey;
  $('sourceLine').hidden = !source;
  $('sourceLine').innerHTML = source ? `${u('u_shipped_in')} <button class="small" data-act="issue" data-issue="${esc(source)}">${esc(source)}</button>` : '';

  $('waiting').innerHTML = d.points.filter((p) => p.waitingForLocation).sort((x, y) => y.exposure.high - x.exposure.high).map((p) => `
    <div class="item" data-card="${esc(p.aKey)}">
      <span>${esc(p.location)} <span class="lozenge">${esc(t(lang, `st_${p.status}`))}</span><span class="dim">${p.remindedAt ? ` · ${u('u_reminded')} ${esc(p.remindedAt.slice(0, 10))}` : ''}</span></span>
      ${p.proofUrl ? `<span class="actions" style="margin:0;padding:0"><span class="dim">${u('u_remind')}</span>${channels(p, true)}</span>` : ''}
    </div>`).join('') || none('u_no_waiting');

  const clusters = [...d.hqClusters].sort((x, y) => y.count - x.count);
  $('sysList').innerHTML = clusters.map((c) => meter(
    `${esc(causeLabel(lang, c.code))}<br/><span class="dim">${esc(c.locations.join(', '))}</span>`, c.count, clusters[0].count, c.count, 'bad')).join('') || none('u_no_systemic');

  // Money by reason: locations overdue by the same days would otherwise draw identical bars.
  const reasons = new Map();
  for (const p of d.queue) {
    const label = p.causeCode ? causeLabel(lang, p.causeCode) : t(lang, `st_${p.status}`);
    const r = reasons.get(label) || { label, names: [], low: 0, high: 0 };
    r.names.push(p.location);
    r.low += p.exposure.low;
    r.high += p.exposure.high;
    reasons.set(label, r);
  }
  const ranked = [...reasons.values()].sort((x, y) => y.high - x.high || y.names.length - x.names.length);
  const max = Math.max(1, ...ranked.map((r) => r.high));
  $('queue').innerHTML = ranked.map((r) => meter(
    `${esc(r.label)}<br/><span class="dim">${esc(r.names.join(', '))}</span>`,
    r.high, max, `${cash(r.low)} – ${cash(r.high)}`, 'bad')).join('') || none('u_all_verified');

  const accepted = d.points.filter((p) => p.status === 'verified' || p.status.startsWith('reaudit_')).length;
  const total = d.kpi.total;
  $('funnel').innerHTML = [
    ['u_f_assigned', total], ['u_f_responded', total - d.points.filter((p) => p.status === 'assigned').length],
    ['u_f_accepted', accepted], ['u_f_checked', d.trust.sample], ['u_f_held', d.trust.passed],
  ].map(([key, n]) => meter(u(key), n, total)).join('');

  $('reaudit').innerHTML = byStatus('reaudit_pending').map((p) => `
    <div class="item" data-card="${esc(p.aKey)}" style="flex-wrap:wrap"><span>${esc(p.location)}</span>
      <span class="actions">${manage(`<button class="small" data-act="held">${u('u_held')}</button><button class="small danger" data-act="askFail">${u('u_not_held')}</button>`)}</span></div>`).join('') || none('u_no_reaudits');

  $('trust').innerHTML = d.trust.sample
    ? `<div style="font-size:26px;font-weight:800">${d.trust.passed} / ${d.trust.sample}</div><div>${u('u_trust_line')}</div><div class="dim">${u('u_trust_note')}</div>`
    : none('u_trust_empty');

  renderLinks();
}

/** Re-encodes the picture on this device so it fits the app storage. */
async function shrink(file) {
  const bitmap = await createImageBitmap(file).catch(() => { throw new Error(u('u_ref_bad')); });
  for (const [side, quality] of [[900, 0.75], [720, 0.65], [560, 0.55]]) {
    const k = Math.min(1, side / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * k);
    canvas.height = Math.round(bitmap.height * k);
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const base64 = canvas.toDataURL('image/jpeg', quality).split(',')[1];
    if (base64.length <= 200_000) return base64;
  }
  throw new Error(u('u_ref_bad'));
}

/** A proof opens next to the reference, so the two can be compared. */
function zoomIn(img) {
  const figure = (src, label) => `<figure><img alt="" src="${esc(src)}" />${label}</figure>`;
  const isProof = Boolean(img.closest('.proof'));
  $('zoom').innerHTML = (reference ? figure(reference, u('u_reference')) : '') + (isProof ? figure(img.src, u('u_your_proof')) : '');
  $('zoom').style.display = 'flex';
}

function renderLinks() {
  const d = dash;
  if (!d.canManage) { $('links').innerHTML = `<tr><td class="dim">${u('u_admin_only')}</td></tr>`; return; }
  $('links').innerHTML = (d.linkError ? `<tr><td colspan="4" class="check no">${u('u_link_error')}</td></tr>` : '') + d.points.map((p) => `
    <tr data-card="${esc(p.aKey)}">
      <td>${esc(p.location)}</td>
      <td><span class="dim">${esc(t(lang, `st_${p.status}`))}</span></td>
      <td style="width:42%">${p.proofUrl ? `<input readonly value="${esc(p.proofUrl)}" aria-label="link" />` : `<span class="dim">${p.linkState === 'revoked' ? u('u_revoked') : p.linkState === 'expired' ? u('u_expired') : '—'}</span>`}</td>
      <td style="text-align:right;white-space:nowrap">${p.proofUrl ? `<button class="small" data-act="copy">${u('u_copy')}</button> ${channels(p, false)} <button class="small danger" data-act="revoke">${u('u_revoke')}</button> ` : ''}<button class="small" data-act="reissue">${u('u_new_link')}</button></td>
    </tr>`).join('');
}

/** Buttons that open the user's own app with the message ready: WhatsApp, SMS, email, and a call when there is a phone. */
function channels(p, remind) {
  const button = (kind, label) => `<button class="small" data-act="send" data-kind="${kind}" data-remind="${remind ? 1 : ''}">${label}</button>`;
  return button('whatsapp', u('u_whatsapp')) + ' ' + button('sms', u('u_sms')) + ' ' + button('email', u('u_email'))
    + (p.phone ? ' ' + button('call', u('u_call')) : '');
}

/** The message and the address each channel opens; the text is in the campaign's language, the one the location reads. */
function channelMessage(kind, p, remind) {
  const L = dash.campaign.lang;
  const subject = `${remind ? t(L, 'm_remind') : t(L, 'p_title')}: ${dash.campaign.name} — ${p.location}`;
  const text = `${subject}. ${t(L, 'p_due')}: ${dash.campaign.deadline}. ${p.proofUrl}`;
  const phone = p.phone ? `+${p.phone}` : '';
  const url = {
    whatsapp: `https://wa.me/${p.phone || ''}?text=${encodeURIComponent(text)}`,
    sms: `sms:${phone}?&body=${encodeURIComponent(text)}`, // "?&body" works on both iPhone and Android
    email: `mailto:${p.email || ''}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}`,
    call: `tel:${phone}`,
  }[kind];
  return { url, text, to: kind === 'email' ? p.email : phone };
}

/**
 * Jira opens only web links from an app (WhatsApp is one). SMS, email and calls cannot be opened
 * from inside Jira, so the ready message, the address and an "open" link are shown to use by hand.
 */
async function openChannel(kind, p, remind, button) {
  const { url, text, to } = channelMessage(kind, p, remind);
  if (url.startsWith('https:')) return router.open(url);
  const box = document.createElement('div');
  box.className = 'near compose';
  box.innerHTML = `<div>${esc(u(kind === 'call' ? 'u_call_to' : 'u_send_to'))} <b>${esc(to || u('u_no_contact'))}</b>`
    + ` <a href="${esc(url)}" target="_blank" rel="noopener">${u('u_open_app')}</a></div>`
    + (kind === 'call' ? '' : `<textarea readonly rows="3">${esc(text)}</textarea><button class="small" data-act="copyText">${u('u_copy')}</button>`);
  (button.closest('td, .item') || button.parentElement).append(box);
}

const card = (aKey, container = 'verify') => [...$(container).querySelectorAll('[data-card]')].find((el) => el.dataset.card === aKey);

/** Photos are loaded one by one so a large queue does not hold up the page. */
async function loadEvidence(points) {
  const campaignId = dash.campaign.id;
  for (const p of points.slice(0, 12)) {
    if (dash.campaign.id !== campaignId) return;
    await showEvidence(p.aKey);
  }
  for (const p of points.slice(12)) {
    const el = card(p.aKey);
    if (el) el.querySelector('.photo').innerHTML = `<button class="small" data-act="evidence">${u('u_show_proof')}</button>`;
  }
}

async function showEvidence(aKey) {
  let e;
  try { e = await invoke('getEvidence', { aKey }); } catch { e = { photoError: true }; }
  const el = card(aKey);
  if (!el) return;
  el.querySelector('.photo').innerHTML = e.photo ? `<img data-act="zoom" alt="proof" src="${esc(e.photo)}" />` : u(e.photoError ? 'u_photo_failed' : 'u_no_photo');
  const dup = e.duplicateOf;
  el.querySelector('.detail').innerHTML = (dup ? `<div class="dup">⚠ ${u(dup.exact ? 'u_dup_exact' : 'u_dup_similar')} ${esc(dup.sameLocation ? u('u_dup_self') : dup.location)} (${esc(dup.at.slice(0, 10))}) <button class="small" data-act="issue" data-issue="${esc(dup.issueKey)}">${esc(dup.issueKey)}</button></div>` : '') + (e.results || []).map((r) => `<div class="check ${r.done ? '' : 'no'}">${r.done ? '✓' : '✗'} ${esc(r.label)}</div>`).join('')
    + (e.comment ? `<div class="dim">“${esc(e.comment)}”</div>` : '');
}

/** Inline reason box instead of prompt(), which the sandbox may block. */
function askReason(container, placeholder, action) {
  container.querySelector('.reasonBox')?.remove();
  const box = document.createElement('div');
  box.className = 'actions reasonBox';
  box.style.width = '100%';
  box.innerHTML = `<input class="reason" maxlength="500" placeholder="${esc(placeholder)}" /><button class="small danger" data-act="${action}">${u('u_confirm_reject')}</button><button class="small" data-act="cancel">${u('u_cancel')}</button>`;
  (container.querySelector('.body') || container).appendChild(box);
  box.querySelector('input').focus();
}

/** Adds locations in batches with visible progress; what failed stays in `pending` for a retry. */
async function addInBatches(campaignId, ids, label = u('u_progress')) {
  const left = [...ids];
  const failed = [];
  let error = '';
  while (left.length) {
    say(`${label}: ${ids.length - left.length} / ${ids.length}`);
    const batch = left.splice(0, boot.batchSize);
    const r = await invoke('addCampaignLocations', { campaignId, locationIds: batch });
    if (r.failed) { failed.push(...batch); error = r.error; }
  }
  say('');
  return { failed, error };
}

async function createCampaign() {
  if (!pending) {
    const ids = [...document.querySelectorAll('.locc:checked')].map((c) => c.value);
    if (!ids.length) throw new Error(u('u_need_locations'));
    const { campaignId } = await invoke('createCampaign', {
      name: $('cName').value, deadline: $('cDeadline').value, projectKey: $('cProject').value.trim(),
      upliftLow: $('cLow').value, upliftHigh: $('cHigh').value, currency: $('cCurrency').value, lang,
      requirementsText: $('cReqs').value, sourceIssueKey: $('cSource').value,
    });
    pending = { campaignId, ids };
  }
  const { failed, error } = await addInBatches(pending.campaignId, pending.ids);
  const { campaignId } = pending;
  pending = failed.length ? { campaignId, ids: failed } : null;
  applyStrings();
  await load(campaignId);
  if (failed.length) throw new Error(`${u('u_failed_some')} ${error}`);
  $('setup').hidden = true;
  say(u('u_created'));
}

async function loadDemo(projectKey) {
  say(u('u_demo_start'));
  const { campaignId, locationIds } = await invoke('startDemo', { projectKey, lang });
  boot = boot || (await invoke('getBootstrap'));
  const { failed, error } = await addInBatches(campaignId, locationIds, u('u_demo_tasks'));
  if (failed.length) throw new Error(error);
  say(u('u_finishing'));
  await invoke('finishDemo', { campaignId });
  say('');
  $('setup').hidden = true;
  await load(campaignId);
}

const ACTIONS = {
  setup: () => { $('setup').hidden = false; $('setup').scrollIntoView(); },
  demo: (b) => loadDemo($(b.dataset.key).value.trim()),
  issue: (b) => router.open(`/browse/${b.dataset.issue}`),
  zoom: zoomIn,
  goto: (b) => $(b.dataset.target).scrollIntoView({ behavior: 'smooth', block: 'start' }),
  pickReference: () => $('refFile').click(),
  dot: (el) => {
    const p = dash.points.find((x) => x.aKey === el.dataset.key);
    $('wave').querySelectorAll('.dot').forEach((d) => d.classList.toggle('on', d === el));
    $('waveInfo').innerHTML = `<b>${esc(p.location)}</b><span>${esc(p.causeCode && p.status !== 'verified' ? causeLabel(lang, p.causeCode) : t(lang, `st_${p.status}`))}</span><button class="small" data-act="issue" data-issue="${esc(p.issueKey)}">${esc(p.issueKey)}</button>`;
  },
  evidence: (b, aKey) => showEvidence(aKey),
  accept: async (b, aKey) => { await invoke('verifyProof', { aKey, decision: 'accept' }); await loadDash(); },
  askReject: (b, aKey, box) => askReason(box, u('u_reason'), 'reject'),
  reject: async (b, aKey, box) => { await invoke('verifyProof', { aKey, decision: 'reject', note: box.querySelector('.reason').value }); await loadDash(); },
  held: async (b, aKey) => { await invoke('closeReauditAction', { aKey, outcome: 'passed' }); await loadDash(); },
  askFail: (b, aKey, box) => askReason(box, u('u_what_wrong'), 'fail'),
  fail: async (b, aKey, box) => { await invoke('closeReauditAction', { aKey, outcome: 'failed', note: box.querySelector('.reason').value }); await loadDash(); },
  cancel: (b) => b.closest('.reasonBox').remove(),
  copy: async (b, aKey, row) => {
    const input = row.querySelector('input');
    input.select();
    let ok = false;
    try { await navigator.clipboard.writeText(input.value); ok = true; } catch { ok = document.execCommand('copy'); }
    say(u(ok ? 'u_copied' : 'u_copy_manual'));
  },
  send: async (b, aKey) => {
    const p = dash.points.find((x) => x.aKey === aKey);
    const remind = Boolean(b.dataset.remind);
    b.closest('td, .item')?.querySelector('.compose')?.remove();
    await openChannel(b.dataset.kind, p, remind, b);
    // Kept on screen: a reload would erase the message the user still has to copy.
    if (remind) await invoke('markReminded', { aKey });
  },
  copyText: async (b) => {
    const area = b.parentElement.querySelector('textarea');
    area.select();
    let ok = false;
    try { await navigator.clipboard.writeText(area.value); ok = true; } catch { ok = document.execCommand('copy'); }
    b.textContent = u(ok ? 'u_copied_text' : 'u_copy_manual');
  },
  revoke: async (b, aKey) => { await invoke('revokeLink', { aKey }); await loadDash(); },
  reissue: async (b, aKey) => { await invoke('reissueLink', { aKey }); await loadDash(); },
};

document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const box = el.closest('[data-card]');
  act(el.tagName === 'BUTTON' ? el : null, async () => ACTIONS[el.dataset.act](el, box?.dataset.card, box));
});
$('zoom').onclick = () => { $('zoom').style.display = 'none'; };
$('wave').addEventListener('keydown', (e) => {
  if ((e.key === 'Enter' || e.key === ' ') && e.target.dataset.act === 'dot') { e.preventDefault(); ACTIONS.dot(e.target); }
});
$('refFile').onchange = () => act(null, async () => {
  const file = $('refFile').files[0];
  if (!file) return;
  await invoke('setReference', { campaignId: dash.campaign.id, photoBase64: await shrink(file) });
  $('refFile').value = '';
  await loadDash();
  say(u('u_ref_saved'));
});
$('campaignSelect').onchange = () => act(null, loadDash);
$('btnSetup').onclick = () => { $('setup').hidden = !$('setup').hidden; };
$('btnReaudit').onclick = () => act($('btnReaudit'), async () => {
  const r = await invoke('runReauditNow');
  if (boot.campaigns.length) await loadDash();
  say(`${u('u_reaudit_done')} ${r.processed}`);
});
$('importBtn').onclick = () => act($('importBtn'), async () => {
  const r = await invoke('importLocations', { csv: $('csv').value });
  boot = await invoke('getBootstrap');
  renderPicks();
  say(`${u('u_importing')}: ${r.created}, ${u('u_skipped')}: ${r.skipped}`);
});
$('createBtn').onclick = () => act($('createBtn'), createCampaign);
$('resetDemoBtn').onclick = () => act($('resetDemoBtn'), async () => { await invoke('resetDemo'); await load(); });
$('langSelect').onchange = () => {
  lang = pickLang($('langSelect').value);
  try { localStorage.setItem(LANG_KEY, lang); } catch { /* per-viewer convenience only */ }
  applyStrings();
  if (dash) render();
};

$('langSelect').value = lang;
$('cCurrency').innerHTML = CURRENCIES.map((c) => `<option>${c}</option>`).join('');
applyStrings();
async function start() {
  // Jira's own colors and light/dark theme; the page still works with the fallbacks if this fails.
  await view.theme.enable().catch(() => {});
  $('booting').hidden = false;
  $('bootRetry').hidden = true;
  $('bootText').textContent = u('u_booting');
  try {
    await load();
    $('booting').hidden = true;
  } catch (e) {
    $('bootText').textContent = `${u('u_boot_failed')} ${e.message}`;
    $('bootRetry').hidden = false;
  }
}
$('bootRetry').onclick = start;
start();
