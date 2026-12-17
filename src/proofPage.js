import { CAUSE_CODES } from './campaign.js';
import { t, pickLang, causeLabel, LANGS, longDate } from './i18n.js';

/** Escape user-entered text: campaign, location and requirement names are data, never markup. */
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
/** JSON inside <script>: without '<' a value cannot close the tag. */
const jsonInScript = (v) => JSON.stringify(v).replace(/</g, '\\u003c');

/** Mobile proof form. The photo is compressed on the device (max 1200px, JPEG 0.7). */
export function renderProofPage({ lang = 'en', token = '', campaign, location, already = false, sentBack = null, error = '', reference = '' }) {
  const L = pickLang(lang);
  const T = (k) => esc(t(L, k));
  const causes = Object.keys(CAUSE_CODES).map((code) => `<option value="${code}">${esc(causeLabel(L, code))}</option>`).join('');
  const reqs = (campaign?.requirements || [])
    .map((r, i) => `<label class="req"><input type="checkbox" name="req_${i}" value="done" /><span>${esc(r.label)}</span></label>`)
    .join('');
  const langLink = token ? LANGS.filter((x) => x !== L)
    .map((x) => `<a class="lang" href="?token=${encodeURIComponent(token)}&amp;lang=${x}">${x.toUpperCase()}</a>`).join('') : '';

  return `<!doctype html>
<html lang="${L}">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${T('p_title')}</title>
<style>
  /* Public page outside Jira: Atlassian light colors written out, large touch targets for a phone. */
  :root { color-scheme: light; }
  body { margin:0; font:16px/24px ui-sans-serif, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background:#f7f8f9; color:#172b4d; }
  main { max-width:480px; margin:0 auto; padding:16px 16px 40px; }
  .top { display:flex; justify-content:space-between; align-items:center; color:#626f86; font-size:12px; font-weight:600; letter-spacing:.02em; margin-bottom:12px; }
  .lang { margin-left:4px; color:#44546f; background:#091e420f; border-radius:3px; padding:2px 8px; text-decoration:none; font-size:12px; }
  h1 { font-size:24px; line-height:28px; font-weight:600; margin:0 0 4px; }
  .sub { color:#44546f; font-size:14px; line-height:20px; margin-bottom:16px; }
  .card { background:#fff; border:1px solid #091e4224; border-radius:8px; padding:16px; margin-bottom:12px; }
  .step { display:flex; gap:8px; align-items:center; font-weight:600; }
  .step i { font-style:normal; width:24px; height:24px; border-radius:50%; background:#0c66e4; color:#fff; font-size:13px; display:inline-flex; align-items:center; justify-content:center; flex:none; }
  .ref { display:block; max-width:100%; border-radius:3px; margin-top:12px; border:2px solid #1f845a; }
  .req { display:flex; gap:12px; align-items:flex-start; padding:12px 0; border-bottom:1px solid #091e420f; }
  .req:last-child { border-bottom:none; padding-bottom:0; }
  .req input { width:24px; height:24px; accent-color:#1f845a; flex:none; margin:0; }
  select, textarea { box-sizing:border-box; width:100%; font:inherit; border-radius:3px; border:1px solid #8590a2; background:#fff; color:#172b4d; padding:10px 12px; margin-top:12px; }
  textarea { min-height:72px; }
  .shoot { display:flex; align-items:center; justify-content:center; gap:8px; margin-top:12px; padding:14px; border:2px dashed #8590a2; border-radius:8px; color:#0c66e4; font-weight:600; cursor:pointer; }
  .shoot input { position:absolute; width:1px; height:1px; opacity:0; }
  .shoot:focus-within { outline:3px solid #0c66e4; outline-offset:2px; }
  button { box-sizing:border-box; width:100%; font:inherit; font-weight:600; border:none; border-radius:3px; background:#0c66e4; color:#fff; padding:14px; margin-top:4px; cursor:pointer; }
  button:disabled { background:#091e4208; color:#091e424f; }
  .ok { background:#dcfff1; color:#164b35; border-radius:8px; padding:24px 16px; text-align:center; font-weight:600; }
  .ok::before { content:'✓'; display:block; font-size:32px; line-height:40px; color:#1f845a; }
  .err { background:#ffeceb; color:#5d1f1a; border-radius:3px; padding:12px 16px; margin-top:12px; }
  .hint { color:#626f86; font-size:12px; line-height:16px; margin-top:8px; }
</style>
</head>
<body><main id="app">
<div class="top"><span>WAVEFRONT</span><span>${langLink}</span></div>
${error ? `<div class="err">${esc(error)}</div>` : already ? `<div class="ok">${T('p_already')}</div>` : `
  <h1>${esc(campaign.name)}</h1>
  ${sentBack === null ? '' : `<div class="err" style="margin:0 0 14px"><b>${T('p_sent_back')}</b>${sentBack ? `<br />${esc(sentBack)}` : ''}</div>`}
  <div class="sub">${T('p_location')}: <b>${esc(location?.name || '')}</b> · ${T('p_due')}: ${esc(longDate(campaign.deadline, L))}</div>
  <form id="f">
    ${/^[A-Za-z0-9+/=]+$/.test(reference) ? `<div class="card"><div class="step">${T('p_reference')}</div><img class="ref" alt="" src="data:image/${reference.startsWith('iVBOR') ? 'png' : 'jpeg'};base64,${reference}" /></div>` : ''}
    <div class="card"><div class="step"><i>1</i>${T('p_done')}</div>${reqs || `<div class="hint">${T('p_no_reqs')}</div>`}</div>
    <div class="card">
      <div class="step"><i>2</i>${T('p_why')}</div>
      <select name="cause" aria-label="${T('p_why')}"><option value="">${T('p_all_done')}</option>${causes}</select>
      <textarea name="comment" aria-label="${T('p_comment')}" maxlength="500" placeholder="${T('p_comment')}"></textarea>
    </div>
    <div class="card">
      <div class="step"><i>3</i>${T('p_photo')}</div>
      <label class="shoot"><input type="file" id="photo" accept="image/*" capture="environment" /><svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13.5" r="3.5"/></svg> ${T('p_take')}</label>
      <div class="hint">${T('p_photo_hint')}</div>
      <img id="preview" alt="" style="max-width:100%;border-radius:3px;margin-top:12px;display:none" />
    </div>
    <button id="send" type="submit">${T('p_send')}</button>
    <div class="hint">${T('p_note')}</div>
  </form>
  <div id="status" role="status"></div>
`}
</main>
<script>
const TOKEN = ${jsonInScript(token)};
const LANG = ${jsonInScript(L)};
const MSG = ${jsonInScript(Object.fromEntries(['p_send', 'p_sending', 'p_add_photo', 'p_pick_cause', 'p_ok', 'p_error', 'p_retry'].map((k) => [k, t(L, k)])))};
const REQS = ${jsonInScript((campaign?.requirements || []).map((r) => r.label))};
const f = document.getElementById('f');
if (f) {
  const preview = document.getElementById('preview');
  const status = document.getElementById('status');
  let compressed = '';
  let fingerprint = '';

  // Difference hash of the picture: survives resizing and re-compression.
  function fingerprintOf(source) {
    const c = document.createElement('canvas');
    c.width = 17; c.height = 16;
    const x = c.getContext('2d');
    x.imageSmoothingQuality = 'high';
    x.drawImage(source, 0, 0, 17, 16);
    const d = x.getImageData(0, 0, 17, 16).data;
    const gray = (i) => (d[i] * 299 + d[i + 1] * 587 + d[i + 2] * 114) / 1000;
    let hex = '', nibble = 0, n = 0;
    for (let row = 0; row < 16; row++) {
      for (let col = 0; col < 16; col++) {
        const i = (row * 17 + col) * 4;
        nibble = (nibble << 1) | (gray(i) > gray(i + 4) + 2 ? 1 : 0);
        if (++n % 4 === 0) { hex += nibble.toString(16); nibble = 0; }
      }
    }
    return hex;
  }
  const fail = (text) => { const d = document.createElement('div'); d.className = 'err'; d.textContent = text; status.replaceChildren(d); };

  function compress(file) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      const url = URL.createObjectURL(file);
      img.onload = () => {
        const max = 1200;
        const k = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        fingerprint = fingerprintOf(c);
        resolve(c.toDataURL('image/jpeg', 0.7));
      };
      img.onerror = reject;
      img.src = url;
    });
  }

  document.getElementById('photo').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    compressed = await compress(file);
    preview.src = compressed; preview.style.display = 'block';
  });

  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    status.replaceChildren();
    const fd = new FormData(f);
    const results = REQS.map((label, i) => ({ label, done: fd.get('req_' + i) === 'done' }));
    if (!fd.get('cause') && results.some((r) => !r.done)) return fail(MSG.p_pick_cause);
    if (!compressed) return fail(MSG.p_add_photo);
    const btn = document.getElementById('send');
    btn.disabled = true; btn.textContent = MSG.p_sending;
    try {
      const res = await fetch(location.pathname + '?token=' + encodeURIComponent(TOKEN) + '&lang=' + LANG, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          submissionId: crypto.randomUUID(), results, causeCode: fd.get('cause'),
          comment: fd.get('comment') || '', photoBase64: compressed.split(',')[1], fingerprint,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || ('HTTP ' + res.status));
      const ok = document.createElement('div'); ok.className = 'ok'; ok.textContent = MSG.p_ok;
      document.getElementById('app').replaceChildren(ok);
    } catch (err) {
      btn.disabled = false; btn.textContent = MSG.p_send;
      fail(MSG.p_error + ': ' + err.message + ' ' + MSG.p_retry);
    }
  });
}
</script>
</body></html>`;
}
