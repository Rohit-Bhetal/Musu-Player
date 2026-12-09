import copy, glob, hmac, json, os, re, socket, subprocess, threading, time, urllib.error, urllib.parse, urllib.request, sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

# --- Configuration ---
TOKEN = os.environ.get("EXTRACTOR_TOKEN", "")
PORT = int(os.environ.get("PORT", "8080"))
VIDEO_ID_RE = re.compile(r"^[\w-]{11}$")

POT_SERVER_PORT = 4416

os.environ["YT_DLP_POT_PROVIDER_URL"] = f"http://127.0.0.1:{POT_SERVER_PORT}"

COOKIES_FILE = os.environ.get("YOUTUBE_COOKIES_FILE", "")
# Docker clones bgutil to /opt/bgutil (see Dockerfile); Termux has no /opt (no
# root), so setup.sh points this at ~/extractor/bgutil instead via boot.sh.
BGUTIL_MAIN_JS = os.environ.get("BGUTIL_MAIN_JS", "/opt/bgutil/server/build/main.js")

# Client rotation fallback chains. yt-dlp's player_client extracts from every
# client in one list in a single call — it is not itself a fallback, the loop
# in resolve() is. So these are the only genuinely distinct client *sets*;
# permutations of the same set cost the same and can't change the outcome,
# only format merge order, so they're not listed separately.
CLIENT_CHAINS = [
    # mweb first: two back-to-back live resolves (chain=<i> logging below) both
    # showed web/android_vr/tv_downgraded and web_creator failing with "Sign in
    # to confirm you're not a bot" every time, costing ~14s before ever reaching
    # the mweb chain, which succeeded both times. Same clients, just no longer
    # paying for two chains that are reliably losing before the one that wins.
    ["mweb", "tv_downgraded", "web"],
    ["web", "android_vr", "tv_downgraded"],
    ["web_creator", "tv_downgraded", "android_vr"],
]
# shortcut: entry 2 isn't trimmed to ["web"] alone (or dropped, given it's 0/2
# so far) — keep watching chain=<i> in ~/extractor.log; if mweb keeps winning
# over more resolves, cut the losing chains down or out entirely.

CACHE_DIR = os.path.expanduser("~/.cache/yt-dlp")
# yt-dlp writes EJS's preprocessed players into this section of CACHE_DIR,
# under keys starting "player" (see warm_yt_dlp).
PLAYER_CACHE_DIR = os.path.join(CACHE_DIR, "challenge-solver")

_cache: dict[str, dict[str, object]] = {}
_lock = threading.Lock()
_request_semaphore = threading.Semaphore(5)
# YouTube rotates login cookies on every use and yt-dlp writes the rotation
# back to COOKIES_FILE so the session stays alive — but concurrent resolves
# (up to 5, via _request_semaphore) each open that same file independently,
# and two overlapping read-rotate-write cycles silently clobber each other's
# rotation, killing the session in days instead of indefinitely.
_cookie_lock = threading.Lock()
START_TIME = time.time()

EXPIRY_MARGIN_SEC = 300

def expiry_of(url: str) -> float:
    found = re.search(r"[?&]expire=(\d+)", url)
    return float(found.group(1)) - EXPIRY_MARGIN_SEC if found else time.time() + 1800

def prune_player_cache(directory: str, stamp: str, keep: int = 1) -> None:
    """Keeps the newest `keep` preprocessed players, and keeps none at all when
    `stamp` (the versions that wrote them) has changed.

    Both halves are what yt-dlp wanted before it would enable this cache
    itself. Entries are ~4MB each and a new one is written every time YouTube
    rotates its player, so without a cap they accumulate on a phone forever.
    And a preprocessed player written by one solver version is not guaranteed
    to parse under another, which would fail *every* resolve rather than just
    the first — so an upgrade throws the lot away and re-preprocesses once.
    """
    marker = os.path.join(directory, "written-by")
    try:
        os.makedirs(directory, exist_ok=True)
        written_by = ""
        if os.path.isfile(marker):
            with open(marker) as f:
                written_by = f.read()
        # "player*" and not the full encoded key: yt-dlp percent-encodes the
        # player URL into the filename, but never the literal prefix.
        entries = sorted(glob.glob(os.path.join(directory, "player*.json")), key=os.path.getmtime)
        for stale in entries if written_by != stamp else entries[:-keep]:
            os.unlink(stale)
        with open(marker, "w") as f:
            f.write(stamp)
    except OSError as e:
        # A cache we failed to prune still resolves; it just grows. Never fatal.
        print(f"player cache prune failed: {e}", file=sys.stderr)

_warmed = threading.Event()

def warm_yt_dlp() -> None:
    """Imports yt-dlp and turns on EJS's preprocessed-player cache.

    yt-dlp ships that cache off — "currently disabled as files are large and we
    do not support rotation" (jsc/_builtin/ejs.py) — so every resolve re-runs
    node over YouTube's whole player JS to preprocess it again. Measured on the
    phone: 4.2s of a 9.4s resolve, paid per video even though the result
    depends only on the player URL, which YouTube rotates every few days.
    Turning it on makes a warm resolve ~5.0s; prune_player_cache above is the
    size cap and the rotation handling it was missing.
    """
    import yt_dlp

    try:
        from yt_dlp.extractor.youtube.jsc._builtin import vendor
        from yt_dlp.extractor.youtube.jsc._builtin.ejs import EJSBaseJCP
    except ImportError as e:
        # The Dockerfile pins a SABR fork rather than the phone's release, so
        # an EJS-less yt-dlp is reachable here. Slow resolves, not no resolves.
        print(f"EJS player cache unavailable, resolves stay slow: {e}", file=sys.stderr)
        return

    EJSBaseJCP._ENABLE_PREPROCESSED_PLAYER_CACHE = True
    if not _warmed.is_set():
        _warmed.set()
        prune_player_cache(PLAYER_CACHE_DIR, f"{yt_dlp.version.__version__} {vendor.VERSION}")

def bgutil_is_up() -> bool:
    try:
        with socket.create_connection(("127.0.0.1", POT_SERVER_PORT), timeout=0.5):
            return True
    except OSError:
        return False

def cookies_state() -> str:
    """Cookies stopped being optional when the yt-dlp fork pin moved: without
    them every chain in CLIENT_CHAINS comes back "Sign in to confirm you're
    not a bot". That failure is invisible from the app — /health still says ok
    and bgutil is still up, so a song simply does not play and Settings >
    Server health shows everything green. Reported here so it is one glance
    instead of an afternoon."""
    if not COOKIES_FILE:
        return "unset"
    if not os.path.isfile(COOKIES_FILE):
        return "missing"
    # yt-dlp writes the rotated session back on every use, so read-only means
    # the cookies work right now and die at the next rotation.
    if not os.access(COOKIES_FILE, os.R_OK | os.W_OK):
        return "unwritable"
    return "ok"

def resolve(video_id: str) -> tuple[str, dict[str, str]]:
    """Resolves the video URL using client rotation and POT solver.
    Returns the URL alongside the http_headers yt-dlp attached to this format —
    some clients' URLs are pinned to the User-Agent they were requested with,
    so a plain urllib request without them gets a 403 from googlevideo."""
    now = time.time()
    with _lock:
        hit = _cache.get(video_id)
        if hit and hit["expiry"] > now:
            return hit["url"], hit["headers"]
        for key in [k for k, v in _cache.items() if v["expiry"] <= now]:
            del _cache[key]

    warm_yt_dlp()
    from yt_dlp import YoutubeDL

    base_opts = {
        # YouTube now force-SABRs most audio-only formats; SABR responses are a
        # protobuf-framed stream this proxy can't parse, so excluding "sabr" here
        # keeps the result to a plain byte-rangeable URL, falling back to a
        # combined (video+audio) progressive format if that's all that's left.
        "format": "bestaudio[ext=m4a][protocol!*=sabr]/bestaudio[protocol!*=sabr]/best[protocol!*=sabr]",
        "quiet": True,
        "no_warnings": True,
        "noplaylist": True,
        "cachedir": CACHE_DIR,
        "extractor_args": {
            "youtubepot-bgutilhttp": {"base_url": [f"http://127.0.0.1:{POT_SERVER_PORT}"]},
            # initial_data is the /youtubei/v1/next call: title, description,
            # related videos. ~1s of every resolve for metadata nothing here
            # reads — only info["url"] and info["http_headers"] are used.
            "youtube": {"player_skip": ["webpage", "initial_data"]},
        },
        "js_runtimes": {"node": {}},  # dict of {runtime: config}, not a bare list
        "remote_components": ["ejs:github"],
    }

    if COOKIES_FILE:
        base_opts["cookiefile"] = COOKIES_FILE

    last_error = None
    for i, client_chain in enumerate(CLIENT_CHAINS):
        attempt_start = time.time()
        # deepcopy, not copy: base_opts["extractor_args"]["youtube"] is a nested
        # dict a shallow copy would share across iterations — harmless only
        # because player_client gets overwritten before being read every pass.
        opts = copy.deepcopy(base_opts)
        opts["extractor_args"]["youtube"]["player_client"] = client_chain

        try:
            with _request_semaphore, _cookie_lock:
                # A request that waited out this lock may be behind one that
                # already resolved this same video (prefetch-then-skip is the
                # common case) — use that instead of re-extracting from scratch.
                with _lock:
                    hit = _cache.get(video_id)
                    if hit and hit["expiry"] > time.time():
                        return hit["url"], hit["headers"]
                with YoutubeDL(opts) as ydl:
                    info = ydl.extract_info(f"https://www.youtube.com/watch?v={video_id}", download=False)

            url = info.get("url")
            if url:
                headers = info.get("http_headers") or {}
                with _lock:
                    _cache[video_id] = {"url": url, "headers": headers, "expiry": expiry_of(url)}
                print(f"chain={i} ok in {time.time() - attempt_start:.1f}s v={video_id}", file=sys.stderr)
                return url, headers
        except Exception as e:
            last_error = e
            print(f"chain={i} {client_chain} failed in {time.time() - attempt_start:.1f}s: {e}", file=sys.stderr)
            continue

    raise last_error or Exception("All client chains failed")

def start_bgutil():
    """Starts the bgutil POT server in a background thread."""
    def run_bgutil():
        try:
            subprocess.run(["node", BGUTIL_MAIN_JS], check=True)
        except Exception as e:
            print(f"bgutil failed: {e}", file=sys.stderr)

    t = threading.Thread(target=run_bgutil, daemon=True)
    t.start()


def wait_for_pot_server(timeout: float = 10.0) -> None:
    """Blocks until bgutil's port actually accepts connections — a fixed
    sleep races its ~1-2s Node.js startup on a cold instance."""
    deadline = time.time() + timeout
    while time.time() < deadline:
        if bgutil_is_up():
            return
        time.sleep(0.2)
    print("WARNING: bgutil POT server did not come up in time; resolves may 403", file=sys.stderr)


class ExtractorHandler(BaseHTTPRequestHandler):
    def log_message(self, format, *args):
        pass

    def _fail(self, status: int, message: str) -> None:
        # Not send_error(status, message): that puts message in the HTTP
        # reason phrase, which http.server encodes as latin-1 — yt-dlp's
        # real error text (curly quotes etc.) crashes the whole connection
        # there instead of just reporting the error.
        body = message.encode()
        self.send_response(status)
        self.send_header("Content-Type", "text/plain; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def _health(self) -> None:
        body = json.dumps({
            "status": "ok",
            "uptime_s": round(time.time() - START_TIME, 1),
            "bgutil": "up" if bgutil_is_up() else "down",
            "cookies": cookies_state(),
        }).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Access-Control-Allow-Origin", "*")
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        parsed = urllib.parse.urlparse(self.path)

        if parsed.path == "/health":
            self._health()
            return

        # Parse URL: /audio?v=ID or /audio/ID
        path_parts = parsed.path.strip("/").split("/")
        query_params = urllib.parse.parse_qs(parsed.query)

        video_id = None

        # Check path segments first
        if len(path_parts) == 2 and path_parts[0] == "audio":
            video_id = path_parts[1]
        # Check query string
        elif "v" in query_params:
            video_id = query_params["v"][0]

        if not video_id or not VIDEO_ID_RE.match(video_id):
            self._fail(400, "Invalid Video ID")
            return

        # Auth Check
        if TOKEN:
            auth_header = self.headers.get("Authorization", "")
            expected = f"Bearer {TOKEN}"
            if not hmac.compare_digest(auth_header, expected):
                self._fail(403, "Forbidden")
                return

        try:
            url, media_headers = resolve(video_id)
        except Exception as e:
            self._fail(500, f"Extraction failed: {e}")
            return

        # googlevideo pins the URL to whichever IP requested it, and to the
        # User-Agent/headers it was issued with.
        req = urllib.request.Request(url, headers=media_headers)
        range_header = self.headers.get("Range")
        if range_header:
            req.add_header("Range", range_header)

        try:
            with urllib.request.urlopen(req, timeout=30) as response:
                self.send_response(response.status)
                for header, value in response.headers.items():
                    if header.lower() not in ("transfer-encoding", "content-encoding"):
                        self.send_header(header, value)

                self.end_headers()

                # Stream the connection already open on exactly these bytes.
                # Everything past the first 1MiB used to be re-requested as its
                # own ranged GET, because an open-ended read was measured at
                # ~32KB/s against 1MiB ranges' 1.5MB/s (docs/MUSIC_SOURCE.md).
                # That throttling was the unsolved `n` URL parameter, which
                # yt-dlp now solves (the node run warm_yt_dlp caches);
                # re-measured on the phone, a 22.4MB track reads open-ended at
                # 17.9MB/s and chunked at 7.1MB/s, so the chunking now only
                # buys 22 extra TCP+TLS handshakes. It also silently dropped
                # the tail of any Range that did not start at 0, since the
                # spans were cut against the partial length as if it were the
                # whole file.
                while True:
                    chunk = response.read(65536)
                    if not chunk:
                        break
                    self.wfile.write(chunk)
        except (BrokenPipeError, ConnectionResetError):
            # Skipping a track aborts this request by design (the Pages proxy
            # forwards the abort), so this is the single most ordinary thing
            # that happens here — and it was filling the only log this box has
            # with tracebacks, 136 of them against 67 resolves. There is also
            # no socket left to send _fail()'s 502 down, which is what actually
            # raised the traceback.
            pass
        except Exception as e:
            self._fail(502, f"Proxy error: {e}")

if __name__ == "__main__":
    if not TOKEN:
        print("WARNING: EXTRACTOR_TOKEN is empty — anyone who finds this host can use it", file=sys.stderr)

    if cookies_state() != "ok":
        print(
            f"WARNING: YouTube cookies are {cookies_state()} (YOUTUBE_COOKIES_FILE) — "
            "every resolve will fail the bot check; see extractor/termux/README.md",
            file=sys.stderr,
        )

    start_bgutil()
    # resolve() warms yt-dlp lazily (so test_server.py can import this module
    # without yt-dlp installed) — pay that import cost here, in the background,
    # instead of on the first real request after every boot/restart.
    threading.Thread(target=warm_yt_dlp, daemon=True).start()
    wait_for_pot_server()

    server = ThreadingHTTPServer(("0.0.0.0", PORT), ExtractorHandler)
    print(f"Server running on port {PORT}")
    server.serve_forever()
