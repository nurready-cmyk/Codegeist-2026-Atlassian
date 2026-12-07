# Wavefront — Devpost submission draft

> **Before submitting, replace/verify every item in this checklist:**
> - [ ] Installation link (from `forge install` / Marketplace listing) — not yet generated
> - [ ] Demo video URL (English voiceover or subtitles; length limit per the current
>   rules — verify on the rules page) — not yet recorded
> - [ ] Screenshots: dashboard VER ring, systemic HQ failure card, phone proof form, re-audit queue
> - [ ] Live-verified on a clean test site (photo upload, consent prompt, web trigger URL step)
> - [ ] Confirm rules' language requirement; if English UI is mandatory, note the bilingual plan below

**Category:** Specialized Industries (distributed retail / hospitality networks)
**Built with:** atlassian-forge, jira, forge-kvs, javascript, custom-ui, webtrigger, scheduled-trigger

---

## Inspiration

Head offices of retail and coffee chains announce decisions every week — a new menu, a
price change, a POS update — and then learn about execution from lagging sales reports.
"88% complete" in a spreadsheet usually means "88% of managers replied", not "88% of
locations actually did it". We saw this first-hand in distributed networks in Kazakhstan:
rollout status lives in WhatsApp chats, failure reasons never reach the teams that caused
them, and "done" is taken on faith.

Wavefront turns Jira into a verification layer for decision rollouts: measured, evidenced,
and honest about what "done" means.

## What it does

- **Campaigns as Jira work.** HQ creates a campaign (decision, expected effect per day per
  location as a low–high range, deadline, requirement checklist). Wavefront opens an epic
  and one task per location automatically.
- **30-second proof from any phone, no login.** Each location gets a unique link (sent via
  WhatsApp). The form works without a Jira account or license: checklist, failure reason,
  photo. The photo is compressed on the device and attached to the location's Jira task.
- **Failure reasons get routed, not buried.** If a location reports an HQ-side cause
  (POS update never arrived, materials not delivered, staff not trained), Wavefront groups
  all affected locations into **one task per cause per campaign** — a systemic failure
  appears as a single line, not 35 disconnected tickets. Location-side causes create a
  reminder comment for the store manager.
- **"What to fix first" queue.** Locations are ranked by *estimated exposure* —
  days overdue × expected effect/day. Always shown as a range, always labeled
  **"Estimated exposure — not actual loss"**.
- **Trust is measured, not assumed.** After verification, 25% of locations go into a
  spot re-audit ("digital mystery shopper"): a follow-up check task is created a week
  later. The dashboard shows actual sample results only, with the explicit note that the
  sample does not extrapolate to the whole network. Failed re-audits reopen the proof
  flow on the same link.
- **Role-aware by design.** All permission checks ask Jira itself (view = project browse,
  manage = project admin, settings = Jira admin), fail closed, and proof links are shown
  only to admins.

## How we built it

Forge app (Node.js runtime) for Jira:

- **Custom UI global page** — the HQ dashboard (VER ring, network grid, exposure queue,
  systemic failure cards), built with `@forge/bridge` bundled by esbuild.
- **Forge KVS** (`storage:app`) — campaigns, locations, assignments, tokens, re-audit
  queues, event journals. Photos stay in Jira as issue attachments.
- **A single web trigger** serves the mobile proof form (GET) and accepts submissions
  (POST): random 30-day tokens, rate limiting, image magic-byte validation,
  idempotency via submission markers.
- **A scheduled daily trigger** runs spot re-audits; the same handler backs the dashboard's
  "run re-audit now" button so demos are honest.
- Jira REST (`asApp`) creates epics, tasks, links, comments, attachments; permission
  checks run `asUser` against `mypermissions`.

## Challenges we ran into

- **Platform contracts differ from intuition.** Web trigger events use `method` (not
  `httpMethod`), query parameters and response headers are arrays; `@forge/resolver` is
  CommonJS in an ESM app; `@forge/kvs` replaced the old `@forge/api` storage. Several of
  these passed unit tests but would have failed at deploy — we now verify contracts
  against the developer docs, not just test greens.
- **Multipart photo upload from the Forge runtime** — the top spike risk; live
  verification is pending (see the checklist above), and the fallback is a hand-built
  multipart body if `FormData` misbehaves.
- **Honest metrics are a design problem.** It is tempting to show "trust: 87%". We chose
  to show sample sizes and refusal to extrapolate instead — and had to design the UI so
  that honesty still reads as confidence.

## Accomplishments that we're proud of

- One grouped HQ task per systemic cause; the failure cause codes come from real
  network practice (POS updates, materials delivery, staff training).
- Full loop works without giving location staff Jira accounts: link → phone → photo →
  Jira attachment → verification → spot re-audit → resubmission on the same link.
- Security posture: capability tokens with expiry and rate limits, fail-closed
  permission checks, escaped rendering, idempotent submissions.
- A Judge Path that evaluates the app on the judge's own data, not only on seeded demo
  content (demo data is always labeled).

## What we learned

- Forge's hosted storage + Jira issues cover the whole data model without any external
  infrastructure — a real advantage for regulated industries.
- Verification UX for low-bandwidth, no-training users (a store manager with a phone) is
  a different discipline from back-office UX.

## What's next

- **Rovo agent** ("Wavefront Analyst") answering "how is the rollout going?" with
  campaign state, systemic failures and the fix-first queue. Read-only actions;
  implemented on a review branch (PR #2), deploy verification pending.
- WhatsApp message templates per location, bulk link revocation, per-location language
  selection (RU/KK/EN).
- Marketplace listing with the free tier for small chains.

---

## Installation & configuration (for judges)

1. Install via the installation link on a Jira Cloud site with a test project (e.g. key `WF`).
2. Open **Apps → Wavefront** → "Настройка" (Settings).
3. Paste the web trigger URL into Settings (obtained via `forge webtrigger create` after
   deploy — see README; without it the dashboard cannot build proof links).
4. Press **"Загрузить демо-данные"** — 12 demo locations with mixed states appear.
5. Judge Path (5 minutes): see README → "Judge Path — сценарий проверки для судьи".

*UI language note: the operational UI is Russian (the target users are RU-speaking
chains). If the rules require an English UI, the planned addition is an EN/RU toggle;
the demo video and this text are English regardless. — **verify the current rules before
submitting**.*
