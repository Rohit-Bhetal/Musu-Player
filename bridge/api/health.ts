import type { VercelRequest, VercelResponse } from '@vercel/node'
import type { Redis } from '@upstash/redis'
import { getRedis } from '../lib/redis.js'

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

/**
 * What functions/api/youtube/health.ts (the Cloudflare Pages Function) polls.
 * Deliberately never returns `url` — the phone's tunnel address stays as
 * internal to this bridge as the extractor box itself is to the main app.
 */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'method not allowed' })

  if (req.headers['x-bridge-secret'] !== process.env.BRIDGE_SECRET) {
    return res.status(403).json({ error: 'forbidden' })
  }

  let state: State | null
  try {
    const redis: Redis = getRedis()
    state = await redis.get<State>('extractor:state')
  } catch (e) {
    return res.status(500).json({ error: `storage failed: ${String(e)}` })
  }
  if (!state) return res.status(404).json({ status: 'unknown' })

  res.setHeader('Cache-Control', 'no-store')
  return res.status(200).json({ ...state.health, reportedAt: state.reportedAt })
}
