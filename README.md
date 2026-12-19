# Acrophobia

[![Acrophobia robot arcade artwork](public/acrophobia-og.png)](https://acrophobia.lol/)

[Play the game](https://acrophobia.lol/) · [Play in Mosky Arcade](https://mosky.app/?play=acrophobia) · [How to play](https://acrophobia.smosky.chatgpt.site/how-to-play/)

Turn a set of initials into a phrase, then vote for the best entry. Each vote earns a point. The top two players advance to a final face-off.

- **Online multiplayer** supports 2 to 8 players per room, with public listings and invite codes.
- **Solo arcade** pairs you with three bots.
- **Pass & play** lets 3 or 4 people take turns on one device.

## Run locally

Use Node.js 22.13 or later and npm. From the repository root, run

```sh
npm ci
npm run dev
```

Open the local URL printed by the development server. The root page redirects to the arcade. Run the full server so the client can load the shared match rules.

For multiplayer, provision the Cloudflare D1 binding named `DB` and apply the three numbered SQL migrations in `drizzle/` in ascending order. The local database name in `vite.config.ts` is `site-creator-d1`. Stop the development server before initializing a fresh local database. Build once to generate the local Worker configuration, run the following commands, then restart the development server.

```sh
npm run build
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0000_round_psynapse.sql
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0001_goofy_ozymandias.sql
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0002_watery_ben_grimm.sql
```

Run `npm run build` for a production build.

## Deployment and administration

Supply your own project ID in `.openai/hosting.json` when publishing through Sites. Use a separate D1 database for your deployment. This repository contains no live room or player data.

Room administration requires a trusted authentication layer that sets the signed-in user headers read by `app/chatgpt-auth.ts`. Configure the Worker secret `ACRO_ADMIN_EMAIL_SHA256` with the lowercase hexadecimal SHA-256 digest of the administrator’s trimmed, lowercase email address. Admin access remains off until configured. Keep the value outside source control.

## Source map

| Directory | Contents |
| --- | --- |
| `public/arcade/` | Menu, artwork, audio, solo and local play, online client |
| `app/api/` | Room engine, player presence, shared rules and admin endpoints |
| `app/admin/` | Room management |
| `lib/` | Match rules, name checks, admin access and shared helpers |
| `drizzle/` | Database migrations |

## Multiplayer and community

The room API owns deadlines, eligibility and scoring. Requests carry a private browser seat token. Updates compare the stored room version before writing and retry conflicting changes. A reconnecting player can recover a valid draft while the seat is reserved. Only a draft received before the deadline can be automatically submitted. Late arrivals watch until the next eligible round. Chat pauses during writing and voting.

Each vote earns one point. Two players can award the other phrase a point or pass. The top two qualify by total points, then most recent round points, then existing roster order. Only the final ballot decides the match. A positive tie produces shared winners and zero votes produces no winner.

The seven themed rooms open on demand. Adults Only asks for age confirmation. Daily Acro rotates at midnight UTC. Guest identity and personal records depend on browser storage. The community API initializes its additional tables on demand. Public chat history expires after one day and reports after 30 days on subsequent writes. Public scores and daily submissions persist for rankings.

## Release checks

Run `npm test`, `npx tsc --noEmit --incremental false` and `npm run build`. With the local migrations applied, run `npm start -- --port 8787` in one terminal. In another terminal run `npm ci --prefix qa` and `node qa/browser.cjs`. The isolated Chromium test uses only the local Worker. Set CHROME_PATH to use a compatible local Chromium binary. See [the release audit](AUDIT.md) for scope and limitations.

Keep the database binding and admin secret in the hosting environment. Deploy server and static assets together. After deployment verify the arcade, lobby, private invite and moderator authentication. Retain a previous working version and a database backup before deploying database changes.

## Player feedback and analytics

Open Contact & feedback on the arcade or lobby to report an issue, send a private message or propose a category. Email and diagnostic details are optional. Use the same panel to turn off browser analytics. Global Privacy Control disables them by default. A separate random identifier is hashed on the server. Reports can include a private room code only if the player chooses to attach diagnostics.

The owner dashboard at /admin shows anonymous online match totals separately from browser participation. An unfinished match is one with no recorded finish two hours after it started. Visible session time is sampled once per minute and on backgrounding. Browser statistics can be affected by repeat visits, browser storage resets, offline play and blocked requests. Match counts are independent of personal analytics and contain no player identifiers.

Inbox messages are stored in D1 for review. Reply links open the owner's mail app. Category approval creates an editorial queue for future releases. It does not publish user-written content automatically. Event and message cleanup runs on subsequent traffic, with 31-day and 90-day windows respectively. Run node qa/feedback.cjs against the local Worker to check all three forms, keyboard dismissal, analytics preferences and denied dashboard access.
