# Running the extractor on a phone (Termux)

Turns a spare Android phone into an always-on extractor box. The whole point
is the phone's **residential IP** — the one kind of IP YouTube's bot-check
actually trusts — which a datacenter box (Cloud Run, a VPS) doesn't have, and
which is what every earlier version of this extractor was fighting VPNs and
proof-of-origin tokens to fake. No VPN needed here; the real thing is free.

## What you need

- The phone (tested against a Samsung Galaxy M21 / SM-M215F), on your home
  WiFi, charging permanently (a cracked/broken screen is fine — nothing here
  needs a display).
- From **F-Droid**, not the Play Store (Play Store Termux is deprecated and
  can't install packages correctly):
  - [Termux](https://f-droid.org/packages/com.termux/)
  - [Termux:Boot](https://f-droid.org/packages/com.termux.boot/) — runs a
    script automatically when the phone boots, so the server comes back by
    itself after a power cut or OS update with nobody touching the phone.
  - [Termux:API](https://f-droid.org/packages/com.termux.api/) — provides
    `termux-wake-lock`, which stops Android's battery optimization from
    suspending the process in the background.

## Setup

1. Open Termux, grant it storage permission if asked, then:
   ```
   pkg install git -y
   git clone <this-repo-url> spothub
   cd spothub
   bash extractor/termux/setup.sh
   ```
2. **Open the Termux:Boot app once.** Just launch it, see its one screen, done
   — but skip this and Android never registers its boot listener at all, so
   `~/.termux/boot/start-extractor.sh` silently never runs on reboot no
   matter how correct the script itself is. This is separate from installing
   the app and easy to miss since nothing prompts for it.
3. Follow setup.sh's printed next steps exactly — in particular:
   - **Battery**: Android Settings > Apps > Termux > Battery > **Unrestricted**
     — **and the same for Termux:Boot**, since Android treats it as its own
     app. Skipping either is the #1 reason a "headless always-on server"
     silently stops responding after a few hours — Android just kills the
     background process to save power.
   - **Autostart permission**: some Android skins (MIUI, OneUI, etc.) have a
     separate "allow autostart" toggle per app beyond the standard battery
     setting — check Settings > Apps > Termux (and Termux:Boot) for it if the
     boot script doesn't run after a reboot.
4. Before rebooting, you can test the script itself without waiting on a
   reboot: `bash ~/.termux/boot/start-extractor.sh` runs exactly what Boot
   would run, in your current session.
5. Reboot the phone once. This is the real test: unplug/replug or
   Settings > System > Reboot, then wait ~30s and confirm via SSH (see below)
   that the server and tunnel came up on their own, with no app opened.

## Getting the public URL

`cloudflared` runs a **quick tunnel** — no Cloudflare account or domain
needed, but the random `*.trycloudflare.com` hostname it's assigned **changes
every time it restarts**, including every phone reboot. There's no way to
avoid this without a domain (see "Upgrading" below).

**Automatic (recommended)**: deploy `bridge/` to Vercel first (see
`bridge/README.md`), then give `setup.sh` its URL when prompted. From then on,
`boot.sh` reports every new tunnel URL to the bridge, which updates
`EXTRACTOR_URL` on the Cloudflare Pages project and redeploys it — nothing to
do by hand, including across reboots.

**Manual (if you skipped the bridge)**: SSH in and read the current URL
yourself.

```
ssh u0_a<uid>@<phone's-LAN-IP> -p 8022
cat ~/extractor-url.log
```

(Run `whoami` in Termux once if you don't know your `u0_a<uid>` username; find
the phone's LAN IP in its WiFi settings, or `ip addr` in Termux.)

Take the newest URL in that log and set it as `EXTRACTOR_URL` in the
Cloudflare Pages dashboard (Settings > Environment variables, both Production
and Preview), alongside the `EXTRACTOR_TOKEN` printed once by `setup.sh`.
**Every time the phone reboots, repeat this** — check the log, update the env
var if the URL changed. (Re-run `setup.sh` any time to add the bridge later
and stop doing this by hand.)

## Health and logs

- `~/extractor.log` — the Python server's own stdout/stderr (yt-dlp errors,
  POT token activity).
- `~/cloudflared.log` — the tunnel's raw output.
- `~/extractor-url.log` — just the timestamped URL history.
- `~/bridge-report.log` — the bridge's response to each report (only present
  if `BRIDGE_URL` was set) — check here first if the dashboard looks stale.
- `GET /health` on the extractor itself reports `{"status": "ok", "uptime_s":
  ..., "bgutil": "up"|"down"}`. `functions/api/youtube/health.ts` serves this
  to the in-app Settings > Server health section, via the bridge if
  configured or by asking the phone directly otherwise.

## Upgrading to a stable URL

If you ever add a domain to Cloudflare, the bridge (or the manual SSH step)
goes away entirely: create a named tunnel (`cloudflared tunnel create`,
`cloudflared tunnel route dns`) instead of a quick tunnel, and change one line
in `~/.termux/boot/start-extractor.sh` to use it — the hostname then never
changes again, and `EXTRACTOR_URL` only ever needs to be set once, by hand,
forever.

## Cookies

`server.py` already supports `YOUTUBE_COOKIES_FILE` — export a real YouTube
account's cookies to a file on the phone and set
`export YOUTUBE_COOKIES_FILE="$HOME/extractor/cookies.txt"` in `boot.sh`
(right under the `EXTRACTOR_TOKEN` export) before the server starts.

**Required as of 2026-12-03**, not optional — the residential IP fixed the
datacenter-IP bot-checks, but every client in `CLIENT_CHAINS` (`web`,
`android_vr`, `tv_downgraded`, `web_creator`, `mweb`) started failing with
`Sign in to confirm you're not a bot` / `Please sign in`, even with bgutil
successfully minting PO tokens — confirmed live in `~/extractor.log` against
multiple videos. That's YouTube asking for a real authenticated session, a
different axis than IP reputation or PO tokens, and cookies are the only
thing in this pipeline that answers it.

Use a **secondary/throwaway Google account**, not your main one — an account
whose cookies are replayed by an automated scraper is the one YouTube might
restrict, and your main account's history/recommendations are worth keeping
clean of this traffic anyway. Log that account into youtube.com in a desktop
browser, export cookies with a browser extension (e.g. "Get cookies.txt
LOCALLY") in Netscape format, then get the file onto the phone:

```
scp -P 8022 cookies.txt u0_aXX@<phone-lan-ip>:~/extractor/cookies.txt
```

(swap in your real Termux username/IP — `whoami` / `ip addr` on the phone).
Edit `~/.termux/boot/start-extractor.sh` to add the `YOUTUBE_COOKIES_FILE`
export above, then reboot the phone once to pick it up.
