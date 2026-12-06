import { allowedOrigin, methodNotAllowed, type BaseEnv, type PagesContext } from '../_shared'

interface Env extends BaseEnv {
  EXTRACTOR_URL?: string
  EXTRACTOR_TOKEN?: string
}

/**
 * Hands the phone YouTube audio from its own origin. The bytes come from the
 * extractor box (see extractor/, and docs/MUSIC_SOURCE.md for why one is
 * needed); this hop exists so the box's address and token never reach the
 * browser, and so the audio is same-origin — which is what lets the download
 * queue read it as a Blob.
 */
export async function onRequestGet({ request, env }: PagesContext<Env>): Promise<Response> {
  const origin = allowedOrigin(request, env)
  if (!origin) return Response.json({ error: 'YouTube audio is not configured for this origin.' }, { status: 403 })

  const extractor = env.EXTRACTOR_URL
  if (!extractor) {
    return Response.json({ error: 'No extractor is configured, so YouTube tracks cannot play.' }, { status: 503 })
  }

  const videoId = new URL(request.url).searchParams.get('v') ?? ''
  if (!/^[\w-]{11}$/.test(videoId)) {
    return Response.json({ error: 'A YouTube video id is required.' }, { status: 400 })
  }

  const headers = new Headers()
  if (env.EXTRACTOR_TOKEN) headers.set('Authorization', `Bearer ${env.EXTRACTOR_TOKEN}`)
  // Safari seeks by range; forward it so it never pulls a whole track to skip.
  const range = request.headers.get('Range')
  if (range) headers.set('Range', range)

  // The extractor is a phone behind a tunnel, so "gone" usually means dropped
  // SYNs rather than a refused connection — and an un-timed fetch then hangs
  // for as long as the platform allows. That reaches the player as an <audio>
  // element that never errors and never plays: no toast, no skip to the next
  // track, just a spinner, which is the hardest possible way to notice the
  // box is down. Fail instead, so PlayerEngine.fail() can say so.
  const abort = new AbortController()
  // Forwarded explicitly: a skipped track should stop pulling from the
  // extractor (and from googlevideo behind it) the moment the phone does,
  // not whenever the connection happens to notice it was abandoned.
  if (request.signal.aborted) abort.abort()
  request.signal.addEventListener('abort', () => abort.abort())

  // Only the wait for response headers is on a clock — the extractor resolves
  // before it sends any, and once bytes are flowing a song may legitimately
  // stream for minutes, so the timer is cleared the moment they arrive.
  // shortcut: 45s is "the box is gone", not "the box is slow" — a cold
  // resolve rotates through CLIENT_CHAINS in ~15-30s and can queue behind
  // others. Lower it only if that queue gets shorter, or songs that would
  // have played will start skipping.
  const headerTimeout = setTimeout(() => abort.abort(), 45_000)

  let upstream: Response
  try {
    upstream = await fetch(`${extractor.replace(/\/$/, '')}/audio?v=${videoId}`, { headers, signal: abort.signal })
  } catch {
    return Response.json({ error: 'The extractor could not be reached.' }, { status: 502 })
  } finally {
    clearTimeout(headerTimeout)
  }

  if (!upstream.ok && upstream.status !== 206) {
    return Response.json({ error: `The extractor failed (${upstream.status}).` }, { status: 502 })
  }

  const out = new Headers({
    'Access-Control-Allow-Origin': origin,
    'Cache-Control': 'private, max-age=3600',
    'Accept-Ranges': 'bytes',
    Vary: 'Origin',
  })
  // Safari needs the real audio MIME type and the range headers to seek at all.
  for (const name of ['Content-Type', 'Content-Length', 'Content-Range']) {
    const value = upstream.headers.get(name)
    if (value) out.set(name, value)
  }

  return new Response(upstream.body, { status: upstream.status, headers: out })
}

export const onRequest = methodNotAllowed
