import { describe, expect, it, vi } from 'vitest'

// PlayerEngine needs `new Audio()`, which does not exist outside a browser —
// same stand-in trackMenu.test.ts uses.
vi.mock('../player', () => ({ player: { state: { get: () => ({}), subscribe: () => () => undefined } } }))

const { elapsedSec, isLive, playableTrackId, positiveNumber } = await import('./presence')

const NOW = 1_700_000_000_000

describe('playableTrackId', () => {
  // A friend's client chooses this string, and apiSource interpolates the part
  // after the colon straight into an upstream URL path.
  it('accepts the ids this app actually mints', () => {
    expect(playableTrackId('youtube:dQw4w9WgXcQ')).toBe('youtube:dQw4w9WgXcQ')
    expect(playableTrackId('audius:D7KyD')).toBe('audius:D7KyD')
    expect(playableTrackId('radio:961fa7d8-0bcb-11e8-a334-52543be04c81')).toBe(
      'radio:961fa7d8-0bcb-11e8-a334-52543be04c81',
    )
  })

  it('refuses an id that would climb out of the upstream path', () => {
    expect(playableTrackId('audius:../../tracks/other')).toBe('')
    expect(playableTrackId('audius:a/b')).toBe('')
    expect(playableTrackId('youtube:x?v=y')).toBe('')
    expect(playableTrackId('youtube:x&app_name=z')).toBe('')
  })

  it('refuses an unknown backend, a missing one, and a non-string', () => {
    expect(playableTrackId('spotify:abc')).toBe('')
    expect(playableTrackId('dQw4w9WgXcQ')).toBe('')
    expect(playableTrackId('')).toBe('')
    expect(playableTrackId(null)).toBe('')
    expect(playableTrackId(42)).toBe('')
    expect(playableTrackId({ toString: () => 'youtube:abc' })).toBe('')
  })

  it('refuses an absurdly long id rather than passing it upstream', () => {
    expect(playableTrackId(`youtube:${'a'.repeat(65)}`)).toBe('')
    expect(playableTrackId(`youtube:${'a'.repeat(64)}`)).toBe(`youtube:${'a'.repeat(64)}`)
  })
})

describe('positiveNumber', () => {
  // Straight into a bar width, from another user's client.
  it('keeps a real positive number', () => {
    expect(positiveNumber(42)).toBe(42)
    expect(positiveNumber(0.5)).toBe(0.5)
  })

  it('refuses anything that would render as a broken or inverted bar', () => {
    expect(positiveNumber(-5)).toBe(0)
    expect(positiveNumber(0)).toBe(0)
    expect(positiveNumber(NaN)).toBe(0)
    expect(positiveNumber(Infinity)).toBe(0)
    expect(positiveNumber('180')).toBe(0)
    expect(positiveNumber(null)).toBe(0)
    expect(positiveNumber(undefined)).toBe(0)
  })
})

describe('elapsedSec', () => {
  const row = (over: Record<string, unknown> = {}) =>
    ({
      uid: 'u',
      name: '',
      photo: '',
      title: '',
      artist: '',
      artworkUrl: '',
      trackId: '',
      playing: true,
      positionSec: 30,
      durationSec: 180,
      at: NOW,
      ...over,
    }) as Parameters<typeof elapsedSec>[0]

  it('carries the written position forward by the time since it was written', () => {
    expect(elapsedSec(row(), NOW)).toBe(30)
    expect(elapsedSec(row(), NOW + 10_000)).toBe(40)
  })

  // One write per track change and per play/pause flip, not a heartbeat — so
  // a paused friend's bar must hold still rather than run off the end.
  it('holds still while they are paused', () => {
    expect(elapsedSec(row({ playing: false }), NOW + 60_000)).toBe(30)
  })

  it('never runs past the end of the song', () => {
    expect(elapsedSec(row(), NOW + 10 * 60_000)).toBe(180)
  })

  it('still counts up when the song length is unknown', () => {
    expect(elapsedSec(row({ durationSec: 0 }), NOW + 10_000)).toBe(40)
  })

  // Their clock is not ours; a row stamped slightly in the future must not
  // drag the bar backwards past where they said they were.
  it('ignores a timestamp from the future rather than going negative', () => {
    expect(elapsedSec(row({ at: NOW + 5_000 }), NOW)).toBe(30)
  })
})

describe('isLive', () => {
  it('counts a row written in the last few minutes', () => {
    expect(isLive(NOW, NOW)).toBe(true)
    expect(isLive(NOW - 60_000, NOW)).toBe(true)
  })

  it('lets a row written long ago go stale', () => {
    // Nothing deletes a presence row when the app closes, so this is the only
    // thing that stops a friend looking like they never stopped listening.
    expect(isLive(NOW - 5 * 60_000, NOW)).toBe(false)
    expect(isLive(NOW - 86_400_000, NOW)).toBe(false)
  })

  it('rejects a row dated into the future, which would never expire', () => {
    expect(isLive(NOW + 86_400_000, NOW)).toBe(false)
  })

  it('rejects a missing timestamp', () => {
    expect(isLive(0, NOW)).toBe(false)
  })
})
