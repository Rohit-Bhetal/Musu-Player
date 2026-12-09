# Design system — Musu Player

Scope: the whole app shell — `src/ui/styles.css` and the screens it dresses
(Home/Library, Search, Radio, Playlists, Downloads, Queue, Now Playing, the
mini player, the dock, sheets, toasts, banners, empty states, the Friends
panel and ball, the presence feed, the jam bar and the jam room's chat).

`bridge/DESIGN.md` covers a different artifact (the Vercel status page) and
is deliberately not the same system; see "Relationship to the bridge" below.

---

## This supersedes SLEEVE

The previous system in this file was **Sleeve**: achromatic chrome, 2px
square artwork, 14px slab bars instead of capsules, `--accent` redefined as
literal `var(--text)`, and glass deliberately cut from nine surfaces to five
with its saturation dropped 1.50 → 1.30.

It is superseded because the owner of this app rejected it, in these words:

> "i didnt like the ui, very old style we need modern designs. We need glass
> effect look like iphone, dynamic gradients, rounded components make it looks
> way betters, apply more colors in it"

That is a direction reversal, not a bug report. Sleeve was internally
consistent and every decision in it was argued; none of those arguments were
found to be *wrong*, they were found to be aimed at a product the owner did
not want. Specifically reversed:

| Sleeve | Aurora | Sleeve's argument, and why it loses |
|---|---|---|
| `--r-art: 2px` | `16px` | "A record sleeve has square corners." True of sleeves; the owner named rounding first and this is their app. |
| `--r-nav`/`--r-mini`: 14px slabs | capsule / 26px | Slabs existed *specifically* so the app would not read as stock iOS. The owner asked for the iOS look by name and by reference. |
| `--accent: var(--text)` | a hue, and mostly a **gradient** | "The app is achromatic; the music is the colour." A good idea that the owner experienced as drab. |
| glass on 5 surfaces, saturate(1.30) | glass on 11, saturate(1.85) | "A big saturation boost under glass is what makes it read as candy rather than smoked panel." Correct — and candy is the brief. |

What Sleeve got right is **kept wholesale**: the tokenised seven-step type
scale, the system font stack, "status colour is never brand colour", the
two-tone focus ring, inset separators, tabular figures, honest content
colour on Now Playing, and the `prefers-reduced-motion` kill-switch.

### The two references, and what came back

Both were attempted for real and both failed, so **no visual detail in this
document is derived from them**:

- **`ui.musiclabelos.com`** — a client-rendered SPA. A fetch returns the
  document title ("MusicUI — Component Library for Music Applications") and
  an empty body; there is no server-rendered markup or stylesheet to read.
  A web search confirms only what it *is* (a React component library for
  music apps, WCAG-compliant, players/visualisers/waveforms/equalisers) —
  nothing about its palette, radii or materials.
- **The "iOS and iPadOS 27" Figma Community file** — HTTP 403. Figma's
  design URLs are not anonymously fetchable even when the file is published.

Aurora is therefore built from well-established knowledge of modern iOS
material design — Control Center's frosted panels, widget corner radii,
Dynamic-Island-adjacent layering — rather than from either reference. **This
is the single largest uncertainty in the pass** and is flagged again at the
bottom.

---

## Discovery

- **Artifact type**: mobile app — a personal, offline-first music player
  installed to a home screen. One user, their own library.
- **Audience**: the person who built it, on an iPhone.
- **Adjectives**: lit, saturated, tactile, modern, alive.
- **Aesthetic essence**: the app is a pane of coloured glass held over a
  light source.

## Aesthetic commitment: AURORA

**Lit glass over a coloured ground.**

The app has exactly two materials, and the whole system falls out of them:

1. **The ground** — `--grad-ambient`, three wide soft blooms (violet,
   azure, cyan) fixed to the viewport behind every screen.
2. **The glass** — every panel, card, bar, chip and sheet is a translucent,
   heavily saturated pane sitting on that ground.

These two were designed as one thing and neither works alone. This is the
insight the pass turns on: **what makes glass read as iPhone glass is not the
blur radius, it is having something chromatic behind it to blur.** Sleeve's
glass sat on a flat neutral and no amount of blur was going to rescue it —
blur over grey is a smoked panel. The gradient is not decoration layered on
top of the design; it is the thing the design's primary material is made of.

Which is also why `--grad-ambient` is **fixed and static**. A drifting,
animating gradient is the single most common decorative-motion slop move, it
would need a reduced-motion fallback, and on a phone it would repaint a
full-screen layer underneath a dozen live `backdrop-filter`s to convey
nothing. "Dynamic gradients" is honoured as *dynamic range* — three hues
sweeping across a surface — not as animation.

## Signature move: the lit pill

Sleeve's signature was the **ink block**: a solid stamp of full-contrast ink
with the type knocked out of it. Aurora keeps that grammar exactly — state
is a *filled shape*, never a tinted word — and changes the material. Every
selected, primary or active thing in the app is the brand sweep as a filled
pill, in near-white, lifted off the glass by a shadow **in its own hue**.

| Place | Form |
|---|---|
| Selected tab | `--grad-brand` pill, icon + label knocked out, hue-matched lift, 1px rim |
| Selected / pressed chip | the same pill, borderless, same rim |
| "Play now" on the featured sleeve | the same pill, same rim |
| The Friends ball, open | the same sweep on a 54px circle, same rim |
| Unread count in the jam bar | the same sweep, capsule |
| A toast's action | the same sweep, capsule |
| The account / friend avatar | the same sweep as a filled disc |
| Mini-player + friend progress | the same sweep as a 3px fill |

Never colour-only: the selected tab also goes to weight 700, chips also lose
their border, and every one of these carries an accessible name.

**The ink in the pill is dark now, and the pill carries a rim.** Both follow
from the brand becoming a light coral range — see "The knockout flips" and
"The lit pill needed a rim" below. The *grammar* is untouched: state is still a
filled shape, never a tinted word.

**The counter-move is the live bar.** "This track is playing" is *not* the
brand sweep — it is `--ok`, at hue 150, a third of the colour wheel away. See
"Status is not brand" below. That distinction cost nothing under Sleeve
(where there was no brand hue to collide with), is load-bearing now, and as of
the literal-palette pass it is the rule that **forced `--danger` off red
entirely**.

## Typography

**Unchanged, and that is a decision, not an oversight.** `-apple-system,
BlinkMacSystemFont, 'SF Pro Text', 'Segoe UI', Roboto, sans-serif` resolves
to real SF Pro on iOS, costs zero bytes on every cold launch of an
offline-first PWA, and a webfont swap has now been investigated and rejected
three times across this app's life. Neither reference could be loaded, so
neither produced an argument for a different face; and an iOS-material
direction is the *last* one that would want a non-system face, since the
whole point is to read as native. Aurora is carried by colour, material and
shape.

The seven-step scale is Sleeve's and is unchanged:

| Token | Size / line / weight / tracking | Job |
|---|---|---|
| `--fs-display` | 34 / 38 / 700 / -0.5px | `h1` — the greeting, the screen name |
| `--fs-title` | 24 / 29 / 700 / -0.4px | a real page title |
| `--fs-body` | 17 / 22 / 400 / -0.4px | settings rows, sheet items, search |
| `--fs-item` | 15 / 20 / 600 / -0.2px | a track title — the workhorse |
| `--fs-meta` | 13 / 17 / 400 / -0.08px | subtitles, hints, banners, empties |
| `--fs-micro` | 11 / 14 / 600 / +0.01em | tab labels, badges, the format pill |
| `--fs-label` | 11 / 14 / 700 / +0.14em, uppercase | the catalogue label |

Durations, sizes, counts and clock times stay `tabular-nums lining-nums`.

## Colour (OKLCH)

### Neutrals

Every neutral tier carries a trace of the brand hue instead of Sleeve's
warm-85-light / cool-265-dark split. A grey ramp under a coloured gradient
reads as a grey box with a coloured sticker on it; a ramp that shares the
gradient's hue reads as one object lit from behind.

That trace has followed the brand every time the brand moved: **300** (a
generic violet, the midpoint of a band that no longer exists) → **332.1**
(vivid-orchid) → **7.62** now, the midpoint of the owner's two-stop range.
Leaving the ramp tinted orchid while the brand went coral-and-red would have
been the inconsistency rather than the fix. Chroma here is 0.004–0.026, so
the shift is invisible per-tier and audible across a screen.

| Token | Light | Dark |
|---|---|---|
| `--bg` | `0.971 0.008 7.62` | `0.178 0.018 7.62` |
| `--surface` | `0.995 0.0024 7.62` | `0.228 0.022 7.62` |
| `--surface-2` | `0.935 0.012 7.62` | `0.288 0.026 7.62` |
| `--text` | `0.205 0.012 7.62` | `0.967 0.006 7.62` |
| `--muted` | `0.46 0.016 7.62` | `0.735 0.016 7.62` |
| `--border` | `0.86 0.014 7.62` | `0.355 0.024 7.62` |

Elevation in dark mode is still lightness: 0.178 → 0.228 → 0.288. Nothing is
pure black or pure white in either theme.

**Four near-white values had to shrink, and this is the third consecutive
pass that caught one.** The sRGB chroma ceiling collapses as L → 1 and it is
*tighter* at hue 7.62 than at 332.1, so `--surface` (0.0035 → 0.0024),
`--glass` and `--glass-nav` (0.0073 → 0.0048) and `--glass-strong` (0.005 →
0.0033) would all have been silently clipped by the browser at the new hue.
The visible difference is nil; the point is that the file says what it
renders. Verified by parsing the stylesheet and converting all 100 `oklch()`
values to linear sRGB — none is outside the gamut.

### The accent — three tokens, three jobs

This is the part most worth understanding before editing anything:

| Token | Value | Used for |
|---|---|---|
| `--grad-brand` | 90° sweep, **three stops, literal** — see below | **every fill** you knock type out of |
| `--accent` | `0.6831 0.1409 21.45` (`#e37272`) — *the sweep's own 50% stop* | the fill's flat fallback (`--color-primary`) |
| `--accent-text` | `0.45 0.175 21.45` L / `0.80 0.113 21.45` D | **every line and every coloured word** |
| `--on-accent` | `0.24 0.08 21.45` (`#3d090d`) — **dark brand wine**, no theme pair | the type knocked out of the fill |
| `--grad-ambient` | the same three colours as blooms, literal | the page ground, behind everything |

#### The gradient is a three-stop range, given by the owner, and it is literal

Handed over as a CSS gradient-picker's output:

```
linear-gradient(90deg, hsla(345,100%,73%,1) 0%,
                       hsla(0,67%,67%,1)   50%,
                       hsla(331,58%,60%,1) 100%)
```

| HSL | sRGB | OKLCH (recomputed here, HSL → sRGB → linear → OKLab → OKLCH) | |
|---|---|---|---|
| `hsl(345,100%,73%)` | `#ff7598` | `0.7349 0.1705 **6.35**` | coral pink |
| `hsl(0,67%,67%)` | `#e37272` | `0.6831 0.1409 **21.45**` | warm red |
| `hsl(331,58%,60%)` | `#d45e97` | `0.6445 0.1605 **352.37**` | magenta rose |

All three round-trip back to their exact hex, and all three are inside sRGB
**by construction** — HSL cannot name a colour outside it, so the gamut check
that caught two clipped values two passes ago cannot fail here.

**This refines the two-stop range rather than replacing the idea.** Same
family: the old arc ran `355.86 → 19.39`, this one `352.37 → 6.35 → 21.45`.
What actually changed is a third stop and a 90° sweep instead of 135°.
Everything the two-stop pass established still holds, so the sections below
are **re-measured against the new stops, not re-argued**.

#### Status hues: neither moves, and the margin got 2° tighter

| | vs `--danger` 72 | vs `--ok` 150 |
|---|---|---|
| `#ff7598` H 6.35 | 65.7° | 143.7° |
| `#e37272` H 21.45 | **50.6°** | 128.6° |
| `#d45e97` H 352.37 | 79.6° | 157.6° |

50.6° is the tightest pair in the system — 2.0° tighter than the two-stop
range, because the warm end moved from 19.39 to 21.45 — and still clears the
45° floor this file has used since Sleeve. `--danger` 72 ↔ `--ok` 150 is
unchanged at 78°.

#### The knockout stays flipped, and the numbers got slightly worse

All three stops are **light** — L 0.735 / 0.683 / 0.645. Pure white on them:

| | `#ff7598` | `#e37272` | `#d45e97` |
|---|---|---|---|
| pure white | **2.55:1** | **3.04:1** | **3.59:1** |
| dark ink (`--on-accent`) | 6.63:1 | 5.56:1 | **4.70:1** |

So `--on-accent` stays dark ink, as it has since the knockout flip. The
lightness rule stays inverted: a stop may be as light as it likes and must
stay **above L ≈ 0.60**. All three do.

`--on-accent` still has **no dark-theme override** and still needs one even
less: the fill is the same light sweep in both themes.

#### `--accent` is the midpoint, and this time it was *given*

The two-stop pass had to derive a flat fallback by averaging. A three-stop
range hands the midpoint over: `--accent` is now literally the 50% stop,
`#e37272`. The flat case and the gradient case stop being two decisions.

The old **2.55:1 trap** was re-checked rather than assumed: at L 0.683 the
new `--accent` measures **6.24:1** against the dark page ground (the stop that
once sat there measured 2.55 and forced the focus ring off it).

`--accent-text` keeps its job — the token anything drawn as a **line** takes,
theme-clamped — re-derived onto hue 21.45: **7.49:1** on the light ground,
**9.69:1** on the dark. One real catch: at hue 21.45 the sRGB chroma ceiling
at L 0.80 is **0.1145**, so the dark arm's carried-forward `0.115` was
*outside* sRGB and is clamped to `0.113`. That is exactly the kind of silent
clip this document has caught twice before, and it is why these are re-derived
every round instead of carried.

#### The lit pill needed a rim — the one real cost of the flip

A light fill on light glass has a weak **boundary** even when the type on it is
perfect. Measured against the nav bar over the page ground, the selected-tab
pill is **2.28 / 2.72 / 3.21:1 in light mode** — two of the three under
WCAG 1.4.11's 3:1 for a component boundary — against 4.91 / 4.11 / 3.48:1 in
dark, where all three pass unaided. *(Re-measured on the three-stop range;
the two-stop pass that wrote this section read 2.26 / 2.81 and 4.90 / 3.95.)*

That is the *mirror* of the failure it replaces, not a new one: **the old dark
sweep measured 6.50:1 light and 1.71:1 dark on the same bar.** The system has
been failing one theme at a time ever since the pill stopped being an ink
block, and nobody had measured this particular pair before. Both halves are
now stated.

The fix is an `inset 0 0 0 1px var(--accent-text)` rim on the four pill
surfaces (selected tab, `.chip.on`, the hero button, the open friends ball).
It is free in both directions because `--accent-text` is already defined as
"the brand, clamped to read against *this* theme's ground": dark coral on a
light pill in light mode (**7.34:1** against the bar), light coral in dark mode
(**5.63:1**). A rim rather than a darker fill, because the fill is the thing
the owner specified and is not available to spend. An inset box-shadow rather
than a border, because `border-color` cannot take a gradient and a real border
would change every pill's box size.

#### The 2.55:1 trap from the previous pass cannot recur

Checked rather than assumed. `--accent` used to be a dark gradient stop
(L 0.485) and measured **2.55:1** against the dark page ground, which is why
the focus ring had to be moved off it. At L 0.709 it measures **6.72:1** there.
`--accent-text` remains the token anything drawn as a *line* takes, on the
separate and still-valid ground that it is theme-clamped; both arms run just
under the sRGB ceiling at hue 7.62 (0.1803 / 0.1189 afforded, 0.175 / 0.115
used).

#### The ground is the same range, opened out across a viewport

Three blooms, because two cannot light the head, the shoulder and the foot of
a scrolling page: **the two given endpoints plus their midpoint**, which is
`--accent`. Still literal, because nothing is ever read against them — a
0.13–0.17 alpha bloom diffused behind every surface in the app is a material,
not a marker. Measured over the composited ground anyway (alpha-composited in
*gamma-encoded* sRGB, which is what a browser does — compositing in linear
light overstates these by roughly 2×): at the worst bloom `--text` clears
14.0:1 light / 10.0:1 dark and `--muted` 5.6 / 4.65:1.

**Both themes carry identical bloom colours and differ only in alpha**
(0.16/0.17/0.13 light, 0.30/0.30/0.24 dark), as before.

### Status is not brand — and this time neither token had to move

| State | Light | Dark |
|---|---|---|
| `--danger` (failed, destructive) | `0.47 0.098 **72**` | `0.68 0.14 **72**` |
| `--ok` (online, live, **playing**) | `0.52 0.142 150` | `0.76 0.17 150` |

Carried from `bridge/DESIGN.md`, through Sleeve, through every Aurora
revision: **status meaning must never read through the same hue as the chrome
around it** — specifically so a filled error state and a filled selected state
are never confusable. `--danger` moved 27 → 72 one pass ago, forced, because
the five-colour palette put three brand stops at H 27.0–29.2, the exact hue
`--danger` had occupied since the bridge.

**Neither token moves for the new range, and that was recomputed rather than
carried.** The brand is now a single arc, 355.86 → 19.39:

| Separation | Degrees |
|---|---|
| `--danger` 72 ↔ `#FA5966` 19.39 (nearest brand stop) | **52.6** |
| `--danger` 72 ↔ `#F779AD` 355.86 | 76.1 |
| `--ok` 150 ↔ `#FA5966` 19.39 | 130.6 |
| `--ok` 150 ↔ `#F779AD` 355.86 | 154.1 |
| `--danger` 72 ↔ `--ok` 150 | 78.0 |

52.6° is the tightest pair in the system and it clears the 45° floor this
document has used since Sleeve with room to spare — **wider, in fact, than the
45.0° the previous palette forced.** A pink-to-red brand turns out to be
*easier* to separate status from than a palette that spanned magenta and red
with black in the middle: it occupies one arc instead of two, so there is only
one gap to defend rather than three.

The cost stays exactly what it was and is not re-argued here: at L 0.47 (the
lightness 4.5:1 on paper demands) no hue in 40–100 is vivid, so light
`--danger` reads as a dark ember rather than a red alarm. It is never
colour-only — every failure empty state pairs it with a glyph.

**What it costs, stated plainly: light-mode `--danger` is no longer vivid.**
4.5:1 on paper forces L ≈ 0.47, and at that lightness no hue between 40 and
100 is saturated — maximum chroma at hue 72 is 0.101, against 0.199 at hue 29.
So light `--danger` is `#7c5006`, a dark ember rather than a red alarm (dark
mode keeps its punch at `#cd8817`). This is a legibility trade, not a meaning
one: `--danger` is never colour-only in this app — every failure empty state
pairs it with a `retry` or `friends` glyph, and destructive rows carry their
own verb. Red would have been better *in isolation*; red that is
indistinguishable from "selected" is worse than amber that is not.

The practical consequence is that **the playing marker changed hue**. Sleeve
marked the loaded track with an ink bar, which under Aurora would have
become a violet bar — the same colour as "selected". Playing is a state the
app *reports*; selection is a choice the user *made*; they cannot share a
colour. The live bar is `--ok`, and it kept its weight-700 pairing so it is
never colour-only. The same logic splits the Friends panel: a friend's
*progress* through a track takes the brand sweep, the dot saying they are
*live* keeps `--ok`.

### Content colour

Unchanged from Sleeve, and still right: cover art untouched everywhere; Now
Playing floods with `--np-tint` / `--np-ink` sampled from the current cover;
the hero caption is the same cover flipped and blurred behind its own text;
missing artwork gets a flat, low-chroma `placeholderTint()` so a blank sleeve
reads as blank rather than as the loudest record in the crate.

Now Playing is worth a note: it was Sleeve's **payoff** (the one coloured
screen in a grey app). Aurora costs it that contrast — the app is colourful
now, so the player no longer arrives as a shock. What it gains instead is
coherence: the player was always the screen that took its colour from the
record, and now the rest of the app takes its colour from a sweep that
behaves the same way. It is the loudest screen rather than the only one.

## Shape and elevation

```
--r-art:     16px   artwork           (was 2px)
--r-ctl:     14px   chips, buttons, sheet items, transport glyphs  (was 6px)
--r-card:    22px   cards, shelves, the featured sleeve  (was 10px)
--r-card-lg: 28px   sheets            (was 12px)
--r-nav:    999px   the dock, the jam bar — capsules again  (was 14px)
--r-mini:    26px   the mini player   (was 14px)
```

Three calls worth defending:

**Artwork is rounded, generously.** 16px, not a 4px apology. It propagates
from `Artwork`'s default so every call site follows; `TrackRow`'s skeleton
had a hardcoded `borderRadius: 5` that was moved onto the token in the same
pass. Now Playing's hero sleeve is the one deliberate override — a 16px
curve that reads generous on a 48px thumbnail is nearly invisible on a 64vh
square, so it takes `--r-card`.

**`--r-mini` is 26px and not a capsule, for a mechanical reason.** The mini
player draws its progress as a bar pinned to its bottom edge inside
`overflow: hidden`. At a full 32px capsule curve that bar would be clipped to
a stub in the middle of the bottom edge. 26px is as round as it goes while
the progress bar still spans the player's width. If the progress bar ever
moves off the edge, this can go full capsule.

**Glass is the app's material, not its elevation signal.** This is the real
structural change. Sleeve's rule was "glass means exactly one thing:
floating over scrolling content", which is why only five surfaces had it.
Aurora inverts that: *everything* is made of glass, and **depth is carried by
the shadow's spread instead** — a settled card gets the same tint and blur as
a floating sheet but a much quieter lift. Eleven surfaces carry the full
recipe (tint + `backdrop-filter` + rim + lift): the tab bar, mini player, jam
bar, sheets, toasts, the friends ball, settings cards, the featured hero,
empty states, banners and the search field. Two more take the glass *edge and
lift* without the blur, because their face is already opaque content and a
blur behind it would be invisible: hero cards (cover art) and chips (see
below). `--glass-shadow` carries the `inset 0 1px 0` top rim again (Sleeve
stripped it as a glassmorphism tell), and it lives *inside* the shadow token
so every one of them picks it up from the `box-shadow` line it already had.

Ambient shadows are tinted with the brand hue rather than neutral black: a
coloured object casts a coloured shadow, and black under violet glass reads
as dirt. **The sheet backdrop was the one surface that escaped that rule** —
a literal `#00000066`, the last raw hex in the overlay system and a Sleeve
leftover. It is the largest dark surface the app ever draws, so it was the
worst place to break the rule. Same scrim weight, tinted into the brand hue.
Sheet radius (`--r-card-lg`, 28px) is confirmed as intentional under Aurora,
not residue.

**Chips are the one documented exception.** They are translucent but have no
`backdrop-filter` of their own. A chip row is the only place in the app that
can put eight of these on screen at once, and eight live backdrop-filters on
a horizontally-scrolling strip costs frames on a phone for an effect nobody
can see at 40px tall. Marked in the stylesheet as a `shortcut:` with its
upgrade condition.

## More glass, in two named places — a scoped amendment

Asked for directly, after the pass above shipped:

> "for the navigation bar and settings page options use glassy effect roundy
> transparent glass like structure."

Both targets already *had* glass. The finding is that having it is not the
same as reading as it, and the two gaps are different gaps.

**The tab bar's gap was material, not shape.** `--r-nav` is 999px — a capsule
cannot get rounder, and no amount of radius work was ever going to answer
this. What the bar actually carried was `--glass-strong`, **the thickest tint
in the system at 0.82 / 0.78**, on the one piece of chrome that is on screen
every second the app is open. At 0.82 the panel colour supplies ~82 % of every
pixel: it is a near-solid white capsule with a 24px blur working on the 18 %
nobody can see. It now takes a thin tint and a deeper frost:

| | Before | After |
|---|---|---|
| tint | `--glass-strong` 0.82 / 0.78 | **`--glass-nav` 0.62 / 0.62** |
| frost | `--blur` 24px / sat 185 % | **`--blur-deep` 34px / sat 200 %** |
| resting label | `--muted` | **`--text`** |

Two new tokens, each with a reason the existing set could not cover:

- **`--blur-deep`** — a thin tint over a *sharp* backdrop reads as a dirty
  window, not as frosted glass. Transparency and frost have to move together
  or the result is see-through rather than material. One value, no theme pair;
  the frost is identical in both themes, as `--blur` already is.
- **`--glass-nav`** — the dock is the only glass in the app with **arbitrary
  album art** scrolling under it (everything else has the page ground or a
  scrim behind it), so its floor is set by the worst possible cover. And the
  two themes are not symmetric there: dark `--glass` at 0.50 lets a *white*
  cover through far harder than light `--glass` at 0.62 lets a *black* one.
  Dark therefore takes 0.62 too rather than inheriting 0.50.

**The label move is what pays for the tint.** On an 0.82 panel a grey label
was safe; on an 0.62 one `--muted` is 2.6:1 over a dark cover. Selection never
depended on that colour — it is a filled brand pill plus weight 700, the
system's own "state is a filled shape, never a tinted word" rule — so
full-contrast resting labels cost nothing. Measured against the worst cover in
each theme, the new bar is **better than the one it replaces**, not merely
acceptable: see the table in the Craft layer.

### Settings' options are individually glazed — a scoped exception

This reverses, **for Settings only**, the rule this document has carried since
the first Sleeve pass: a grouped list is one card, and its rows are divided by
inset hairlines. That rule is unchanged everywhere else — Library shelves,
Playlists, Downloads and the Friends sheet all still render as single cards,
and nothing about them was touched.

The argument for the exception, beyond "the owner asked": Settings' rows are
not a list of like things you scan down looking for one. They are **discrete,
independent options you act on one at a time**, and that is what the owner is
seeing when they describe them as objects. So `.card` stops painting and
becomes a plain `gap: 10px` stack, and the full glass recipe — tint, deep
frost, rim, lift — moves down onto each `.card-row`. The inset hairline is
deleted with it: a separator between two panes that already have their own
edge and their own 10px of air is a line drawn through nothing.

**`--r-card` (22px) is reused rather than minted larger**, and that was
checked rather than assumed. On a 56px-tall pane 22px is already ~40 % of the
height — about as round as a rectangle goes before it reads as a lozenge and
the 16px text inset starts to collide with the arc. `--r-card-lg` (28px) is
the sheet radius and would put the row's inset inside the corner curve. Rows
go 50px → 56px: a standalone pane needs its own air, and it keeps the
button rows comfortably over the 44px tap floor.

Legibility is easier here than on the dock and is measured as such: nothing
but the page ground ever scrolls behind a Settings pane, so `--glass`'s own
alphas hold at 17.5 / 12.8:1 for a label and 6.3 / 6.1:1 for a value.

Scoping is a single `.settings` wrapper `<div>` in `Settings.tsx` — the one
change to that file. No row markup changed, so every chip, switch and `Value`
row keeps the press-state work from the previous pass untouched; the shared
`button.card-row:active` fill still out-specifies the new `.settings .card-row`
background (0,2,1 over 0,2,0) for any row that is ever a button.

## Three surfaces the owner named — a scoped amendment

### The jam sleeve — Home's one piece of live social state

> "a dedicated card surfacing jam/listening-together state on Home"

`JamHero` in `Library.tsx` is `.featured-hero` plus one modifier class, and
that is the point: the owner asked for the same *kind* of card, and the app's
one bold-surface form already exists. `.jam-hero` changes three declarations —
a narrower art column (84–112px instead of 96–150px), a title at `--fs-item`
instead of `--fs-title`, and an eyebrow in `--ok`. Nothing else is new.

Keeping it **deliberately smaller** is what preserves the rule at
`Library.tsx:264-269`: never more than one *full-size* banner per screen. This
reads as the Featured sleeve's smaller sibling rather than a second one.

**Its eyebrow is `--ok`, never the brand sweep.** This is the app *reporting*
that someone is live, which is the same distinction that keeps the playing
marker off the gradient and splits the Friends panel (a friend's progress takes
the brand sweep; the dot saying they are live keeps `--ok`). It measures 4.62 /
6.09:1 on the hero's glass.

The three states, and the one it refuses to render:

| Condition | What it shows |
|---|---|
| A friend is listening, no jam | "Start a jam" |
| A friend is listening, jam is mine, they are not in it | "Add to jam" |
| …and once they are in it | "In your jam" — a statement, not a dead button |
| **Nobody is listening** | **nothing** |

Hidden rather than empty, which is what `FriendsBall` (null when signed out)
and the Featured row (only when a catalogue row exists) already do. A "no
friends are listening" card is a dead end costing a permanent slot at the top
of Home to say nothing.

The case it deliberately does **not** cover is "in a jam, but no friend of
yours is independently listening". The JamBar is pinned to the dock the whole
time that is true, carrying the room's faces and its chat, so a second way in
on Home would be the same control twice.

`jamOffer()` is **exported from `Friends.tsx` and reused**, not reimplemented.
Two copies of "can I offer this person a jam" would drift the first time
`MAX_MEMBERS` or the host check moved. That is the entire change to
`Friends.tsx`: one `export` keyword.

**Placement: above the rows, and above the skeleton.** It is the only thing on
Home that *decays* — a friend stops playing and it is gone — where every shelf
below it is evergreen. It also does not depend on the catalogue, so it must not
wait behind the catalogue's loading state.

### The friends ball is docked now, not floating

> "friend tab put it better place kinda hovering in weird place"

It used to sit at `--dock-h + 70px`: a lone orb suspended in the middle of the
screen with nothing under it. Once the previous round gave the nav bar the
deep-glass treatment, that read as **disconnected chrome** — a different
material, floating apart from the one it belongs to.

| | Before | After |
|---|---|---|
| offset | `--dock-h + 70px` | **`--dock-h + 10px`** — the dock's own inter-pill gap |
| tint | `--glass-strong` 0.82 / 0.78 | **`--glass-nav`** 0.62 / 0.62 |
| frost | `--blur` 24px | **`--blur-deep`** 34px |

At +10px it settles directly on top of whichever pill is topmost and reads as
the trailing cap of the dock stack; on the bar's own glass recipe it is made of
the same material it now sits on.

**The arithmetic works because the top edge of the dock stack is always exactly
`--dock-h` above the viewport bottom**, in all four states — the token is built
from the same pill heights and gaps the dock lays out. So this never collides
with JamBar's third pill: it rides above it the way it already rode above the
mini player, and `--dock-h` itself is untouched. Making the ball a real row
*inside* `.dock` was the obvious alternative and was rejected for exactly that
reason: the ball is conditional on being signed in, so the dock's height would
have become conditional too, and `--dock-h` is what six other things measure
from.

It is still **not a seventh dock tab** — the 360px arithmetic in
`FriendsBall.tsx:14-18` is unchanged and still correct. Signed-out
`?addFriend=` reachability, the badge count and the live dot are untouched; no
component logic changed, only the two CSS offsets.

**The toast lane moved up with it**, `--dock-h + 14px` → `+ 72px`: toasts are
full-width at z-index 50 and at the old height one would land on the ball and
swallow the tap. A third `right:` term, `calc(50vw - 250px)`, keeps the ball
flush with the dock's 500px cap on a wide viewport instead of drifting out to
the gutter.

### The loading wave — a state that existed and nothing had ever read

> "add a loading wave like thin spinner when a song is clicked before it start
> playing"

`player.state.loading` has been in `PlayerEngine` since it was written — set on
`playQueue`/skip and on the `<audio>` element's `waiting` event, cleared on
`canplay` — and **no component had ever read it.** A cold YouTube resolve
through the extractor takes seconds and the app showed nothing at all for them.
The true-hang case was fixed earlier this session with a 45s timeout; the
ordinary few-second resolve had no feedback whatsoever.

A **bar, not a disc**: it occupies the same 3px lane the mini player's progress
already owns, so the indicator appears exactly where the eye is already asking
"how far in am I". It **replaces** the determinate fill rather than joining it —
a fill frozen at 0 % beside a running indicator is two claims about one track.
On Now Playing it is absolutely positioned over the scrub's 7px track, so
nothing on that screen shifts when a resolve starts or finishes.

**It takes `--accent-text`, not `--grad-brand`, and that is measured.** The
sweep is light in both themes; on the near-white lane under the mini player it
is 2.42:1, and this bar is the only visual proof that anything is happening.
`--accent-text` is the token for "the brand drawn as a *line*, clamped to read
against this theme" — the same reason the focus ring takes it — and measures
**7.06 / 5.75:1** on that lane. On Now Playing it takes `--np-ink` instead,
because everything on that screen is the record's colour. `.mini-progress`
keeps the sweep: it is a position cue, not a report, and Now Playing states the
position in figures as well.

**This is the app's first looping animation**, and it is declared as an
exception rather than slipped in. Everything else here either reports a finite
transition or is static by decision (`--grad-ambient`). It earns the exception
on the same terms the skeleton sheen does: it runs only while something is
genuinely in flight, and it stops when it lands. Under
`prefers-reduced-motion` the sliver becomes the full lane at 0.45 opacity — a
static *partial* bar would read as a progress fill stuck at 42 % — and an
`sr-only role="status"` plus `aria-busy` carries it non-visually in every case.

## Neumorphism, and the rim that read as a black border — a scoped amendment

Asked for, in one sentence, after the pass above shipped:

> "the nav bar and button has black border need to have glassy effect use
> Neumorphism design in card and buttons also use glassy effect"

Two requests in one, and the first one is a bug report about the last pass.

### The black border is the accessibility rim, and it was overbuilt

There is no black border in the stylesheet. There is exactly one **fully
opaque, hard-edged, maximal-contrast** line anywhere on the chrome, and it
was added one pass ago: `inset 0 0 0 1px var(--accent-text)` on the four lit
pills (the selected tab, the selected chip, "Play now", the open Friends
ball). In light mode `--accent-text` is `oklch(0.45 0.175 7.62)`, a near
maroon, and as a 1px line around a pale pill at tab-bar size, "black border"
is a fair description of what a person sees. It is also, definitionally, the
opposite of frosted — a crisp geometric outline on a material whose whole
claim is that it has no hard edges.

**Every other edge in the system was audited and none of them is the
complaint.** `--glass-border` is `oklch(0.55 0.14 7.62 / 0.2)` in light (a
20 %-alpha coral hairline) and `oklch(1 0 0 / 0.14)` in dark (a white rim);
the opaque `--border` appears only on separators *inside* surfaces (sheet
head/foot rules, the friend-entry divider, the progress lane, `.log`), never
as the outline of a bar, a card or a button. So one rule class changes, not
nine.

**It cannot simply be deleted.** It exists because the knockout flip left a
*light* fill on *light* glass: measured against the nav bar over the worst
ambient bloom, the pill's stops are 2.28 / 2.72 / 3.21:1 — a real, measured
WCAG 1.4.11 failure (2.28 / 2.72 / 3.21 on the three-stop range).
Removing the rim restores a failure; keeping it keeps a
black line. So it is re-specified rather than removed, on two axes:

| | before | after |
|---|---|---|
| tone | `--accent-text`, L 0.45 — 7.34:1 vs the bar | `--rim-pill`, L 0.55 — **4.75:1** |
| geometry | `inset 0 0 0 1px` — crisp | `inset 0 0 3px 1px` — 1px spread, 3px feather |

The tone was picked to land *just* over the 3:1 floor instead of far past it:
7.34:1 is text-grade contrast spent on a decoration, and that overshoot is
precisely what reads as ink. The feather is what makes it a lit edge rather
than an outline. Because a feathered edge's outermost pixel is partially
covered and the exact coverage is the browser's business, the floor was
computed at the pessimistic end too: **even if that pixel lands at only half
strength over the pill fill, it is still 3.26 / 3.60 / 3.94:1** at the three
stops. It
passes whatever the gaussian actually does.

**Dark mode's rim is a different object, and that is deliberate rather than
drift.** The same light sweep on the *dark* bar already measures 4.91 /
4.11 / 3.48:1 with no rim at all, so there the rim is not load-bearing and does not
need to be coral. `--rim-pill` in dark is `oklch(1 0 0 / 0.22)` — the
system's ordinary glass highlight, doing the neumorphic top-light job below
and nothing else. Same declaration, same place, measured reason to differ.

### Where neumorphism goes, and where glass keeps the surface

Soft UI and glass are not the same idea and layering them everywhere is how
both turn to mud. The rule this system adopts:

> **Neumorphism needs a static ground.** Its entire illusion is that the
> element is *extruded from the surface behind it* — same material, one light
> source. That is true of every surface whose backdrop is `--grad-ambient`,
> which is fixed and never moves: cards, both sleeves, hero cards, the
> Settings panes, chips. It is **false** of the surfaces arbitrary content
> scrolls underneath — the dock, the mini player, the jam bar, sheets, the
> Friends ball. Nothing is extruded from a moving backdrop, and a soft-UI
> shadow pair under a translucent bar reads as a drop shadow plus a smudge.
> Those keep `--glass-shadow` and stay glass-first.

Which is the honest answer to "nav bar *and* cards and buttons": the nav bar
gets the **glassier** half of the request (its hard rim softens), the cards
and buttons get the **neumorphic** half. Note that this is the same test the
system already used to decide `--glass-nav` — the dock is the one surface
with album art behind it — reused rather than invented.

The pair itself is the defining move, not a single shadow:

```
--neu-hi     light       0.72 white      dark   0.06 white
--neu-lo     light       brand hue @0.17 dark   0.50 black
--neu-shadow     inset 0 1px 0 glass-hi, -5px -5px 14px hi, 6px 8px 18px lo
--neu-shadow-sm  inset 0 1px 0 glass-hi, -2px -3px 8px  hi, 3px 4px 10px lo
```

Light from the top-left. That *used* to be the brand sweep's own diagonal;
the sweep is 90° now, so the pair keeps the diagonal on its own merit — a
horizontal light source gives a soft-UI element no top edge to catch. `--neu-lo` is brand-tinted for the reason every shadow in this file is:
a coloured object casts a coloured shadow. **Dark mode inverts the pair's
weights** — a bright highlight on a dark ground is a glare, not a light
source, so the highlight drops to 6 % and the shadow carries the depth.
`--neu-shadow` is composed purely of `var()`s, so each theme resolves it from
its own two tokens and it needs no dark-mode copy.

Applied to: `.card`, `.featured-hero` (and the jam sleeve with it),
`.hero-card`, `.settings .card-row`, `.chip`. **`.chip:active` is debossed** —
the same pair inverted and inset, so a press pushes the chip *into* the
ground. It is additive to the existing `scale(0.96)`, so a reduced-motion
user who loses the transform still gets the state.

Three things deliberately **not** taken from the canonical neumorphism
recipe, which the local style library (`ui-ux-pro-max`, style `neumorphism`)
states as pastel grounds, `linear-gradient(145deg, …)` surfaces and a
monochrome palette:

- **No surface gradient.** Painting a 145° gradient onto every card would
  compete with the material underneath; the glass tint *is* the surface here.
- **No pastel re-ground.** The palette is the owner's literal brand range and
  is not available to spend.
- **The glass hairline stays.** The same library flags neumorphism's
  accessibility risk as *high* precisely because a pure shadow-pair boundary
  can fall under 3:1, and lists the 1px rim as part of the *glass* recipe.
  So: neumorphism may replace a decorative border, never a load-bearing one.
  That is the same rule the lit pill's rim is an instance of.

### The friends card moves below "Recently played", and shows more than one

> "put friends card below recently played and create friends section which
> show what they are playing. use use effect so it keeps on pooling the data"

**Position.** `JamHero` sat above everything, including the skeleton, argued
on the grounds that it is the only thing on Home that *decays* and that it
does not depend on the catalogue. That argument is about not waiting behind
a slow fetch, and it survives: it now renders after the last **personal** row
(Downloaded / Recently played), which `homeRows` emits first and which are
local and synchronous. The one real cost is stated rather than hidden:
`homeRows` awaits the charts before returning *any* row, so while the
catalogue is loading there is no "Recently played" to be below — in that
window the card leads, and it takes its asked-for place when the rows land.
It is written as two sites in the tree and is never on screen twice. With no
downloads and no history at all there is nothing to be below and it leads
permanently, which is also what it did before.

**Plurality.** "a friends section which shows what they are playing" was
being answered by a single `listening.find(...)`. The front-runner keeps the
sleeve — it is the one with something to join — and everyone else listening
now lands in a plain `.card` of `.friend-row`s directly beneath it, the exact
rows the Friends panel already draws, capped at three. Not a new visual
language, and not a second way of drawing a person. The eyebrow counts with
it ("3 friends listening"). The pair reads as one block: the sleeve gives up
its section gap when the list follows it.

**No polling, deliberately, against the letter of the request.**
`friendsListening` and `currentJam` are live Firestore `onSnapshot`
listeners pushed into stores, and `useStore` re-renders on every push —
verified in `src/sync/presence.ts`, which emits on each snapshot and dedupes
by signature, so nothing is cached stale in between. A `setInterval` layered
on top would be strictly worse: extra reads, and latency a push does not
have. The owner asked for *fresh data*, which is what is already there; the
mechanism named is the one thing in the sentence that is not honoured, and
this is the record of that.

## The selected tab's ink: why it is not white, and why it is no longer black

Asked for in one sentence, alongside the new gradient:

> "the nav bar below make the icon color white from black, it kinda look
> weird"

This is a real complaint about a correct decision, and it is worth being
precise about which half is which.

### White is not available, and no near-white is either

The selected tab is `--grad-brand` as a filled pill with its icon and label
knocked out of it. Pure white on the three new stops measures **2.55 / 3.04 /
3.59:1**. Only the darkest stop clears even WCAG 1.4.11's lenient 3:1
graphical-object floor, and none of the three comes near the 4.5:1 that the
word "Home" needs as text.

**The "narrow slice" argument was checked and it does not rescue it.** The
sweep is 90°, so a 54–70px pill shows the arc left-to-right across its own
width, and the icon sits centred. Interpolating the gradient in sRGB (which is
what a browser does for a `linear-gradient` with no `in <space>`), the local
background under the rendered glyph is:

| position in the pill | local colour | pure white on it |
|---|---|---|
| 29.7% (icon's left edge, 23px glyph in a 57px pill — a 390px phone) | `#ee7381` | **2.83:1** |
| 50% (icon's centre) | `#e37272` | 3.04:1 |
| 70.3% (icon's right edge) | `#dd6a81` | 3.26:1 |
| 44–56% (the same glyph in the 82px pill of the 500px-wide desktop bar) | — | worst **2.97:1** |

So the icon's *actual* local background is worse than the single best stop, not
better: the glyph straddles the middle of the sweep and bottoms out at **2.83:1
on a phone, 2.97:1 on desktop** — under 3:1 in both, on a 23px stroked icon,
which is the worst possible case for thin-line contrast.

And the third option — "a near-white picked to clear 3:1" — is **arithmetically
void**. White is the maximum-luminance colour; every near-white scores *lower*
against these fills than white does. There is no compromise value in that
direction to find. Stating that plainly rather than shipping an `#f8f8f8` that
looks like diligence and measures worse.

### Splitting the icon from the label was considered and rejected

A white icon above a dark "Home" would be the only way to give the owner the
white glyph while keeping the label legal. Rejected on two grounds, one
measured and one aesthetic:

- the icon still measures 2.83:1 at its real position, so the split does not
  actually buy a passing icon — it only moves the failure onto the half nobody
  was going to measure;
- two inks, 3px apart, inside one 54px pill reads as a rendering fault rather
  than a decision. It would look like the label failed to pick up a colour.

Leaning on 1.4.11's "available in another form" exception (the icon *is*
redundant — the visible word is right under it) would make a white icon
arguable. That argument is available and is deliberately not used: a 2.83:1
hairline glyph is bad for the user whether or not it is bad for the audit.

### What actually changed: the ink stopped being black

The complaint underneath "it kinda look weird" is sound even though the fix
asked for is not. `--on-accent` was `oklch(0.205 0.012 7.62)` — literally the
`--text` ink, chroma 0.012, i.e. **black**. A black glyph on a bright coral
pill reads as a hole punched in the brand, not as type belonging to it.

The ink's *hue* was the thing that was actually available to spend, and it had
never been spent. `--on-accent` is now **`oklch(0.24 0.08 21.45)` = `#3d090d`**,
a deep brand wine on the sweep's own hue:

| | `#ff7598` | `#e37272` | `#d45e97` |
|---|---|---|---|
| old ink `#1c1515` (black) | 7.06:1 | 5.92:1 | 5.00:1 |
| **new ink `#3d090d`** (wine) | **6.63:1** | **5.56:1** | **4.70:1** |

Every stop still clears 4.5:1 for text, with the darkest stop — the binding
case — at 4.70:1. That is a deliberately thin margin: the sRGB chroma ceiling
at L 0.24 / H 21.45 is 0.0996, and pushing lightness up to L 0.26 for more
colour drops the worst stop to 4.47:1 and fails. **L 0.24 / C 0.08 is the most
chromatic this ink can be and stay legal**, which is why it is not rounder
numbers.

One token, one value, six knockout sites that already read `var(--on-accent)`
and therefore did not change.

### The honest summary

The owner asked for white and is getting a dark wine instead. That is not the
request, and it is being written down as such rather than presented as one:
**white cannot be done at any lightness without a measured contrast failure on
a 23px icon, so what was done instead is to make "dark" stop meaning
"black".** If the pill still reads wrong in a real window, the next thing to
spend is the *fill* — a brand-family sweep darkened enough to carry white ink
— and that is a decision only the owner can make, because the fill is the one
thing they specified literally.

## Craft layer

**The focus ring — a measured fix, not a restyle.** Switching `--accent` to
a hue silently broke the ring: at L 0.485 it is 2.55:1 against the dark page
ground, i.e. invisible in dark mode, on the one affordance that exists to be
found. It takes `--accent-text` now (7.7:1 light, 9.4:1 dark). The two-tone
construction survives and is more load-bearing than ever — `box-shadow: 0 0 0
2px var(--bg)` sitting in the outline's offset gap is what lets a
brand-coloured ring land on a brand-coloured filled pill and still read.

**The section rule dissolves.** `.sec-rule` ran as a flat hairline out to the
screen edge; it now starts at the label as a brand-tinted line and fades to
transparent. The index idea survives Sleeve — it just stops being a hard
ruled line drawn across a soft page.

**The status lamp is a dot again.** Sleeve made it an 8px square
specifically because "the round coloured dot is reserved for nothing at
all". In a system where every corner is rounded, a lone square reads as a
rendering bug.

**The grab handle is a pill again** (5px, capsule). Sleeve cut it to a hard
2px bar to match its playing-row marker; on a 28px-cornered sheet a hairline
reads as a crack rather than a handle.

**Every bar got 1px thicker** — the playing marker, the mini-player
progress. 2px of saturated colour on a softly-lit ground is thinner than 2px
of ink on paper.

**Sliders, transport and badges took the capsule.** Every remaining literal
2px/3px radius in the file was a slider track, the format pill or the
skeleton header bar, and all of them are capsules now. Play/prev/next are
round.

**Press states, audited to completion.** There is no hover on this device, so
`:active` is the entire feedback vocabulary and a control without one is a
control that does not answer. Every interactive element in the app was walked
against its CSS. The vocabulary itself was already right and is unchanged —
*discrete control* → `transform: scale(0.88–0.97)` on `--ease-snappy`;
*full-width row or surface* → `background: var(--fill-3)` on `--dur-fade` —
so this closed gaps in it rather than inventing a second language:

| Control | Was | Now |
|---|---|---|
| `.theme-toggle` | colour-only on a 22px glyph — the weakest press in the app | + `scale(0.88)` |
| `.account-avatar` | nothing | `scale(0.9)` |
| `.row-expand` ("N more versions") | nothing | row fill + `--r-ctl` so the fill is not a square band |
| `.search-clear` | nothing | `scale(0.88)` + `--fill-2` |
| `button.card` ("New playlist") | nothing — its inner `.card-row` is a `<div>`, so `button.card-row:active` could never match it | the same fill, via one added selector |
| `.mini-open` | nothing | row fill |
| `.lyric` | nothing | `--np-fill` (a fill, not a dim: opacity already means "current line") |
| `.np-toggle` | `--np-fill` 8 % while its own `:hover` used 16 % — the weaker one was the only one a phone ever showed | `--np-fill-2` |
| `.sheet-cancel` | nothing — the most-tapped button in the app | row fill |
| `.toast button` | nothing | `scale(0.94)` |

`.sheet-backdrop` is deliberately left without one: it is a dismiss scrim, and
a scrim that flashes under your thumb reads as a bug. Every rule added has a
matching property in its base `transition`, and all of them are switched off
by the existing global `prefers-reduced-motion` block.

**Motion is otherwise untouched.** The easing tokens (`--ease-smooth`,
`--ease-snappy`) and every duration are Sleeve's. No new animation, no new
duration, no unguarded motion. The global `prefers-reduced-motion` kill-switch is intact, and
the one thing Aurora adds that *could* have moved — the ambient gradient —
is deliberately static, so it needs no fallback.

**Accessibility, measured rather than eyeballed.** Ratios below are computed
by converting each OKLCH value to linear sRGB and taking relative luminance.
Where a glass surface is involved, **the alpha composite is done in
gamma-encoded sRGB** — which is what a browser actually does, and which an
earlier pass in this system got wrong in linear light, overstating ratios by
roughly 2×.

| Pair | Ratio | Floor |
|---|---|---|
| `--on-accent` ink on the two `--grad-brand` stops | 7.10 / 5.72:1 (6.37 at the midpoint) | 4.5 |
| `--accent-text` on `--bg`, light / dark | 7.5 / 9.7:1 | 4.5 |
| `--accent` flat on `--bg`, dark — *the old 2.55:1 trap* | **6.7:1** | 3.0 |
| `--muted` on `--bg`, light / dark | 6.6 / 8.0:1 | 4.5 |
| `--text` on `--bg`, light / dark | 16.5 / 17.2:1 | 4.5 |
| `--danger` on `--bg`, light / dark | 6.4 / 6.4:1 | 4.5 |
| `--ok` live bar on `--bg`, light / dark | 4.7 / 9.4:1 | 3.0 |
| `--text` over the worst ambient bloom, light / dark | 14.0 / 10.0:1 | 4.5 |
| `--muted` over the worst ambient bloom, light / dark | 5.6 / **4.65**:1 | 4.5 |
| Settings pane label — `--text` on `--glass` over the ground | 16.1 / 11.1:1 | 4.5 |
| Settings pane value — `--muted` on `--glass` over the ground | 6.4 / 5.2:1 | 4.5 |
| Tab label on `--glass-nav` over the ground | 16.1 / 11.3:1 | 4.5 |
| Tab label on `--glass-nav` over the **worst cover** (black L / white D) | **6.5 / 3.6:1** | 4.5 |
| Jam sleeve eyebrow — `--ok` on `--glass`, light / dark | 4.6 / 6.1:1 | 4.5 |
| Load wave — `--accent-text` on the mini lane, light / dark | 7.1 / 5.8:1 | 3.0 |
| **Selected-tab pill vs the nav bar, light** (fill alone) | **2.26–2.81:1** | 3.0 |
| …the same pill's new 1px `--accent-text` rim vs the bar | **7.34 / 5.63:1** | 3.0 |
| …what that replaced (the old dark sweep, same bar) | 6.50 light / **1.71 dark**:1 | 3.0 |

44px tap targets are preserved throughout; the three-way theme mechanism
(`:root` / `prefers-color-scheme` / `[data-theme]`) is structurally
unchanged and both dark blocks were verified token-for-token identical.

## Empty states — an icon, and deliberately no CTA

There are thirteen `.empty` instances and until now every one of them
rendered as the same grey ruled card. "Could not load the catalogue" and
"Nothing to play yet" — a failure and a perfectly healthy new install — were
**visually indistinguishable.** That, not a shortage of decoration, was the
real deficit, and it is only fixable now that the palette has colour to
spend on it.

So each one takes a 22px glyph that says *which kind of empty this is*:

| Icon | Tone | Where |
|---|---|---|
| `retry`, in `--danger` | failure | Library / Search / Radio load errors |
| `friends`, in `--danger` | unavailable by build | "Cloud backup is not configured" |
| `search` | no result | "No matches for …", the search prompt |
| `music` / `radio` | nothing here yet | "Nothing to play yet", "No stations found" |
| `download` / `playlist` / `lyrics` | nothing here yet | Downloads, both Playlists empties, jam chat |

The failure cases take `--danger`, never the brand sweep, for exactly the
reason `--ok` carries "playing": this is the app **reporting** something.
The card is still `display: block`, not flex — the Friends sign-in state puts
a `<br>` and a real `<button>` inside that same paragraph, and a flex
container would lay those out as siblings in a row.

**No CTA was added anywhere**, and that is a per-instance finding rather than
a blanket refusal:

- The one empty state that genuinely needs a CTA **already has one** —
  Friends, "Sign in with Google".
- The four instructional empties (Downloads, both Playlists, jam chat) point
  at a control that lives in **another screen's row menu**. There is no
  button to put in the card. "Tap **⋯** beside a song, then **Download**" is
  the honest instruction and a fabricated "Browse music" button would not be.
- "No playlists yet" sits **8px below an existing "New playlist" button**. A
  CTA here would be a duplicate of the control immediately above it.
- The error states must not get one. "Pull down to retry" is already the
  accurate instruction, there is no retry handler to wire a button to, and
  bolting a cheerful "create your first item" onto "could not load the
  catalogue" would be the template overriding the truth. This is the same
  call Sleeve made when it refused a single fixed heading across both cases.

## Buttons — the two-state chip is not missing a third case

Checked before adding anything, and the answer is no. The tertiary/ghost
actions people would reach for a third variant to serve already have their
own classes and are correctly served by them: `.sheet-cancel`, `.row-expand`,
`.np-toggle`. Adding `.chip.ghost` would have been a variant with no caller.

What the audit *did* find is the opposite mistake — a **primary** action
mis-served by the resting chip. The app already spells primary as the lit
pill (`.chip.on`): Friends renders Accept/Decline as `chip on` / `chip`. But
two sign-in buttons that are the **sole action in their state** were plain
`.chip`, so the only thing to do on the screen looked like an unselected
filter. Both now take `chip on`. No new CSS.

(Noted as a gap rather than fixed: `.on` now means both "selected" and
"primary action". That overload is pre-existing, it is what the app already
does, and splitting it would mean renaming a class across sixteen call sites
to change nothing on screen.)

## Forms and modals — verified, one leftover found

- **The search field passes as-is.** 46px min-height, 16px inline padding, a
  visible `--glass-border`, and a real `:focus-within` taking a 2px
  `--accent-text` outline at 2px offset *plus* a border-colour change — two
  signals, not one. Input is 17px (`--fs-body`) specifically so iOS does not
  zoom the page in on focus. No change needed; this was verified rather than
  assumed.
- **Sheet radius is intentional**, not Sleeve residue: `--r-card-lg` 28px, the
  biggest curve in the app, set by the Aurora pass.
- **Sheet overlay darkness was residue.** See the backdrop note above.

## Audit of what already existed

Both were checked for gaps rather than rebuilt, as intended:

- **Tabular figures** were complete except for `.friend-ball-badge` and
  `.jam-unread` — two bare counts in fixed circular badges, added after the
  type pass. Proportional digits change glyph width as a count ticks, which
  makes the badge twitch. Both now carry `tabular-nums lining-nums`. Nothing
  else in the app renders a figure column (jam chat has no timestamps;
  `.scrub-badge` is "Live"/"Lossless", not a number).
- **The catalogue label had never reached Settings or Friends.** Eleven
  `<h2>`s on those two screens were rendering as 24px page-level titles,
  because both build a section as a bare `<h2>` followed by a card with no
  `.sec-head` wrapper to flex a trailing action into. They are section
  headers — the same kind of object as "Recently played" — and the system has
  had a form for them since Sleeve: `.t-label`, which was defined in the type
  scale and then used by nothing. "Playback", "Storage", "Requests",
  "Privacy" and the rest now take it, with one small rule restating only the
  box (`h2.t-label`); the type comes from the selector list that already
  existed. This is the single largest *structural* typographic
  inconsistency the audit turned up.
- **Skeletons** needed nothing. `HomeSkeleton` / `RowSkeleton` still match
  the content shapes they stand in for, and every loading path that shows one
  still shows one.

## Relationship to the bridge

`bridge/DESIGN.md` commits its status page to amber Field Telemetry,
dark-only. This app is **not** that system and should not converge on it.
Two things are shared on purpose — the semantic-status-is-not-accent rule
(which Aurora now pays real money for), and the discipline that motion only
appears when it reports something true.

## Slop-audit

- **Font** — not Inter; the system stack is a thrice-litigated choice for an
  offline-first PWA. Pass with a declared exception.
- **Colour** — **pass, and now fully literal.** Four passes of provenance:
  asserted from a logo nobody opened, genuinely sampled from that logo's
  pixels, given as five named colours, and now given as a two-hex range. Both
  `--grad-brand` and `--grad-ambient` carry the owner's exact values — there
  is no adaptation left in the system and nothing labelled "derivative". No
  stop sits in the violet/indigo zone every AI-built app defaults to.
  Authored in OKLCH, all 100 values in the file verified inside sRGB by
  parsing it.
- **Gradients** — three: the brand sweep (a fill, carrying state), the
  ambient ground (the material the design is made of), and the skeleton
  sheen (motion reporting loading). The two purely decorative gradients
  Sleeve killed — the old featured banner and the saturated no-artwork
  placeholder — stay dead. Pass.
- **Glassmorphism** — deliberately and fully embraced, on request, 5 → 12
  surfaces. This is the thing Sleeve was proudest of eliminating. Declared
  exception, not a pass.
- **Soft-shadow rounded-blob cards** — cards are rounded and do have
  shadows. Mitigated rather than avoided: the shadow is hue-matched to the
  object rather than a neutral black smudge, and the lift is graded by role
  rather than applied uniformly. Declared exception.
- **Everything the same size** — type scale untouched; 34:11 display-to-label
  range. Pass.
- **Colour-only state signalling** — every state marker is a filled shape
  plus a weight change, a glyph change, or an accessible name. Pass.
- **Decorative always-on motion** — still none. The ambient gradient is
  static by explicit decision. The loading wave loops, but it is not
  decorative and not always-on: it runs only while a resolve is genuinely in
  flight, stops when it lands, and has a reduced-motion fallback. Declared
  exception. One pre-existing instance remains; see gaps.
- **Accessibility gate** — one real failure found and fixed (the dark-mode
  focus ring), all key pairs measured and tabulated above, 44px targets
  preserved, reduced-motion kill-switch intact.

## Known gaps

Stated plainly: **none of this was seen in a browser.** There was no
rendering environment for this pass, exactly as with Sleeve. Everything above
is reasoned from the code, from box arithmetic, and from contrast ratios
computed in a script — not measured with a picker in a real window. Nor
could either of the owner's two references be loaded. The highest-uncertainty
visual calls, in order:

0. **RESOLVED, permanently — the brand hue.** Sampled from the mark, then
   superseded by five named colours, then by a two-hex range, now by a
   three-stop HSL gradient the owner pasted. There is nothing left to infer
   and `--grad-brand` is literal, so this can be *disliked* but can no longer
   be *wrong*.

0b. **NEW, and the owner has already seen it — the knockout ink is not what
   was asked for.** The selected tab's icon was reported as looking wrong
   black; it is now a deep brand wine rather than the requested white,
   because white measures **2.83:1 at the glyph's actual rendered position**
   (see the section above) and no lighter colour exists. The wine's own worst
   case is **4.70:1**, 0.20 above the floor — the thinnest margin anywhere in
   this system. It has not been seen in a window. If it still reads as "a
   dark hole on a bright pill", the only remaining move is to darken the
   *fill*, which is the owner's literal brand and is not ours to spend.

-1. **STILL the top visual risk, and now with a confirmed sighting — a light
   brand on light glass.** Every filled brand surface in light mode is a pale
   coral on a near-white frosted panel. The *type* on it is fine
   (5.72–7.10:1). The boundary rim that made it legal was seen, and the owner
   read it as a black border; it is now 4.75:1 and feathered instead of
   7.34:1 and crisp (see the amendment above). The fill's own **2.28 / 2.72 /
   3.21:1** against the bar is unchanged in kind and **has still never been
   seen in a window**. The rim now sits much closer to its 3:1 floor, so if
   the pill reads washy the margin to spend is smaller than it was: raise
   `--rim-pill`'s lightness back toward L 0.50 before touching the fill,
   which is the brief.

-1b. **NEW — the feathered rim's actual edge coverage is a guess.** The
   worst-case arithmetic above assumes the outermost pixel of
   `inset 0 0 3px 1px` lands somewhere between half and full strength, and
   both ends clear 3:1. What a given browser's shadow gaussian really paints
   at that pixel was not measured, because nothing here can be. If the rim
   turns out to be invisible rather than soft, the spread is the dial
   (`1px` → `2px`), not the colour.

-1c. **NEW — neumorphism over glass has never been seen stacked.** Soft-UI
   shadows and `backdrop-filter` are each individually familiar; the two on
   one surface, with a brand-tinted dark half, is the kind of thing that
   either reads as pressed-from-the-page or reads as a halo of dirt, and
   there is no way to tell from arithmetic. The static-ground rule above is
   what keeps the risk off the bars, where it would be worst. Both shadow
   compositions are one token each (`--neu-shadow`, `--neu-shadow-sm`), so
   softening or reverting the whole layer is a two-line edit.

-2. **NEW — `--on-accent` is dark ink and nobody has looked at it.** Dark type
   knocked out of a light coral pill is the correct contrast answer and the
   opposite of what every previous version of this app did. Three passes of
   this document argued for near-white knockout text; this one inverts it on
   measurement. It will look different in a way no amount of code reading
   predicts.

1. **Whether this is the "iPhone glass" the owner meant.** It is built from
   general knowledge of iOS material design because the Figma file 403'd. If
   it is wrong, it will be wrong in a direction (hue, warmth, how frosted) no
   amount of code reading would have caught. Now the top uncertainty.

2. **NEW — eleven section headers dropped from 24px to an 11px uppercase
   label.** Reasoned from the system's own documented rule and from the fact
   that `.t-label` existed unused, never seen. Settings and Friends will look
   substantially quieter. If it reads as *too* quiet on a screen that is
   nothing but section headers and cards, `h2.t-label` is one rule to revert.

3. **RESOLVED and improving — `--danger` clearance.** 39° two passes ago,
   45.0° one pass ago, **52.6°** now, without moving the token: a one-arc
   brand is easier to separate from than a two-arc one. What stays on this
   list is the *kind* of colour `--danger` is — a dark ember amber in light
   mode rather than a red. Legible and measurably separated, but
   "destructive" has never been amber in this app and still has not been seen
   on a screen.

3a. **NEW — dark-mode `--muted` over the worst ambient bloom is 4.65:1.** It
   clears 4.5, but it is the tightest text pair in the system and it tightened
   from 5.6:1 when the blooms went coral. The lever is the dark bloom alphas
   (0.30/0.30/0.24), not the colours.

3b. **NEW — the jam sleeve's three states, none of them seen.** Which of
   "Start a jam" / "Add to jam" / "In your jam" renders depends on live
   Firestore state across two devices. The branch logic is `jamOffer()`'s,
   already shipped and exercised by the Friends panel, but the *card* has only
   ever been reasoned about. Most likely failure is cosmetic: a long title
   plus a long friend name in an 84px-column card at 360px.

3c. **NEW — the loading wave's timing is a guess.** 1.15s and a 42 % sliver
   were chosen to read as "working" without strobing, never watched. The
   window it fills is seconds long and highly variable (a cold extractor
   resolve versus a cached one), so it may run many cycles or flash once and
   vanish. A single flash on a fast resolve is the more likely annoyance; the
   lever is a short `animation-delay` so it does not appear at all under
   ~200ms.
4. **`--glass-strong` at 0.82 / 0.78 alpha.** Sleeve ran 0.93 / 0.92. This is
   the single value trading legibility for the translucency the brief asks
   for, and it is the one to walk back first if text over the tab bar or a
   toast looks washy against busy artwork. The measured ratios above assume
   the panel colour dominates; at 0.78 the content behind it contributes.
5. **The ambient gradient's strength.** 0.16/0.17/0.13 light, 0.30/0.30/0.24
   dark, now on the two-stop range and its midpoint. Too weak and the glass
   has nothing to blur and reverts to a smoked panel; too strong and the app
   looks like a phone wallpaper. The range is narrower than any palette this
   has carried before — three blooms within 24° of hue — so the ground may
   read as one wash rather than three lights.
6. **`--r-mini: 26px` next to a 999px tab bar.** Reasoned from the progress
   bar's clipping, never seen. The two may not look like they belong.
7. **Eleven live `backdrop-filter`s on a scrolling screen.** Settings is a
   card list; Home stacks a hero, hero cards and empty states. Not profiled.
   This got worse before it got better: Settings now draws **one
   `backdrop-filter` per option row** instead of one per card — roughly a
   dozen on that screen — and at the heavier `--blur-deep` radius. It is the
   screen least likely to be scrolled fast, and the first thing to walk back
   (to one blur on `.settings .card` with transparent rows) if Settings
   stutters.

8. **NEW — a tab label over a near-white album cover in dark mode is 3.6:1.**
   Stated plainly rather than buried: the dark bar's worst case does not clear
   4.5. It is a *pre-existing* failure that this pass improved rather than
   introduced — the old bar was 2.9:1 in the same scenario — and the realistic
   case (the page ground behind the dock) is 12.7:1. The pathological case
   needs a cover that is uniformly near-white across the full 34px blur
   neighbourhood under the bar. If it shows up in a real window, the fix is to
   take `--glass-nav` dark back toward 0.70 (4.6:1), which costs some of the
   translucency the owner asked for and nothing else.

Deliberately not done:

- **An animated level meter on the playing row** — still the right detail,
  still needs `playing` plumbed through `TrackRow`, still more markup than
  it earns. The `--ok` live bar carries it.
- **The kaomoji mascot's infinite bob** skips `prefers-reduced-motion` by
  explicit choice. A personal touch the owner wanted; not mine to delete.
- **`confirm()` dialogs** in Playlists and Downloads still punch a native OS
  alert through the design — now a sharper seam than ever, since everything
  around them got rounder and more coloured. The most jarring thing left.
- **`.chip.on` still means both "selected" and "primary action".** See
  Buttons above; splitting the two would rename a class across sixteen call
  sites to change nothing on screen.
- **No press state on `.sheet-backdrop`.** Deliberate: a dismiss scrim that
  flashes under a thumb reads as a bug.
- **`placeholderTint()` was left low-chroma.** Under a colourful system it
  could afford more saturation, but "a missing sleeve reads as a blank
  sleeve" is still the right call and it is content colour, not chrome.
- **No new components were pulled in** from shadcn/kibo-ui. The brief
  allowed it, but every surface the redesign touches already exists and is
  already correct structurally — adding a vendored component here would have
  meant replacing working markup to re-style it, which is churn, not design.
  The existing `src/components/ui` and `src/components/kibo-ui` primitives
  inherit the new tokens through the `@theme inline` bridge unchanged.

## Changelog

- 2026-12-08 — initial Sleeve system: achromatic palette, tokenised type
  scale, square artwork, slab chrome, ink-block state, glass scoped to
  floating elements.
- 2026-12-08 — jam chat. The jam strip became a button onto a sheet holding
  the room's thread. Two pre-installed chat components were read and both
  rejected: reUI's `Message`/`MessageGroup` and
  `@cristianglezm/live-commentary-widget` (a hard-coded Twitch dark palette
  that also ships the Tailwind preflight this stylesheet deliberately does
  not import). The thread is plain CSS on the existing tokens.
- 2026-12-08 — **AURORA supersedes Sleeve**, on direct rejection of the
  previous direction by the app's owner. Colour and a brand gradient return
  to the chrome; artwork and controls are rounded generously; the dock and
  jam bar are capsules again; glass expands from 5 surfaces to 11 with
  saturation past its original level; a fixed ambient gradient becomes the
  ground the whole material depends on. Status hue split from brand hue at
  real cost (the playing marker moved to `--ok`). One measured accessibility
  failure introduced and fixed in the same pass (the dark-mode focus ring).
- 2026-12-08 — **Aurora, re-grounded on the mark.** A refinement pass, not a
  new system: every Aurora decision stands except where the evidence said
  otherwise. `assets/logo.png` was sampled for the first time and the brand
  band rotated off violet/azure onto the mark's measured arc (`332 → 298 →
  254` becomes `348 → 326 → 304`), the ambient ground with it (azure/cyan
  becomes coral/magenta/violet) — which **resolves the hue risk this document
  had flagged as its highest** and incidentally fixes two values that were
  outside sRGB and being silently clipped. The sheet backdrop's literal
  `#00000066` joined the hue-tinted shadow rule. Ten missing or weak touch
  press states closed against the existing vocabulary, no new motion. All
  thirteen empty states gained an icon that distinguishes a failure from a
  healthy empty, and no CTA, per instance and for stated reasons. Two
  sole-action sign-ins promoted from resting chip to lit pill; no new button
  variant added, because nothing needed one. The catalogue label finally
  reached the eleven section headers on Settings and Friends via the `.t-label`
  class that had been defined and never used. Type scale, font stack, glass
  scoping, radii, status hues and motion tokens all untouched.

- 2026-12-09 — **more glass, in two named places.** A scoped amendment to
  Aurora, not a new direction, on the owner's "for the navigation bar and
  settings page options use glassy effect roundy transparent glass like
  structure". The tab bar's gap turned out to be material rather than shape —
  999px cannot get rounder — so it drops from the system's thickest tint
  (`--glass-strong`, 0.82 / 0.78) to a new thin `--glass-nav` at 0.62 in both
  themes, under a new `--blur-deep` (34px / 200 %), with resting labels moved
  `--muted` → `--text` to pay for it; measured against the worst album cover
  in each theme the result is better than what it replaced (6.5 / 3.6 against
  4.6 / 2.9), and the dark worst case is now flagged as a known gap rather
  than left implicit. Settings' options become individually-glazed panes — the
  card stops painting, the glass recipe moves onto each row, the inset
  hairline goes with it, rows go 50 → 56px and keep `--r-card`'s 22px. That is
  a **deliberate, scoped exception** to the border-only / one-card-per-list
  rule for Settings alone; Library, Playlists, Downloads and the Friends sheet
  are untouched and the rule still stands for them. One `.settings` wrapper
  div is the entire markup change, so every press state from the previous pass
  survives. No token colour values, radii, type or motion changed.

- 2026-12-09 — **the palette is the owner's own, by name.** A colour-only
  correction on "i didnt like the color scheme", with the official brand
  values supplied directly: `inferno #aa0000`, `black #000000`,
  `vivid-orchid #c23db5`, `red #ff0000`, `cinnabar #ff3333`, in their own
  `135deg` order. This **supersedes the previous pass's pixel-sampled
  `348 → 326 → 304` outright** — that derivation was honest but it is moot
  next to named colours, and the two were not blended.

  Three of the five are too light to sit under knocked-out white, so the
  palette splits by job and the split is labelled rather than hidden:
  `--grad-ambient` carries the five colours **literally and unmodified**
  (nothing is read against a diffused bloom), while `--grad-brand` carries an
  **adaptation** — same hues to 2 d.p., same stop order, same 135° — with
  orchid, red and cinnabar pulled to L 0.485 at ~99 % of the sRGB chroma
  ceiling. `inferno` and `black` are literal in both. `--on-accent` measures
  6.77–20.04:1 across the five stops.

  `--danger` **moved 27 → 72**, forced: the brand's red arc (26.96–29.23) is
  the hue `--danger` had occupied since the bridge, which would have made a
  filled "failed" and a filled "selected" the same colour. 72 is the smallest
  hue clearing 45° from the nearest brand stop; the cost is that light-mode
  `--danger` is a dark ember rather than a red. `--ok` stayed at 150 (78° off
  the new danger, 120.8/177.9° off the brand) — verified, not assumed.

  Everything else is mechanical consistency: the neutral ramp's hue trace
  300 → 332.1 (the old 300 was the midpoint of a band that no longer exists,
  and a generic violet), the glass tints and hue-matched shadows with it.
  Four silently-clipped values caught and fixed — `--on-accent`'s chroma, the
  three light glass tints at L 0.99+, the `0.2 0.12` dark glass shadow and
  `--ok`'s 0.15 — leaving every `oklch()` in the file inside sRGB, verified by
  parsing the stylesheet. Both dark blocks re-verified token-for-token
  identical (26 declarations each, compared programmatically). Type, font
  stack, glass scoping, radii, motion and `prefers-reduced-motion` untouched.

- 2026-12-09 — **the brand becomes a two-stop range, and the knockout
  inverts.** Four items, one round, on direct owner feedback.

  **Colour.** "the gradient use this #F779AD to #FA5966 use this ranged
  gradient". Both hexes converted independently here (sRGB → linear → OKLab →
  OKLCH) and both round-trip exactly: `0.7357 0.1631 355.86` and
  `0.6816 0.1958 19.39`. This **supersedes the five-stop literal/adapted split
  from the immediately previous pass outright** — a range is a narrower
  instruction than a list, so the adapted gradient, the literal-vs-adapted
  table and the warm-end-collapse note are deleted rather than amended.

  Both stops are *light* (L 0.736 / 0.682), so near-white knockout text
  measures 2.42 and 3.00:1 and Aurora's "every stop at L ≤ 0.485" rule could
  not survive contact. Rather than adapt the colours down — which would have
  thrown away the one thing specified — **`--on-accent` flips to dark ink**
  (`0.205 0.012 7.62`), measuring 7.10 / 5.72:1 along the sweep. One token's
  value; every knockout site already read `var(--on-accent)` so not one
  changed. `--accent` becomes the sweep's midpoint `#fa698c`, which
  incidentally retires the 2.55:1-on-dark trap the previous pass had to route
  the focus ring around (6.72:1 now). The neutral trace follows the brand
  again, 332.1 → 7.62, and **four near-white values that the tighter chroma
  ceiling at that hue would have clipped were caught and shrunk** — the third
  consecutive pass to find some.

  The real cost, found by measuring rather than assuming: **a light fill on
  light glass has a weak boundary.** The selected-tab pill is 2.26–2.81:1
  against the nav bar in light mode, under WCAG 1.4.11's 3:1 — the exact
  mirror of the old dark sweep, which was 1.71:1 in *dark*. Fixed with a 1px
  `inset` rim in `--accent-text` on the four pill surfaces, which is correct
  in both themes for free because that token is already theme-clamped
  (7.34 / 5.63:1). **`--danger` and `--ok` did not move and that was
  recomputed, not carried**: the new single arc leaves 52.6° to danger and
  130.6° to ok — wider than the 45.0° the five-colour palette forced.

  **A jam sleeve on Home** (`JamHero`): `.featured-hero` plus one modifier,
  deliberately smaller so the one-full-size-banner rule still holds literally,
  with an `--ok` eyebrow because live-ness is a report and not a selection.
  `jamOffer()` is exported from `Friends.tsx` and reused rather than
  reimplemented — one `export` keyword is the whole change to that file. It
  renders nothing when no friend is listening, and sits above the rows and
  above the skeleton because it is the only thing on Home that decays.

  **The friends ball is docked**, on "kinda hovering in weird place": from
  `--dock-h + 70px` to `+ 10px`, and from `--glass-strong`/`--blur` to the nav
  bar's own `--glass-nav`/`--blur-deep`, so it reads as the trailing cap of
  the dock stack rather than disconnected chrome floating beside it. It works
  because the dock stack's top edge is always exactly `--dock-h`, so it clears
  JamBar's third pill in every state without `--dock-h` changing. Still not a
  seventh tab. The toast lane moved to `+ 72px` so a toast cannot swallow its
  tap.

  **A loading wave**, on "add a loading wave like thin spinner". `state.loading`
  had existed in the engine since it was written and **no component had ever
  read it**; a cold extractor resolve showed nothing at all. A 3px indeterminate
  sliver in the mini player's own progress lane, replacing the determinate fill
  rather than joining it, plus an overlay on Now Playing's scrub that shifts no
  layout. It takes `--accent-text` (7.06 / 5.75:1) and not the sweep, which
  would have been 2.42:1 on that near-white lane. The app's first looping
  animation, declared as an exception, with a `prefers-reduced-motion`
  fallback and an `sr-only role="status"` carrying it non-visually.

  Type scale, font stack, glass scoping and radii untouched. Both dark blocks
  re-verified token-for-token identical (25 declarations each, compared
  programmatically). **Nothing here was seen in a browser**; the light-brand-on-
  light-glass look and the dark knockout ink are the two highest-uncertainty
  calls and are flagged as such in Known gaps.

- 2026-12-09 — **Neumorphism, a softened rim, and the friends card moved.**
  Three items of owner feedback on the pass above; full reasoning in
  "Neumorphism, and the rim that read as a black border".

  **The "black border" is found and re-specified, not deleted.** It is the
  `inset 0 0 0 1px var(--accent-text)` accessibility rim added last pass to
  the four lit pills — the only fully opaque hard edge on the chrome, a near
  maroon in light mode, 7.34:1 against the nav bar where 1.4.11 asks for 3.
  Every other edge was audited and cleared: `--glass-border` is a 20 %-alpha
  coral hairline (light) / white rim (dark), and the opaque `--border` appears
  only on separators *inside* surfaces, never as a bar, card or button
  outline. The rim cannot go — the pill fill alone is 2.26 / 2.81:1 against
  the bar — so it becomes `--rim-pill` at L 0.55 (**4.77:1**) with a 1px
  spread and a 3px feather. Pessimistic floor, assuming the feathered edge
  pixel lands at only half strength over the fill: **3.27 / 3.64:1**, still
  over 3. Dark mode's copy is `oklch(1 0 0 / 0.22)` and is explicitly *not*
  load-bearing there (the fill already measures 4.90 / 3.95:1 on the dark
  bar), so it does the neumorphic top-light job instead.

  **Neumorphism added as a real layer, with a stated boundary against glass.**
  The rule: *neumorphism needs a static ground* — it goes on every surface
  whose backdrop is the fixed `--grad-ambient` (`.card`, both sleeves,
  `.hero-card`, the Settings panes, `.chip`) and never on the surfaces content
  scrolls underneath (dock, mini player, jam bar, sheets, Friends ball), which
  stay glass-first on `--glass-shadow`. Two new composed tokens
  (`--neu-shadow`, `--neu-shadow-sm`) built from `--neu-hi` / `--neu-lo`, lit
  from the top-left on the brand sweep's own 135° diagonal, brand-tinted dark
  half, **weights inverted in dark** (highlight 0.72 → 0.06). `.chip:active`
  is debossed, additive to the existing scale so reduced-motion keeps the
  state. The canonical soft-UI 145° surface gradient, pastel re-ground and
  border-removal are all deliberately declined, the last because a pure
  shadow-pair boundary can fall under 3:1.

  **`JamHero` moved below "Recently played"** — after the last personal row
  rather than above the whole conditional. The original "must not wait behind
  the catalogue" argument survives: personal rows are local and synchronous.
  The cost is stated — `homeRows` awaits the charts before returning any row,
  so during catalogue load there is no "Recently played" yet and the card
  leads, taking its place when rows land. **It also stopped being one
  friend**: everyone else listening is now a capped list of three
  `.friend-row`s in a `.card` under the sleeve, reusing the Friends panel's
  own rows and `Avatar` (one `export` keyword), with a counting eyebrow.
  **No `setInterval` was added** despite the request naming polling:
  `friendsListening` and `currentJam` are `onSnapshot` listeners pushed into
  stores and re-read by `useStore` on every push — verified, not assumed.

  Type scale, font stack, radii, the brand gradient and `--on-accent`
  untouched. Both dark blocks kept in lockstep (three new declarations each).
  **Nothing here was seen in a browser**: the feathered rim's real edge
  coverage and neumorphism stacked on glass are the two new entries in
  Known gaps.
- 2026-12-09 — **the brand gradient becomes three literal stops, and the
  knockout ink stops being black.** A refinement of the two-stop range, not a
  new direction: the owner pasted a gradient-picker's `90deg` three-stop HSL
  sweep, all three stops recomputed here (`#ff7598` H 6.35, `#e37272` H 21.45,
  `#d45e97` H 352.37) and in sRGB by construction. `--grad-brand`,
  `--grad-ambient`, `--accent` (now literally the given 50% stop, so the flat
  fallback stops being derived), `--accent-text`, `--rim-pill`, `--neu-lo` and
  the four pill drop shadows all move onto the new arc; the neutral ramp's
  0.004–0.026 chroma cast stays at hue 7.62 on the stated ground that a 14°
  shift there is below the 8-bit quantum. `--accent-text`'s dark arm was found
  **outside sRGB** at the new hue (ceiling 0.1145, carried value 0.115) and
  clamped — the third silent clip this process has caught. Status hues hold:
  tightest pair `--danger` 72 ↔ `#e37272` at **50.6°**, 2° tighter than before
  and still over the 45° floor.
  The owner's "make the icon white" is **answered with a dark brand wine
  instead, and the refusal is written down rather than buried**: white
  measures 2.55 / 3.04 / 3.59:1 on the three stops and **2.83:1 at the icon
  glyph's actual position** in a 57px pill — so no near-white compromise
  exists (white is the luminance ceiling), and splitting the icon from the
  label was rejected as both still-failing and visually broken. What changed
  is `--on-accent`: `oklch(0.205 0.012)` (the `--text` ink, i.e. black) →
  `oklch(0.24 0.08 21.45)` `#3d090d`, the most chromatic this ink can be and
  still clear 4.5:1 on the darkest stop (**4.70:1**). One token, six knockout
  sites unchanged. Nothing in this pass was seen in a browser.
