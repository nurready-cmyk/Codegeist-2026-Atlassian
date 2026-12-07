import { kvs as forgeKvs } from '@forge/kvs';

// Тестовый бэкенд: в тестах подменяется in-memory Map (в Forge используется реальный KVS).
const backend = () => globalThis.__WF_TEST_KVS__ ?? forgeKvs;

/**
 * Модель данных в Forge KVS (метаданные только; фото — вложения Jira-задач).
 *
 * campaign:{id}                  — кампания: { id, epicKey, name, deadline, upliftLow, upliftHigh, requirements[], projectKey, createdAt }
 * campaigns:index                — [campaignId, ...]
 * location:{id}                  — точка: { id, name, region, contact }
 * locations:index                — [locationId, ...]
 * assign:{campaignId}:{locId}    — назначение: { campaignId, locationId, issueKey, status, causeCode,
 *                                    submittedAt, verifiedAt, verifiedBy, rejectNote }
 *   статусы: assigned → submitted → verified | rejected → (verified) → reaudit_pending → reaudit_passed | reaudit_failed
 * assign:byCampaign:{id}         — [locationId, ...]
 * token:{token}                  — { assignmentKey, active, expiresAt }
 * submission:{submissionId}      — маркер идемпотентности (защита от дублей)
 * proof:{assignmentKey}          — { submissionId, attachmentIds[], results[], causeCode, submittedAt }
 * hqtask:{campaignId}:{cause}    — issueKey сгруппированной задачи ЦО (одна на причину × кампанию)
 * reaudit:{assignmentKey}:{date} — { scheduledFor, status, resultIssueKey, checkedAt, outcome }
 * reaudit:due:{yyyy-mm-dd}       — [assignmentKey, ...] очередь на дату
 * events:{assignmentKey}         — журнал событий (последние 50)
 */

export const assignKey = (campaignId, locationId) => `assign:${campaignId}:${locationId}`;

export async function get(key, fallback = null) {
  const v = await backend().get(key);
  return v === undefined ? fallback : v;
}

export async function set(key, value) {
  return backend().set(key, value);
}

export async function del(key) {
  return backend().delete(key);
}

export async function pushIndex(indexKey, id) {
  const list = await get(indexKey, []);
  if (!list.includes(id)) {
    list.push(id);
    await set(indexKey, list);
  }
  return list;
}

/** Журнал событий назначения: who/when/what — для честной истории достоверности. */
export async function logEvent(assignmentKey, type, data = {}) {
  const log = await get(`events:${assignmentKey}`, []);
  log.push({ type, at: new Date().toISOString(), ...data });
  if (log.length > 50) log.splice(0, log.length - 50);
  await set(`events:${assignmentKey}`, log);
}

export const todayKey = (d = new Date()) => d.toISOString().slice(0, 10);

export function daysBetween(fromISO, to = new Date()) {
  const from = new Date(fromISO);
  return Math.max(0, Math.floor((to - from) / 86400000));
}
