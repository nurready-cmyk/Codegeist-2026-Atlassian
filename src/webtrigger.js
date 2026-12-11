import { get, set, logEvent } from './store.js';
import { attachPhoto } from './jira.js';
import { routeCause, canSubmitProof, CAUSE_CODES } from './campaign.js';
import { renderProofPage } from './proofPage.js';
import { isValidImage, rateLimit } from './validate.js';
import { matchPhoto } from './photoMatch.js';
import { t, pickLang, LANGS } from './i18n.js';

/**
 * The only public surface: GET serves the location's form, POST accepts the proof. No account needed.
 * Protection: random token per location × campaign, expiry, revocation, rate limit.
 */
/**
 * Defense-in-depth on the public surface: the page loads no external resources, so a tight
 * CSP costs nothing and blocks data exfiltration if an XSS is ever found here.
 */
const SECURITY_HEADERS = {
  'Content-Security-Policy': ["default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; connect-src 'self'; base-uri 'none'; form-action 'self'"],
  'X-Content-Type-Options': ['nosniff'],
  'Referrer-Policy': ['no-referrer'],
  'Cache-Control': ['no-store'],
};
const json = (statusCode, obj) => ({
  statusCode,
  headers: { ...SECURITY_HEADERS, 'Content-Type': ['application/json; charset=utf-8'] },
  body: JSON.stringify(obj),
});
const html = (statusCode, body) => ({
  statusCode,
  headers: { ...SECURITY_HEADERS, 'Content-Type': ['text/html; charset=utf-8'] },
  body,
});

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
    const token = event.queryParameters?.token?.[0] || ''; // Forge: query values are arrays
    const asked = event.queryParameters?.lang?.[0];
    const requested = LANGS.includes(asked) ? asked : '';
    if (!token) return json(400, { error: 'token required' });
    // Our tokens are exactly 40 hex chars. Anything else is not a token we issued: answer
    // "invalid link" without any KVS write, so garbage tokens cannot pollute storage.
    const isPost = (event.method || 'GET').toUpperCase() === 'POST';
    if (!/^[0-9a-f]{40}$/.test(token)) {
      const L = requested || 'en';
      return isPost ? json(403, { error: t(L, 'e_link') }) : html(403, renderProofPage({ lang: L, error: t(L, 'e_link') }));
    }
    // Separate budgets: viewing the form is cheap and may happen often (refresh, language
    // switch, a second look); sending a proof is the expensive, abuse-prone operation.
    const allowed = isPost ? await rateLimit(`send:${token}`, 10) : await rateLimit(`view:${token}`, 60);
    if (!allowed) return json(429, { error: t(requested || 'en', 'e_busy') });

    if (isPost) return await submitProof(token, event, requested);

    const ctx = await loadContext(token);
    if (ctx.error) return html(403, renderProofPage({ lang: requested || 'en', error: t(requested || 'en', ctx.error) }));
    const { assignment, campaign, location } = ctx;
    return html(200, renderProofPage({
      lang: requested || pickLang(campaign.lang), token, campaign, location,
      already: !canSubmitProof(assignment.status),
      sentBack: ['rejected', 'reaudit_failed'].includes(assignment.status) ? assignment.rejectNote || '' : null,
    }));
  } catch (e) {
    console.error(e);
    return json(500, { error: 'internal error' });
  }
}

async function submitProof(token, event, requested) {
  let payload;
  try {
    payload = JSON.parse(event.body || '{}');
  } catch {
    return json(400, { error: 'invalid json' });
  }
  const { submissionId, results = [], causeCode = '', comment = '', photoBase64 = '', fingerprint = '' } = payload;
  if (!submissionId || typeof submissionId !== 'string' || submissionId.length > 64) {
    return json(400, { error: 'submissionId required' });
  }
  if (await get(`submission:${submissionId}`)) return json(200, { ok: true, duplicate: true });

  const ctx = await loadContext(token);
  if (ctx.error) return json(403, { error: t(requested || 'en', ctx.error) });
  const { tok, assignment, campaign } = ctx;
  const L = requested || pickLang(campaign.lang);

  if (!canSubmitProof(assignment.status)) return json(409, { error: t(L, 'e_already') });
  if (causeCode && !Object.hasOwn(CAUSE_CODES, causeCode)) return json(400, { error: 'unknown causeCode' });
  if (!photoBase64 || photoBase64.length > 300_000) return json(400, { error: t(L, 'e_photo') });
  const bytes = Buffer.from(photoBase64, 'base64');
  if (!isValidImage(bytes)) return json(400, { error: t(L, 'e_not_image') });

  // Idempotency marker goes in before external calls.
  await set(`submission:${submissionId}`, { at: new Date().toISOString(), token });

  let attachmentId = null;
  try {
    attachmentId = await attachPhoto(assignment.issueKey, bytes, `proof-${submissionId}.jpg`);
  } catch (e) {
    console.error('attachment failed', e);
    return json(502, { error: t(L, 'e_save') });
  }

  // Keep only the campaign's own requirement labels: the body comes from the public internet.
  const checked = (campaign.requirements || []).map((r, i) => ({ label: r.label, done: Boolean(results[i]?.done) }));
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
