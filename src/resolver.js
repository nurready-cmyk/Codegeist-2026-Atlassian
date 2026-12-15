import ResolverModule from '@forge/resolver';
import { webTrigger } from '@forge/api';
import { get, set, logEvent, assignKey } from './store.js';
import {
  createCampaignRecord, addLocationsBatch, isHQCause, isVerified, importLocationsFlow,
  issueToken, revokeToken, setSourceIssue, canSubmitProof, parseContact, LIMITS, BATCH_SIZE,
} from './campaign.js';
import { campaignOverview, inChunks, visibleCampaigns } from './overview.js';
import { scheduleReaudit, processDueReaudits, closeReaudit } from './reaudit.js';
import { addComment, readAttachment, canSeeIssue } from './jira.js';
import { startDemo, finishDemo, resetDemoFlow } from './demo.js';
import { canManageAnyProject, isJiraAdmin, projectAccess, requireJiraAdmin, requireProjectAdmin } from './authz.js';
import { isValidImage } from './validate.js';
import { t } from './i18n.js';
import { settleDoneGuard } from './doneGuard.js';

const CONTACT_PAGE_MS = 15 * 60 * 1000;

// CJS package: under strict ESM the default import is module.exports and the class is in .default.
const Resolver = ResolverModule.default ?? ResolverModule;
const resolver = new Resolver();

async function loadCampaign(campaignId) {
  const campaign = await get(`campaign:${campaignId}`);
  if (!campaign) throw new Error('Campaign not found.');
  return campaign;
}

/** aKey comes from the browser: accept only a real assignment key, then check rights on its project. */
async function loadAssignment(aKey) {
  const assignment = await get(String(aKey));
  if (!assignment?.campaignId || assignKey(assignment.campaignId, assignment.locationId) !== aKey) {
    throw new Error('Assignment not found.');
  }
  const campaign = await loadCampaign(assignment.campaignId);
  return { assignment, campaign };
}

async function loadAssignmentAsAdmin(aKey) {
  const loaded = await loadAssignment(aKey);
  await requireProjectAdmin(loaded.campaign.projectKey);
  return loaded;
}

/* ---------- Lists ---------- */

/**
 * Everything the page needs to open, in one round trip: campaigns, locations and the dashboard
 * of the campaign to show (the one asked for, else the newest).
 */
resolver.define('getBootstrap', async ({ payload } = {}) => {
  const visible = await visibleCampaigns();
  const shown = visible.find((v) => v.campaign.id === payload?.campaignId) || visible.at(-1);
  // The network's locations are shown only to people who may create a campaign (F-01).
  const pickLocations = async () => ((await canManageAnyProject())
    ? inChunks(await get('locations:index', []), (id) => get(`location:${id}`))
    : []);
  const [locations, isAdmin, dashboard] = await Promise.all([
    pickLocations(),
    isJiraAdmin(),
    shown ? buildDashboard(shown.campaign, shown) : null,
  ]);
  return {
    campaigns: visible.map((v) => v.campaign),
    locations: locations.filter(Boolean).map(({ id, name, region, demo }) => ({ id, name, region, demo: Boolean(demo) })), // contacts stay on the server
    isAdmin, batchSize: BATCH_SIZE, dashboard,
  };
});

resolver.define('importLocations', async ({ payload }) => {
  await requireJiraAdmin();
  return importLocationsFlow(payload.csv);
});

/* ---------- Campaigns ---------- */

/** A calendar date that exists, such as 2026-12-01; 2026-02-30 is refused. */
const isRealDate = (v) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v || '')) return false;
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
};
/** Upper bound of the expected effect per day, so totals stay finite numbers. */
const MAX_EFFECT = 1_000_000_000;

resolver.define('createCampaign', async ({ payload }) => {
  const { name, deadline, upliftLow, upliftHigh, currency, lang, requirementsText, projectKey } = payload;
  const sourceIssueKey = String(payload.sourceIssueKey || '').trim().toUpperCase();
  await requireProjectAdmin(projectKey);
  const requirements = String(requirementsText || '').split('\n').map((l) => l.trim()).filter(Boolean).map((label) => ({ label }));
  if (!String(name || '').trim()) throw new Error('Enter the campaign name.');
  if (String(name).trim().length > LIMITS.name) throw new Error(`The campaign name is longer than ${LIMITS.name} characters.`);
  if (requirements.length > LIMITS.requirements) throw new Error(`Use at most ${LIMITS.requirements} requirements.`);
  if (requirements.some((r) => r.label.length > LIMITS.requirement)) throw new Error(`Each requirement must be at most ${LIMITS.requirement} characters.`);
  if (!isRealDate(deadline)) throw new Error('Choose the deadline.');
  if ([upliftLow, upliftHigh].some((v) => v && !(Number(v) >= 0 && Number(v) <= MAX_EFFECT))) {
    throw new Error(`The effect per day must be a number, zero or more, up to ${MAX_EFFECT.toLocaleString('en-US')}.`);
  }
  if (Number(upliftLow) > Number(upliftHigh)) throw new Error('The low estimate is larger than the high estimate.');
  if (sourceIssueKey && !(/^[A-Z][A-Z0-9_]*-\d+$/.test(sourceIssueKey) && (await canSeeIssue(sourceIssueKey)))) {
    throw new Error(`Issue ${sourceIssueKey} was not found or you have no access to it.`);
  }
  const campaign = await createCampaignRecord({ name: name.trim(), deadline, upliftLow, upliftHigh, currency, lang, requirements, projectKey, sourceIssueKey });
  return { campaignId: campaign.id };
});

resolver.define('addCampaignLocations', async ({ payload }) => {
  const campaign = await loadCampaign(payload.campaignId);
  await requireProjectAdmin(campaign.projectKey);
  const ids = (payload.locationIds || []).slice(0, BATCH_SIZE);
  const locations = (await inChunks(ids, (id) => get(`location:${id}`))).filter(Boolean);
  return addLocationsBatch(campaign, locations);
});

/* ---------- Dashboard ---------- */

resolver.define('getDashboard', async ({ payload }) => {
  const campaign = await loadCampaign(payload.campaignId);
  const access = await projectAccess(campaign.projectKey);
  if (!access.canView) throw new Error('Not allowed: you have no access to the campaign project.');
  return buildDashboard(campaign, access);
});

/** The form address comes from Forge itself (a judge's site has no CLI access); '' with linkError if Forge fails. */
async function formBase() {
  try {
    return { base: await webTrigger.getUrl('proof'), linkError: false };
  } catch (e) {
    console.error('web trigger url failed', e);
    return { base: '', linkError: true };
  }
}

async function buildDashboard(campaign, { canManage }) {
  // The two slow reads do not depend on each other.
  const [overview, { base, linkError }] = await Promise.all([
    campaignOverview(campaign),
    canManage ? formBase() : { base: '', linkError: false },
  ]);

  const points = await inChunks(overview.points, async ({ aKey, a, loc, exposure }) => {
    const point = {
      aKey, location: loc.name, region: loc.region, status: a.status, causeCode: a.causeCode,
      causeHQ: a.causeCode ? isHQCause(a.causeCode) : null, exposure, issueKey: a.issueKey,
      waitingForLocation: canSubmitProof(a.status), remindedAt: a.remindedAt || null, verifiedAt: a.verifiedAt || null,
    };
    if (!canManage) return point;
    // A link is the right to submit for the location, and the contact is personal data: admins only.
    const token = await get(`tokenByAssign:${aKey}`);
    const record = token && (await get(`token:${token}`));
    if (record) {
      point.linkState = !record.active ? 'revoked' : new Date(record.expiresAt) < new Date() ? 'expired' : 'active';
      if (base && point.linkState === 'active') {
        point.proofUrl = `${base}?token=${token}`;
        Object.assign(point, parseContact(loc.contact));
      }
    }
    return point;
  });

  return {
    canManage,
    linkError,
    campaign: {
      id: campaign.id, name: campaign.name, deadline: campaign.deadline, epicKey: campaign.epicKey,
      currency: campaign.currency, lang: campaign.lang, demo: campaign.demo, sourceIssueKey: campaign.sourceIssueKey || '',
      hasReference: Boolean(await get(`reference:${campaign.id}`)),
      doneGuard: (await get(`doneGuard:${campaign.id}`)) || null,
    },
    kpi: { ...overview.counts, ver: overview.ver, systemicHqCauses: overview.hqClusters.length },
    hqClusters: await inChunks(overview.hqClusters, async (c) => ({ ...c, taskKey: (await get(`hqtask:${campaign.id}:${c.code}`)) || '' })),
    points,
    queue: points.filter((p) => !isVerified(p.status)).sort((x, y) => y.exposure.high - x.exposure.high),
    trust: overview.spotReaudit,
  };
}

/* ---------- Reference photo ---------- */

// "This is what done looks like": head office's own sample, shown on the location's form and next to each proof.
const REFERENCE_LIMIT = 200_000; // base64 characters; a KVS value holds a little more

resolver.define('setReference', async ({ payload }) => {
  const campaign = await loadCampaign(payload.campaignId);
  await requireProjectAdmin(campaign.projectKey);
  const photo = String(payload.photoBase64 || '');
  if (photo.length > REFERENCE_LIMIT) throw new Error('The picture is too large.');
  if (photo && !isValidImage(Buffer.from(photo, 'base64'))) throw new Error('This file is not a JPEG or PNG picture.');
  await set(`reference:${campaign.id}`, photo);
  return { ok: true };
});

resolver.define('getReference', async ({ payload }) => {
  const campaign = await loadCampaign(payload.campaignId);
  const { canView } = await projectAccess(campaign.projectKey);
  if (!canView) throw new Error('Not allowed: you have no access to the campaign project.');
  const photo = await get(`reference:${campaign.id}`);
  return { photo: photo ? `data:image/${photo.startsWith('iVBOR') ? 'png' : 'jpeg'};base64,${photo}` : '' };
});

/* ---------- Review ---------- */

async function describeDuplicate(match, aKey) {
  if (!match) return null;
  const other = await get(match.aKey);
  if (!other) return null;
  const [location, campaign] = await Promise.all([get(`location:${other.locationId}`), get(`campaign:${other.campaignId}`)]);
  return {
    location: location?.name || other.locationId, campaign: campaign?.name || '', issueKey: other.issueKey,
    at: match.at, exact: match.exact, sameLocation: match.aKey === aKey,
  };
}

/** What the location actually sent: checklist, comment and the photo itself. */
resolver.define('getEvidence', async ({ payload }) => {
  const { assignment, campaign } = await loadAssignment(payload.aKey);
  const { canView } = await projectAccess(campaign.projectKey);
  if (!canView) throw new Error('Not allowed: you have no access to the campaign project.');
  const proof = await get(`proof:${payload.aKey}`);
  if (!proof) return { found: false, issueKey: assignment.issueKey };

  let photo = '';
  let photoError = false;
  const attachmentId = proof.attachmentIds?.[0];
  if (attachmentId) {
    try {
      const bytes = await readAttachment(attachmentId);
      const type = bytes[0] === 0x89 ? 'image/png' : 'image/jpeg';
      photo = `data:${type};base64,${bytes.toString('base64')}`;
    } catch (e) {
      console.error('photo read failed', e);
      photoError = true;
    }
  }
  return {
    duplicateOf: await describeDuplicate(proof.duplicateOf, payload.aKey),
    found: true, issueKey: assignment.issueKey, results: proof.results || [], comment: proof.comment || '',
    causeCode: proof.causeCode || '', submittedAt: proof.submittedAt, photo, photoError,
  };
});

resolver.define('verifyProof', async ({ payload, context }) => {
  const { aKey, decision, note = '' } = payload;
  if (decision !== 'accept' && decision !== 'reject') throw new Error('unknown decision');
  const { assignment, campaign } = await loadAssignmentAsAdmin(aKey);
  if (assignment.status !== 'submitted') throw new Error('There is no proof waiting for review.');
  const accountId = context?.accountId || 'unknown';

  if (decision === 'accept') {
    assignment.status = 'verified';
    assignment.verifiedAt = new Date().toISOString();
    assignment.verifiedBy = accountId;
    await set(aKey, assignment);
    await logEvent(aKey, 'verified', { by: accountId });
    await scheduleReaudit(campaign, assignment, aKey);
    await settleDoneGuard(campaign).catch((e) => console.error('done guard settle failed', e));
  } else {
    const reason = String(note).slice(0, 500);
    assignment.status = 'rejected';
    assignment.rejectNote = reason;
    await set(aKey, assignment);
    const L = campaign.lang;
    await addComment(assignment.issueKey, `${t(L, 'j_rejected')}: ${reason || t(L, 'j_no_comment')}. ${t(L, 'j_resend')}`);
    await logEvent(aKey, 'rejected', { by: accountId, note: reason });
  }
  return { ok: true };
});

/* ---------- Links ---------- */

resolver.define('revokeLink', async ({ payload, context }) => {
  await loadAssignmentAsAdmin(payload.aKey);
  await revokeToken(payload.aKey);
  await logEvent(payload.aKey, 'link_revoked', { by: context?.accountId });
  return { ok: true };
});

resolver.define('reissueLink', async ({ payload, context }) => {
  await loadAssignmentAsAdmin(payload.aKey);
  await revokeToken(payload.aKey);
  await issueToken(payload.aKey);
  await logEvent(payload.aKey, 'link_reissued', { by: context?.accountId });
  return { ok: true };
});

/** Records that HQ reminded the location; the message itself is sent by the person from WhatsApp. */
/**
 * A short-lived page to call, text or email one location. The contact never goes into the URL:
 * the page reads it on the server by a random key that expires in 15 minutes. Admins only.
 */
resolver.define('contactLink', async ({ payload, context }) => {
  const { assignment } = await loadAssignmentAsAdmin(payload.aKey);
  if (payload.remind && canSubmitProof(assignment.status)) {
    assignment.remindedAt = new Date().toISOString();
    await set(payload.aKey, assignment);
    await logEvent(payload.aKey, 'reminded', { by: context?.accountId });
  }
  const key = crypto.randomUUID().replaceAll('-', '');
  await set(`contact:${key}`, {
    aKey: payload.aKey, remind: Boolean(payload.remind), lang: String(payload.lang || ''),
    expiresAt: new Date(Date.now() + CONTACT_PAGE_MS).toISOString(),
  });
  return { url: `${await webTrigger.getUrl('proof')}?contact=${key}` };
});

resolver.define('markReminded', async ({ payload, context }) => {
  const { assignment } = await loadAssignmentAsAdmin(payload.aKey);
  if (!canSubmitProof(assignment.status)) throw new Error('Nothing is expected from this location.');
  assignment.remindedAt = new Date().toISOString();
  await set(payload.aKey, assignment);
  await logEvent(payload.aKey, 'reminded', { by: context?.accountId });
  return { ok: true };
});

/* ---------- Issue panel ---------- */

// The issue comes from Forge's context, not from the browser payload.
const currentIssue = (context) => {
  const key = context?.extension?.issue?.key;
  if (!key) throw new Error('Open this from a Jira issue.');
  return key;
};

resolver.define('getRollout', async ({ context }) => {
  const issueKey = currentIssue(context);
  const linked = [];
  const attachable = [];
  for (const { campaign, canManage } of await visibleCampaigns()) {
    if (campaign.sourceIssueKey === issueKey || campaign.epicKey === issueKey) {
      const o = await campaignOverview(campaign);
      linked.push({
        id: campaign.id, name: campaign.name, deadline: campaign.deadline, ver: o.ver, counts: o.counts,
        hqClusters: o.hqClusters, doneGuard: (await get(`doneGuard:${campaign.id}`)) || null, canDetach: canManage && campaign.sourceIssueKey === issueKey,
      });
    } else if (canManage && !campaign.sourceIssueKey) {
      attachable.push({ id: campaign.id, name: campaign.name });
    }
  }
  return { issueKey, linked, attachable };
});

resolver.define('attachRollout', async ({ payload, context }) => {
  const issueKey = currentIssue(context);
  const campaign = await loadCampaign(payload.campaignId);
  await requireProjectAdmin(campaign.projectKey);
  if (campaign.sourceIssueKey) throw new Error('This campaign is already attached to an issue.');
  await setSourceIssue(campaign, issueKey);
  return { ok: true };
});

resolver.define('detachRollout', async ({ payload, context }) => {
  const issueKey = currentIssue(context);
  const campaign = await loadCampaign(payload.campaignId);
  await requireProjectAdmin(campaign.projectKey);
  if (campaign.sourceIssueKey !== issueKey) throw new Error('This campaign is not attached to this issue.');
  await setSourceIssue(campaign, '');
  return { ok: true };
});

/* ---------- Re-audit ---------- */

// Runs the SAME handler as the daily trigger.
resolver.define('runReauditNow', async () => {
  await requireJiraAdmin();
  const processed = await processDueReaudits();
  return { processed: processed.length };
});

resolver.define('closeReauditAction', async ({ payload, context }) => {
  const { aKey, outcome, note } = payload;
  await loadAssignmentAsAdmin(aKey);
  return closeReaudit(aKey, outcome, String(note || '').slice(0, 500), context?.accountId || 'unknown');
});

/* ---------- Demo ---------- */

resolver.define('startDemo', async ({ payload }) => {
  await requireJiraAdmin();
  return startDemo(payload.projectKey, payload.lang);
});
resolver.define('finishDemo', async ({ payload }) => {
  await requireJiraAdmin();
  return finishDemo(payload.campaignId);
});
resolver.define('resetDemo', async () => {
  await requireJiraAdmin();
  return resetDemoFlow();
});

export const handler = resolver.getDefinitions();
