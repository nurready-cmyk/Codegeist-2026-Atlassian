import { get, set, logEvent } from './store.js';
import { attachPhoto } from './jira.js';
import { routeCause, canSubmitProof, CAUSE_CODES } from './campaign.js';
import { renderProofPage } from './proofPage.js';
import { isValidImage, rateLimit } from './validate.js';

/**
 * Единственный webtrigger: GET → HTML-форма точки; POST → приём доказательства.
 * Без аккаунта и лицензии. Безопасность: случайный токен на точку × кампанию,
 * срок действия, флаг active (проверяется при каждом запросе; отдельной
 * кнопки отзыва в v1 нет — см. SECURITY.md), идемпотентность по submissionId.
 *
 * ТОЧКА ПРОВЕРКИ СПАЙКА (день 1): полный путь телефон → форма → сжатие →
 * POST (~200 КБ base64) → вложение в Jira-задачу → отображение в задаче.
 */

const json = (statusCode, obj) => ({
  statusCode,
  headers: { 'Content-Type': ['application/json; charset=utf-8'] },
  body: JSON.stringify(obj),
});
const html = (statusCode, body) => ({
  statusCode,
  headers: { 'Content-Type': ['text/html; charset=utf-8'] },
  body,
});

async function loadContext(token) {
  const tok = await get(`token:${token}`);
  if (!tok || !tok.active) return { error: 'Ссылка недействительна или отозвана. Запросите новую у офиса.' };
  if (new Date(tok.expiresAt) < new Date()) return { error: 'Срок действия ссылки истёк. Запросите новую у офиса.' };

  const assignment = await get(tok.assignmentKey);
  if (!assignment) return { error: 'Назначение не найдено.' };
  const campaign = await get(`campaign:${assignment.campaignId}`);
  if (!campaign) return { error: 'Кампания не найдена.' };
  const location = await get(`location:${assignment.locationId}`);
  return { tok, assignment, campaign, location };
}

export async function handler(event) {
  try {
    const token = event.queryParameters?.token?.[0] || ''; // Forge: значения параметров — массивы
    if (!token) return json(400, { error: 'token required' });

    // Rate-limit: 10 запросов за 10 минут на токен (защита от перебора и флуда).
    if (!(await rateLimit(token))) {
      return json(429, { error: 'Слишком много запросов. Подождите несколько минут.' });
    }

    if ((event.method || 'GET').toUpperCase() === 'POST') {
      return await submitProof(token, event);
    }

    const ctx = await loadContext(token);
    if (ctx.error) return html(403, renderProofPage({ error: ctx.error }));
    const { assignment, campaign, location } = ctx;
    return html(200, renderProofPage({ token, campaign, location, already: !canSubmitProof(assignment.status) }));
  } catch (e) {
    console.error(e);
    return json(500, { error: 'internal error' });
  }
}

async function submitProof(token, event) {
  let payload;
  try {
    payload = JSON.parse(event.body || '{}');
  } catch {
    return json(400, { error: 'invalid json' });
  }
  const { submissionId, results = [], causeCode = '', comment = '', photoBase64 = '' } = payload;
  if (!submissionId || typeof submissionId !== 'string' || submissionId.length > 64) {
    return json(400, { error: 'submissionId required' });
  }

  // Идемпотентность: повторный POST с тем же submissionId не создаёт дубль.
  if (await get(`submission:${submissionId}`)) {
    return json(200, { ok: true, duplicate: true });
  }

  const ctx = await loadContext(token);
  if (ctx.error) return json(403, { error: ctx.error });
  const { tok, assignment, campaign } = ctx;

  if (!canSubmitProof(assignment.status)) {
    return json(409, { error: 'Подтверждение уже отправлено и находится на проверке.' });
  }
  if (causeCode && !CAUSE_CODES[causeCode]) return json(400, { error: 'unknown causeCode' });
  if (!photoBase64 || photoBase64.length > 300_000) {
    return json(400, { error: 'photo required, ~200KB max after compression' });
  }

  // Валидация: декодируем и проверяем сигнатуру изображения (JPEG/PNG).
  let bytes;
  try {
    bytes = Buffer.from(photoBase64, 'base64');
  } catch {
    return json(400, { error: 'invalid image encoding' });
  }
  if (!isValidImage(bytes)) {
    return json(400, { error: 'Файл не является изображением (JPEG/PNG).' });
  }

  // Маркер идемпотентности — ДО внешних вызовов.
  await set(`submission:${submissionId}`, { at: new Date().toISOString(), token });

  let attachmentId = null;
  try {
    attachmentId = await attachPhoto(assignment.issueKey, bytes, `proof-${submissionId}.jpg`);
  } catch (e) {
    console.error('attachment failed', e);
    return json(502, { error: 'Не удалось сохранить фото. Попробуйте ещё раз — повторная отправка безопасна.' });
  }

  const proof = {
    submissionId, attachmentIds: attachmentId ? [attachmentId] : [],
    results, causeCode, comment: String(comment).slice(0, 500),
    submittedAt: new Date().toISOString(),
  };
  await set(`proof:${tok.assignmentKey}`, proof);

  assignment.status = 'submitted';
  assignment.causeCode = causeCode || null;
  assignment.submittedAt = proof.submittedAt;
  await set(tok.assignmentKey, assignment);
  await logEvent(tok.assignmentKey, 'proof_submitted', { causeCode, submissionId });

  // Маршрутизация: причина ЦО → группированная задача команде; причина точки → напоминание.
  let routed = null;
  try {
    if (causeCode) routed = await routeCause(campaign, assignment, proof);
  } catch (e) {
    console.error('routing failed', e); // не ломаем приём доказательства из-за маршрутизации
  }

  return json(200, { ok: true, routed });
}
