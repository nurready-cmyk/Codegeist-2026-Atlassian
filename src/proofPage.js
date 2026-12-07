import { CAUSE_CODES } from './campaign.js';

/** Экранирование HTML: названия и требования вводятся офисом — выводим как текст, не как разметку. */
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
/** JSON для вставки внутрь <script>: без '<' строка не может закрыть тег. */
const jsonInScript = (v) => JSON.stringify(v).replace(/</g, '\\u003c');

/**
 * HTML-форма доказательства для точки. Отдаётся webtrigger'ом.
 * Мобильная, без логина. Фото сжимается на клиенте (canvas → JPEG, max 1200px, q0.7 ≈ 150–200 КБ).
 * POST идёт на тот же URL (единый webtrigger). submissionId = crypto.randomUUID() — идемпотентность.
 */
export function renderProofPage({ token = '', campaign, location, already = false, error = '' }) {
  const causes = Object.entries(CAUSE_CODES)
    .map(([code, c]) => `<option value="${code}">${c.label}</option>`)
    .join('');
  const reqs = (campaign?.requirements || [])
    .map((r, i) => `
      <label class="req">
        <input type="checkbox" name="req_${i}" value="done" />
        <span>${esc(r.label)}</span>
      </label>`)
    .join('');

  return `<!doctype html>
<html lang="ru">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Подтверждение внедрения</title>
<style>
  :root { color-scheme: dark; }
  body { margin:0; font:16px/1.45 -apple-system, 'Segoe UI', Roboto, sans-serif; background:#101418; color:#e8eaed; }
  main { max-width:480px; margin:0 auto; padding:20px 16px 40px; }
  h1 { font-size:20px; margin:0 0 4px; }
  .sub { color:#9aa3ad; font-size:14px; margin-bottom:20px; }
  .card { background:#171c22; border:1px solid #262d36; border-radius:14px; padding:16px; margin-bottom:14px; }
  .req { display:flex; gap:12px; align-items:flex-start; padding:10px 0; border-bottom:1px solid #262d36; }
  .req:last-child { border-bottom:none; }
  .req input { width:22px; height:22px; accent-color:#3ddc97; }
  select, textarea, button { width:100%; font:inherit; border-radius:10px; border:1px solid #333c47; background:#0d1116; color:#e8eaed; padding:12px; }
  textarea { min-height:64px; margin-top:10px; }
  .photo { margin:10px 0; }
  button { margin-top:16px; background:#3ddc97; color:#06251a; font-weight:700; border:none; padding:14px; }
  button:disabled { opacity:.5; }
  .ok { background:#0f2b21; border:1px solid #3ddc97; color:#baf5dd; border-radius:14px; padding:18px; text-align:center; }
  .err { background:#2b1518; border:1px solid #e0655f; color:#ffc9c6; border-radius:14px; padding:14px; }
  .hint { color:#9aa3ad; font-size:13px; margin-top:10px; }
</style>
</head>
<body><main id="app">
${error ? `<div class="err">${esc(error)}</div>` : already ? `
  <div class="ok">Подтверждение уже отправлено и находится на проверке у офиса.<br/>Если это ошибка — свяжитесь с офисом.</div>
` : `
  <h1>${esc(campaign.name)}</h1>
  <div class="sub">Точка: <b>${esc(location?.name || '')}</b> · Внедрить до: ${esc(campaign.deadline)}</div>
  <form id="f">
    <div class="card"><b>Что внедрено на вашей точке:</b>${reqs || '<div class="hint">Требования не заданы</div>'}</div>
    <div class="card">
      <b>Если что-то НЕ внедрено — причина:</b>
      <select name="cause"><option value="">Всё внедрено — причины нет</option>${causes}</select>
      <textarea name="comment" placeholder="Комментарий (необязательно)"></textarea>
    </div>
    <div class="card">
      <b>Фото-доказательство:</b>
      <div class="photo"><input type="file" id="photo" accept="image/*" capture="environment" required /></div>
      <div class="hint">Фото сжимается на устройстве и прикрепляется к задаче офиса.</div>
      <img id="preview" style="max-width:100%;border-radius:10px;margin-top:8px;display:none" />
    </div>
    <button id="send" type="submit">Отправить подтверждение</button>
    <div class="hint">Нажимая «Отправить», вы подтверждаете достоверность данных. Отправка займёт ~30 секунд.</div>
  </form>
  <div id="status"></div>
`}
</main>
<script>
const TOKEN = ${jsonInScript(token)};
const f = document.getElementById('f');
if (f) {
  const preview = document.getElementById('preview');
  let compressed = '';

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
    if (!compressed) { alert('Добавьте фото'); return; }
    const btn = document.getElementById('send');
    btn.disabled = true; btn.textContent = 'Отправка…';
    const fd = new FormData(f);
    const results = ${jsonInScript((campaign?.requirements || []).map((r) => r.label))}.map((label, i) => ({
      label, done: fd.get('req_' + i) === 'done'
    }));
    try {
      const res = await fetch(location.pathname + '?token=' + encodeURIComponent(TOKEN), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token: TOKEN,
          submissionId: crypto.randomUUID(),
          results,
          causeCode: fd.get('cause'),
          comment: fd.get('comment') || '',
          photoBase64: compressed.split(',')[1],
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || ('HTTP ' + res.status));
      document.getElementById('app').innerHTML = '<div class="ok">Принято. Офис увидит ваше подтверждение в задаче точки.<br/>Спасибо!</div>';
    } catch (err) {
      btn.disabled = false; btn.textContent = 'Отправить подтверждение';
      document.getElementById('status').innerHTML = '<div class="err">Ошибка: ' + err.message + '<br/>Повторная отправка безопасна — дубль не создастся.</div>';
    }
  });
}
</script>
</body></html>`;
}
