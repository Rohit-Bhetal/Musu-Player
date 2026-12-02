import { allowedOrigin, type BaseEnv, type PagesContext } from '../_shared'

interface Env extends BaseEnv {
  EXTRACTOR_URL?: string
  // The Vercel bridge (see bridge/README.md) — reports the phone's current
  // tunnel health without ever exposing its actual (frequently-changing)
  // URL. Preferred when configured; falls back to asking the phone directly
  // so this still works before the bridge is set up.
  BRIDGE_URL?: string
  BRIDGE_SECRET?: string
}

/**
 * Backs Settings > Server health. Never hands the phone's tunnel URL to the
 * browser — only ever a same-origin status summary.
 */
export async function onRequestGet({ request, env }: PagesContext<Env>): Promise<Response> {
  const origin = allowedOrigin(request, env)
  if (!origin) return Response.json({ error: 'Not configured for this origin.' }, { status: 403 })

  const headers = { 'Access-Control-Allow-Origin': origin, 'Cache-Control': 'no-store' }

  try {
    const upstream = env.BRIDGE_URL
      ? await fetch(`${env.BRIDGE_URL.replace(/\/$/, '')}/api/health`, {
          headers: { 'x-bridge-secret': env.BRIDGE_SECRET ?? '' },
          signal: AbortSignal.timeout(5000),
        })
      : env.EXTRACTOR_URL
        ? await fetch(`${env.EXTRACTOR_URL.replace(/\/$/, '')}/health`, { signal: AbortSignal.timeout(5000) })
        : null

    if (!upstream) return Response.json({ status: 'unconfigured' }, { status: 503, headers })
    if (!upstream.ok) throw new Error(String(upstream.status))
    return Response.json(await upstream.json(), { headers })
  } catch {
    return Response.json({ status: 'unreachable' }, { status: 502, headers })
  }
}
