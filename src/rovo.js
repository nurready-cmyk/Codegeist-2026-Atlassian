import { get } from './store.js';
import { campaignOverview } from './overview.js';
import { projectAccess } from './authz.js';
import { causeLabel } from './i18n.js';
import { isVerified } from './campaign.js';

/**
 * Read-only actions of the Rovo agent. Same permissions as the dashboard.
 * Proof links, contacts and tokens are never selected here, so they cannot leak through the model.
 */
async function visibleCampaigns() {
  const out = [];
  for (const id of await get('campaigns:index', [])) {
    const c = await get(`campaign:${id}`);
    if (c && (await projectAccess(c.projectKey)).canView) out.push(c);
  }
  return out;
}

async function summarize(campaign, topN = 0) {
  const o = await campaignOverview(campaign);
  const queue = o.points
    .filter(({ a }) => !isVerified(a.status))
    .sort((x, y) => y.exposure.high - x.exposure.high)
    .slice(0, topN)
    .map(({ a, loc, exposure }) => ({
      location: loc.name, status: a.status, cause: causeLabel('en', a.causeCode), issueKey: a.issueKey,
      exposureDays: exposure.days, exposureLow: exposure.low, exposureHigh: exposure.high,
    }));
  return {
    campaignId: campaign.id, name: campaign.name, deadline: campaign.deadline, epicKey: campaign.epicKey,
    currency: campaign.currency, verifiedExecutionRate: o.ver, counts: o.counts,
    systemicHqFailures: o.hqClusters.map((c) => ({ cause: causeLabel('en', c.code), affectedLocations: c.count, locations: c.locations })),
    spotReaudit: { ...o.spotReaudit, note: 'Actual results of a random sample from the last 14 days. Do not extrapolate to the whole network.' },
    exposureNote: 'Estimated exposure, not actual loss: days overdue × expected effect per day.',
    ...(topN ? { fixFirstQueue: queue } : {}),
  };
}

export async function listCampaigns() {
  const campaigns = await visibleCampaigns();
  if (!campaigns.length) return { campaigns: [], note: 'No campaigns are visible to this user. Create one in Apps → Wavefront.' };
  const out = [];
  for (const c of campaigns) out.push(await summarize(c));
  return { campaigns: out };
}

export async function campaignDetail(payload = {}) {
  const wanted = String(payload.campaignId || '').trim();
  const campaigns = await visibleCampaigns();
  const campaign = wanted
    ? campaigns.find((c) => c.id === wanted || c.name.toLowerCase().includes(wanted.toLowerCase()))
    : campaigns.at(-1);
  if (!campaign) {
    return {
      error: wanted ? `Campaign "${wanted}" was not found or you have no access.` : 'No visible campaigns.',
      availableCampaigns: campaigns.map((c) => ({ id: c.id, name: c.name })),
    };
  }
  return summarize(campaign, 10);
}
