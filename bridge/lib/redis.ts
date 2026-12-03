import { Redis } from '@upstash/redis'

let instance: Redis | null = null

/**
 * Lazy, not `Redis.fromEnv()` at module scope: that throws immediately if
 * the Upstash integration isn't connected yet, which crashes the whole
 * function (and every request, with an opaque 500) before the handler even
 * runs. Deferring it to first use lets the auth/validation checks that come
 * first in each handler still respond normally.
 */
export function getRedis(): Redis {
  if (!instance) instance = Redis.fromEnv()
  return instance
}
