import type { VercelRequest, VercelResponse } from '@vercel/node'
import type { Redis } from '@upstash/redis'
import { getRedis } from '../lib/redis.js'
import { updateExtractorUrl } from '../lib/cloudflare.js'

interface ExtractorHealth {
  status?: string
  uptime_s?: number
  bgutil?: string
}

interface State {
  url: string
  health: ExtractorHealth | null
  reportedAt: number
}

const STATE_KEY = 'extractor:state'

/**
 * The phone's boot script POSTs here — on a fresh tunnel URL, and on a
 * periodic heartbeat with just a fresh health reading. Stores the latest
 * state for /api/health to serve, and pushes a changed URL to Cloudflare
 * Pages so EXTRACTOR_URL never needs a manual update.
 */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'method not allowed' })

  if (req.headers['x-bridge-secret'] !== process.env.BRIDGE_SECRET) {
    return res.status(403).json({ error: 'forbidden' })
  }

  const body = req.body as { url?: unknown; health?: unknown }
  if (!body || typeof body.url !== 'string' || !body.url) {
    return res.status(400).json({ error: 'url is required' })
  }
  const url = body.url
  const health = (body.health ?? null) as ExtractorHealth | null

  // Everything past this point can throw for reasons outside our control
  // (Upstash unreachable, a malformed token, etc.) — caught here so a
  // misconfiguration surfaces as a readable JSON error instead of Vercel's
  // generic FUNCTION_INVOCATION_FAILED with no detail at all.
  let redis: Redis
  let previous: State | null
  try {
    redis = getRedis()
    previous = await redis.get<State>(STATE_KEY)
    await redis.set<State>(STATE_KEY, { url, health, reportedAt: Date.now() })
  } catch (e) {
    return res.status(500).json({ error: `storage failed: ${String(e)}` })
  }

  const urlChanged = !previous || previous.url !== url
  if (!urlChanged) return res.status(200).json({ ok: true, urlChanged: false })

  try {
    await updateExtractorUrl(url)
    return res.status(200).json({ ok: true, urlChanged: true, cloudflareUpdated: true })
  } catch (e) {
    // State is saved regardless — the dashboard still reflects reality even
    // if the Cloudflare side failed; surface the failure so boot.sh's log
    // shows it instead of silently drifting.
    return res.status(200).json({ ok: true, urlChanged: true, cloudflareUpdated: false, error: String(e) })
  }
}
