import { afterEach, describe, expect, it, vi } from 'vitest'
import { onRequestGet } from './health'

const baseEnv = { APP_ORIGIN: 'https://app.example' }

const healthRequest = (headers: Record<string, string> = {}): Request =>
  new Request('https://app.example/api/youtube/health', { headers: { Origin: baseEnv.APP_ORIGIN, ...headers } })

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('the health route', () => {
  it('refuses an unconfigured origin', async () => {
    const fetchSpy = vi.fn()
    vi.stubGlobal('fetch', fetchSpy)

    const response = await onRequestGet({ request: healthRequest({ Origin: 'https://other.example' }), env: baseEnv })

    expect(response.status).toBe(403)
    expect(fetchSpy).not.toHaveBeenCalled()
  })

  it('reports unconfigured when neither BRIDGE_URL nor EXTRACTOR_URL is set, with no network call', async () => {
    const fetchSpy = vi.fn()
    vi.stubGlobal('fetch', fetchSpy)

    const response = await onRequestGet({ request: healthRequest(), env: baseEnv })

    expect(response.status).toBe(503)
    expect((await response.json()).status).toBe('unconfigured')
    expect(fetchSpy).not.toHaveBeenCalled()
  })

  it('prefers the bridge when configured, sending the shared secret', async () => {
    const fetchSpy = vi.fn(async (url: string, init?: RequestInit) => {
      expect(url).toBe('https://bridge.example/api/health')
      expect(new Headers(init?.headers).get('x-bridge-secret')).toBe('s3cret')
      return Response.json({ status: 'ok', uptime_s: 99, bgutil: 'up' })
    })
    vi.stubGlobal('fetch', fetchSpy)

    const response = await onRequestGet({
      request: healthRequest(),
      env: { ...baseEnv, BRIDGE_URL: 'https://bridge.example', BRIDGE_SECRET: 's3cret', EXTRACTOR_URL: 'https://box.example' },
    })

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ status: 'ok', uptime_s: 99, bgutil: 'up' })
    expect(fetchSpy).toHaveBeenCalledTimes(1)
  })

  it('falls back to asking the extractor directly when no bridge is configured', async () => {
    const fetchSpy = vi.fn(async (url: string) => {
      expect(url).toBe('https://box.example/health')
      return Response.json({ status: 'ok', uptime_s: 5, bgutil: 'down' })
    })
    vi.stubGlobal('fetch', fetchSpy)

    const response = await onRequestGet({ request: healthRequest(), env: { ...baseEnv, EXTRACTOR_URL: 'https://box.example' } })

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ status: 'ok', uptime_s: 5, bgutil: 'down' })
  })

  it('reports unreachable instead of throwing when the upstream cannot be reached', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new Error('network down')
      }),
    )

    const response = await onRequestGet({ request: healthRequest(), env: { ...baseEnv, EXTRACTOR_URL: 'https://box.example' } })

    expect(response.status).toBe(502)
    expect((await response.json()).status).toBe('unreachable')
  })
})
