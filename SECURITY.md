# Security Policy — Wavefront

## Reporting a vulnerability

Please do not open public issues for security reports. Use
[GitHub Security Advisories](https://github.com/nurready-cmyk/Codegeist-2026-Atlassian/security/advisories/new)
for private disclosure. This is a hackathon project maintained by a small team — there
is no formal response-time commitment.

## Trust boundaries and how they are protected

**Public proof form (web trigger).** The only unauthenticated surface. A location's form
is opened via a capability URL containing a random 40-character token.

- Tokens expire after 30 days.
- Rate limit: 10 requests per 10 minutes per token (KVS sliding window).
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

**Jira writes.** Performed `asApp` with least-privilege scopes (`read:jira-work`,
`write:jira-work`, `storage:app`). The app never requests user consent for write access.

## Known limitations (by design, for v1)

- A proof link authorizes whoever holds it. Treat links as secrets: send them to the
  location's manager only. The token record has an `active` flag that is enforced on
  every request, but **v1 ships no self-serve revocation**: there is no admin button or
  API to deactivate a leaked link (re-creating the campaign does not help — old tokens
  still resolve to their assignments). All submissions are recorded in the event journal.
- Magic-byte validation confirms a file is an image; it is not a full malware scanner.
  Photos become Jira attachments, so Jira's own attachment handling applies.
- Rate limiting is per token, not global. Enumerating tokens is impractical
  (2^160 space), but a global throttle does not exist in v1.

## Scope

Supported: the code in this repository's default branch. The app targets Atlassian Forge
(Node.js runtime); vulnerabilities in the Forge platform itself should be reported to
[Atlassian Security](https://www.atlassian.com/trust/security).
