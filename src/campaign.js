import { get, set, pushIndex, logEvent, assignKey, daysBetween } from './store.js';
import { createEpic, createIssue, linkIssues, addComment } from './jira.js';
import { t, causeLabel, pickLang, CURRENCIES } from './i18n.js';

/**
 * hq: true  → the blocker is on the head office side → ONE grouped HQ task per cause per campaign.
 * hq: false → the blocker is at the location → a reminder comment on the location task.
 */
export const CAUSE_CODES = {
  pos_not_updated: { hq: true },
  no_materials: { hq: true },
  staff_not_trained: { hq: true },
  price_not_loaded: { hq: true },
  store_overload: { hq: false },
  store_forgot: { hq: false },
  other: { hq: false },
};

export const isHQCause = (code) => Boolean(CAUSE_CODES[code]?.hq);
export const isVerified = (status) => status === 'verified' || status === 'reaudit_passed';

/** Statuses from which a location may (re)submit proof. */
export const canSubmitProof = (status) => ['assigned', 'rejected', 'reaudit_failed'].includes(status);

/** Locations added per call: each one costs two Jira requests and a resolver call must finish quickly. */
export const BATCH_SIZE = 10;
const LINK_DAYS = 30;

/** Estimated exposure = days overdue × expected effect per day. An estimate, never an actual loss. */
export function computeExposure(campaign, assignment, now = new Date()) {
  if (isVerified(assignment.status)) return { days: 0, low: 0, high: 0 };
  const days = daysBetween(campaign.deadline, now);
  return { days, low: days * (campaign.upliftLow || 0), high: days * (campaign.upliftHigh || 0) };
}

/** Creates the epic and the campaign record. Locations are added afterwards in batches. */
export async function createCampaignRecord({ name, deadline, upliftLow, upliftHigh, currency, lang, requirements, projectKey, sourceIssueKey = '', demo = false }) {
  const L = pickLang(lang);
  const cur = CURRENCIES.includes(currency) ? currency : 'USD';
  const low = Number(upliftLow) || 0;
  const high = Number(upliftHigh) || 0;
  const epicKey = await createEpic(
    projectKey,
    `[Wavefront] ${name}`,
    `${t(L, 'j_campaign')}\n${t(L, 'j_deadline')}: ${deadline}\n${t(L, 'j_effect')}: ${low}–${high} ${cur}\n${t(L, 'j_reqs')}:\n${requirements.map((r, i) => `${i + 1}. ${r.label}`).join('\n')}`
  );
  const campaign = {
    id: `c${Date.now()}${crypto.randomUUID().slice(0, 4)}`, epicKey, name, deadline, upliftLow: low, upliftHigh: high, currency: cur, lang: L,
    requirements, projectKey, demo, createdAt: new Date().toISOString(),
  };
  await set(`campaign:${campaign.id}`, campaign);
  await pushIndex('campaigns:index', campaign.id);
  if (sourceIssueKey) await setSourceIssue(campaign, sourceIssueKey);
  return campaign;
}

/** The Jira issue that shipped the change (a release task, a POS update). Its panel shows how far it got. */
export async function setSourceIssue(campaign, issueKey) {
  campaign.sourceIssueKey = issueKey || '';
  await set(`campaign:${campaign.id}`, campaign);
  if (issueKey) await linkIssues(campaign.epicKey, issueKey, 'Relates').catch((e) => console.error('source link failed', e));
}

export async function issueToken(aKey) {
  const token = crypto.randomUUID().replaceAll('-', '') + crypto.randomUUID().slice(0, 8);
  await set(`token:${token}`, { assignmentKey: aKey, active: true, expiresAt: new Date(Date.now() + LINK_DAYS * 86400000).toISOString() });
  await set(`tokenByAssign:${aKey}`, token);
  return token;
}

export async function revokeToken(aKey) {
  const token = await get(`tokenByAssign:${aKey}`);
  const record = token && (await get(`token:${token}`));
  if (record) await set(`token:${token}`, { ...record, active: false });
}

/**
 * Adds a batch of locations. Safe to repeat: locations that already have an assignment are skipped,
 * and the ones that failed can simply be sent again.
 */
export async function addLocationsBatch(campaign, locations) {
  const fresh = [];
  for (const loc of locations) {
    if (!(await get(assignKey(campaign.id, loc.id)))) fresh.push(loc);
  }
  const L = campaign.lang;
  const results = await Promise.allSettled(fresh.map(async (loc) => {
    const issueKey = await createIssue(
      campaign.projectKey,
      `[${campaign.name}] ${loc.name}`,
      `${t(L, 'j_location')}: ${loc.name} (${loc.region || '—'})\n${t(L, 'j_do_by')}: ${campaign.deadline}\n${t(L, 'j_proof_via')}`,
      ['wavefront', `campaign-${campaign.id}`]
    );
    // The task exists now, so record it even if linking fails.
    await linkIssues(issueKey, campaign.epicKey, 'Relates').catch((e) => console.error('link failed', e));
    return { loc, issueKey };
  }));

  const created = results.filter((r) => r.status === 'fulfilled').map((r) => r.value);
  for (const { loc, issueKey } of created) {
    const aKey = assignKey(campaign.id, loc.id);
    await set(aKey, {
      campaignId: campaign.id, locationId: loc.id, issueKey, status: 'assigned', causeCode: null,
      submittedAt: null, verifiedAt: null, verifiedBy: null, rejectNote: null,
    });
    await pushIndex(`assign:byCampaign:${campaign.id}`, loc.id);
    await issueToken(aKey);
    await logEvent(aKey, 'assigned', { issueKey });
  }
  const failed = results.filter((r) => r.status === 'rejected');
  failed.forEach((f) => console.error('location failed', f.reason));
  return { added: created.length, failed: failed.length, error: failed[0]?.reason?.message || '' };
}

/** Whole campaign in one go (tests and small seeds). The dashboard uses the two steps separately. */
export async function createCampaignFlow({ locations, ...input }) {
  const campaign = await createCampaignRecord(input);
  for (let i = 0; i < locations.length; i += BATCH_SIZE) {
    const r = await addLocationsBatch(campaign, locations.slice(i, i + BATCH_SIZE));
    if (r.failed) throw new Error(r.error);
  }
  return campaign;
}

/** Routes a failure reason to whoever can fix it. */
export async function routeCause(campaign, assignment, proof) {
  const code = proof.causeCode || 'other';
  const L = campaign.lang;
  const aKey = assignKey(assignment.campaignId, assignment.locationId);
  const location = await get(`location:${assignment.locationId}`);
  const detail = proof.comment ? ` — ${proof.comment}` : '';

  if (isHQCause(code)) {
    const hqKey = `hqtask:${assignment.campaignId}:${code}`;
    let taskKey = await get(hqKey);
    const line = `${t(L, 'j_location')} ${location?.name || assignment.locationId}: ${causeLabel(L, code)}${detail}`;
    if (!taskKey) {
      taskKey = await createIssue(
        campaign.projectKey,
        `[${t(L, 'j_hq_title')}] ${causeLabel(L, code)} — ${t(L, 'j_campaign_word')} "${campaign.name}"`,
        `${t(L, 'j_hq_body')}\n\n${line}`,
        ['wavefront-hq', `campaign-${assignment.campaignId}`]
      );
      await set(hqKey, taskKey);
      await logEvent(aKey, 'hq_task_created', { taskKey, causeCode: code });
    } else {
      await addComment(taskKey, line);
      await logEvent(aKey, 'hq_task_appended', { taskKey, causeCode: code });
    }
    await linkIssues(assignment.issueKey, taskKey, 'Relates');
    return { routed: 'hq', issueKey: taskKey };
  }

  await addComment(assignment.issueKey, `${t(L, 'j_reminder')} "${causeLabel(L, code)}"${detail}. ${t(L, 'j_action')}`);
  await logEvent(aKey, 'store_reminded', { causeCode: code });
  return { routed: 'store', issueKey: assignment.issueKey };
}

/**
 * A location contact may hold a phone number, an email, or both ("+1 202 555 0101, store@example.com").
 * Phone: 10-15 digits, kept as digits for wa.me, sms: and tel: links. Anything else is ignored.
 */
export function parseContact(contact) {
  const text = String(contact || '');
  const email = (text.match(/[^\s,;<>"']+@[^\s,;<>"']+\.[a-z]{2,}/i) || [''])[0];
  const digits = text.replace(email, '').replace(/\D/g, '');
  return { phone: digits.length >= 10 && digits.length <= 15 ? digits : '', email };
}

/** Limits on what an administrator types: enough for real use, small enough for one storage record. */
export const LIMITS = { name: 120, requirements: 20, requirement: 200, importLines: 500, location: 100, region: 60, contact: 120 };

/** CSV import: name;region;contact, one location per line. */
export async function importLocationsFlow(csv) {
  const lines = String(csv || '').split('\n').map((l) => l.trim()).filter(Boolean);
  if (lines.length > LIMITS.importLines) throw new Error(`Import at most ${LIMITS.importLines} locations at a time.`);
  let created = 0, skipped = 0;
  const items = [];
  for (const line of lines) {
    const [name, region = '', contact = ''] = line.split(/[;\t]/).map((s) => s.trim());
    if (!name) continue;
    if (name.length > LIMITS.location || region.length > LIMITS.region || contact.length > LIMITS.contact) {
      throw new Error(`Line "${name.slice(0, 40)}" is too long: name up to ${LIMITS.location}, region ${LIMITS.region}, contact ${LIMITS.contact} characters.`);
    }
    const base = `loc_${name.toLowerCase().replace(/[^a-z0-9а-яё]+/gi, '_')}`;
    let id = base;
    const existing = await get(`location:${id}`);
    if (existing) {
      if (existing.name === name) { skipped++; continue; }
      id = `${base}_${Date.now().toString(36)}`;
    }
    const loc = { id, name, region, contact };
    await set(`location:${id}`, loc);
    await pushIndex('locations:index', id);
    items.push(loc);
    created++;
  }
  return { created, skipped, items };
}
