# Extractor bridge (Vercel)

Closes the one manual step left in `extractor/termux/README.md`: the phone's
Cloudflare quick tunnel gets a new URL every restart, and someone has to
notice and update `EXTRACTOR_URL` in the Cloudflare Pages dashboard. This
small API does that automatically, and gives the in-app dashboard something
stable to poll instead of the phone's ever-changing tunnel directly.

```
phone (boot.sh) --POST /api/report--> this bridge --PATCH + retry--> Cloudflare Pages
                                            |
                      Cloudflare Pages Function (health.ts) --GET /api/health--> this bridge
```

## Deploy

1. On [vercel.com](https://vercel.com), create a new project from this repo,
   **set the project's Root Directory to `bridge`** (Vercel asks for this
   during import — it's what lets this live in the same repo as everything
   else and deploy independently).
2. [Marketplace](https://vercel.com/marketplace?category=storage&search=redis)
   > **Upstash** (Redis) > connect it to this project. (Vercel's own
   first-party KV product is retired; this is the current replacement.) This
   provisions `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN`
   automatically — nothing to copy by hand.
3. Settings > Environment Variables — add the rest from `.env.example`:
   `BRIDGE_SECRET` (make one up, long and random), `CLOUDFLARE_API_TOKEN`,
   `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_PAGES_PROJECT` (see `.env.example`
   for exactly where each Cloudflare value comes from).
4. Deploy. Note the resulting `https://<project>.vercel.app` URL — that's
   what goes into the phone's setup as `BRIDGE_URL`.

## Wiring up the phone and the main app

- **Phone**: `extractor/termux/setup.sh` prompts for `BRIDGE_URL` and
  generates a `BRIDGE_SECRET` the same way it already generates
  `EXTRACTOR_TOKEN` — paste the Vercel URL in when asked, and paste the
  printed `BRIDGE_SECRET` into this Vercel project's env vars (step 3 above)
  so both sides agree on it.
- **Cloudflare Pages**: set `BRIDGE_URL` (this bridge's URL) and
  `BRIDGE_SECRET` (the same value) as env vars on the `musu-player` Pages
  project — `functions/api/youtube/health.ts` uses them to read
  `/api/health` from here instead of hitting the phone directly.

## Endpoints

- `POST /api/report` (phone → here): `{ url, health? }`, header
  `x-bridge-secret`. Stores the latest state; if `url` changed since last
  time, updates `EXTRACTOR_URL` on the Cloudflare Pages project and retries
  its latest production deployment (env var changes alone don't go live
  until the next deployment — see `lib/cloudflare.ts`'s comment for why).
- `GET /api/health` (Cloudflare Pages → here): returns the last-reported
  health, minus the phone's actual URL — that stays as internal to this
  bridge as the extractor box already is to the main app.

## Local testing

`vercel dev` from inside `bridge/` (needs `vercel login` and `vercel link`
first) runs both endpoints locally against the same Upstash store as
production — there's no separate local-only option.
