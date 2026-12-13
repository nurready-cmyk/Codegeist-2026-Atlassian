# Privacy Policy — Wavefront

Wavefront is a Forge app for Jira that tracks execution of management decisions across
distributed locations (retail stores, coffee shops, service points). This document
describes what data the app handles, where it lives, and who can see it.

## Data the app stores

**In Forge hosted storage (KVS), within the Atlassian site where the app is installed:**

- Campaigns: name, deadline, expected effect range (entered by HQ), requirement checklist.
- Locations: name, region, and a free-text contact field (e.g. a manager's phone number)
  entered by HQ during CSV import.
- Assignments: status per location, Jira issue keys, verifier's Atlassian account ID,
  rejection notes.
- Proof metadata: submission ID, Jira attachment IDs, checklist results, failure cause
  code, an optional comment (max 500 characters), timestamps. **Photos are not stored in
  app storage** — they are uploaded as attachments to Jira issues and live in the
  customer's Jira site.
- An optional **reference photo** per campaign ("how it should look"), uploaded by a project
  administrator and kept in app storage. Anyone holding a location link of that campaign sees
  it, so it must not contain people or confidential information.
- A fingerprint of each proof photo (a file checksum and a 256-bit picture summary from which
  the photo cannot be viewed), kept for the last 400 photos per project to warn about reuse.
- Random access tokens for proof links, with expiry dates and an `active` flag.
- Re-audit (spot-check) schedules and outcomes.
- An event journal per assignment (last 50 events: who/when/what).
- Rate-limit buckets (timestamps per token).

**In Jira (the customer's site):** epics, per-location tasks, comments, issue links,
and proof photo attachments, created via the Jira REST API with the `wavefront` label.

## What the app does NOT do

- No analytics, tracking, or telemetry. No cookies (the proof page uses a URL token only).
- The app declares no third-party endpoints; its own data stays on the Atlassian platform
  (see the WhatsApp note below).
- No collection of submitter identity: location staff submit proof via a link, without
  accounts. The app does not ask for their names, emails, or phone numbers.
- Location contact details are sent to the browser only for project administrators, and only
  as the phone number used to open WhatsApp. Other users do not receive them.
- Opening WhatsApp is the user's own action: it opens `wa.me` with that number and a message
  containing the campaign name, location name and proof link. WhatsApp's terms apply to it.

## Who can see what

- Proof links are capability URLs: anyone holding a link can view that location's form
  and submit proof for it. Links are random, expire after 30 days, are rate-limited
  (10 requests per 10 minutes per link), and a project administrator can revoke or replace
  them in the dashboard.
- Proof photos, checklist results and comments are shown in the dashboard to users who can
  browse the campaign's Jira project.
- The Wavefront Analyst Rovo agent receives campaign names, location names, statuses, causes
  and exposure figures for projects the asking user can access. Its actions never return
  link tokens or contact details.
- Dashboard data is visible only to users with access to the campaign's Jira project.
  Proof links and management actions additionally require project admin rights.
  The app checks permissions against Jira itself (`asUser` permission queries) and
  fails closed on any error.
- Write operations to Jira are performed by the app (`asApp`) with the minimum scopes:
  `read:jira-work`, `write:jira-work`, `storage:app`.

## Data lifecycle

- Proof link expiry: 30 days from campaign creation, auto-renewed when a re-audit fails
  so the location can resubmit.
- Forge hosted storage is managed by the Atlassian platform; for retention after
  uninstall, see Atlassian's Forge data-storage documentation — the app itself has no
  data outside that storage and the customer's Jira site.
- Jira issues, comments, and photo attachments created by the app stay in Jira until
  removed manually (search for the `wavefront` label).
- Demo data is labeled "DEMO". The "Remove demo" button
  removes demo entries from the app's indexes; it does not delete Jira issues.

## Contact

For privacy questions or data-removal requests, open an issue in the project repository:
https://github.com/nurready-cmyk/Codegeist-2026-Atlassian/issues
