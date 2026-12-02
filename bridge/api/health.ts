import type { VercelRequest, VercelResponse } from '@vercel/node'
import { Redis } from '@upstash/redis'

const redis = Redis.fromEnv()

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

  const state = await redis.get<State>('extractor:state')
  if (!state) return res.status(404).json({ status: 'unknown' })

  res.setHeader('Cache-Control', 'no-store')
  return res.status(200).json({ ...state.health, reportedAt: state.reportedAt })
}
