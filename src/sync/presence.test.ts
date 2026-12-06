import { describe, expect, it, vi } from 'vitest'

// PlayerEngine needs `new Audio()`, which does not exist outside a browser —
// same stand-in trackMenu.test.ts uses.
vi.mock('../player', () => ({ player: { state: { get: () => ({}), subscribe: () => () => undefined } } }))

const { isLive, playableTrackId } = await import('./presence')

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
