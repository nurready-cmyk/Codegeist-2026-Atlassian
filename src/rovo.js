import { campaignOverview, visibleCampaigns, inChunks } from './overview.js';
import { get } from './store.js';
import { causeLabel, pickLang } from './i18n.js';
import { isVerified } from './campaign.js';

/**
 * Read-only actions of the Rovo agent. Same permissions as the dashboard.
 * Proof links, contacts and tokens are never selected here, so they cannot leak through the model.
 */
const campaignsOfUser = async () => (await visibleCampaigns()).map((v) => v.campaign);

async function summarize(campaign, topN = 0) {
  const o = await campaignOverview(campaign);
  const queue = o.points
    .filter(({ a }) => !isVerified(a.status))
    .sort((x, y) => y.exposure.high - x.exposure.high)
    .slice(0, topN)
    .map(({ a, loc, exposure }) => ({
      location: loc.name, status: a.status, cause: causeLabel(pickLang(campaign.lang), a.causeCode), issueKey: a.issueKey,
      exposureDays: exposure.days, exposureLow: exposure.low, exposureHigh: exposure.high,
    }));
  const clusters = (await inChunks(o.hqClusters, async (c) => ({
    cause: causeLabel(pickLang(campaign.lang), c.code), affectedLocations: c.count, locations: c.locations,
    hqTaskKey: (await get(`hqtask:${campaign.id}:${c.code}`)) || null,
  }))).sort((x, y) => y.affectedLocations - x.affectedLocations);
  const names = (status) => o.points.filter(({ a }) => a.status === status).map(({ loc }) => loc.name).slice(0, 20);
  const waitingForReview = names('submitted');
  const silentLocations = names('assigned');
  return {
    campaignId: campaign.id, name: campaign.name, deadline: campaign.deadline, epicKey: campaign.epicKey, shippedIssueKey: campaign.sourceIssueKey || null,
    currency: campaign.currency, verifiedExecutionRate: o.ver, counts: o.counts,
    nextStep: nextStep(clusters, waitingForReview, silentLocations, o.counts),
    systemicHqFailures: clusters,
    waitingForReview,
    silentLocations,
    spotReaudit: { ...o.spotReaudit, note: 'Actual results of a random sample from the last 14 days. Do not extrapolate to the whole network.' },
    exposureNote: 'Estimated exposure, not actual loss: days overdue × expected effect per day.',
    ...(topN ? { fixFirstQueue: queue } : {}),
  };
}

/** The same first action the dashboard shows on top, so the agent and the page agree. */
function nextStep(clusters, review, silent, counts) {
  const top = clusters[0];
  if (top) return `Unblock "${top.cause}" (${top.affectedLocations} location(s))${top.hqTaskKey ? ` via HQ task ${top.hqTaskKey}` : ''}.`;
  if (review.length) return `Review ${review.length} proof(s) in Apps → Wavefront.`;
  if (silent.length) return `Remind ${silent.length} location(s) that have not sent proof.`;
  if (counts.reauditOpen) return `Close ${counts.reauditOpen} open re-audit(s).`;
  return 'Nothing to do: every location is verified.';
}

export async function listCampaigns() {
  const campaigns = await campaignsOfUser();
  if (!campaigns.length) return { campaigns: [], note: 'No campaigns are visible to this user. Create one in Apps → Wavefront.' };
  const out = [];
  for (const c of campaigns) out.push(await summarize(c));
  return { campaigns: out };
}

export async function campaignDetail(payload = {}) {
  const wanted = String(payload.campaignId || '').trim();
  const campaigns = await campaignsOfUser();
  const campaign = wanted
    ? campaigns.find((c) => c.id === wanted || [c.sourceIssueKey, c.epicKey].includes(wanted.toUpperCase()) || c.name.toLowerCase().includes(wanted.toLowerCase()))
    : campaigns.at(-1);
  if (!campaign) {
    return {
      error: wanted ? `Campaign "${wanted}" was not found or you have no access.` : 'No visible campaigns.',
      availableCampaigns: campaigns.map((c) => ({ id: c.id, name: c.name })),
    };
  }
  return summarize(campaign, 10);
}
