#!/data/data/com.termux/files/usr/bin/bash
# Installed by setup.sh into ~/.termux/boot/start-extractor.sh — Termux:Boot
# runs every *.sh file in ~/.termux/boot/ automatically when the phone boots.
# Requires the Termux:Boot app (installed separately, same F-Droid source as
# Termux) and the Termux:API app (for termux-wake-lock below), both granted
# autostart permission by Android.

termux-wake-lock   # stop Android's doze/battery-saver from suspending the CPU

sshd               # headless management: ssh in to check logs / the tunnel URL

# cloudflared is a Go binary, and Go's resolver insists on reading the
# absolute path /etc/resolv.conf — which on Android isn't Termux's own
# $PREFIX/etc/resolv.conf, it's the real system path, unreadable the normal
# way, so Go falls back to querying a nonexistent local nameserver at
# [::1]:53. termux-chroot (below, wrapping the cloudflared call itself) is
# what actually fixes this: it remaps the filesystem so /etc/resolv.conf
# resolves to Termux's own copy, which setup.sh points at a real public
# nameserver. (GODEBUG=netdns=cgo does NOT fix this — the official release
# binary has no cgo resolver compiled in, confirmed not to help.)
#
# Fixing DNS this way exposes a second, same-shaped problem: Go's TLS
# verification also insists on standard CA-bundle paths that don't carry
# over into the chroot, so cloudflared can resolve api.trycloudflare.com
# fine but then fails with "x509: certificate signed by unknown authority".
# SSL_CERT_FILE below (Termux's own CA bundle, from the ca-certificates
# package) is the documented fix for that half.

export EXTRACTOR_TOKEN="__EXTRACTOR_TOKEN__"
export PORT=8080
# server.py's default (/opt/bgutil/...) is the Docker path — Termux has no
# /opt (no root), so point it at where setup.sh actually cloned bgutil.
export BGUTIL_MAIN_JS="$HOME/extractor/bgutil/server/build/main.js"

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
    termux-chroot SSL_CERT_FILE="$PREFIX/etc/tls/cert.pem" cloudflared tunnel --url http://localhost:8080 2>&1 | while read -r line; do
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
