# Acrophobia

[![Acrophobia robot arcade artwork](public/acrophobia-og.png)](https://acrophobia.smosky.chatgpt.site/arcade/)

[Play the game](https://acrophobia.smosky.chatgpt.site/arcade/) · [How to play](https://acrophobia.smosky.chatgpt.site/how-to-play/)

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
