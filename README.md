# Wavefront — did the decision actually reach every location?

A Forge app for Jira that verifies the rollout of management decisions across a network of
stores, coffee shops or service points. Atlassian Codegeist 2026 · Specialized Industries.

1. Head office creates a campaign: the decision, a deadline, a checklist and the expected
   effect per day. Wavefront creates an epic and one task per location.
2. Each location gets a personal link (one tap to send in WhatsApp). Staff send a checklist
   and a photo from a phone, **without a Jira account**.
3. The reviewer sees the photo and the checklist and accepts or sends back with a reason.
4. Blockers are routed: head office causes become **one task per cause**; location causes
   become a reminder on the location task.
5. A random 25% of accepted locations are re-checked after 7 days.
6. The **Wavefront Analyst** Rovo agent answers "how is the rollout going?".

The interface is available in English and Russian; currency is USD, EUR, GBP or KZT.

## Try it (about 5 minutes)

You need a Jira Cloud site where you are a Jira administrator, and a project that has the
`Epic` and `Task` issue types and the `Relates` link type (the defaults of an English site).

1. Install the app, open **Apps → Wavefront**, and allow access if Jira asks.
2. Type the project key and press **Load demo data**. You get 12 labeled demo locations in
   different states. This creates real Jira issues in that project.
3. **Proof to review:** compare the photo with the checklist, accept one, send one back.
4. **Systemic HQ blockers:** several locations with the same cause show as one line (and one
   Jira task).
5. **Location links:** copy the link of a rejected location, open it on a phone, send a photo.
   It appears in the review list and as an attachment on the location's task.
6. **Open re-audits:** mark one as *Holds* or *Does not hold*.
7. Press **New campaign** to run it on your own locations and numbers.

**Run re-audit now** runs the same handler as the daily trigger. It only picks up re-audits
that are already due (7 days after acceptance), so on a fresh install it usually reports 0.

## Who can do what

| Action | Who |
|---|---|
| See a campaign, its statuses and proof photos | users who can browse the Jira project |
| Create a campaign, accept or send back, close a re-audit, see and revoke links | project administrators |
| Import locations, load or remove demo data, run re-audit manually | Jira administrators |

Permissions are asked from Jira itself and fail closed. See [SECURITY.md](SECURITY.md) and
[PRIVACY.md](PRIVACY.md).

## Build and deploy

Requires Node.js 22 or 24 and the Forge CLI.

```bash
npm install -g @forge/cli
```

```bash
forge login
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

```bash
forge register
```

```bash
forge deploy
```

```bash
forge install --site YOUR-SITE.atlassian.net --product jira
```

Run `npm run build` before every deploy that changes `static/`.

## Layout

| Path | What it is |
|---|---|
| `src/resolver.js` | dashboard backend |
| `src/webtrigger.js`, `src/proofPage.js` | the public mobile proof form |
| `src/campaign.js`, `src/overview.js`, `src/reaudit.js` | domain logic |
| `src/rovo.js`, `prompts/` | Rovo agent actions and instructions |
| `static/ui.js`, `static/app/index.html` | dashboard (Custom UI) |
| `tests/` | `node --test` with an in-memory fake of Forge and Jira |

## Limits

- Tests run against a fake of Forge and Jira; they do not replace a check on a real site.
- Re-audit sample results are not extrapolated to the whole network.
- "Estimated exposure" is days overdue × the effect per day you entered. It is not a loss.
