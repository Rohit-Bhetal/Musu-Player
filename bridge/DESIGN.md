# Design system — Extractor Bridge status page

Scope: `api/status.ts` only. `api/report.ts` and `api/health.ts` are JSON-only
and have no design surface.

## Discovery

- **Artifact type**: dashboard/data tool — minimal single-service status
  variant. One card, no navigation, no secondary views.
- **Audience**: the project's own owner, checking on their personal infra
  (a Termux-hosted phone relaying YouTube audio through a Vercel bridge to
  Cloudflare Pages). Technical, not public-facing, not a product.
- **Adjectives**: precise, quiet, technical, unmistakably "signal/telemetry."
- **Aesthetic essence**: field radio telemetry.

Three candidate directions were drafted (Field Telemetry, Dispatch Ticket,
Ground Control) and presented with ASCII previews; Field Telemetry was
chosen — it ties most directly to the subject (a hidden phone relaying a
signal) and sidesteps the increasingly common teal-terminal "hacker
dashboard" look that Ground Control would have risked.

## Aesthetic commitment: Field Telemetry

Reads like a single piece of amber-phosphor equipment reporting its own
status — not a generic dark dashboard card. Deliberately **dark-only**: a
phosphor/CRT readout has no sensible light-mode equivalent, and forcing one
would dilute the one thing that makes this distinctive. Every color is still
painted explicitly (no reliance on inherited/system background), so the page
is correct regardless of the viewer's OS theme — the omission of a light
variant is a committed choice, not an oversight.

## Typography

Single family, **Martian Mono** (Google Fonts), weights 400/700 only.
Contrast comes from weight, size, and letter-spacing, not from mixing
families — a real instrument's own readout uses one typeface throughout, and
a second monospace family on a card this small would read as clutter rather
than hierarchy.

Scale: title 13px/700, pill 11px/700, body value 13px/400, label 11px/400
(tracked +0.08em, uppercase), footnote 10.5px.

## Color (OKLCH)

| Token | Value | Role |
|---|---|---|
| `--bg` | `oklch(0.16 0.012 55)` | page ground — warm near-black, not pure black |
| `--surface` | `oklch(0.20 0.014 55)` | the card |
| `--fg` | `oklch(0.92 0.015 70)` | primary text — warm off-white, not pure white |
| `--muted` | `oklch(0.62 0.02 60)` | labels, footnote |
| `--border` | `oklch(0.32 0.02 55)` | hairline rules |
| `--accent` | `oklch(0.78 0.16 70)` | the equipment's own amber glow — title, rules, links, scan-line |
| `--accent-fg` | `oklch(0.18 0.02 60)` | text on the status pill |

**Semantic status colors are a separate set from `--accent`** — the amber is
the instrument's brand glow, not a stand-in for "everything is fine." Status
meaning must never be read through the same hue as the chrome around it:

| State | Value |
|---|---|
| Online | `oklch(0.72 0.17 145)` — green |
| Offline | `oklch(0.66 0.19 25)` — red |
| Unknown | `oklch(0.60 0.02 60)` — muted grey (first-ever load, no report yet) |
| Error | `oklch(0.75 0.15 55)` — warm orange (the bridge/storage itself is broken, distinct from the phone merely being offline) |

## Shape and elevation

One radius (6px — equipment-like, not a rounded blob-card). One elevation
approach: a crisp 1px hairline border, no soft diffuse box-shadow — the
"soft elevated card" look is the generic default this page is specifically
avoiding.

## Signature move

A thin amber scan-line sweeps the card's top edge — but **only while the
status is actually Online**. Offline/Unknown/Error show a flat, dim hairline
with no motion. This is motion used to report truth (a live signal really is
coming in) rather than decorate a static page; `prefers-reduced-motion`
disables it entirely.

## Layout

Single card, `max-width: 440px`, centered in the viewport with generous
surrounding dark space — appropriate for a glance-at-it utility, not a dense
pro tool. Rows are a 2-column grid (label / value) that collapses to a single
stacked column under 400px (see Responsive).

## Components / states

The only real component is the status pill, with four meaningfully distinct
states (Online/Offline/Unknown/Error — see Color table). State is conveyed
through the text label as well as color, not color alone. The only
interactive element is the tunnel-URL link, with visible `:focus-visible`
and an extended (~44px) invisible tap-target overlay via `::after` so it
stays easily tappable on a phone despite single-line text being ~20px tall.

## Responsive

Added after the initial build, by the `responsive-ui-agent`, scoped to
layout/sizing only (no change to colors, type choice, or the signature
move):

- `.row` collapses from a 2-column grid to a single stacked column below
  400px, where the fixed 76px label column would otherwise leave too little
  room for the value.
- `.head` wraps (title above pill) below the width where both fit on one
  line in Martian Mono's letter-spacing.
- `body`/`.card` horizontal padding use `clamp()` so narrow phones recover
  real content width; both still resolve to the original 24px/22px at
  desktop widths — unchanged there.
- `word-break: break-all` (which chopped ordinary words mid-letter) replaced
  with `overflow-wrap: anywhere` (breaks only the long tunnel URL, where it's
  actually needed).

Known gap: reasoned from box-arithmetic, not rendered in a browser at actual
device widths — worth a real viewport check if the layout ever looks off on
a specific phone.

## Slop-audit

- Not Inter/Roboto/Arial/system as primary face — Martian Mono, chosen for
  thematic fit (telemetry) and available weight range. Pass.
- Not a violet/indigo gradient or cream background by reflex — amber/near-
  black, OKLCH-authored, 60/30/10-ish balance (neutral ground dominant,
  amber accent sparse, semantic colors isolated to the one pill). Pass.
- Not hero+3-cards or icon-tile boilerplate — N/A, single-card utility; the
  artifact-type check (dashboard priorities, not landing-page structure)
  applies instead and is satisfied.
- Not soft-shadow + rounded-blob card — 6px radius, hairline border only.
  Pass.
- Not color-only status signaling — text label present alongside color.
  Pass.
- Not decorative/always-on motion — scan-line only animates when the status
  it represents is true; respects reduced-motion. Pass.
- Accessibility gate: visible focus state present and not suppressed;
  extended tap target on the one link; contrast between `--fg`/`--muted`
  and `--bg`/`--surface` is large (lightness 0.16-0.20 ground vs 0.60-0.92
  text) — comfortably AA at these sizes. Pass.

## Changelog

- 2026-12-03 — initial Field Telemetry system + responsive pass.
