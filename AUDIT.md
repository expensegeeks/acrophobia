# Acrophobia release review

## Engineering

The old room lifecycle could leave seats occupied and a match waiting on a vanished host. Room synchronization now checks heartbeats, transfers hosting after 25 seconds of absence and releases abandoned seats after the grace period. Active matches allow 90 seconds for recovery. During that window the server retains submitted answers, scores and acknowledged valid drafts. Late players spectate until the next eligible round. A permanent room is an entry point, never a simulated player.

The server verifies ballot ownership, phase, round and match. Simultaneous room changes use conditional database writes. Room messages pause during timed writing and voting. Community chat and Daily Acro use separate storage. Private and Adults Only matches do not publish scores. Multiplayer seats are human only. Solo retains its computer opponents.

The initial npm scan reported 35 findings, including 3 critical and 14 high. The updated application lockfile returned zero known findings in the follow-up scan. The admin link was removed and administrator configuration moved out of deployed source. Dynamic responses bypass the service worker. A dependency scan cannot establish application security.

## Design and experience

Kept the existing wordmark, robots, skyline and arcade colors. Updated the inner game, mobile controls, chat and connection feedback. Reviewed representative screens including the lobby, writing, ballots, results and winner. The last private-room run used Chromium at four viewport sizes with eight concurrent sessions. Axe found no violations and the document had no horizontal overflow on the four writing screens tested.

| Width and height | Local load | LCP observed | Cumulative shift observed |
| --- | ---: | ---: | ---: |
| 390 × 844 | 82 ms | No sample | 0.0231 |
| 1280 × 800 | 230 ms | 344 ms | 0.0073 |
| 768 × 1024 | 343 ms | 1744 ms | 0.0001 |
| 844 × 390 | 281 ms | 1704 ms | 0.0002 |

These single-run measurements cover navigation into the local lobby and observation through writing. The shift observer sums shifts without recent input. Results are directional and cannot establish production Core Web Vitals.

## Production checks

All [31 Node checks](qa/results/tests.txt) passed. TypeScript checking and the production build succeeded. A three-session browser match reached the face-off, winner and rematch. A separate [eight-session browser test](qa/results/browser.txt) exercised a private invite, simultaneous submissions, omission of each player's own answer, voting and results on local Worker and D1. Full matches at each size from two through eight were exercised by the engine tests. After deployment the arcade, lobby, instructions, hashed game script, manifest and service worker returned HTTP 200.

## Remaining risks

Guest tokens identify browser storage. A person can switch browsers or clear storage. Age confirmation is self-declared. Mute and block preferences are local. Rate limits scoped to a Worker instance cannot replace distributed abuse controls. Room moderation includes reporting and room deletion. Establish moderation coverage before a large public promotion.

Leaderboard publishing can be incomplete after a partial database failure. Device stats depend on viewing the end of a match. A draft that never reaches the server cannot be recovered there. Authentication must come from trusted hosting infrastructure. Verify owner access separately before relying on moderation.

Physical phone keyboards, installed mode on iOS and Android, full screen reader and switch navigation, all button and device combinations, load testing, live INP and Lighthouse scores remain unverified. No WCAG certification, penetration test or legal clearance is claimed. The existing game name and artwork were preserved. Confirm rights to the name, artwork and audio before commercial distribution. No new rights to third-party material are granted.
