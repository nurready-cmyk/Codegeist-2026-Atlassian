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

/** Rounded share of verified locations; it never reads 100% while one is still missing. */
export function verifiedShare(verified, total) {
  if (!total) return 0;
  const p = Math.round((verified / total) * 100);
  return verified < total ? Math.min(p, 99) : p;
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
  // All 14 days are read at once: one after another they added up to about a second.
  let passed = 0, failed = 0;
  const prefix = `assign:${campaign.id}:`;
  const days = Array.from({ length: 14 }, (_, i) => todayKey(new Date(Date.now() - i * 86400000)));
  const due = await Promise.all(days.map((day) => get(`reaudit:due:${day}`, [])));
  const records = await inChunks(days.flatMap((day, i) => due[i].filter((aKey) => aKey.startsWith(prefix)).map((aKey) => `reaudit:${aKey}:${day}`)), (key) => get(key));
  for (const rec of records) {
    if (rec?.outcome === 'passed') passed++;
    if (rec?.outcome === 'failed') failed++;
  }

  return {
    points,
    counts,
    ver: verifiedShare(counts.verified, counts.total),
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
