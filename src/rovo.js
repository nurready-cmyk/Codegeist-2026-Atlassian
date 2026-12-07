import { get, assignKey, todayKey } from './store.js';
import { computeExposure, isHQCause, CAUSE_CODES } from './campaign.js';
import { projectAccess } from './authz.js';

/**
 * Действия Rovo-агента «Wavefront Analyst». Только чтение (actionVerb: GET).
 * Права — те же, что на дашборде: доступ к проекту кампании (asUser, fail closed).
 *
 * В ответ агенту НИКОГДА не включаем: proof-ссылки точек, контакты точек,
 * токены — они доступны только администраторам в дашборде. Поля здесь не выбираются
 * вообще (а не вырезаются после), чтобы исключить утечку через LLM.
 */

async function collectCampaign(campaign, topN = 0) {
  const { canView } = await projectAccess(campaign.projectKey);
  if (!canView) {
    const err = new Error(`Нет доступа к проекту ${campaign.projectKey}`);
    err.code = 'ACCESS';
    throw err;
  }

  const locIds = await get(`assign:byCampaign:${campaign.id}`, []);
  let verified = 0, submitted = 0, rejected = 0, reauditFailed = 0, silent = 0, pending = 0;
  const hqClusters = {}; // causeCode -> [locationName]
  const queue = [];
  const byStatus = {}; // status -> count

  for (const locId of locIds) {
    const a = await get(assignKey(campaign.id, locId));
    const loc = await get(`location:${locId}`);
    if (!a || !loc) continue;
    byStatus[a.status] = (byStatus[a.status] || 0) + 1;
    if (a.status === 'verified' || a.status === 'reaudit_passed') verified++;
    else if (a.status === 'submitted') submitted++;
    else if (a.status === 'rejected') rejected++;
    else if (a.status === 'reaudit_failed') reauditFailed++;
    else if (a.status === 'assigned') silent++;
    else pending++;
    if (a.causeCode && isHQCause(a.causeCode) && a.status !== 'verified' && a.status !== 'reaudit_passed') {
      (hqClusters[a.causeCode] = hqClusters[a.causeCode] || []).push(loc.name);
    }
    const exposure = computeExposure(campaign, a);
    if (!['verified', 'reaudit_passed'].includes(a.status)) {
      queue.push({ location: loc.name, status: a.status, cause: a.causeCode ? CAUSE_CODES[a.causeCode]?.label : null, exposureDays: exposure.days, exposureLow: exposure.low, exposureHigh: exposure.high, issueKey: a.issueKey });
    }
  }
  queue.sort((x, y) => y.exposureHigh - x.exposureHigh);

  // Фактические результаты выборочного ре-аудита за 14 дней — без экстраполяции.
  let raPassed = 0, raFailed = 0;
  for (let i = 0; i < 14; i++) {
    const day = todayKey(new Date(Date.now() - i * 86400000));
    for (const aKey of await get(`reaudit:due:${day}`, [])) {
      const rec = await get(`reaudit:${aKey}:${day}`);
      if (rec?.outcome === 'passed') raPassed++;
      if (rec?.outcome === 'failed') raFailed++;
    }
  }

  const total = locIds.length;
  return {
    campaignId: campaign.id,
    name: campaign.name,
    deadline: campaign.deadline,
    epicKey: campaign.epicKey,
    locationsTotal: total,
    verifiedExecutionRate: total ? Math.round((verified / total) * 100) : null,
    counts: { verified, submitted, rejected, reauditFailed, silent, reauditInProgress: pending },
    systemicHqFailures: Object.entries(hqClusters).map(([code, locs]) => ({
      cause: CAUSE_CODES[code]?.label, affectedLocations: locs.length, locations: locs,
    })),
    spotReaudit: {
      sampleSize: raPassed + raFailed, passed: raPassed, failed: raFailed,
      note: 'Фактические результаты случайной выборки за 14 дней. На всю сеть не экстраполируется.',
    },
    exposureNote: 'Estimated exposure — not actual loss: дни просрочки × ожидаемый эффект/день (вводится при создании кампании).',
    ...(topN ? { fixFirstQueue: queue.slice(0, topN) } : {}),
  };
}

async function visibleCampaigns() {
  const ids = await get('campaigns:index', []);
  const out = [];
  for (const id of ids) {
    const c = await get(`campaign:${id}`);
    if (!c) continue;
    const { canView } = await projectAccess(c.projectKey);
    if (canView) out.push(c);
  }
  return out;
}

/** Rovo action: список кампаний с KPI. Без входов. */
export async function listCampaigns() {
  const campaigns = await visibleCampaigns();
  if (!campaigns.length) {
    return { campaigns: [], note: 'Нет кампаний, видимых текущему пользователю. Кампания создаётся на дашборде Wavefront (раздел «Настройка»).' };
  }
  const summaries = [];
  for (const c of campaigns) summaries.push(await collectCampaign(c));
  return { campaigns: summaries };
}

/** Rovo action: детали кампании + очередь «что чинить первым». Вход: campaignId (необяз.). */
export async function campaignDetail(payload = {}) {
  const wanted = String(payload.campaignId || '').trim();
  const campaigns = await visibleCampaigns();
  const campaign = wanted
    ? campaigns.find((c) => c.id === wanted || c.name.toLowerCase().includes(wanted.toLowerCase()))
    : campaigns[campaigns.length - 1];
  if (!campaign) {
    return { error: wanted ? `Кампания «${wanted}» не найдена или нет доступа.` : 'Нет видимых кампаний.', availableCampaigns: campaigns.map((c) => ({ id: c.id, name: c.name })) };
  }
  return collectCampaign(campaign, 10);
}
