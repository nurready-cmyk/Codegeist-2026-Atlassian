# Wavefront — demo video script

## Current cut: 2 minutes (problem → cost → solution → value)

Recorded from a slide deck with speaker notes; live screen clips may replace slides 5 and 6.
Money and time figures are **example estimates** and are labelled so on screen.

| # | Time | Slide | Voice-over |
|---|---|---|---|
| 1 | 0:00 | "9 of 12 stores still show the old menu." + 12 dots, 3 filled | "Monday. Head office closes the task: Done. Friday. Nine of twelve stores still show the old menu. Which nine? Nobody at head office knows." |
| 2 | 0:11 | "I have worked in coffee retail for years. In any big chain, every new menu launch leaves some stores behind." + guests ask for the new drink · the ads send them there · "Done" is taken on faith · study line (POPAI and Quri, 2015) | "I have worked in coffee retail for years. In any big chain, every new menu launch leaves some stores behind. Guests ask for the new drink, but the store still has the old menu. The sale is lost, and the paid ads send guests to a store that is not ready. A study of five thousand store checks found that only about half got it right. So what does it cost?" |
| 3 | 0:31 | "up to $2,160" lost sales · 8 days · 2 hours of calls (example: 9 stores × 8 days × $15–30 of new-menu sales a day) | "Nine stores, eight days late: up to two thousand dollars in lost sales. For one menu launch. And two hours on the phone just to find out. What if every store could simply prove it?" |
| 4 | 0:44 | Meet Wavefront | "Meet Wavefront. A Jira app that turns every decision into proof from every store." |
| 5 | 0:51 | Rollout wave | "Head office sees one wave. Each dot is a store. Inside the line: proven. Outside: late or blocked. But how does a store send proof?" |
| 6 | 1:01 | Phone form | "One link. No account, no app, no training. Tick, take a photo, send. But can a photo lie?" |
| 7 | 1:10 | Proof review | "Every photo sits next to the reference, and a reused photo is flagged. When ten stores hit the same problem, Wavefront opens one task for the team that can fix it. And if someone closes the release anyway?" |
| 8 | 1:25 | Done-guard comment + Rovo confirm | "Wavefront warns you right on the issue. Ask Rovo what to fix first. It posts the status only after you confirm. So what does it give back?" |
| 9 | 1:37 | Where the money comes back: day 1 · one fix · 0 calls → up to $1,620 back per launch (example: fixed by day 2, not day 8; 9 stores × 6 days × $15–30) | "Where does the money come back? Late stores are seen on day one. A problem shared by ten stores becomes one fix. And the phone calls are gone. Fixed by day two, not day eight: up to sixteen hundred dollars back. Every launch." |
| 10 | 1:51 | "You know which stores made it, and why the rest did not." Wavefront. Shipped is not delivered. | "Next menu launch, you know which stores made it, and why the rest did not. Wavefront. Shipped is not delivered." |

---

## Longer cut (3:20, 11 scenes) — kept for reference

Target 3:20, hard limit 5:00. Public on YouTube. English voice-over or English captions.
Show only what works in the recording: cut a scene rather than fake it.
No real company names, faces, phone numbers or copyrighted music.

**Story in one line:** a decision is "Done" in Jira, but did it reach the stores? Wavefront
proves it, location by location, and tells head office what to fix first.

| # | Time | Screen | Voice-over / caption |
|---|---|---|---|
| 1 | 0:00 | Jira issue **WV-1** (the release: register update with winter menu prices). Move it to **Done**. Wait a few seconds, reload: a Wavefront comment appears, plus the label `wavefront-not-delivered`; the **Wavefront rollout** panel says "3 of 12". | "This release is Done in Jira. Wavefront disagrees: only 3 of 12 stores have proven it. Shipped is not delivered." |
| 2 | 0:15 | Title card on a plain background: *Head office decides. Then it hopes.* Three short lines appear: "Done is taken on faith." "Blockers reach the wrong team." "Nobody knows what the delay costs." | "Chains decide things all the time: a new menu, new prices, a safety rule. Then they chase managers in chats, and 'done' is taken on faith." |
| 3 | 0:35 | Apps → Wavefront. The dashboard: "3 of 12 locations made it", the next step, the estimated exposure, the rollout wave. Hover a dot. | "Wavefront turns every decision into a wave you can measure. Each dot is a location. Inside the line means a head-office reviewer has accepted its photo proof." |
| 4 | 0:55 | **New campaign**: paste 3 locations (name; region; phone or email), a checklist of 3 points, a deadline, the effect per day. Press Create, then show the Jira epic with one task per location. | "Creating one takes a minute: the decision, a checklist, a deadline, and what a day of delay costs. Wavefront creates a Jira epic and one task per location." |
| 5 | 1:20 | Waiting list → point at the **Remind** button, then show **Location links** with one personal link per location. Do not open the contact page: it shows third-party brand buttons, and the rules forbid third-party trademarks in the video. | "Each location gets a personal link. One tap prepares a reminder with that link in it, ready to send." |
| 6 | 1:35 | **Phone recording**: the form opens with the reference photo, tick 2 of 3 items, choose the reason "HQ: POS / register update not delivered", take a photo, Send, "Received". | "Store staff need no account and no app. They see how it should look, tick what is done, say why if something is not, and take a fresh photo." |
| 7 | 2:05 | Dashboard: the new proof appears next to the reference photo. **Reject** another one with a reason; **Accept** one. The wave updates. | "Head office compares every proof with the reference. Accept, or send it back with a reason the store sees on the same link." |
| 8 | 2:25 | **Do today** → **Open HQ task**: one Jira task for "register update not delivered", listing the stores. | "When many stores hit the same head-office problem, Wavefront makes one task for the team that can fix it, instead of twelve excuses." |
| 9 | 2:40 | The card with the reused-photo warning. Then **Open re-audits**: a random re-check marked "Does not hold". | "A reused photo is flagged. And a week later, a random sample is checked again, so 'done' stays done." |
| 10 | 2:55 | Rovo chat → **Wavefront Analyst**: "What should we fix first in the New winter menu rollout?" Show the answer. Then: "Post the New winter menu rollout status on WV-1." (Name the campaign: with no name the agent uses the newest one, which is the campaign created in scene 4.) Show the **Please review** card, press **Confirm**, show the comment on WV-1. | "Ask Rovo what to fix first. Or ask it to post the status on the release. It asks you to confirm, then writes as you." |
| 11 | 3:10 | End card: *Wavefront — shipped is not delivered.* Small line: Forge · Jira · Rovo agent · web trigger · issue trigger · scheduled trigger · no outside servers. | "Built entirely on Atlassian Forge. Wavefront: because shipped is not delivered." |

## Before recording

1. Switch your Jira account language to English for the recording (Profile → Personal settings → Language), then switch it back.
2. Use a fresh project with freshly loaded **English** demo data, so every location has a demo contact and the release issue is still **To Do** (scene 1 moves it to Done).
3. Close notifications, hide bookmarks, zoom the browser to 110–125%.
4. Record each scene separately; join them in the editor. Retakes are cheap.
5. Keep captions large and on screen at least 2 seconds.
