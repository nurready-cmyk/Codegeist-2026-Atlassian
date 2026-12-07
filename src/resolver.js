import ResolverModule from '@forge/resolver';
import { get, set, pushIndex, logEvent, assignKey, todayKey } from './store.js';
import { createCampaignFlow, computeExposure, CAUSE_CODES, isHQCause, importLocationsFlow } from './campaign.js';
import { scheduleReaudit, processDueReaudits, closeReaudit } from './reaudit.js';
import { addComment } from './jira.js';
import { seedDemoFlow, resetDemoFlow } from './demo.js';
import { isJiraAdmin, projectAccess, requireJiraAdmin, requireProjectAdmin } from './authz.js';

// CJS-пакет: в строгом ESM ("type": "module") default — это module.exports, класс лежит в .default.
const Resolver = ResolverModule.default ?? ResolverModule;
const resolver = new Resolver();

/** aKey приходит из браузера: принимаем только настоящий ключ назначения и проверяем права на его проект. */
async function requireAssignmentAdmin(aKey) {
  const assignment = await get(String(aKey));
  if (!assignment?.campaignId || assignKey(assignment.campaignId, assignment.locationId) !== aKey) {
    throw new Error('Назначение не найдено');
  }
  const campaign = await get(`campaign:${assignment.campaignId}`);
  await requireProjectAdmin(campaign?.projectKey);
  return assignment;
}

/* ---------- Справочники ---------- */

resolver.define('getBootstrap', async () => {
  const campaignIds = await get('campaigns:index', []);
  const campaigns = [];
  const access = new Map(); // projectKey -> права, чтобы не спрашивать Jira повторно
  for (const id of campaignIds) {
    const c = await get(`campaign:${id}`);
    if (!c) continue;
    if (!access.has(c.projectKey)) access.set(c.projectKey, await projectAccess(c.projectKey));
    if (access.get(c.projectKey).canView) campaigns.push(c);
  }
  const locationIds = await get('locations:index', []);
  const locations = [];
  for (const id of locationIds) {
    const loc = await get(`location:${id}`);
    if (loc) locations.push({ id: loc.id, name: loc.name, region: loc.region }); // контакты в браузер не отдаём
  }
  const isAdmin = await isJiraAdmin();
  const wtBase = isAdmin ? await get('settings:webtriggerBase', '') : '';
  return { campaigns, locations, wtBase, isAdmin, causeCodes: CAUSE_CODES };
});

/** Импорт точек из CSV: name;region;contact (по строке на точку). Коллизии обрабатываются в importLocationsFlow. */
resolver.define('importLocations', async ({ payload }) => {
  await requireJiraAdmin();
  return importLocationsFlow(payload.csv);
});

/** URL webtrigger'а (из `forge webtrigger`) — сохраняем, чтобы строить ссылки для WhatsApp. */
resolver.define('setWebtriggerUrl', async ({ payload }) => {
  await requireJiraAdmin();
  await set('settings:webtriggerBase', String(payload.url || '').split('?')[0]);
  return { ok: true };
});

/* ---------- Кампания ---------- */

resolver.define('createCampaign', async ({ payload }) => {
  const { name, deadline, upliftLow, upliftHigh, requirementsText, projectKey, locationIds } = payload;
  await requireProjectAdmin(projectKey);
  const requirements = String(requirementsText || '')
    .split('\n').map((l) => l.trim()).filter(Boolean)
    .map((label) => ({ label }));
  const locations = [];
  for (const id of locationIds || []) {
    const loc = await get(`location:${id}`);
    if (loc) locations.push(loc);
  }
  if (!name || !deadline || !projectKey || !locations.length) {
    throw new Error('Нужны: название, дедлайн, проект Jira и хотя бы одна точка.');
  }
  const campaign = await createCampaignFlow({ name, deadline, upliftLow, upliftHigh, requirements, projectKey, locations });
  return { ok: true, campaignId: campaign.id };
});

/* ---------- Дашборд ---------- */

resolver.define('getDashboard', async ({ payload }) => {
  const { campaignId } = payload;
  const campaign = await get(`campaign:${campaignId}`);
  if (!campaign) throw new Error('campaign not found');
  const { canView, canManage } = await projectAccess(campaign.projectKey);
  if (!canView) throw new Error('Недостаточно прав: нет доступа к проекту кампании.');
  const locIds = await get(`assign:byCampaign:${campaignId}`, []);
  const wtBase = await get('settings:webtriggerBase', '');

  const points = [];
  let verified = 0, submitted = 0, rejected = 0, failed = 0;
  const hqClusters = {}; // causeCode -> [locationName]
  for (const locId of locIds) {
    const aKey = assignKey(campaignId, locId);
    const a = await get(aKey);
    const loc = await get(`location:${locId}`);
    if (!a || !loc) continue;
    const exposure = computeExposure(campaign, a);
    if (a.status === 'verified' || a.status === 'reaudit_passed') verified++;
    if (a.status === 'submitted') submitted++;
    if (a.status === 'rejected') rejected++;
    if (a.status === 'reaudit_failed') failed++;
    if (a.causeCode && isHQCause(a.causeCode) && a.status !== 'verified') {
      (hqClusters[a.causeCode] = hqClusters[a.causeCode] || []).push(loc.name);
    }
    let proofUrl = '';
    const tok = await get(`tokenByAssign:${aKey}`);
    if (canManage && tok && wtBase) proofUrl = `${wtBase}?token=${tok}`;
    const reauditOpenDay = await get(`reauditOpen:${aKey}`);
    points.push({
      aKey, location: loc.name, region: loc.region, status: a.status,
      causeCode: a.causeCode, causeLabel: a.causeCode ? CAUSE_CODES[a.causeCode]?.label : null,
      causeHQ: a.causeCode ? isHQCause(a.causeCode) : null,
      exposure, issueKey: a.issueKey, proofUrl, reauditOpenDay,
    });
  }

  const total = points.length || 1;
  const queue = points
    .filter((p) => !['verified', 'reaudit_passed'].includes(p.status))
    .sort((x, y) => y.exposure.high - x.exposure.high);

  // Trust decay — честно: только факты выборки, без экстраполяции.
  let raPassed = 0, raFailed = 0;
  for (let i = 0; i < 14; i++) {
    const day = todayKey(new Date(Date.now() - i * 86400000));
    for (const aKey of await get(`reaudit:due:${day}`, [])) {
      const rec = await get(`reaudit:${aKey}:${day}`);
      if (rec?.outcome === 'passed') raPassed++;
      if (rec?.outcome === 'failed') raFailed++;
    }
  }

  return {
    canManage,
    campaign: { id: campaign.id, name: campaign.name, deadline: campaign.deadline, epicKey: campaign.epicKey, upliftLow: campaign.upliftLow, upliftHigh: campaign.upliftHigh },
    kpi: {
      total: points.length, verified, submitted, rejected, reauditFailed: failed,
      ver: Math.round((verified / total) * 100),
      systemicHqCauses: Object.keys(hqClusters).length,
    },
    hqClusters: Object.entries(hqClusters).map(([code, locs]) => ({ cause: CAUSE_CODES[code]?.label, count: locs.length, locations: locs })),
    queue,
    points,
    trust: {
      sample: raPassed + raFailed, passed: raPassed, failed: raFailed,
      note: 'Выборочный повторный аудит. Показаны только фактические результаты выборки — вывод на всю сеть не распространяется.',
    },
    exposureDisclaimer: 'Estimated exposure — not actual loss. Расчёт: дни просрочки × ожидаемый эффект/день (вводится при создании кампании).',
  };
});

/* ---------- Верификация ---------- */

resolver.define('verifyProof', async ({ payload, context }) => {
  const { aKey, decision, note = '' } = payload; // decision: 'accept' | 'reject'
  if (decision !== 'accept' && decision !== 'reject') throw new Error('unknown decision');
  const assignment = await requireAssignmentAdmin(aKey);
  if (assignment.status !== 'submitted') throw new Error('Нет подтверждения на проверке');
  const accountId = context?.accountId || 'unknown';

  if (decision === 'accept') {
    assignment.status = 'verified';
    assignment.verifiedAt = new Date().toISOString();
    assignment.verifiedBy = accountId;
    await set(aKey, assignment);
    await logEvent(aKey, 'verified', { by: accountId });
    const campaign = await get(`campaign:${assignment.campaignId}`);
    await scheduleReaudit(campaign, assignment, aKey); // 25% уйдут в выборочный ре-аудит
  } else {
    assignment.status = 'rejected';
    assignment.rejectNote = note;
    await set(aKey, assignment);
    await addComment(assignment.issueKey, `Доказательство отклонено проверяющим: ${note || 'без комментария'}. Требуется повторная отправка по той же ссылке.`);
    await logEvent(aKey, 'rejected', { by: accountId, note });
  }
  return { ok: true };
});

/* ---------- Ре-аудит ---------- */

// Ручной запуск ТОГО ЖЕ обработчика, что работает по расписанию (честное демо).
resolver.define('runReauditNow', async () => {
  await requireJiraAdmin(); // обрабатывает все кампании сразу
  const processed = await processDueReaudits();
  return { processed: processed.length, items: processed };
});

resolver.define('closeReauditAction', async ({ payload, context }) => {
  const { aKey, outcome, note } = payload;
  await requireAssignmentAdmin(aKey);
  return closeReaudit(aKey, outcome, note || '', context?.accountId || 'unknown');
});

/* ---------- Демо-данные (помечены «ДЕМО:») ---------- */

resolver.define('seedDemo', async ({ payload }) => {
  await requireJiraAdmin();
  return seedDemoFlow(payload.projectKey);
});
resolver.define('resetDemo', async () => {
  await requireJiraAdmin();
  return resetDemoFlow();
});

export const handler = resolver.getDefinitions();
