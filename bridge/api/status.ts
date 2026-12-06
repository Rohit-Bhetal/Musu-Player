import type { VercelRequest, VercelResponse } from '@vercel/node'
import { getRedis } from '../lib/redis.js'

interface ExtractorHealth {
  status?: string
  uptime_s?: number
  bgutil?: string
  /** "ok", or why YouTube resolves are about to fail the bot check. */
  cookies?: string
}

interface State {
  url: string
  health: ExtractorHealth | null
  reportedAt: number
}

// boot.sh heartbeats every 2 minutes — one missed beat is still fine, two in
// a row is a real sign the phone's gone quiet.
const STALE_AFTER_MS = 3 * 60 * 1000

const formatUptime = (seconds: number): string => {
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  return h > 0 ? `${h}h ${m}m` : `${m}m`
}

const escapeHtml = (s: string): string =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string)

type Label = 'Online' | 'Offline' | 'Unknown' | 'Error'

/**
 * A human-readable companion to /api/health (which is for Cloudflare Pages
 * to poll, authenticated, JSON-only). No secret required here — this is a
 * glance-at-it diagnostic page, not something that grants extractor access
 * on its own (the extractor still requires its own EXTRACTOR_TOKEN).
 *
 * Design: see DESIGN.md — "Field Telemetry". Dark-only by deliberate choice,
 * not an omission; a phosphor/CRT readout has no sensible light variant.
 */
export default async function handler(_req: VercelRequest, res: VercelResponse) {
  let state: State | null = null
  let error: string | null = null
  try {
    const redis = getRedis()
    state = await redis.get<State>('extractor:state')
  } catch (e) {
    error = String(e)
  }

  const now = Date.now()
  const stale = !state || now - state.reportedAt > STALE_AFTER_MS
  const label: Label = error ? 'Error' : !state ? 'Unknown' : stale ? 'Offline' : 'Online'

  // Semantic state colors, deliberately distinct from the amber brand/signal
  // accent used everywhere else on the page (title, rules, links) — status
  // meaning should never be read through the equipment's own glow color.
  const stateColor: Record<Label, string> = {
    Online: 'oklch(0.72 0.17 145)',
    Offline: 'oklch(0.66 0.19 25)',
    Unknown: 'oklch(0.60 0.02 60)',
    Error: 'oklch(0.75 0.15 55)',
  }

  const reportedRow = state
    ? `<div class="row">
         <span class="k">REPORTED</span>
         <span class="v" title="${escapeHtml(new Date(state.reportedAt).toLocaleString())}">${Math.round((now - state.reportedAt) / 1000)}s ago</span>
       </div>`
    : ''

  const body = error
    ? `<div class="row"><span class="k">ERROR</span><span class="v err">${escapeHtml(error)}</span></div>`
    : state
      ? `
      <div class="row">
        <span class="k">TUNNEL</span>
        <span class="v"><a href="${escapeHtml(state.url)}" target="_blank" rel="noopener">${escapeHtml(state.url)}</a></span>
      </div>
      <div class="row">
        <span class="k">UPTIME</span>
        <span class="v num">${state.health?.uptime_s !== undefined ? formatUptime(state.health.uptime_s) : '—'}</span>
      </div>
      <div class="row">
        <span class="k">POT SRV</span>
        <span class="v">${escapeHtml(state.health?.bgutil ?? '—')}</span>
      </div>
      <div class="row">
        <span class="k">COOKIES</span>
        <span class="v${state.health?.cookies && state.health.cookies !== 'ok' ? ' err' : ''}">${escapeHtml(
          state.health?.cookies ?? '—',
        )}</span>
      </div>
      ${reportedRow}`
      : `<div class="row"><span class="k">STATUS</span><span class="v">no reports received yet</span></div>`

  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="refresh" content="20">
<title>Extractor Relay — Status</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Martian+Mono:wght@400;700&display=swap" rel="stylesheet">
<style>
  :root {
    --bg: oklch(0.16 0.012 55);
    --surface: oklch(0.20 0.014 55);
    --fg: oklch(0.92 0.015 70);
    --muted: oklch(0.62 0.02 60);
    --border: oklch(0.32 0.02 55);
    --accent: oklch(0.78 0.16 70);
    --accent-fg: oklch(0.18 0.02 60);
    --state: ${stateColor[label]};
  }
  * { box-sizing: border-box; }
  @media (prefers-reduced-motion: reduce) {
    *, *::before, *::after { animation: none !important; }
  }
  body {
    margin: 0;
    min-height: 100vh;
    display: flex;
    align-items: center;
    justify-content: center;
    background: var(--bg);
    color: var(--fg);
    font-family: "Martian Mono", ui-monospace, "SF Mono", Consolas, monospace;
    font-size: 13px;
    /* RESPONSIVE ADDITION */
    padding: clamp(12px, 4vw, 24px);
  }
  .card {
    width: 100%;
    max-width: 440px;
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 6px;
    /* RESPONSIVE ADDITION */
    padding: 20px clamp(14px, 4.5vw, 22px) 16px;
    position: relative;
    overflow: hidden;
  }
  /* Signature move: a sweep of the equipment's own amber glow across the top
     edge — present only while actually online, since it's meant to read as
     a live signal, not ambient decoration. */
  .scan {
    position: absolute;
    top: 0; left: 0; right: 0;
    height: 2px;
    background: var(--border);
  }
  .scan.live::after {
    content: "";
    position: absolute;
    inset: 0;
    width: 40%;
    background: linear-gradient(90deg, transparent, var(--accent), transparent);
    animation: sweep 2.6s ease-in-out infinite;
  }
  @keyframes sweep {
    0% { transform: translateX(-100%); }
    100% { transform: translateX(350%); }
  }
  .head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    /* RESPONSIVE ADDITION — title + pill can exceed a 320px card */
    flex-wrap: wrap;
    gap: 8px 12px;
    margin: 6px 0 16px;
  }
  h1 {
    font-size: 13px;
    font-weight: 700;
    letter-spacing: 0.08em;
    margin: 0;
    color: var(--accent);
  }
  .pill {
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.06em;
    padding: 3px 9px;
    border-radius: 3px;
    color: var(--accent-fg);
    background: var(--state);
    white-space: nowrap;
  }
  .rows { display: grid; row-gap: 10px; }
  .row {
    display: grid;
    grid-template-columns: 76px 1fr;
    gap: 10px;
    align-items: start;
    border-top: 1px solid var(--border);
    padding-top: 10px;
  }
  .rows .row:first-child { border-top: none; padding-top: 0; }
  .k {
    color: var(--muted);
    font-size: 11px;
    letter-spacing: 0.08em;
    padding-top: 2px;
  }
  .v {
    color: var(--fg);
    /* RESPONSIVE ADDITION — break only when a token can't fit (long tunnel
       URLs), instead of break-all chopping ordinary words mid-letter */
    overflow-wrap: anywhere;
    line-height: 1.5;
  }
  .v.num { font-variant-numeric: tabular-nums; }
  .v.err { color: var(--state); }
  a { color: var(--accent); text-decoration: none; border-bottom: 1px solid color-mix(in oklch, var(--accent) 40%, transparent); position: relative; }
  /* RESPONSIVE ADDITION — grow the tap area to ~44px without moving the
     underline or the text (a single-line link is only ~20px tall). */
  a::after { content: ""; position: absolute; inset: -12px 0; }
  a:hover { border-bottom-color: var(--accent); }
  a:focus-visible, a:focus { outline: 2px solid var(--accent); outline-offset: 2px; border-radius: 2px; }
  .foot {
    margin-top: 16px;
    padding-top: 12px;
    border-top: 1px solid var(--border);
    color: var(--muted);
    font-size: 10.5px;
    letter-spacing: 0.04em;
  }
  /* RESPONSIVE ADDITION — below ~400px a 76px label column leaves too little
     for the value, so the label stacks above it instead. */
  @media (max-width: 400px) {
    .row { grid-template-columns: 1fr; gap: 3px; }
    .k { padding-top: 0; }
  }
</style>
</head>
<body>
  <div class="card">
    <div class="scan${label === 'Online' ? ' live' : ''}"></div>
    <div class="head">
      <h1>EXTRACTOR RELAY</h1>
      <span class="pill">${label.toUpperCase()}</span>
    </div>
    <div class="rows">
      ${body}
    </div>
    <div class="foot">refreshes every 20s · phone → bridge → cloudflare pages</div>
  </div>
</body>
</html>`

  res.setHeader('Content-Type', 'text/html; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  return res.status(200).send(html)
}
