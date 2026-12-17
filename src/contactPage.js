import { t, pickLang } from './i18n.js';

/** Escape data: location names and messages are text, never markup. */
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** Simple line icons drawn in the page (no emoji, no third-party logos). */
const svg = (d) => `<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const ICON = {
  call: svg('<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>'),
  sms: svg('<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>'),
  chat: svg('<path d="M21 11.5a8.4 8.4 0 0 1-12.3 7.5L3 21l2-5.7A8.4 8.4 0 1 1 21 11.5z"/>'),
  mail: svg('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>'),
};

/**
 * The contact page an admin opens from the dashboard. Jira lets an app open only web pages,
 * so call, SMS and email links live here, outside Jira, where the phone and computer handle them.
 * `message` is in the campaign's language (the location reads it); the page speaks the admin's language.
 */
export function renderContactPage({ lang = 'en', location = '', phone = '', email = '', subject = '', message = '', error = '' }) {
  const L = pickLang(lang);
  const T = (k) => esc(t(L, k));
  const dial = phone ? `+${phone}` : '';
  const body = encodeURIComponent(message);
  const buttons = error ? '' : [
    phone && `<a class="btn" href="tel:${esc(dial)}">${ICON.call} ${T('c_call')} <b>${esc(dial)}</b></a>`,
    phone && `<a class="btn" href="sms:${esc(dial)}?&amp;body=${body}">${ICON.sms} ${T('c_sms')}</a>`,
    phone && `<a class="btn" href="https://wa.me/${esc(phone)}?text=${body}" target="_blank" rel="noopener">${ICON.chat} WhatsApp</a>`,
    email && `<a class="btn" href="mailto:${esc(email)}?subject=${encodeURIComponent(subject)}&amp;body=${body}">${ICON.mail} ${T('c_email')} <b>${esc(email)}</b></a>`,
    !email && `<a class="btn" href="mailto:?subject=${encodeURIComponent(subject)}&amp;body=${body}">${ICON.mail} ${T('c_email')}</a>`,
  ].filter(Boolean).join('');

  return `<!doctype html>
<html lang="${L}">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="robots" content="noindex" />
<title>${T('c_title')}</title>
<style>
  :root { color-scheme: light; }
  body { margin:0; font:16px/24px ui-sans-serif, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background:#f7f8f9; color:#172b4d; }
  main { max-width:480px; margin:0 auto; padding:16px 16px 40px; }
  .brand { font-size:12px; font-weight:600; letter-spacing:.08em; color:#626f86; }
  h1 { font-size:22px; line-height:28px; margin:8px 0 4px; }
  .dim { color:#626f86; font-size:14px; }
  .btn { display:flex; align-items:center; gap:10px; box-sizing:border-box; width:100%; margin:10px 0; padding:14px 16px; border-radius:8px; background:#0c66e4; color:#fff; text-decoration:none; font-weight:600; }
  .btn b { font-weight:400; opacity:.9; }
  .btn svg { flex:none; }
  textarea { width:100%; box-sizing:border-box; min-height:110px; font-family:inherit; font-size:14px; line-height:20px; border:1px solid #8590a2; border-radius:6px; padding:8px; }
  button { margin-top:8px; padding:10px 16px; border:0; border-radius:6px; background:#e9ebee; color:#172b4d; font:inherit; }
  .err { background:#ffeceb; color:#ae2e24; padding:12px; border-radius:8px; }
</style>
</head>
<body>
<main>
  <div class="brand">WAVEFRONT</div>
  ${error ? `<p class="err">${esc(error)}</p>` : `
  <h1>${esc(location)}</h1>
  <div class="dim">${phone || email ? T('c_hint') : T('c_none')}</div>
  ${buttons}
  <div class="dim">${T('c_message')}</div>
  <textarea id="msg" readonly>${esc(message)}</textarea>
  <button id="copy" type="button">${T('c_copy')}</button>
  <script>
    document.getElementById('copy').onclick = async function () {
      var area = document.getElementById('msg'); area.select();
      try { await navigator.clipboard.writeText(area.value); } catch (e) { document.execCommand('copy'); }
      this.textContent = ${JSON.stringify(t(L, 'c_copied')).replace(/</g, '\\u003c')};
    };
  </script>`}
</main>
</body>
</html>`;
}
