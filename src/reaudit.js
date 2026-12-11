import { get, set, del, logEvent, todayKey } from './store.js';
import { createIssue, linkIssues, addComment } from './jira.js';
import { t } from './i18n.js';

/**
 * Выборочный повторный аудит («цифровой тайный покупатель»).
 * Через N дней после верификации система создаёт задачу повторной проверки на выборке точек.
 * Метрика trust decay: «проверено N из M, выборка случайная; вывод не экстраполируется на всю сеть».
 *
 * Семантика провала: исходная задача НЕ переоткрывается автоматически.
 * Создаётся связанная задача + метка reaudit_failed на назначении.
 */

const REAUDIT_DELAY_DAYS = 7;
const SAMPLE_RATE = 0.25; // 25% подтверждённых точек — случайная выборка

export async function scheduleReaudit(campaign, assignment, aKey, random = Math.random) {
  if (random() > SAMPLE_RATE) {
    await logEvent(aKey, 'reaudit_skipped_sampling');
    return null;
  }
  const date = new Date(Date.now() + REAUDIT_DELAY_DAYS * 86400000);
  const day = todayKey(date);
  const recKey = `reaudit:${aKey}:${day}`;
  await set(recKey, { scheduledFor: date.toISOString(), status: 'pending', resultIssueKey: null, checkedAt: null, outcome: null });
  const due = await get(`reaudit:due:${day}`, []);
  due.push(aKey);
  await set(`reaudit:due:${day}`, due);
  await logEvent(aKey, 'reaudit_scheduled', { for: date.toISOString() });
  return recKey;
}

/** Один и тот же обработчик для daily-триггера и ручной кнопки «запустить сейчас» (честное демо). */
export async function processDueReaudits() {
  const processed = [];
  // Очереди старше 14 дней уже не нужны: статистика смотрит 14 дней назад (overview.js),
  // а ключи KVS без очистки копились бы вечно.
  for (let i = 15; i < 22; i++) await del(`reaudit:due:${todayKey(new Date(Date.now() - i * 86400000))}`);
  // Берём сегодня и 7 дней назад — на случай пропущенных запусков триггера.
  for (let i = 0; i < 8; i++) {
    const day = todayKey(new Date(Date.now() - i * 86400000));
    const dueList = await get(`reaudit:due:${day}`, []);
    for (const aKey of dueList) {
      const recKey = `reaudit:${aKey}:${day}`;
      const rec = await get(recKey);
      if (!rec || rec.status !== 'pending') continue;

      const assignment = await get(aKey);
      if (!assignment || assignment.status !== 'verified') continue;

      // Идемпотентность: маркер ставим ДО создания задачи.
      rec.status = 'created';
      await set(recKey, rec);

      const campaign = await get(`campaign:${assignment.campaignId}`);
      const location = await get(`location:${assignment.locationId}`);
      const name = location?.name || assignment.locationId;
      const L = campaign.lang;
      const issueKey = await createIssue(
        campaign.projectKey,
        `[${t(L, 'j_reaudit')}] ${name} — ${t(L, 'j_campaign_word')} "${campaign.name}"`,
        `${t(L, 'j_reaudit_body')}\n${t(L, 'j_location')}: ${name}\n${t(L, 'j_source')}: ${assignment.issueKey}`,
        ['wavefront-reaudit', `campaign-${assignment.campaignId}`]
      );
      await linkIssues(issueKey, assignment.issueKey, 'Relates');
      rec.resultIssueKey = issueKey;
      await set(recKey, rec);
      // Индекс открытого ре-аудита: по назначению → день (для закрытия с дашборда)
      await set(`reauditOpen:${aKey}`, day);

      assignment.status = 'reaudit_pending';
      await set(aKey, assignment);
      await logEvent(aKey, 'reaudit_created', { issueKey });
      processed.push({ aKey, issueKey });
    }
  }
  return processed;
}

/** Результат ре-аудаита фиксирует проверяющий с дашборда. */
export async function closeReaudit(aKey, outcome, note, accountId) {
  if (outcome !== 'passed' && outcome !== 'failed') throw new Error('unknown outcome');
  const day = await get(`reauditOpen:${aKey}`);
  if (!day) throw new Error('reaudit not found or already closed');
  const recKey = `reaudit:${aKey}:${day}`;
  const rec = await get(recKey);
  if (!rec || rec.status !== 'created') throw new Error('reaudit not found or already closed');
  rec.status = 'closed';
  rec.outcome = outcome; // 'passed' | 'failed'
  rec.checkedAt = new Date().toISOString();
  await set(recKey, rec);
  await del(`reauditOpen:${aKey}`);

  const assignment = await get(aKey);
  assignment.status = outcome === 'passed' ? 'reaudit_passed' : 'reaudit_failed';
  if (outcome === 'failed') assignment.rejectNote = note || ''; // shown to the location on its proof page
  await set(aKey, assignment);
  if (outcome === 'failed') await renewProofLink(aKey);
  if (outcome === 'failed' && rec.resultIssueKey) {
    const L = (await get(`campaign:${assignment.campaignId}`))?.lang;
    await addComment(rec.resultIssueKey, `${t(L, 'j_ra_failed')}: ${note || t(L, 'j_ra_default')}. ${t(L, 'j_ra_next')}`);
  }
  await logEvent(aKey, `reaudit_${outcome}`, { by: accountId, note });
  return rec;
}

/** Ссылка точки живёт 30 дней; к моменту провала ре-аудита она могла истечь — продлеваем. */
async function renewProofLink(aKey) {
  const token = await get(`tokenByAssign:${aKey}`);
  const record = token && (await get(`token:${token}`));
  if (!record) return;
  await set(`token:${token}`, { ...record, expiresAt: new Date(Date.now() + 30 * 86400000).toISOString() });
}

/** Daily scheduled trigger из манифеста. */
export async function daily() {
  const processed = await processDueReaudits();
  console.log(`re-audit: processed ${processed.length}`);
  return { statusCode: 200, body: JSON.stringify({ processed: processed.length }) };
}
