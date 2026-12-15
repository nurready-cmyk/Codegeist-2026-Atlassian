import { get, set, del } from './store.js';
import { campaignOverview } from './overview.js';
import { addComment, changeLabel, statusCategory } from './jira.js';
import { t } from './i18n.js';

/**
 * "Done" guard. When the Jira issue that shipped a change is moved to Done while locations have
 * not proven it yet, Wavefront says so on the issue (comment + label) and on the dashboard.
 * It never blocks or reopens the issue: Jira stays the owner of its workflow.
 * When the last location is verified, the label goes away and the issue gets a closing note.
 */
export const NOT_DELIVERED = 'wavefront-not-delivered';
const fill = (s, v) => s.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? ''));

async function campaignsShippedBy(issueKey) {
  const out = [];
  for (const id of await get('campaigns:index', [])) {
    const c = await get(`campaign:${id}`);
    if (c?.sourceIssueKey === issueKey) out.push(c);
  }
  return out;
}

export async function onIssueUpdated(event) {
  const issueKey = event?.issue?.key;
  const statusChanged = (event?.changelog?.items || []).some((i) => i.field === 'status');
  if (!issueKey || !statusChanged) return;
  const campaigns = await campaignsShippedBy(issueKey);
  if (!campaigns.length) return;
  const category = event.issue.fields?.status?.statusCategory?.key || (await statusCategory(issueKey));
  for (const campaign of campaigns) {
    try {
      if (category === 'done') await markDone(campaign, issueKey);
      else await clearGuard(campaign, issueKey);
    } catch (e) {
      console.error('done guard failed', campaign.id, e);
    }
  }
}

async function markDone(campaign, issueKey) {
  const o = await campaignOverview(campaign);
  const { verified, total } = o.counts;
  if (!total || verified >= total) return;
  // Done → another Done status: the issue already carries the note, so it is not repeated.
  if ((await get(`doneGuard:${campaign.id}`))?.issueKey === issueKey) return;
  const L = campaign.lang;
  await set(`doneGuard:${campaign.id}`, { issueKey, at: new Date().toISOString(), verified, total });
  await changeLabel(issueKey, NOT_DELIVERED, true);
  await addComment(issueKey, fill(t(L, 'j_done_guard'), { v: verified, n: total, p: o.ver, c: campaign.name }));
}

async function clearGuard(campaign, issueKey) {
  if (!(await get(`doneGuard:${campaign.id}`))) return;
  await del(`doneGuard:${campaign.id}`);
  await changeLabel(issueKey, NOT_DELIVERED, false);
}

/** Called after a proof is accepted: closes the guard once every location is verified. */
export async function settleDoneGuard(campaign) {
  const guard = await get(`doneGuard:${campaign.id}`);
  if (!guard) return;
  const o = await campaignOverview(campaign);
  if (o.counts.verified < o.counts.total) return;
  await del(`doneGuard:${campaign.id}`);
  await changeLabel(guard.issueKey, NOT_DELIVERED, false);
  await addComment(guard.issueKey, fill(t(campaign.lang, 'j_delivered'), { n: o.counts.total, c: campaign.name }));
}
