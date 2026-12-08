# Design system — Musu Player

Scope: the whole app shell — `src/ui/styles.css` and the screens it dresses
(Home/Library, Search, Radio, Playlists, Downloads, Queue, Now Playing, the
mini player, the dock, sheets, toasts, banners, empty states).

`bridge/DESIGN.md` covers a different artifact (the Vercel status page) and
is deliberately not the same system; see "Relationship to the bridge" below.

## Discovery

- **Artifact type**: mobile app — a personal, offline-first music player
  installed to a home screen. Not a storefront, not a social product. One
  user, their own library.
- **Audience**: the person who built it. Everything on screen is either
  something they own, something they downloaded, or something they are about
  to play.
- **Adjectives**: personal, archival, tactile, quiet, unmistakably *theirs*.
- **Aesthetic essence**: a record sleeve index — a well-kept collection,
  catalogued.

### What was actually wrong

The stylesheet this replaces was not sloppy. It was a careful, heavily
commented translation of a real design system (the Convx Android app's token
objects, over iOS system colours) with full state matrices, reduced-motion
guards, inset separators and tabular numerals already in place.

That was the problem. It was a *faithful reproduction of the platform
default*, which means it had no point of view of its own:

- Every surface was the same glass recipe — cards, chips, banners, toasts,
  sheets, the dock. When everything is elevated, nothing is.
- Every floating element was a capsule, so the silhouette read as stock iOS
  from across the room regardless of what the palette did.
- The featured banner on Home was a 135° two-stop gradient with a decorative
  porthole ring cut out of it, showing nothing of the record it advertised.
- A hot magenta accent (`#f43e8d`) fought thirty pieces of cover art at once,
  and "this track is playing" was expressed as one pink word in a column of
  white ones — low contrast, and indistinguishable from a link.
- The type "scale" was a convention, not a system: ~48 rules hand-retyped
  their own size + line-height + tracking triple, and the 15px step was doing
  five different jobs.

### Directions considered

| Direction | Why not |
|---|---|
| **Deck** — brushed dark panels, a single amber readout, VU-meter chrome | `bridge/DESIGN.md` already committed this repo to amber Field Telemetry. Repeating it here makes both weaker, and the sibling page owns it first. |
| **Zine** — paper ground, heavy condensed display face, hard rules | The whole direction lives on its display face, and a webfont was investigated and explicitly rejected for this app (bytes on every cold launch of an offline-first PWA). Doing it in SF Pro is doing it badly. |
| **Sleeve** | Chosen. |

## Aesthetic commitment: SLEEVE

**The app is achromatic; the music is the colour.**

Every pixel the *app* contributes is a neutral — warm paper in light,
graphite in dark. Every pixel the *library* contributes — cover art, and the
Now Playing tint sampled from it — keeps its full colour. The chrome never
competes with a sleeve.

This is not restraint for its own sake. Three things follow from it:

1. **It fits the content.** Every screen is a wall of album art. A brand hue
   on the chrome is thirty-one colours fighting instead of thirty.
2. **It sets up a payoff.** Because the app is grey, the one screen that is
   *not* — Now Playing, which already derives `--np-tint` / `--np-ink` from
   the artwork itself via `artworkTint.ts` — lands as an event. Open the
   player and the record floods it. The machinery predates this redesign;
   the palette decision is what makes it mean something.
3. **It is uncontested.** Not Spotify green, not Apple blue, not the
   violet/indigo band every AI-built app reaches for, not the magenta this
   app had.

## Signature move: the ink block

Selection and state are **never** a tint, a glow, or a coloured word. They
are a solid block of full-contrast ink with the type knocked out of it, or a
2px bar of ink at a leading edge. A stamp on a catalogue card.

Where it appears:

| Place | Form |
|---|---|
| Selected tab | solid ink block, icon + label knocked out (`--on-accent`) |
| Selected / pressed chip | solid ink stamp, square-cornered |
| "Play now" on the featured sleeve | solid ink block |
| Liked Songs' playlist art | solid ink block |
| The track that is loaded, in a list | 2px ink rule down the row's leading edge, + 700 weight |
| The track that is loaded, in a shelf | 3px ink bar under the sleeve — the one pulled forward in the crate |
| A banner | 2px ink rule at the leading edge |
| Mini-player progress | ink fill in a visible unplayed track |
| Now Playing grab handle | a 2px bar, not a 5px pill |

State is never colour-only: the ink rule is always paired with a weight
change, a filled-vs-outline glyph, or an accessible name.

The typographic half of the same move is **the catalogue label** — see
`--fs-label` below.

## Typography

**The font stack is unchanged and that is deliberate.** `-apple-system,
BlinkMacSystemFont, 'SF Pro Text', 'Segoe UI', Roboto, sans-serif` resolves
to real SF Pro on iOS, which is where this app lives. A webfont costs bytes
on every cold launch of an offline-first PWA and breaks the native feel; it
was investigated and rejected before this pass, and nothing in Sleeve argues
for revisiting it. Sleeve is carried by *shape, colour and scale*, not by a
face — which is exactly why the Zine direction was dropped.

What changed is that the scale became a system, declared once.

| Token | Size / line / weight / tracking | Job |
|---|---|---|
| `--fs-display` | 34 / 38 / 700 / **-0.5px** | `h1` — the greeting, the screen name |
| `--fs-title` | 24 / 29 / 700 / -0.4px | a real page title: a playlist name, the Now Playing track |
| `--fs-body` | 17 / 22 / 400 / -0.4px | settings rows, sheet items, the search field |
| `--fs-item` | 15 / 20 / 600 / -0.2px | a track title — the workhorse |
| `--fs-meta` | 13 / 17 / 400 / -0.08px | subtitles, hints, banners, empty states |
| `--fs-micro` | 11 / 14 / 600 / +0.01em | tab labels, badges, the format pill |
| `--fs-label` | 11 / 14 / 700 / **+0.14em, uppercase** | the catalogue label |

Two decisions worth defending:

**Tracking went negative at display sizes** (+0.37px → -0.5px). The positive
value was Apple's own optical setting for SF Pro Display Large Title. Trading
it for a tighter fit is the single most visible typographic difference
between this and a stock iOS screen, and it reads set rather than rendered.

**Section headers dropped from 24px to the 11px label.** The old `h2` carried
a comment explaining a deliberate 22→24 bump "to keep the greeting and the
section title clearly apart". That intent is now served far harder — a 34:11
relationship instead of 34:24 — and it hands the entire 15–34px range back to
actual content. `--fs-title` survives for the places that are genuinely a
page-level title. A section header is a filing-card label with a hairline
rule running out to the screen edge, which is what makes a stack of shelves
read as an index rather than a feed.

Every figure in the app is read in a column against other figures, so
durations, sizes, counts and clock times are all `tabular-nums lining-nums`
from one rule.

## Colour (OKLCH)

### Neutrals

| Token | Light (paper, hue 85) | Dark (graphite, hue 265) |
|---|---|---|
| `--bg` | `0.963 0.004 85` | `0.172 0.005 265` |
| `--surface` | `0.995 0.002 85` | `0.222 0.006 265` |
| `--surface-2` | `0.925 0.005 85` | `0.282 0.007 265` |
| `--text` | `0.205 0.006 265` | `0.967 0.002 265` |
| `--muted` | `0.46 0.008 265` | `0.735 0.006 265` |
| `--border` | `0.845 0.006 85` | `0.345 0.007 265` |

Light is *warm* (hue 85) and dark is *cool* (hue 265), on purpose. A
dead-neutral light ground makes warm cover art look dirty; a cool dark ground
makes warm cover art separate instead of melting into it. Almost all cover
art is warm. Nothing is pure black or pure white in either theme.

Elevation in dark mode is lightness, not shadow: 0.172 → 0.222 → 0.282.

### The ink

`--accent` is no longer a hue. It *is* `--text`, and `--on-accent` is the
page ground. `--accent-text` keeps its name (so nothing referencing it
breaks) and the same value — the on-light / on-dark clamp it used to carry is
meaningless once the value is already the text colour.

Everything that used to be ranked by hue is now ranked by **weight**:
"New playlist" in the playlist picker, the sheet's confirm action, the theme
toggle's press state.

### Semantic status — the only chroma in the chrome

| State | Light | Dark |
|---|---|---|
| `--ok` (online, live) | `0.52 0.15 150` | `0.76 0.17 150` |
| `--danger` (failed, destructive) | `0.47 0.2 27` | `0.68 0.19 27` |

Carried forward from `bridge/DESIGN.md`: status meaning must never read
through the same hue as the chrome around it. Under an achromatic system that
principle gets *stronger*, not weaker — status colour cannot be confused with
brand colour because there is no brand colour. These two are the only
chromatic values in the entire app shell.

Light `--danger` was first drafted at `0.56 0.21 27`, which is ~3.3:1 on
paper — a real failure, since it carries 17px "Delete" text in sheets. It
sits at `0.47 0.2 27` (≈4.7:1) for that reason.

### Content colour

Three things are allowed to be coloured, and all three take their colour from
the library rather than from the theme:

- **Cover art**, everywhere, untouched.
- **Now Playing** — `--np-tint` / `--np-ink` sampled from the current cover.
- **The hero card caption** — the same cover, flipped and blurred behind the
  text, so the card reads as one object. This was the best idea in the old
  stylesheet and it survives; what went is the glow (less blur, no saturation
  boost), the centred text, the per-glyph text-shadow, and the soft fade at
  the join, which is now a hard 1px edge over a flat scrim.
- **Missing artwork** — `placeholderTint()` returns a flat, deliberately
  low-chroma `oklch(0.45 0.055 h)` keyed to a hash of the track id. It was a
  135° two-stop gradient at 65% saturation, which made the tracks with *no*
  artwork the loudest thing on screen. A missing sleeve should read as a
  blank sleeve, not as the brightest record in the crate.

## Shape and elevation

```
--r-art:     2px    artwork — a sleeve has square corners
--r-ctl:     6px    chips, buttons, sheet items, transport glyphs
--r-card:   10px    cards, shelves, the featured sleeve
--r-card-lg:12px    sheets
--r-nav:    14px    the dock
--r-mini:   14px    the mini player, the jam bar
```

Two structural calls:

**Artwork is square.** `--r-art` went 8px → 2px. Rounding the one thing on
screen that is a real object is the clearest tell of a generic media app, and
this is the single change that does the most work visually. It propagates
from `Artwork`'s default, so every call site got its explicit `radius` prop
removed rather than each one being re-tuned.

**The floating chrome is a slab, not a capsule.** `--r-nav` and `--r-mini`
went 34px/32px (literal `height / 2` capsules) to 14px. With a capsule dock
and a capsule mini-player the app reads as stock iOS no matter what the
palette does — the divergence has to happen in the silhouette. The jam bar
(`src/ui/JamBar.tsx`, added in parallel) was brought onto the same shape.

**Glass means exactly one thing: floating over scrolling content.** Nine
elements used the glass recipe. Five do now — the tab bar, the mini player,
the jam bar, sheets, toasts, the friends ball. Cards, chips and banners are
flat `--surface` with a hairline. Nothing carries a hairline *and* a diffuse
shadow *and* an inset highlight any more; the `inset 0 1px 0` white rim is
gone from every element (`--glass-hi` survives only as the skeleton sheen,
which is what it is actually good for). Blur saturation dropped 1.50 → 1.30:
a big saturation boost under glass is what makes it read as candy rather than
smoked panel.

## Craft layer

**Focus ring — two-tone, and load-bearing.** The old ring was brand pink,
which contrasted against both themes by luck of being a third colour. An ink
ring is invisible the moment it lands on the thing it most needs to be
visible on: an ink-filled selected tab, chip or primary button. So:
`outline: 2px solid var(--accent); outline-offset: 2px; box-shadow: 0 0 0 2px
var(--bg)` — 2px of page colour sits in the outline's offset gap and
separates ink from ink in every combination. On Now Playing the same rule
swaps to the cover's ink and tint. No chromatic token was needed; the ring
just had to be drawn properly.

**Empty states.** `.empty` was a centred grey paragraph floating in
whitespace — the weakest surface in the app, and the first thing a new
install sees on four of six screens. It is a ruled card now, left-aligned and
capped at 46ch so the sentence reads as a sentence. No fabricated heading
label: the same class carries error copy ("Could not load the catalogue") as
well as true empty states, and any fixed label would lie on one of them.

**The featured sleeve.** Gradient + porthole → the actual record: cover at
the leading edge, hard-butted against a caption block carrying label, title,
artist and the ink-block action. `useArtworkTint` survives, demoted to an
honest job — the cover's own sampled colour is the ground *behind* the cover
while it decodes, so there is never a grey hole where the art will be. Below
420px the two columns leave the caption ~14 characters, so the sleeve goes
full-bleed above its caption instead of beside it.

**Search field.** Gained a real border at rest. A recessed tinted fill with a
transparent border reads as a disabled chip the moment the page stops being
iOS grouped-grey, and a field has to look typeable before you touch it.

**Skeletons track the real layout.** `.skeleton-title` was 30px tall against
the old 24px `h2`; it is 14px with `.sec-head`'s exact margins now, so no
shelf jumps when the real headers arrive. The loading state is still the
brand mark fading over a sheen, which is a genuinely good idea and is kept.

**Motion is unchanged in its rules and mostly unchanged in its values.** The
easing tokens (`--ease-smooth`, `--ease-snappy`) were well-chosen and stay.
Everything that moves still has a static fallback and the global
`prefers-reduced-motion` kill-switch is untouched. No motion was added by
this pass — the one thing it would have been good for (an animated level
meter on the playing row) needs player state plumbed into `TrackRow`, which
is more markup than the detail is worth; see Known gaps.

**Accessibility fixes found on the way, not style changes:**

- `--metadata` was iOS `systemGray` (`#8e8e93`) in *both* themes, which is
  ~2.9:1 on a light ground. It is tied to `--muted` now (4.7:1 light /
  7.3:1 dark).
- The search placeholder used `--faint` (~3.5:1). WCAG does not exempt
  placeholder text; it uses `--muted`.
- Light `--danger` darkened for 17px text, above.
- Liked Songs' playlist art was white-on-`--accent`, which under the new ink
  token would have been white-on-white in dark mode. It takes `--on-accent`.

## Relationship to the bridge

`bridge/DESIGN.md` commits its status page to amber Field Telemetry,
dark-only. This app is **not** that system and should not converge on it: a
single-card infra readout and a personal music library are different
artifacts with different jobs. Two things are shared on purpose — the
semantic-status-is-not-accent rule, and the discipline that motion only
appears when it reports something true.

## Slop-audit

- **Font** — not Inter, and the system stack is a reasoned, previously
  litigated choice for an offline-first PWA rather than a default nobody
  thought about. Pass with a declared exception.
- **Colour** — not a violet/indigo gradient, not a cream-and-sage palette, no
  brand hue at all. OKLCH-authored. Pass.
- **Gradients** — the two decorative gradients in the app (the featured
  banner, the no-artwork placeholder) are both gone, replaced by the real
  content they were standing in for. The remaining gradients are the skeleton
  sheen (motion, not decoration) and the scrubber's two-tone track (a
  progress fill). Pass.
- **Glassmorphism** — reduced from nine elements to five, scoped to one
  meaning, inset white rims removed. Pass.
- **Soft-shadow rounded-blob cards** — hero cards lost their 20px radius and
  their diffuse shadow; cards, chips and banners are hairline-only. Pass.
- **Everything the same size** — the 15px step no longer does five jobs; the
  display-to-label range is 34:11. Pass.
- **Colour-only state signalling** — every state marker is ink + weight, or a
  glyph change, or carries an accessible name. Pass.
- **Decorative always-on motion** — none added. One pre-existing instance
  remains and was deliberately left; see Known gaps.
- **Accessibility gate** — visible focus state present, strengthened, and not
  suppressed anywhere; four real contrast failures found and fixed; 44px tap
  targets preserved throughout; reduced-motion kill-switch intact.

## Known gaps

Stated plainly: **none of this was seen in a browser.** There was no
rendering environment available for this pass. Everything above is reasoned
from the code and from box arithmetic; contrast ratios are computed from
OKLCH lightness, not measured with a picker. The things most worth a real
look on a device:

- The featured sleeve's two-column grid at its 420px breakpoint.
- The playing-row ink rule at `left: -8px` inside `.chart-grid`'s columns,
  where the surrounding gutter is narrower than on a plain list.
- Whether `--r-art: 2px` reads as "square and deliberate" or "forgot to round
  it" at 38px in the mini player.
- The two-tone focus ring on an ink-filled selected tab.

Deliberately not done:

- **An animated level meter on the playing row.** The right detail for a
  music app, and it would be motion reporting something true. It needs
  `playing` (not just "is the current track") plumbed through `TrackRow`,
  which is more markup than it earns. The ink rule carries the state today.
- **The kaomoji mascot's infinite bob** is decorative always-on motion that
  skips `prefers-reduced-motion` by explicit choice. It is a personal touch
  the owner clearly wanted; it is not mine to delete.
- **`confirm()` dialogs** in Playlists and Downloads still punch a native
  OS alert through the design. Out of scope for a visual pass, but it is the
  most jarring remaining seam.
- **`src/ui/Friends.tsx`, `FriendsBall.tsx` and `src/sync/*`** were being
  edited in parallel and were not touched. They inherit the new tokens
  correctly, but two of their own rules still hard-code type values, and
  `Friends.tsx` still passes `radius={8}` to `Artwork`, so one avatar in the
  app is rounder than every other piece of artwork. Worth a cleanup pass once
  that feature lands.

## Changelog

- 2026-12-08 — initial Sleeve system: achromatic palette, tokenised type
  scale, square artwork, slab chrome, ink-block state, glass scoped to
  floating elements.
- 2026-12-08 — jam chat. The jam strip became a button onto a sheet holding
  the room's thread. Two pre-installed chat components were read and both
  rejected: reUI's `Message`/`MessageGroup` (four flex divs whose only
  concrete decisions — 14px/12px text, a tinted round avatar well, left/right
  bubble alignment — all contradict the type scale and the achromatic rule)
  and `@cristianglezm/live-commentary-widget` (an AI-commentary overlay with a
  hard-coded Twitch dark palette, which also ships the Tailwind preflight this
  stylesheet deliberately does not import — its `margin:0;padding:0` reset
  would have hit the `<p>` margins the file says it leans on). Both removed.
  The thread is plain CSS on the existing tokens: authorship is the ink rule
  at the leading edge, unread is the ink block, no new colour.
</content>
