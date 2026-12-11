# Security Policy — Wavefront

## Reporting a vulnerability

Please do not open public issues for security reports. Use
[GitHub Security Advisories](https://github.com/nurready-cmyk/Codegeist-2026-Atlassian/security/advisories/new)
for private disclosure. This is a hackathon project maintained by a small team — there
is no formal response-time commitment.

## Trust boundaries and how they are protected

**Public proof form (web trigger).** The only unauthenticated surface. A location's form
is opened via a capability URL containing a random 40-character token.

- Tokens expire after 30 days and are exactly 40 hex characters; anything else is rejected
  before any storage write, so garbage tokens cannot pollute the rate-limit storage.
- Rate limits are separate per purpose (KVS sliding window): viewing the form is limited
  to 60 requests per 10 minutes per token, submitting proof to 10 per 10 minutes per token,
  so ordinary page refreshes never block a location from sending its proof.
- Responses carry a strict Content-Security-Policy (`default-src 'none'`, no external
  resources), `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer` and
  `Cache-Control: no-store` as defense in depth.
- Submission size cap: ~300 KB base64; images are validated by magic bytes (JPEG/PNG
  signatures), not by file extension.
- Idempotency: a `submissionId` marker is written before any external call, so retries
  and double-taps cannot create duplicates.
- All user-supplied text rendered in the proof page is HTML-escaped; JSON embedded in
  `<script>` is serialized with `<` neutralized.

**Dashboard (Jira global page, Custom UI).** Every resolver function checks permissions
against Jira itself (`api.asUser()` queries to `/rest/api/3/mypermissions`) and fails
closed on any error or missing consent. Viewing a campaign requires project access;
verification, rejection, re-audit closure, and proof links require project admin;
site-level settings and demo seeding require Jira admin. The app keeps no role model of
its own.

**Proof photos.** Read back `asUser`, so Jira's own attachment permissions apply.

**Jira writes.** Performed `asApp` with least-privilege scopes (`read:jira-work`,
`write:jira-work`, `storage:app`). The app never requests user consent for write access.

## Known limitations (by design, for v1)

- A proof link authorizes whoever holds it. Treat links as secrets: send them to the
  location's manager only. A project administrator can revoke a link or issue a new one;
  the old token stops working at once. Link changes are recorded in the event journal.
- Magic-byte validation confirms a file is an image; it is not a full malware scanner.
  Photos become Jira attachments, so Jira's own attachment handling applies.
- Rate limiting is per token, not global. Enumerating tokens is impractical
  (2^160 space), but a global throttle does not exist in v1.

## Scope

Supported: the code in this repository's default branch. The app targets Atlassian Forge
(Node.js runtime); vulnerabilities in the Forge platform itself should be reported to
[Atlassian Security](https://www.atlassian.com/trust/security).
