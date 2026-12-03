#!/data/data/com.termux/files/usr/bin/bash
# One-shot installer — run this inside Termux on the phone:
#   bash extractor/termux/setup.sh
# See README.md in this directory for the full walkthrough.
set -e

HERE="$(cd "$(dirname "$0")" && pwd)"

echo "== Installing packages =="
pkg update -y
# Not just update: a freshly-installed nodejs is built against a newer libc++
# than whatever's already on the system, which crashes node with "CANNOT LINK
# EXECUTABLE ... cannot locate symbol" until the existing packages (libc++
# included) are actually upgraded to match, not just the package index.
pkg upgrade -y
pkg install -y python nodejs git openssh termux-api ca-certificates \
  pkg-config pango libjpeg-turbo giflib librsvg
# The last 5 aren't ours — they're what the `canvas` native addon (a
# dependency of bgutil's server, used for its own fingerprinting) needs to
# compile at all; without them `npm ci` fails on `pkg-config pangocairo`
# (then jpeg/gif/rsvg right after, one at a time, if installed piecemeal).

echo "== Installing cloudflared =="
ARCH=$(uname -m)
case "$ARCH" in
  aarch64) CF_ARCH=arm64 ;;
  armv7l|armv8l) CF_ARCH=arm ;;
  *)
    echo "Unsupported architecture: $ARCH — check github.com/cloudflare/cloudflared/releases for an arm build" >&2
    exit 1
    ;;
esac
curl -fsSL -o "$PREFIX/bin/cloudflared" \
  "https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-$CF_ARCH"
chmod +x "$PREFIX/bin/cloudflared"

# cloudflared (a Go binary) insists on reading /etc/resolv.conf, which isn't
# this file on Android — boot.sh runs it under termux-chroot so that path
# maps here instead, which only works if there's something real in it.
printf 'nameserver 1.1.1.1\nnameserver 8.8.8.8\n' > "$PREFIX/etc/resolv.conf"

echo "== Setting up the bgutil POT server =="
mkdir -p ~/extractor
# Safe to re-run: a previous attempt may have gotten this far before failing
# on something later (e.g. the libc++/node mismatch above).
[ -d ~/extractor/bgutil ] || git clone --depth 1 https://github.com/Brainicism/bgutil-ytdlp-pot-provider.git ~/extractor/bgutil
(cd ~/extractor/bgutil/server && npm ci && npx tsc)

echo "== Installing Python dependencies =="
pip install --no-cache-dir bgutil-ytdlp-pot-provider protobug
pip install --no-cache-dir --force-reinstall --no-deps \
  "yt-dlp @ git+https://github.com/coletdjnz/yt-dlp-dev.git@e08d6d84b9ffcf823452464dee375b0d1431332a"

echo "== Installing server.py =="
cp "$HERE/../server.py" ~/extractor/server.py
# server.py's bgutil path defaults to /opt/bgutil/... — Termux has no /opt
# (no root), so point it at where this script actually put it.
sed -i "s#/opt/bgutil/server/build/main.js#$HOME/extractor/bgutil/server/build/main.js#" ~/extractor/server.py

echo "== Installing the boot script =="
INSTALLED=~/.termux/boot/start-extractor.sh
# Re-running this script (e.g. to pick up a boot.sh fix) must not rotate
# these — they're already pasted into Cloudflare Pages and/or Vercel, and
# regenerating them here would silently break that without touching those
# dashboards. Reuse what's already installed; only a brand-new install
# actually needs fresh values.
if [ -f "$INSTALLED" ]; then
  TOKEN=$(sed -n 's/^export EXTRACTOR_TOKEN="\(.*\)"$/\1/p' "$INSTALLED")
  BRIDGE_SECRET=$(sed -n 's/^BRIDGE_SECRET="\(.*\)"$/\1/p' "$INSTALLED")
  EXISTING_BRIDGE_URL=$(sed -n 's/^BRIDGE_URL="\(.*\)"$/\1/p' "$INSTALLED")
fi
if [ -n "$TOKEN" ] && [ -n "$BRIDGE_SECRET" ]; then
  REUSED_NOTE="unchanged from the last run — nothing to re-paste into any dashboard"
else
  TOKEN=${TOKEN:-$(head -c32 /dev/urandom | od -An -tx1 | tr -d ' \n')}
  BRIDGE_SECRET=${BRIDGE_SECRET:-$(head -c32 /dev/urandom | od -An -tx1 | tr -d ' \n')}
  REUSED_NOTE="new — save them"
fi

echo
echo "Optional: if you've already deployed bridge/ to Vercel (see bridge/README.md),"
echo "paste its URL to enable automatic EXTRACTOR_URL updates and a server-health"
echo "dashboard. Leave blank to skip for now — you can re-run this script later."
read -rp "Bridge URL (e.g. https://your-project.vercel.app)${EXISTING_BRIDGE_URL:+ [$EXISTING_BRIDGE_URL]}: " BRIDGE_URL
BRIDGE_URL="${BRIDGE_URL:-$EXISTING_BRIDGE_URL}"

mkdir -p ~/.termux/boot
sed -e "s#__EXTRACTOR_TOKEN__#$TOKEN#" \
    -e "s#__BRIDGE_URL__#$BRIDGE_URL#" \
    -e "s#__BRIDGE_SECRET__#$BRIDGE_SECRET#" \
    "$HERE/boot.sh" > ~/.termux/boot/start-extractor.sh
chmod +x ~/.termux/boot/start-extractor.sh

cat <<EOF

================================================================
Setup done. These are $REUSED_NOTE:

  EXTRACTOR_TOKEN   $TOKEN
  BRIDGE_SECRET     $BRIDGE_SECRET
================================================================

Next steps:
  1. Set an SSH password for remote access:  passwd
  2. In Android: Settings > Apps > Termux > Battery > Unrestricted
     (otherwise Android kills this in the background within minutes)
  3. Install the Termux:Boot and Termux:API apps from F-Droid if you haven't
     already (same source as Termux itself — Play Store Termux is deprecated
     and can't install packages correctly)
  4. Reboot the phone once, to confirm everything starts automatically.
EOF

if [ -z "$BRIDGE_URL" ]; then
  cat <<EOF
  5. SSH in afterward and check the current public URL:
       whoami                          # if you don't know your username yet
       ssh u0_a<uid>@<phone-lan-ip> -p 8022
       cat ~/extractor-url.log
  6. Set EXTRACTOR_URL (that URL) and EXTRACTOR_TOKEN (printed above) in the
     Cloudflare Pages dashboard env vars — Production and Preview both.
  (No BRIDGE_URL given, so steps 5-6 stay manual. Deploy bridge/ and re-run
  this script to automate them later.)
EOF
else
  cat <<EOF
  5. In the Vercel project's env vars, set BRIDGE_SECRET to the value above.
  6. In the Cloudflare Pages dashboard, set BRIDGE_URL=$BRIDGE_URL and
     BRIDGE_SECRET (same value) — functions/api/youtube/health.ts uses these
     to read Settings > Server health. EXTRACTOR_URL itself now updates
     automatically whenever the tunnel reconnects.
EOF
fi
