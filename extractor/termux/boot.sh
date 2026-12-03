#!/data/data/com.termux/files/usr/bin/bash
# Installed by setup.sh into ~/.termux/boot/start-extractor.sh — Termux:Boot
# runs every *.sh file in ~/.termux/boot/ automatically when the phone boots.
# Requires the Termux:Boot app (installed separately, same F-Droid source as
# Termux) and the Termux:API app (for termux-wake-lock below), both granted
# autostart permission by Android.

termux-wake-lock   # stop Android's doze/battery-saver from suspending the CPU

sshd               # headless management: ssh in to check logs / the tunnel URL

# cloudflared is a Go binary; Go's own built-in DNS resolver tries a raw UDP
# query to a local nameserver on :53, which doesn't exist on Android (it
# resolves DNS a different way entirely) — fails with "connection refused"
# on an address that looks fine otherwise. Forcing cgo makes it use the same
# system resolution path git/curl/pip already use successfully.
export GODEBUG=netdns=cgo

export EXTRACTOR_TOKEN="__EXTRACTOR_TOKEN__"
export PORT=8080

BRIDGE_URL="__BRIDGE_URL__"
BRIDGE_URL="${BRIDGE_URL%/}"  # tolerate a trailing slash so "/api/report" below never doubles up
BRIDGE_SECRET="__BRIDGE_SECRET__"

# Reports to the Vercel bridge (bridge/README.md), if one is configured —
# updates Cloudflare's EXTRACTOR_URL automatically on a URL change, and keeps
# the in-app dashboard's "last checked" fresh otherwise. A blank BRIDGE_URL
# (never set up, or skipped) just means these are no-ops.
report_to_bridge() {
  [ -z "$BRIDGE_URL" ] && return
  local url="$1"
  local health
  health=$(curl -fsS --max-time 5 "http://localhost:$PORT/health" 2>/dev/null || echo 'null')
  curl -fsS --max-time 10 -X POST "$BRIDGE_URL/api/report" \
    -H "Content-Type: application/json" \
    -H "x-bridge-secret: $BRIDGE_SECRET" \
    -d "{\"url\":\"$url\",\"health\":$health}" \
    >> ~/bridge-report.log 2>&1
}

cd ~/extractor

# Crash-restart loop: a yt-dlp/network hiccup should not take the server down
# for good on a device nobody is watching.
( until python server.py >> ~/extractor.log 2>&1; do sleep 5; done ) &

# Cloudflare quick tunnel: no account, no domain needed, but the hostname it
# gets assigned changes every time this restarts (including every reboot) —
# see README.md. Its stdout prints the assigned URL on one line; grab just
# that, log it (timestamped, readable over SSH), and report it to the bridge.
(
  while true; do
    cloudflared tunnel --url http://localhost:8080 2>&1 | while read -r line; do
      echo "$line" >> ~/cloudflared.log
      if [[ "$line" == *trycloudflare.com* ]]; then
        # Requires a hyphen in the subdomain — the real assigned hostname is
        # always two-or-more hyphenated words (e.g. legislative-aaa-bbb); this
        # is what excludes cloudflared's own "api.trycloudflare.com" (its
        # registration endpoint, mentioned in several log lines) from being
        # mistaken for a real tunnel URL.
        url=$(echo "$line" | grep -oE 'https://[a-zA-Z0-9]+-[a-zA-Z0-9-]+\.trycloudflare\.com')
        if [ -n "$url" ]; then
          echo "$(date -Iseconds)  $url" >> ~/extractor-url.log
          report_to_bridge "$url"
        fi
      fi
    done
    sleep 5
  done
) &

# Periodic heartbeat so "last checked" on the dashboard stays current between
# URL changes, not just at boot/reconnect.
(
  while true; do
    sleep 120
    current_url=$(tail -n1 ~/extractor-url.log 2>/dev/null | awk '{print $2}')
    [ -n "$current_url" ] && report_to_bridge "$current_url"
  done
) &
