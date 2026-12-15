import { get, set, del, logEvent } from './store.js';
import { attachPhoto } from './jira.js';
import { routeCause, canSubmitProof, CAUSE_CODES, parseContact } from './campaign.js';
import { renderProofPage } from './proofPage.js';
import { renderContactPage } from './contactPage.js';
import { webTrigger } from '@forge/api';
import { isValidImage, rateLimit } from './validate.js';
import { matchPhoto } from './photoMatch.js';
import { t, pickLang, LANGS } from './i18n.js';

/**
 * The only public surface: GET serves the location's form, POST accepts the proof. No account needed.
 * Protection: random token per location × campaign, expiry, revocation, rate limit.
 */
/**
 * Headers for the public pages: no outside scripts or frames, no caching of a page that holds
 * a link token, and the address (with its token) is never sent on to other sites.
 */
export const SECURITY_HEADERS = {
  'Content-Security-Policy': ["default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; connect-src 'self'; form-action 'none'; frame-ancestors 'none'; base-uri 'none'"],
  'X-Content-Type-Options': ['nosniff'],
  'Referrer-Policy': ['no-referrer'],
  'Cache-Control': ['no-store'],
  'X-Robots-Tag': ['noindex'],
};
const json = (statusCode, obj) => ({
  statusCode,
  headers: { 'Content-Type': ['application/json; charset=utf-8'], ...SECURITY_HEADERS },
  body: JSON.stringify(obj),
});
const html = (statusCode, body) => ({
  statusCode,
  headers: { 'Content-Type': ['text/html; charset=utf-8'], ...SECURITY_HEADERS },
  body,
});
/** Links carry 40 hex characters (see issueToken); anything else is refused before it touches storage. */
const TOKEN_FORMAT = /^[a-f0-9]{40}$/;
const SUBMISSION_FORMAT = /^[A-Za-z0-9_-]{1,64}$/;
const VIEWS_PER_WINDOW = 60; // per link, 10 minutes
const POSTS_PER_WINDOW = 10;

async function loadContext(token) {
  const tok = await get(`token:${token}`);
  if (!tok || !tok.active) return { error: 'e_link' };
  if (new Date(tok.expiresAt) < new Date()) return { error: 'e_expired' };
  const assignment = await get(tok.assignmentKey);
  if (!assignment) return { error: 'e_missing' };
  const campaign = await get(`campaign:${assignment.campaignId}`);
  if (!campaign) return { error: 'e_missing' };
  const location = await get(`location:${assignment.locationId}`);
  return { tok, assignment, campaign, location };
}

export async function handler(event) {
  try {
    const contact = event.queryParameters?.contact?.[0] || '';
    if (contact) return await contactPage(contact);
    const token = event.queryParameters?.token?.[0] || ''; // Forge: query values are arrays
    const asked = event.queryParameters?.lang?.[0];
    const requested = LANGS.includes(asked) ? asked : '';
    if (!token) return json(400, { error: 'token required' });
    if (!TOKEN_FORMAT.test(token)) return html(403, renderProofPage({ lang: requested || 'en', error: t(requested || 'en', 'e_link') }));
    // Opening the form and sending a proof have separate budgets: reloads and language
    // switches must never stop a location from sending its photo.
    const isPost = (event.method || 'GET').toUpperCase() === 'POST';
    const allowed = isPost ? await rateLimit(`post:${token}`, POSTS_PER_WINDOW) : await rateLimit(token, VIEWS_PER_WINDOW);
    if (!allowed) return json(429, { error: t(requested || 'en', 'e_busy') });

    if (isPost) return await submitProof(token, event, requested);

    const ctx = await loadContext(token);
    if (ctx.error) return html(403, renderProofPage({ lang: requested || 'en', error: t(requested || 'en', ctx.error) }));
    const { assignment, campaign, location } = ctx;
    return html(200, renderProofPage({
      lang: requested || pickLang(campaign.lang), token, campaign, location,
      reference: (await get(`reference:${campaign.id}`)) || '',
      already: !canSubmitProof(assignment.status),
      sentBack: ['rejected', 'reaudit_failed'].includes(assignment.status) ? assignment.rejectNote || '' : null,
    }));
  } catch (e) {
    console.error(e);
    return json(500, { error: 'internal error' });
  }
}

/** The admin's contact page: the key was made by an admin in the dashboard and expires in 15 minutes. */
async function contactPage(key) {
  const page = html;
  if (!/^[a-f0-9]{32}$/.test(key)) return page(400, renderContactPage({ error: t('en', 'c_expired') }));
  if (!(await rateLimit(`contact:${key}`))) return json(429, { error: t('en', 'e_busy') });
  const rec = await get(`contact:${key}`);
  if (!rec || new Date(rec.expiresAt) < new Date()) return page(403, renderContactPage({ error: t('en', 'c_expired') }));
  const L = pickLang(rec.lang);
  const assignment = await get(rec.aKey);
  const campaign = assignment && (await get(`campaign:${assignment.campaignId}`));
  const location = assignment && (await get(`location:${assignment.locationId}`));
  if (!campaign || !location) return page(404, renderContactPage({ lang: L, error: t(L, 'e_missing') }));

  // The message is in the campaign's language: the location reads it.
  const C = pickLang(campaign.lang);
  const formToken = await get(`tokenByAssign:${rec.aKey}`);
  const tok = formToken && (await get(`token:${formToken}`));
  const live = tok?.active && new Date(tok.expiresAt) > new Date();
  const link = live ? `${await webTrigger.getUrl('proof')}?token=${formToken}` : '';
  const subject = `${rec.remind ? t(C, 'm_remind') : t(C, 'p_title')}: ${campaign.name} — ${location.name}`;
  const message = `${subject}. ${t(C, 'p_due')}: ${campaign.deadline}.${link ? ` ${link}` : ''}`;
  return page(200, renderContactPage({ lang: L, location: location.name, ...parseContact(location.contact), subject, message }));
}

async function submitProof(token, event, requested) {
  let payload;
  try {
    payload = JSON.parse(event.body || '{}');
  } catch {
    return json(400, { error: 'invalid json' });
  }
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return json(400, { error: 'invalid body' });
  // null is read as empty: an empty form field may arrive either way.
  const { submissionId, results = [] } = payload;
  const [causeCode, comment, photoBase64, fingerprint] = ['causeCode', 'comment', 'photoBase64', 'fingerprint'].map((k) => payload[k] ?? '');
  if (typeof submissionId !== 'string' || !SUBMISSION_FORMAT.test(submissionId)) {
    return json(400, { error: 'submissionId required' });
  }
  // The body comes from the public internet: every field must have the type the form sends.
  if (!Array.isArray(results) || [causeCode, comment, photoBase64, fingerprint].some((v) => typeof v !== 'string')) {
    return json(400, { error: 'invalid fields' });
  }

  const ctx = await loadContext(token);
  if (ctx.error) return json(403, { error: t(requested || 'en', ctx.error) });
  const { tok, assignment, campaign } = ctx;
  const L = requested || pickLang(campaign.lang);

  // A retry of the same location's send is answered once; another location's id never collides.
  const marker = `submission:${tok.assignmentKey}:${submissionId}`;
  if (await get(marker)) return json(200, { ok: true, duplicate: true });

  if (!canSubmitProof(assignment.status)) return json(409, { error: t(L, 'e_already') });
  if (causeCode && !Object.hasOwn(CAUSE_CODES, causeCode)) return json(400, { error: 'unknown causeCode' });
  if (!photoBase64 || photoBase64.length > 300_000) return json(400, { error: t(L, 'e_photo') });
  const bytes = Buffer.from(photoBase64, 'base64');
  if (!isValidImage(bytes)) return json(400, { error: t(L, 'e_not_image') });

  // Idempotency marker goes in before external calls.
  await set(marker, { at: new Date().toISOString() });

  let attachmentId = null;
  try {
    attachmentId = await attachPhoto(assignment.issueKey, bytes, `proof-${submissionId}.jpg`);
  } catch (e) {
    console.error('attachment failed', e);
    await del(marker); // nothing was saved, so the same send may be tried again
    return json(502, { error: t(L, 'e_save') });
  }

  // Keep only the campaign's own requirement labels: the body comes from the public internet.
  const checked = (campaign.requirements || []).map((r, i) => ({ label: r.label, done: Boolean(results[i] && results[i].done) }));
  const duplicateOf = await matchPhoto(campaign.projectKey, { bytes, fingerprint, aKey: tok.assignmentKey })
    .catch((e) => { console.error('photo check failed', e); return null; }); // never blocks a proof
  const proof = {
    duplicateOf,
    submissionId, attachmentIds: attachmentId ? [attachmentId] : [], results: checked, causeCode,
    comment: String(comment).slice(0, 500), submittedAt: new Date().toISOString(),
  };
  await set(`proof:${tok.assignmentKey}`, proof);

  assignment.status = 'submitted';
  assignment.causeCode = causeCode || null;
  assignment.submittedAt = proof.submittedAt;
  await set(tok.assignmentKey, assignment);
  await logEvent(tok.assignmentKey, 'proof_submitted', { causeCode, submissionId });

  let routed = null;
  try {
    if (causeCode) routed = await routeCause(campaign, assignment, proof);
  } catch (e) {
    console.error('routing failed', e); // routing must not lose the proof
  }
  return json(200, { ok: true, routed });
}
