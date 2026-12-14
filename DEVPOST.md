# Wavefront — Devpost submission draft

> **Before submitting (do not submit while a box is open):**
> - [ ] Deployed to a real site; photo upload, photo preview, consent prompt, links and Rovo agent checked
> - [ ] Installation link
> - [ ] Demo video: public on YouTube, under 5 minutes, shows the full loop
> - [ ] Screenshots: review card with photo, systemic blocker, phone form, location links, Rovo answer
> - [ ] "Inspiration" confirmed by the author as true to their own experience, or rewritten
> - [ ] Pilot results added only if a pilot really happened (see PILOT.md)

**Category:** Specialized Industries (distributed retail and hospitality networks)
**Bonus:** Best Agents (Rovo agent) — select only after the agent works on a real site
**Built with:** atlassian-forge, jira, rovo, forge-kvs, javascript, custom-ui, webtrigger, scheduled-trigger

---

## Inspiration

Head offices of retail and coffee chains announce decisions every week — a new menu, a price
change, a register update — and learn about execution from lagging sales reports. "88% done"
in a spreadsheet often means "88% of managers replied". Rollout status lives in chats,
blockers never reach the team that can remove them, and "done" is taken on faith.

## What it does

- **Shipped is not delivered.** Attach a campaign to the release task or any Jira issue that
  shipped the change. The issue shows how many locations it actually reached and what blocks
  the rest.
- **Campaigns as Jira work.** A decision, a deadline, a checklist and an expected effect per
  day per location. Wavefront opens an epic and one task per location.
- **Proof from any phone, no login.** Each location has a personal link, sent with one tap
  in WhatsApp. Checklist, reason if something is not done, photo.
- **The rollout wave.** One picture: every location is a dot; those inside the line have an
  accepted proof, one ring per day.
- **Review against a reference.** Head office uploads how it should look. The location sees it
  on the form; the reviewer compares both side by side, then accepts or sends it back with a
  reason shown on the same link.
- **Reused photos are flagged.** A forwarded or resized copy of an earlier photo raises a
  warning for the reviewer.
- **Silent locations get reminded** with one tap in WhatsApp.
- **Blockers get routed.** The same head office cause from many locations becomes one task,
  not many disconnected tickets.
- **Fix-first queue.** Ranked by estimated exposure (days overdue × effect per day), always
  a range and always labeled as an estimate.
- **Trust is measured.** A random 25% of accepted locations are re-checked after 7 days. The
  dashboard shows the sample as it is and does not extrapolate.
- **Wavefront Analyst (Rovo).** Ask how a rollout is going, what blocks it and what to fix
  first. Read-only, permission-checked, same numbers as the dashboard.

## How we built it

- **Custom UI global page** for head office and an **issue context panel**, English and Russian.
- **Web trigger** for the public mobile form: random expiring tokens that can be revoked,
  rate limit, image signature check, protection against double submission.
- **Forge KVS** for campaigns, assignments and tokens. Proof photos stay in Jira as attachments.
- **Scheduled trigger** for re-audits.
- **Rovo agent with two actions**, sharing the dashboard's calculation code.
- Jira REST: writes as the app; permission checks and photo reads as the user.

The app declares no external hosts or remotes.

## Why Forge and Jira

The head office already tracks work in Jira. Each location is an issue, each systemic blocker
is a task someone owns, each photo is an attachment with history. Location staff need no
licence and no training, which is what makes a network-wide rollout measurable at all.

## Challenges we ran into

- Platform contracts differ from intuition: web trigger events use `method`, query values and
  response headers are arrays, `@forge/resolver` is CommonJS inside an ESM app.
- A network of many locations does not fit one function call, so campaigns are filled in
  small batches with visible progress, and a failed batch can be retried without duplicates.
- Honest metrics are a design problem: we show sample sizes instead of a "trust score".

## What we learned

Verification for a person with a phone and no training is a different discipline from
back-office software: one link, one screen, one photo.

## What's next

- Locations in Kazakh and other languages.
- Automatic scheduled reminders.
- Marketplace listing.

---

## Installation and testing instructions (for judges)

Requirements: Jira Cloud and Jira administrator rights. Any new Kanban or Scrum project works;
the app finds the epic and task types by their level, so a site in another language works too.

1. Install with the installation link.
2. Open **Apps → Wavefront**, allow access if asked.
3. Enter the project key and press **Load demo data**.
4. Open the demo release task (button **Rollout of …**) and its **Wavefront rollout** panel.
5. Follow "Try it" in the README.
6. For the agent, open Rovo chat, choose **Wavefront Analyst** and ask
   "How is the current rollout campaign doing?"
