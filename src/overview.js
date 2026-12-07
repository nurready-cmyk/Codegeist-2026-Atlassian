import { get, assignKey, todayKey } from './store.js';
import { computeExposure, isHQCause, isVerified } from './campaign.js';
import { projectAccess } from './authz.js';

/** One read model for the dashboard and the Rovo agent, so they can never disagree. */
const CHUNK = 20;

export async function inChunks(items, fn) {
  const out = [];
  for (let i = 0; i < items.length; i += CHUNK) out.push(...(await Promise.all(items.slice(i, i + CHUNK).map(fn))));
  return out;
}

export async function campaignOverview(campaign) {
  const locIds = await get(`assign:byCampaign:${campaign.id}`, []);
  const rows = await inChunks(locIds, async (locId) => {
    const aKey = assignKey(campaign.id, locId);
    const [a, loc] = await Promise.all([get(aKey), get(`location:${locId}`)]);
    if (!a || !loc) return null;
    return { aKey, a, loc, exposure: computeExposure(campaign, a) };
  });
  const points = rows.filter(Boolean);

  const counts = { total: points.length, verified: 0, submitted: 0, rejected: 0, silent: 0, reauditOpen: 0, reauditFailed: 0 };
  const hq = {};
  for (const { a, loc } of points) {
    if (isVerified(a.status)) counts.verified++;
    else if (a.status === 'submitted') counts.submitted++;
    else if (a.status === 'rejected') counts.rejected++;
    else if (a.status === 'assigned') counts.silent++;
    else if (a.status === 'reaudit_pending') counts.reauditOpen++;
    else if (a.status === 'reaudit_failed') counts.reauditFailed++;
    if (a.causeCode && isHQCause(a.causeCode) && !isVerified(a.status)) (hq[a.causeCode] ||= []).push(loc.name);
  }

  // Re-audit results of THIS campaign only; sample facts, never extrapolated.
  let passed = 0, failed = 0;
  const prefix = `assign:${campaign.id}:`;
  for (let i = 0; i < 14; i++) {
    const day = todayKey(new Date(Date.now() - i * 86400000));
    for (const aKey of await get(`reaudit:due:${day}`, [])) {
      if (!aKey.startsWith(prefix)) continue;
      const rec = await get(`reaudit:${aKey}:${day}`);
      if (rec?.outcome === 'passed') passed++;
      if (rec?.outcome === 'failed') failed++;
    }
  }

  return {
    points,
    counts,
    ver: counts.total ? Math.round((counts.verified / counts.total) * 100) : 0,
    hqClusters: Object.entries(hq).map(([code, locations]) => ({ code, count: locations.length, locations })),
    spotReaudit: { sample: passed + failed, passed, failed },
  };
}

/** Campaigns the current user may see, with what they may do in each. */
export async function visibleCampaigns() {
  const byProject = new Map();
  const out = [];
  for (const id of await get('campaigns:index', [])) {
    const campaign = await get(`campaign:${id}`);
    if (!campaign) continue;
    if (!byProject.has(campaign.projectKey)) byProject.set(campaign.projectKey, await projectAccess(campaign.projectKey));
    const access = byProject.get(campaign.projectKey);
    if (access.canView) out.push({ campaign, ...access });
  }
  return out;
}
