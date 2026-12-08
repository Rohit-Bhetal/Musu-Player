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
| `--grad-brand` | 110° sweep, `332 → 298 → 254` | **every fill** you knock type out of |
| `--accent` | `0.485 0.25 305` flat | the fill's flat fallback (`--color-primary`) |
| `--accent-text` | `0.45 0.24 305` L / `0.8 0.16 305` D | **every line and every coloured word** |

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
as dirt.

**Chips are the one documented exception.** They are translucent but have no
`backdrop-filter` of their own. A chip row is the only place in the app that
can put eight of these on screen at once, and eight live backdrop-filters on
a horizontally-scrolling strip costs frames on a phone for an effect nobody
can see at 40px tall. Marked in the stylesheet as a `shortcut:` with its
upgrade condition.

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

**Motion is untouched.** The easing tokens (`--ease-smooth`, `--ease-snappy`)
and every duration are Sleeve's. No motion was added by this pass and none
was removed. The global `prefers-reduced-motion` kill-switch is intact, and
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

44px tap targets are preserved throughout; the three-way theme mechanism
(`:root` / `prefers-color-scheme` / `[data-theme]`) is structurally
unchanged and both dark blocks were verified token-for-token identical.

## Relationship to the bridge

`bridge/DESIGN.md` commits its status page to amber Field Telemetry,
dark-only. This app is **not** that system and should not converge on it.
Two things are shared on purpose — the semantic-status-is-not-accent rule
(which Aurora now pays real money for), and the discipline that motion only
appears when it reports something true.

## Slop-audit

- **Font** — not Inter; the system stack is a thrice-litigated choice for an
  offline-first PWA. Pass with a declared exception.
- **Colour** — **declared exception, and the one to argue about.** Aurora's
  band is magenta→violet→azure, which is adjacent to the violet/indigo every
  AI-built app reaches for, and Sleeve's own audit called that band out by
  name. Three things separate it: the hue is the app's *actual brand*, taken
  from `assets/logo.png` (this file's original header describes the accent as
  "the brand violet from assets/logo.png"); it is anchored at magenta 332
  rather than the generic indigo 270; and it is pinned dark (L ≤ 0.485) for
  contrast, where the slop version is a bright pastel sweep. Authored in
  OKLCH throughout. **It is still the highest-risk call in the system.**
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

1. **Whether this is the "iPhone glass" the owner meant.** It is built from
   general knowledge of iOS material design because the Figma file 403'd. If
   it is wrong, it will be wrong in a direction (hue, warmth, how frosted) no
   amount of code reading would have caught.
2. **`--glass-strong` at 0.82 / 0.78 alpha.** Sleeve ran 0.93 / 0.92. This is
   the single value trading legibility for the translucency the brief asks
   for, and it is the one to walk back first if text over the tab bar or a
   toast looks washy against busy artwork. The measured ratios above assume
   the panel colour dominates; at 0.78 the content behind it contributes.
3. **The ambient gradient's strength.** 0.17/0.15/0.12 light, 0.30/0.30/0.22
   dark. Too weak and the glass has nothing to blur and reverts to a smoked
   panel; too strong and the app looks like a phone wallpaper.
4. **`--r-mini: 26px` next to a 999px tab bar.** Reasoned from the progress
   bar's clipping, never seen. The two may not look like they belong.
5. **Eleven live `backdrop-filter`s on a scrolling screen.** Settings is a
   card list; Home stacks a hero, hero cards and empty states. Not profiled.

Deliberately not done:

- **An animated level meter on the playing row** — still the right detail,
  still needs `playing` plumbed through `TrackRow`, still more markup than
  it earns. The `--ok` live bar carries it.
- **The kaomoji mascot's infinite bob** skips `prefers-reduced-motion` by
  explicit choice. A personal touch the owner wanted; not mine to delete.
- **`confirm()` dialogs** in Playlists and Downloads still punch a native OS
  alert through the design — now a sharper seam than ever, since everything
  around them got rounder and more coloured. The most jarring thing left.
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
