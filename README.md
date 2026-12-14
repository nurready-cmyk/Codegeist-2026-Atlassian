# Wavefront — did the decision actually reach every location?

![tests](https://github.com/nurready-cmyk/Codegeist-2026-Atlassian/actions/workflows/test.yml/badge.svg)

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
6. A panel on the Jira issue that shipped the change shows how many locations it reached.
7. A reused photo is flagged for the reviewer; silent locations can be reminded in one tap.
8. The **Wavefront Analyst** Rovo agent answers "how is the rollout going?".
9. Head office adds a **reference photo** ("this is what done looks like"). Staff see it on their
   form, and the reviewer compares each proof with it side by side.

The interface is available in English and Russian; currency is USD, EUR, GBP or KZT.

## Try it (about 5 minutes)

You need a Jira Cloud site where you are a Jira administrator, and a Jira project. Any new
Kanban or Scrum project works: the app finds the epic and task types by their level, not by
their English names, so a site in another language works too.

1. Install the app, open **Apps → Wavefront**, and allow access if Jira asks.
2. Type the project key and press **Load demo data**. The **rollout wave** shows 12 labeled demo locations in
   different states. This creates real Jira issues in that project.
3. Click **Rollout of …** at the top: the demo release task opens. In its right-hand column
   open **Wavefront rollout** to see how far it got. Then return to the app.
4. **Proof to review:** compare the photo with the checklist, accept one, send one back.
   One card carries a sample reused-photo warning.
5. **Systemic HQ blockers:** several locations with the same cause show as one line (and one
   Jira task).
6. **Location links:** copy the link of a rejected location, open it on a phone, send a photo.
   It appears in the review list and as an attachment on the location's task.
7. **Open re-audits:** mark one as *Holds* or *Does not hold*.
8. Press **New campaign** to run it on your own locations and numbers.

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
| `static/panel.js`, `static/panel/` | the issue panel |
| `src/photoMatch.js` | reused-photo warning |
| `src/rovo.js`, `prompts/` | Rovo agent actions and instructions |
| `static/ui.js`, `static/app/index.html` | dashboard (Custom UI) |
| `tests/` | `node --test` with an in-memory fake of Forge and Jira |

## Limits

- Tests run against a fake of Forge and Jira; they do not replace a check on a real site.
- The reused-photo warning finds the same or a re-compressed or resized picture. A re-shot or
  cropped one is not detected, and it never rejects anything by itself.
- Re-audit sample results are not extrapolated to the whole network.
- "Estimated exposure" is days overdue × the effect per day you entered. It is not a loss.

## Licence

[MIT](LICENSE)
