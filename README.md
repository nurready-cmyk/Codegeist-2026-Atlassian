# Wavefront: shipped is not delivered

**English** · [Русский](README.ru.md) · [Español](README.es.md)

![tests](https://github.com/nurready-cmyk/Codegeist-2026-Atlassian/actions/workflows/test.yml/badge.svg)

**Judges start here →** [▶ Watch the demo video](https://youtu.be/PHHf7ky84dg) · [Try it in 5 minutes](#try-it-in-5-minutes) · [How it works](#how-it-works) · [Security and privacy](#security-and-privacy)

> **Again and again a head office decides something: a new menu, new prices, a new display, a safety
> rule. Then it hopes. Wavefront replaces that hope with proof.** It is a Jira app that shows,
> location by location, whether a decision really happened, what blocks the rest, and who
> must act next.

Atlassian Codegeist 2026 · Specialized Industries (retail and hospitality networks) · Rovo agent

| | |
|---|---|
| **For** | Chains of stores, coffee shops, restaurants, pharmacies, bank branches, service points |
| **Works in** | Jira Cloud. Store staff need **no Jira account, no app and no training**: one link, one phone |
| **Try it** | [Install link](#try-it-in-5-minutes) → **Load demo data** → a full rollout in under a minute |
| **Why** | The author has worked in coffee retail for years and has seen this gap with new menu launches: while a shop still shows the old menu, guests cannot buy the new drinks |
| **Status** | Working app on Atlassian Forge, deployed to production, 56 automated tests |

![Wavefront dashboard: 3 of 12 locations made it, the next step, and the estimated cost of the delay](docs/screenshots/1-dashboard.png)

---

## The problem: decisions die between the head office and the shop floor

Head offices are good at deciding. They are blind to what happens next.

It is not one chain's problem. In a 2015 POPAI and Quri study of more than 5,000 in-store
observations, only about half of the stores had the planned display set up properly
([Consumer Goods Technology](https://consumergoods.com/secrets-revealed-effective-store-displays)).

1. **"Done" is taken on faith.** A manager replies "done" in a chat. Nobody checks. "88% done"
   in a spreadsheet often means "88% of managers replied".
2. **Status lives in chats and phone calls.** A coordinator spends days asking every location
   the same question, then copies the answers into a table that is already out of date.
3. **Blockers go to the wrong place.** Ten stores cannot update prices because the register
   update never arrived. Head office sees ten separate excuses, not one broken release, and
   the team that could fix it in an hour never hears about it.
4. **Nobody knows what the delay costs.** Without a number, a late location is a nuisance, not
   a priority.
5. **Nobody checks whether it stuck.** The new display is up on Monday and gone by Friday.

**What it leads to:**

- **Lost revenue.** A promotion that is not on the counter does not sell. Every day of delay
  at every location is money the decision was supposed to bring.
- **Wrong prices and compliance risk.** Old prices on the register, a safety rule not applied,
  a recall not executed: these become fines and complaints, not just delays.
- **A brand that differs from store to store.** Customers see a different chain in every street.
- **Head office time burned on chasing.** Skilled people work as human message relays.
- **Decisions judged on bad data.** If a campaign "did not work", nobody knows whether it was
  a bad idea or simply never reached half the stores.

## The solution: every decision becomes a measurable wave

Wavefront turns a head-office decision into Jira work that every location must **prove**,
not just acknowledge.

| Step | What happens | Who |
|---|---|---|
| 1. Decide | Create a campaign: the decision, a deadline, a 3–5 point checklist, a reference photo of "how it should look", and the expected effect per day. Wavefront creates a Jira epic and one task per location. | Head office |
| 2. Reach | Each location gets a personal, expiring link. One **Remind** button opens a page to call, text, WhatsApp or email the location with the message ready. | Head office |
| 3. Prove | Staff open the link on any phone: see the reference photo, tick the checklist, say why if something is not done, and take a **fresh camera photo**. No login. | Location |
| 4. Verify | The reviewer sees the proof next to the reference, then accepts it or sends it back with a reason. The location sees that reason on the same link. | Head office |
| 5. Unblock | Causes are routed. "Register update not delivered" from many stores becomes **one HQ task** for the team that can fix it. Location causes stay on the location task. | Wavefront |
| 6. Keep it honest | A random 25% of accepted locations are re-checked after 7 days. A reused photo is flagged. | Wavefront |
| 7. Ask | "How is the rollout going? What do we fix first?" The **Wavefront Analyst** Rovo agent answers from the same numbers. | Anyone with access |

### What makes it different

- **Proof, not status.** A location counts only when a person at head office accepted its
  photo. We call it the Verified Execution Rate. It is never self-reported.
- **The rollout wave.** One picture of the whole network: every location is a dot, those inside
  the line are verified, one ring per day.

  ![The rollout wave: each dot is a location, inside the line means a verified proof](docs/screenshots/2-rollout-wave.png)

- **Review against a reference.** The reviewer compares every photo with "how it should look",
  side by side, with the checklist and the reason already on the card.

  ![Proof review: the reference photo next to location proofs with their checklists and causes](docs/screenshots/3-proof-review.png)

- **Zero adoption cost at the edge.** Location staff get a web page, not an account. That is
  what makes a 12-location pilot and a 1,200-location rollout the same effort.

  | The location opens its link | and answers in three steps |
  |---|---|
  | ![Phone form with the head office note and the reference photo](docs/screenshots/4-phone-form-reference.png) | ![Phone form: checklist, reason, take a photo](docs/screenshots/5-phone-form-checklist.png) |

- **Reach any location in one tap.** The **Remind** button opens a contact page with call, SMS,
  WhatsApp and email, the message and form link ready. Demo contacts are fictional.

  ![Contact page: call, SMS, WhatsApp, email](docs/screenshots/7-contact-page.png)

- **Blockers find their owner.** Systemic head-office failures are grouped into one Jira task
  per cause, so the fix happens once instead of being explained twelve times.
- **The cost of delay is visible.** Days overdue × the effect per day that head office entered.
  Always shown as a range and always labelled as an estimate, never as an actual loss.
- **"Done" in Jira is checked against reality.** Link a campaign to the Jira issue that shipped
  the change (a release, a price update). If someone moves that issue to **Done** while locations
  have not proven it, Wavefront comments on the issue, adds the label `wavefront-not-delivered`
  and shows a red line on the dashboard and on the issue panel. When the last location is
  verified, the label goes away. Jira keeps its workflow: Wavefront never blocks or reopens it.

  ![The release issue is Done in Jira, but only 4 of 12 locations have proven it](docs/screenshots/8-done-guard.png)

- **A Rovo agent that knows the rollout, and can act.** It gives the same next step as the
  dashboard, from two read actions. Its one write action posts the rollout status as a comment
  on the release issue, so everyone who follows the release sees it. Rovo asks the person to
  confirm first, and the comment is written as that person, so Jira's own permissions apply.
- **The same answers for other AI tools (MCP).** The two read actions are also exposed as MCP
  tools (`rovo:mcp`, Preview), so other Rovo agents, and AI clients that a site admin allows,
  can ask Wavefront how a rollout is going. Each call runs with the caller's own Jira
  permissions. The write action is not exposed: posting to Jira stays behind the agent's confirmation.

  ![Rovo asks to confirm before the agent posts the status to WV-1](docs/screenshots/9-agent-confirm.png)

  ![Wavefront Analyst in Rovo: 5 of 12 verified, the next step and the HQ task to unblock](docs/screenshots/6-rovo-agent.png)

- **Built for real networks.** English, Russian and Spanish interface; campaign text stays in
  the language the locations read; USD, EUR, GBP or KZT; works with Jira sites in any
  language.

### Why not an existing retail-execution tool?

Store-execution suites exist (for example YOOBIC, Zenput by CrunchTime, GoSpotCheck). They are
good at audits and checklists, but they are separate platforms with their own apps and logins.
Wavefront is built for a different gap: the people who **fix** the blockers (IT, pricing,
supply, training) already work in Jira, and the release itself is a Jira issue.

| | Separate retail-execution suite | Wavefront |
|---|---|---|
| Where head office works | Another platform | Jira, where the fixing teams already are |
| Store staff | An app or account to roll out | One link on any phone, no account |
| A blocker from many stores | Reports to read | One Jira task for the owning team |
| "Done" on the release issue | Not connected | Checked against proven locations |
| Asking "what should we fix first?" | Dashboards | Rovo agent with the same numbers |

Wavefront does not try to replace a full audit suite. It closes the gap between "shipped in
Jira" and "delivered on the shop floor".

### Why this matters to a business

Here is a simple estimate. **It is an assumption, not a measured result.**

A network of 50 locations runs 4 rollouts a month. If a coordinator spends about 10 minutes
per location per rollout chasing and recording status, that is 50 × 4 × 10 min ≈ **33 hours a
month** of head-office time. Wavefront replaces most of that with a link and a review click.
The bigger win is the one we do not estimate for you: rollouts that finish days earlier, and
the head office finally knowing which decisions actually worked.

## Try it in 5 minutes

You need a Jira Cloud site where you are a Jira administrator, and any Jira project (a new
Kanban or Scrum project is fine).

1. **Install:** [Wavefront installation link](https://developer.atlassian.com/console/install/c85ff784-bb64-4611-bee8-4cab99d72f50?signature=AYABeBSkLQPriVLBG7Rq0s6AtTQAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBCktXCtNDTQCYljkChQH6tAAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDHFmcAwpxw7g56uMngIBEIA7Jqds3iNvACdD8tgxgAqrkPGq2yxvK9HPuUaTo0ogUd4n7NNiyR6E9smA38Myf4RMOWs3B1ntNDL7wP0AB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgEXjLBJ5%2B35YTHRik%2Fqq3L7AAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMRJ0F6s%2FcZr3pMAvtAgEQgDsYQOvsd8o4rjvDRO4D8BUrNixAL45U44ecog6BMybDICGZ5bodTaC%2FVaeaVWfNzwlOf0kcJQsI8N2SPQAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAdJSqs%2FtTkiDwsqevoS5oLAAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAyH%2FIqzW8NnpxkZEOgCARCAO9jgZe62lH9T8Cd0MsPx4GQLHvug%2FDvuN6Qhe9PIj8c4ICdzOOv%2FpEkAASkpfE9Zd%2B2aLP71XuuzMxwUAgAAAAAMAAAQAAAAAAAAAAAAAAAAAKIWR4dA2zBSq3BB8k%2FACPb%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADI0TX3yRB4nK4KOQgxSW7WaD4vuYxpdjg5pzsWGE%2F3t6%2FT%2FpQvmAalc1Ym1pNlcsmKhPp1B3w6sR5DpH4nY0chMAvA%3D&product=jira), choose your site, then open **Apps → Wavefront** and allow access if Jira asks.
2. **Load the demo:** pick a language (EN / RU / ES), type your project key and press
   **Load demo data**. In under a minute you get a 12-location campaign in every state:
   verified, waiting for review, blocked, silent, failed re-audit. It creates real Jira issues
   in that project, all labelled DEMO.
3. **Review:** in **Proof to review**, compare a photo with the reference, accept one, send one
   back with a reason. Watch the wave and the counts update.
4. **Unblock:** in **Do today**, press **Open HQ task**: one Jira task per systemic cause.
5. **Be the location:** in **Location links**, open a link on your phone, tick the checklist
   and take a photo. It appears in the review list and as an attachment on the location's task.
6. **Check "Done":** open the release issue (**Rollout of …** at the top of the dashboard) and
   move it to **Done**. Within seconds it gets a Wavefront comment and the `wavefront-not-delivered`
   label. Move it back to clear it.
7. **Ask Rovo:** open Rovo chat, choose **Wavefront Analyst** and ask
   *"How is the current rollout campaign doing? What should we fix first?"*
   (The agent shows up where Rovo is enabled on the site. Everything else works without it.)
8. **Your own network:** press **New campaign** and import your locations as `Name; Region;
   phone and/or email` (contact is optional).

**Run re-audit now** runs the same job as the daily schedule. It picks only re-audits that are
already due (7 days after acceptance), so on a fresh install it usually reports 0.

## How it works

```mermaid
flowchart LR
  HQ["Head office<br/>Jira user"] -->|campaign, review| UI["Wavefront dashboard<br/>Jira global page"]
  UI -->|invoke| R["Resolvers<br/>permission checks"]
  R <--> KVS[("Forge storage<br/>campaigns, links, proof data")]
  R -->|epic, tasks, HQ tasks,<br/>comments, photos| JIRA[("Jira<br/>your site")]
  LOC["Location staff<br/>any phone, no login"] -->|personal link| WT["Web trigger<br/>proof form"]
  WT <--> KVS
  WT -->|photo as attachment| JIRA
  SCH["Daily schedule"] -->|re-audit sample| KVS
  ROVO["Rovo: Wavefront Analyst"] -->|2 read actions + 1 confirmed write| R
  ISSUE["Issue that shipped<br/>the change"] -->|panel: how far it got| UI
```

- **Jira is the system of record.** Each location is an issue, each systemic blocker is an
  issue someone owns, each photo is an attachment with history.
- **Forge storage** keeps campaigns, assignments, links and proof data on Atlassian's platform.
- **No outside servers.** The app declares no external hosts and makes no paid AI calls.

| Part | Technology |
|---|---|
| Dashboard and issue panel | Forge Custom UI (vanilla JS, esbuild) with Atlassian design tokens, so it looks native in Jira |
| Backend | Forge functions (Node.js), `@forge/resolver`, `@forge/api` |
| Public proof form and contact page | Forge web trigger with server-rendered HTML |
| Data | Forge KVS + Jira REST API v3 |
| Scheduling | Forge scheduled trigger (daily re-audit) |
| AI | Rovo agent: 2 read actions sharing the dashboard's calculation code, 1 confirmed write action |
| Events | Forge trigger on issue updates: the "Done" check |
| Tests | `node --test`, 56 tests with an in-memory fake of Forge and Jira; GitHub Actions CI |

## Security and privacy

- **Least privilege:** only `read:jira-work`, `write:jira-work` and `storage:app`.
- **Permissions come from Jira itself** and fail closed. Viewing needs project access;
  reviewing and links need project admin; import and demo need Jira admin.
- **Location links** are random 40-character tokens that expire in 30 days, can be revoked at
  once, and are rate-limited. Malformed tokens are refused before any storage access.
- **Strict headers** on every public page: Content-Security-Policy, no framing, no referrer,
  no caching, no indexing.
- **Contacts never travel in a URL.** The contact page reads them on the server by a key that
  expires in 15 minutes, and only project admins can open it.
- **The Rovo agent only reads, except one confirmed action** (posting a status comment as the
  user). It never receives contacts, link tokens or comments.
- **Photos stay in your Jira** as attachments, read back with the viewer's own permissions.

Details: [SECURITY.md](SECURITY.md) · [PRIVACY.md](PRIVACY.md)

## Speed and reliability

Measured on the demo site with a 12-location campaign and 7 photos, warm start:

| | Before optimisation | Now |
|---|---|---|
| Dashboard on screen | ~7.7 s | ~4.1–4.5 s |
| All proof photos loaded | ~14.2 s | ~6.8–7.2 s |
| Public proof form opens | ~1 s | ~1 s |

How: one request loads the campaign list and the dashboard together, storage reads run in
parallel, photos load three at a time, and the reference photo never blocks the page. When
Jira answers "too many requests" (429), the app waits and retries up to two times. The demo
flow passed three runs in a row on a real site.

## How we used AI

- **To build it:** the app was designed by a solo developer working with AI coding
  assistants. The first scaffold was made with **Kiro** (visible in the Git history); everything
  after it, including planning, code, tests, security review and these docs, with **Claude Code**
  (Anthropic). Every feature was checked on a real Jira site, not only in tests.
- **Inside the product:** the **Wavefront Analyst** Rovo agent. It answers in the user's
  language using only Wavefront's own numbers (two read actions), can post the status to the
  release issue after the user confirms, and treats all returned text as data, never as
  instructions.
- **What we chose not to do:** no AI decides whether a proof is accepted. A person does. The
  reused-photo check is a deterministic fingerprint, not a model.

## Build and deploy

Requires Node.js 22 or 24 and the Forge CLI.

```bash
npm install -g @forge/cli
```

```bash
npm install
```

```bash
npm test
```

```bash
npm run build
```

To run your own copy, sign in with `forge login`, create your own app id with
`forge register` (this changes the id in `manifest.yml`), then:

```bash
forge deploy
```

```bash
forge install --site YOUR-SITE.atlassian.net --product jira
```

Run `npm run build` before every deploy that changes `static/`.

| Path | What it is |
|---|---|
| `src/resolver.js` | dashboard backend |
| `src/webtrigger.js`, `src/proofPage.js`, `src/contactPage.js` | public proof form and contact page |
| `src/campaign.js`, `src/overview.js`, `src/reaudit.js` | domain logic |
| `src/photoMatch.js` | reused-photo warning |
| `src/rovo.js`, `prompts/` | Rovo agent actions and instructions |
| `static/ui.js`, `static/app/index.html` | dashboard |
| `static/panel.js`, `static/panel/` | the issue panel |
| `tests/` | automated tests |

## Honest limits

- No real-customer pilot yet. Everything above was tested with demo data on a real Jira site.
- The reused-photo warning finds the same, re-compressed or resized picture. A re-shot or
  cropped photo is not detected, and the warning never rejects anything by itself.
- Re-audit results are shown for the sample only and are not extrapolated to the network.
- "Estimated exposure" is days overdue × the effect per day you entered. It is not a loss.
- Messages to locations are sent by a person from their own phone or mail app. Wavefront does
  not send SMS or WhatsApp automatically.
- A location and its contact cannot be deleted from inside the app yet. Jira issues and photo
  attachments are removed in Jira; see [PRIVACY.md](PRIVACY.md).

## What's next

- Scheduled automatic reminders to silent locations.
- More location languages, starting with Kazakh.
- Integrations with point-of-sale systems, so "prices updated" can be checked by data, not
  only by a photo.
- An Atlassian Marketplace listing.
- A Teamwork Graph connector, so the rollout status of every location can be found in Rovo
  Search and Chat across the company.

## Licence

[MIT](LICENSE)
