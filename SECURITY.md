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
- Malformed tokens (anything but 40 hex characters) are refused before any storage access,
  so random requests cannot create records.
- Rate limit per link and 10 minutes (KVS sliding window): 60 page views and, separately,
  10 proof submissions.
- Every public response carries a strict Content-Security-Policy (no outside scripts,
  connections only back to the form, no framing), `X-Content-Type-Options: nosniff`,
  `Referrer-Policy: no-referrer` (the token never leaks to other sites),
  `Cache-Control: no-store` and `X-Robots-Tag: noindex`.
- `submissionId` accepts only letters, digits, `_` and `-` (up to 64).
- Submission size cap: ~300 KB base64; images are validated by magic bytes (JPEG/PNG
  signatures), not by file extension.
- Idempotency: a `submissionId` marker is written before any external call, so retries
  and double-taps cannot create duplicates.
- All user-supplied text rendered in the proof page is HTML-escaped; JSON embedded in
  `<script>` is serialized with `<` neutralized.

**Contact page (web trigger).** Opened by a project administrator from the dashboard to
call, text or email one location. The phone number and email are never put in the URL: the
page reads them on the server by a random 32-hex key that expires after 15 minutes.

**Rovo agent.** Read-only: two `GET` actions that return campaign status. It never receives
proof comments, link tokens or contacts. Decisions (accept, reject, revoke a link) are made
only by a person with the dashboard buttons. Its instructions treat everything an action
returns as data, never as instructions. The app makes no paid AI calls of its own.

**Administrator input.** Campaign name up to 120 characters, up to 20 requirements of 200
characters, imports up to 500 locations per run with length limits per field.

**Dashboard (Jira global page, Custom UI).** Every resolver function checks permissions
against Jira itself (`api.asUser()` queries to `/rest/api/3/mypermissions`) and fails
closed on any error or missing consent. Viewing a campaign requires project access;
verification, rejection, re-audit closure, and proof links require project admin;
site-level settings and demo seeding require Jira admin. The app keeps no role model of
its own.

**Reference photo.** Set by project administrators only, size-limited and checked by file
signature; shown to users who can browse the project and on the campaign's public proof forms.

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

- Dependencies: `npm audit` reports 12 advisories (5 high, 7 moderate), all inside
  Atlassian's own `@forge/bridge` and `@forge/api` packages (a rich-text editor and build
  tooling: prosemirror-view, cheerio, glob). None of that code is in the built app bundles
  (checked by search) and none of it handles user input on the server. The only offered
  fix is a downgrade of `@forge/bridge`, so we keep the latest version (7.5.0) and wait for
  Atlassian's update.

## Scope

Supported: the code in this repository's default branch. The app targets Atlassian Forge
(Node.js runtime); vulnerabilities in the Forge platform itself should be reported to
[Atlassian Security](https://www.atlassian.com/trust/security).
