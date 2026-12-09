"""Self-check for the byte maths and the auth/POT wiring. Run: python extractor/test_server.py

Needs no yt-dlp and no network — resolve() imports yt-dlp lazily for this reason.
"""

import inspect
import os
import tempfile

import server
from server import CLIENT_CHAINS, cookies_state, expiry_of, prune_player_cache, resolve, warm_yt_dlp, ExtractorHandler

# The POT provider must be wired in, or every resolve from a datacenter IP
# hits YouTube's bot-check with nothing to get past it.
assert "youtubepot-bgutilhttp" in inspect.getsource(resolve)

# The client rotation list must actually contain client names to try.
assert CLIENT_CHAINS and all(chain for chain in CLIENT_CHAINS)

# The token check must still gate every request, or this becomes an open
# proxy for anyone who finds the URL.
assert "compare_digest" in inspect.getsource(ExtractorHandler.do_GET)

# Missing cookies have to be visible from /health. Without this the whole
# failure is silent: every resolve fails the bot check while status stays "ok",
# so the app just refuses to play YouTube with nothing to point at.
assert "cookies" in inspect.getsource(ExtractorHandler._health)
assert cookies_state() == "unset"  # YOUTUBE_COOKIES_FILE is unset in this process
server.COOKIES_FILE = __file__  # this file exists and is readable/writable
assert server.cookies_state() == "ok"
server.COOKIES_FILE = f"{__file__}.nope"
assert server.cookies_state() == "missing"
server.COOKIES_FILE = ""

# The Range the app sent is forwarded to googlevideo and its response streamed
# straight back. Re-requesting the bytes past the first MiB as separate ranged
# GETs was measured slower than one open-ended read, so nothing here may
# re-open the media URL once it has a response in hand.
_body = inspect.getsource(ExtractorHandler.do_GET)
assert _body.count("urlopen") == 1

# The 4.2s-per-resolve preprocessed-player cache must stay switched on. yt-dlp
# ships it off, so this is the whole reason a warm resolve is ~5s and not ~9s.
assert "_ENABLE_PREPROCESSED_PLAYER_CACHE = True" in inspect.getsource(warm_yt_dlp)
# ...and resolve() has to warm it before building a YoutubeDL, or the first
# request after a boot that beats the warm-up thread writes no cache entry.
assert "warm_yt_dlp()" in inspect.getsource(resolve)

# Pruning keeps the newest player, because entries are ~4MB each and YouTube
# rotates its player every few days.
with tempfile.TemporaryDirectory() as _dir:
    def _entry(name, when):
        path = os.path.join(_dir, name)
        with open(path, "w") as f:
            f.write("x")
        os.utime(path, (when, when))
        return path

    prune_player_cache(_dir, "v1")  # records which versions own what follows
    old, new = _entry("player,3Aold.json", 1000), _entry("player,3Anew.json", 2000)
    keeper = _entry("lib.json", 1000)  # the solver script, not a player
    prune_player_cache(_dir, "v1")
    assert not os.path.exists(old) and os.path.exists(new) and os.path.exists(keeper)

    # A solver-version change drops even the newest: feeding a preprocessed
    # player to a version that cannot parse it would fail every resolve.
    prune_player_cache(_dir, "v2")
    assert not os.path.exists(new) and os.path.exists(keeper)

    # Pruning an empty (or brand-new) cache dir is not an error.
    prune_player_cache(os.path.join(_dir, "unborn"), "v1")

# The URL states its own deadline; a margin keeps us off the edge.
assert expiry_of("https://x/videoplayback?expire=2000000000&n=1") == 2000000000 - 300
assert expiry_of("https://x/videoplayback?no-expiry=1") > 0

print("extractor self-check passed")
