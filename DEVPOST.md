# Wavefront — Devpost submission text

> **Before submitting (do not submit while a box is open):**
> - [x] Deployed to production; installation link created and checked (install page opens)
> - [x] Screenshots in `docs/screenshots/`
> - [ ] Demo video: public on YouTube, under 5 minutes, link added below and in the README
> - [x] "Inspiration" is the author's own work: they are a regional director at Global Coffee, 350+ shops in Kazakhstan, Uzbekistan and Georgia; the company allowed its name to be used (no pilot there yet; the name stays out of the video)
> - [x] Repository made public (the support link and README must open for judges)
> - [x] Installation from the link tested on a second Jira site (Dec 15: install, demo load, accept; Rovo not available on that site)

**Project name:** Wavefront

**Elevator pitch (max 200 characters):**
Shipped is not delivered. Wavefront proves, store by store, that a head-office decision really
happened, routes blockers to the team that can fix them, and shows the cost of every day of delay.

**Category:** Apps for Specialized Industries (retail and hospitality chains)

**Bonus prize:** Best Agents (Rovo agent, `rovo:agent` with three Forge `action` modules: two read, one confirmed write)

**Built with:** atlassian-forge, jira, rovo, forge-custom-ui, forge-kvs, web-trigger, scheduled-trigger, jira-events-trigger, javascript, node.js, esbuild

**Links:** GitHub repository · YouTube video · Installation link (see "Installation and testing")

---

## Inspiration

I am a regional director at Global Coffee, a chain of more than 350 coffee shops in Kazakhstan, Uzbekistan and Georgia, and I see this problem with every new menu launch: while a shop still shows the old menu, guests cannot buy the new drinks, and the advertising we paid for sends them to a shop that is not ready. (Wavefront is my own project, built for this hackathon; it has not been piloted at Global Coffee yet.)

Picture a Monday. Head office launches a new winter menu in twelve coffee shops. By Friday the
chat says "ok" twelve times. But in reality, one shop still has the old menu board, in another
the new drink can't be rung up at the till, and somewhere else the menu went up and came down
three days later.

Head office doesn't see any of this. It calls, asks again, collects excuses, and doesn't know
that half of them are about the same broken delivery. It doesn't know what this costs either.

It is not only my chain. In a 2015 POPAI and Quri study of more than 5,000 in-store observations,
only about half of the stores had the planned display set up properly ([Consumer Goods Technology](https://consumergoods.com/secrets-revealed-effective-store-displays)).

I built Wavefront for that Friday.

## What it does

Wavefront turns a head-office decision into Jira work that every location must **prove**.

- **Campaigns as Jira work.** A decision, a deadline, a 3–5 point checklist, a reference photo
  of how it should look, and the expected effect per day. Wavefront creates an epic and one task
  per location.
- **Proof from any phone, no login.** Each location has a personal expiring link: reference
  photo, checklist, the reason if something is not done, and a fresh camera photo.
- **Reach every location.** One **Remind** button opens a contact page to call, text, WhatsApp
  or email the location with the message ready. Contacts never travel in a URL.
- **Review against the reference.** Accept, or send back with a reason the location sees on the
  same link.
- **The rollout wave.** The whole network in one picture: every location is a dot, those inside
  the line are verified.
- **Blockers find their owner.** The same head-office cause from many stores becomes one Jira
  task for the team that can fix it.
- **The cost of delay.** Days overdue × effect per day, always a range and always labelled as an
  estimate.
- **Trust is measured.** 25% of accepted locations are re-checked at random after 7 days, and a
  reused photo is flagged.
- **Shipped vs delivered.** A panel on the Jira issue that shipped the change shows how many
  locations it really reached.
- **"Done" is checked against reality.** Move that issue to Done before the locations have
  proven it, and Wavefront comments on it, labels it `wavefront-not-delivered` and shows a red
  line on the dashboard. The label goes away when the last location is verified. Jira's workflow
  is never blocked or reopened.
- **Wavefront Analyst (Rovo).** Ask how the rollout is going and what to fix first. Ask it to
  post the status, and after you confirm it comments on the release issue as you.
- English, Russian and Spanish interface; USD, EUR, GBP or KZT.

## How we built it

- **Jira global page (Custom UI)** for head office and an **issue context panel**, styled with
  Atlassian design tokens so it feels native in Jira.
- **Web trigger** for the public phone form and the admin contact page: random expiring tokens,
  revocation, rate limits, strict security headers, image signature checks, idempotent submits.
- **Forge KVS** for campaigns, assignments and tokens. Photos are Jira attachments.
- **Scheduled trigger** for the daily re-audit sample.
- **Rovo agent** with two read-only actions that reuse the dashboard's calculation code, so the
  agent and the page always give the same next step.
- Jira REST API v3: writes as the app with three scopes (`read:jira-work`, `write:jira-work`,
  `storage:app`); permission checks and photo reads as the user, failing closed.
- 56 automated tests with an in-memory fake of Forge and Jira, run in GitHub Actions.
- Designed by a solo developer with AI coding assistants: the first scaffold with **Kiro**, everything
  after it with **Claude Code**. Checked on a real Jira site at every step.

## Challenges we ran into

- **Jira blocks phone links.** `tel:`, `sms:` and `mailto:` links and new tabs do not work from
  an app inside Jira on a phone. We moved contact actions to a short-lived page outside Jira that
  reads the contact on the server, so it never appears in a URL.
- **A whole network does not fit in one function call.** Campaigns are filled in small batches
  with visible progress, and a failed batch can be retried without duplicates.
- **Speed.** The first version took about 7.7 s to show the dashboard and 14 s to load all photos.
  One bootstrap request, parallel storage reads and photos three at a time brought it to about
  4–4.5 s and 7 s. Jira "too many requests" answers are retried automatically.
- **Honest metrics are a design problem.** We show sample sizes and ranges, never a made-up
  "trust score" or an extrapolation.

## Accomplishments that we're proud of

- "Done" in Jira now means something on the shop floor: a release closed too early is flagged
  on the issue itself, automatically.
- Store staff need nothing: no account, no app, no training. One link, one phone.
- One systemic cause becomes one task. That is the moment head office stops chasing and starts
  fixing.
- The agent and the dashboard can never disagree, because they share the same code.
- The demo flow passed three runs in a row on a real Jira site, in three languages.

## What we learned

Verification for a person with a phone and no training is a different discipline from
back-office software: one link, one screen, one photo. Every extra field costs a location.

## What's next

- Scheduled automatic reminders to silent locations.
- More location languages, starting with Kazakh.
- Point-of-sale integrations, so "prices updated" can be checked by data as well as by photo.
- An Atlassian Marketplace listing.
- A Teamwork Graph connector, so the rollout status of every location can be found in Rovo
  Search and Chat across the company.

---

## Best Agents write-up (Rovo)

**Wavefront Analyst** is a `rovo:agent` with three Forge `action` modules, reusable by other
agents as tools:

| Action | Verb | What it does |
|---|---|---|
| List rollout campaigns with status | GET | every campaign the user can see, with the verified execution rate and counts |
| Get campaign execution details | GET | one campaign (by name, id, or the key of the Jira issue that shipped the change): next step, systemic HQ failures with their Jira task keys, proofs waiting for review, silent locations, a fix-first queue by estimated exposure, re-audit sample results, and whether the release issue is Done but not delivered |
| Post rollout status to Jira | CREATE | posts that status as a comment on the campaign's release issue or epic; Rovo shows a confirmation card first, and the comment is written as the user |

The two read actions are also exposed as **MCP tools** (`rovo:mcp`, Preview), so other Rovo agents
and AI clients that a site admin allows can call them. Each call runs with the caller's own Jira
permissions. The write action is deliberately not exposed over MCP: posting to Jira stays inside
the agent, behind the user's confirmation.

- **Same answer as the dashboard.** The actions call the same calculation code as the page, so the
  agent's "next step" is the dashboard's next step.
- **Safe by design.** Two read actions and one write action that Rovo confirms with the user
  first; the comment is written as that user, so Jira decides who may comment; it can only post
  on the campaign's own issues; permissions are checked against Jira for the asking user; it
  never receives contacts, link tokens or comments; returned text is treated as data, never as
  instructions. Accepting or rejecting proof is always done by a person.
- **Useful questions:** "How is the current rollout going?", "Did WD-1 reach the stores?",
  "What should we fix first?", "Any systemic HQ failures right now?",
  "Post the rollout status on the release issue."

## How it meets the technology requirement

A Forge app (manifest with `jira:globalPage`, `jira:issueContext`, `webtrigger`,
`scheduledTrigger`, `trigger` (issue updates), `rovo:agent`, `rovo:mcp`, `action`, `function` modules) that integrates with **Jira**
(issues, epics, comments, attachments, issue links, permissions via REST API v3) and **Rovo**
(agent and actions). No external hosts are declared; all data stays on the Atlassian platform.

## Installation and testing instructions (for judges)

**Fastest path (about 2 minutes):** install from the link, open **Apps → Wavefront**, type your project
key, press **Load demo data**. Everything below is optional exploring.

Requirements: a Jira Cloud site where you are a Jira administrator, and any Jira project (a new
Kanban or Scrum project works; the app finds issue types by level, so a site in any language works).

1. Open the **installation link**, choose your site and confirm. Then open **Apps → Wavefront**
   and allow access if Jira asks.
2. Choose a language (EN / RU / ES), type your project key and press **Load demo data**. In under
   a minute you get a 12-location campaign in every state. It creates real Jira issues labelled DEMO.
3. **Proof to review:** compare a photo with the reference; accept one, reject one with a reason.
4. **Do today → Open HQ task:** one Jira task per systemic cause.
5. **Location links:** open a link on a phone, tick the checklist, take a photo, send. It appears
   in the review list and as an attachment on the location's task.
6. **Waiting for the location → Remind:** the contact page with call, SMS, WhatsApp and email.
7. Open the demo release issue (**Rollout of …** at the top of the dashboard) and its
   **Wavefront rollout** panel.
8. **Done check:** open the release issue (**Rollout of …**) and move it to **Done**. Within
   seconds it gets a Wavefront comment and the `wavefront-not-delivered` label, and the dashboard
   shows a red line. Move it back to clear it.
9. **Rovo:** open Rovo chat, choose **Wavefront Analyst**, ask "How is the current rollout going?
   What should we fix first?" The agent appears where Rovo is enabled on the site; everything else works without it.
10. **New campaign** runs the same flow on your own locations (`Name; Region; phone and/or email`).

**Run re-audit now** runs the daily job immediately; it only picks re-audits already due
(7 days after acceptance), so on a fresh install it usually reports 0.
**Remove demo** hides demo campaigns from the app; Jira issues stay and can be deleted by
searching for the `wavefront` label.
