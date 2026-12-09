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
| Selected tab | `--grad-brand` pill, icon + label knocked out, violet lift |
| Selected / pressed chip | the same pill, borderless |
| "Play now" on the featured sleeve | the same pill |
| The Friends ball, open | the same sweep on a 54px circle |
| Unread count in the jam bar | the same sweep, capsule |
| A toast's action | the same sweep, capsule |
| The account / friend avatar | the same sweep as a filled disc |
| Mini-player + friend progress | the same sweep as a 3px fill |

Never colour-only: the selected tab also goes to weight 700, chips also lose
their border, and every one of these carries an accessible name.

**The counter-move is the live bar.** "This track is playing" is *not* the
brand sweep — it is `--ok`, at hue 150, a third of the colour wheel away. See
"Status is not brand" below. That distinction cost nothing under Sleeve
(where there was no brand hue to collide with) and is load-bearing now.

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

Every neutral tier now carries a trace of the brand hue (300) instead of
Sleeve's warm-85-light / cool-265-dark split. A grey ramp under a violet
gradient reads as a grey box with a coloured sticker on it; a ramp that
shares the gradient's hue reads as one object lit from behind.

| Token | Light | Dark |
|---|---|---|
| `--bg` | `0.971 0.008 300` | `0.178 0.018 300` |
| `--surface` | `0.995 0.004 300` | `0.228 0.022 300` |
| `--surface-2` | `0.935 0.012 300` | `0.288 0.026 300` |
| `--text` | `0.205 0.012 300` | `0.967 0.006 300` |
| `--muted` | `0.46 0.016 300` | `0.735 0.016 300` |
| `--border` | `0.86 0.014 300` | `0.355 0.024 300` |

Elevation in dark mode is still lightness: 0.178 → 0.228 → 0.288. Nothing is
pure black or pure white in either theme.

### The accent — three tokens, three jobs

This is the part most worth understanding before editing anything:

| Token | Value | Used for |
|---|---|---|
| `--grad-brand` | 110° sweep, `348 → 326 → 304` | **every fill** you knock type out of |
| `--accent` | `0.485 0.22 326` flat | the fill's flat fallback (`--color-primary`) |
| `--accent-text` | `0.45 0.2 326` L / `0.8 0.17 326` D | **every line and every coloured word** |

#### The band is measured from the mark now — this resolves Aurora's flagged risk

Aurora's first pass ran `332 → 298 → 254` and `styles.css`'s own header
claimed that was "the brand violet from `assets/logo.png`". **It was not.**
Sampling the actual asset — all 1 023 × 1 023 px, every opaque pixel,
quantised, weighted by frequency and converted to OKLCH — gives this:

| Share of opaque pixels | sRGB | OKLCH |
|---|---|---|
| 9.9 % | `#fa5868` | `0.681 0.197 **18**` |
| 5.9 % | `#f54586` | `0.661 0.216 **3**` |
| 5.6 % | `#bb3dbb` | `0.587 0.214 **328**` |
| 4.5 % | `#a93cc9` | `0.570 0.219 **318**` |
| 4.2 % | `#c43db4` | `0.597 0.214 **333**` |
| 4.1 % | `#d63ea6` | `0.618 0.214 **343**` |

(The remaining 20 % is the off-white `#fff5ef` ground.) The mark is a
**coral-through-magenta-into-violet** orb. Its chromatic mass sits at
**318–343** with rose and coral tails out to **3** and **18**. There is
nothing at 254 anywhere in it, and nothing at 298 either.

So the old band did not merely sit *adjacent* to the AI-default violet/indigo
that this document flagged as its highest risk — it rotated off the actual
logo **in the one direction that lands on it**, and then cited the logo as
its authority. That is the thing to fix, and it is fixable from evidence
rather than from taste.

The sweep is rotated onto the mark's own arc: **`348 → 326 → 304`**, rose
through magenta into violet-magenta. The midpoint 326 is the mark's densest
chromatic cluster. What this buys:

- **Indigo/azure stops being an endpoint and becomes ~50° away.** The band no
  longer contains a single stop a generic violet-indigo app would also pick.
- **Two silently-clipped values are fixed.** `oklch(0.485 0.22 254)` resolves
  to a *negative red channel* and the dark `--accent-text` `oklch(0.8 0.16
  305)` exceeds max chroma at that lightness (0.126). Both were being clamped
  by the browser into something nobody chose. Every value in the new band is
  inside sRGB with margin, verified numerically.
- **The dark accent gets vivid for free.** At L 0.80, hue 326 affords chroma
  0.194 where hue 304 affords 0.126. The hue that matches the logo is also
  the hue that survives a dark theme.

What it costs, stated plainly: the warm end moved **16° towards `--danger`**
(27). `348` leaves 39° of clearance where the old `332` had 55°. That
clearance is the constraint that stopped the band rotating further onto the
logo's coral tail at 18 — which would have put "selected" within 9° of
"failed". The band stops where the status rule says it must.

#### The ground is the mark, opened out

`--grad-ambient` was the other half of the problem and got the same
treatment. It ran violet 318 / azure 254 / cyan 200 — so even where the brand
pill was not on screen, the whole app was lit by the generic sweep, and cyan
is not in the mark at all. The three blooms now walk the logo's arc top to
bottom: **coral 22 at the head, magenta 334 at the shoulder, violet 296 at
the foot.** The app icon and the page it opens are the same gradient at two
scales — which is the concrete, defensible answer to "where did this colour
come from" that the first pass did not have.

Coral 22 sits 5° from `--danger` and that is fine *here and nowhere else*: it
is a 0.16-alpha bloom diffused across a whole viewport behind every surface,
not a marker anything is read against. The rule is that no **semantic**
element may share a hue with status, and none does.

The split is a contrast requirement, not taste. Every stop of the sweep is
pinned at **L ≤ 0.485** so that `--on-accent` (near-white) clears 4.5:1 on
*any point along it* — which is what makes a gradient safe to put type on at
all, and it is why the sweep gets its punch from chroma (0.22–0.27) rather
than from lightness. But that same dark value is only **2.55:1** against the
dark page ground, so anything *drawn as a line on the page* — the focus
ring, the banner rule, the section rule, the jam-chat authorship mark, the
download ring — must take the theme-clamped `--accent-text` instead.

The focus ring in dark mode was a real, measured failure found this way and
fixed; see the Craft layer.

### Status is not brand — and it costs something now

| State | Light | Dark |
|---|---|---|
| `--danger` (failed, destructive) | `0.47 0.2 27` | `0.68 0.19 27` |
| `--ok` (online, live, **playing**) | `0.52 0.15 150` | `0.76 0.17 150` |

Carried from `bridge/DESIGN.md` and from Sleeve: status meaning must never
read through the same hue as the chrome around it. Under Sleeve this was
free — there was no brand hue to be confused with. Under Aurora it is the
constraint that shapes the palette: the brand band is pinned to **250–330**
precisely so that 27 and 150 stay unmistakably outside it.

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
from OKLCH through linear sRGB, not estimated:

| Pair | Ratio | Floor |
|---|---|---|
| `--on-accent` on every `--grad-brand` stop | 6.2–7.7:1 | 4.5 |
| `--accent-text` on `--bg`, light / dark | 7.7 / 9.4:1 | 4.5 |
| `--muted` on `--bg`, light / dark | 6.6 / 8.0:1 | 4.5 |
| `--text` on `--bg`, light / dark | 16.5 / 17.2:1 | 4.5 |
| `--danger` on `--bg`, light / dark | 6.8 / 6.0:1 | 4.5 |
| `--ok` live bar on `--bg`, light / dark | 4.7 / 9.4:1 | 3.0 |
| `--text` on `--glass-strong`, light / dark | 17.5 / 12.5:1 | 4.5 |
| Settings pane label — `--text` on `--glass` over the ground | 15.7 / 13.0:1 | 4.5 |
| Settings pane value — `--muted` on `--glass` over the ground | 6.3 / 6.1:1 | 4.5 |
| Tab label on `--glass-nav` over the ground | 15.7 / 12.7:1 | 4.5 |
| Tab label on `--glass-nav` over the **worst cover** (black L / white D) | **6.5 / 3.6:1** | 4.5 |
| …what that replaced (`--muted` on `--glass-strong`, same covers) | 4.6 / 2.9:1 | 4.5 |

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
- **Colour** — **upgraded from declared exception to pass.** The previous
  pass flagged this as its highest risk and defended the band by *asserting*
  it came from `assets/logo.png`. It did not; the asset was never sampled.
  It has been now, and the band is rotated onto what the sampling actually
  says: `348 → 326 → 304`, rose→magenta→violet-magenta, with no stop in the
  violet/indigo zone at all and the ambient ground moved off azure/cyan onto
  the same arc. The claim "this is the app's own brand hue" is now a
  reproducible measurement rather than a story. Pinned dark (L ≤ 0.485),
  authored in OKLCH, every value verified inside sRGB.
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
- **Decorative always-on motion** — none added. The ambient gradient is
  static by explicit decision. One pre-existing instance remains; see gaps.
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

0. **RESOLVED — the brand hue.** This was #1 on the previous list and is no
   longer a judgement call: the mark was sampled pixel-by-pixel and the band
   follows the measurement. It can still be *disliked*, but it can no longer
   be wrong about where the app's colour comes from. See "The band is
   measured from the mark now".

1. **Whether this is the "iPhone glass" the owner meant.** It is built from
   general knowledge of iOS material design because the Figma file 403'd. If
   it is wrong, it will be wrong in a direction (hue, warmth, how frosted) no
   amount of code reading would have caught. Now the top uncertainty.

2. **NEW — eleven section headers dropped from 24px to an 11px uppercase
   label.** Reasoned from the system's own documented rule and from the fact
   that `.t-label` existed unused, never seen. Settings and Friends will look
   substantially quieter. If it reads as *too* quiet on a screen that is
   nothing but section headers and cards, `h2.t-label` is one rule to revert.

3. **NEW — `--danger` clearance narrowed from 55° to 39°.** Rotating the band
   onto the logo moved its warm end towards red. A rose `--grad-brand` pill
   and a red "failed" label are still different colours and the sweep is
   almost never read as its endpoint alone, but 39° is the tightest this
   system has ever run and it is the first thing to check in a real window.
4. **`--glass-strong` at 0.82 / 0.78 alpha.** Sleeve ran 0.93 / 0.92. This is
   the single value trading legibility for the translucency the brief asks
   for, and it is the one to walk back first if text over the tab bar or a
   toast looks washy against busy artwork. The measured ratios above assume
   the panel colour dominates; at 0.78 the content behind it contributes.
5. **The ambient gradient's strength.** 0.16/0.17/0.13 light, 0.30/0.30/0.24
   dark, now on coral/magenta/violet rather than violet/azure/cyan. Too weak and the glass has nothing to blur and reverts to a smoked
   panel; too strong and the app looks like a phone wallpaper.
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
</content>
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
