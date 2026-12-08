import { describe, expect, it, vi } from 'vitest'

// PlayerEngine needs `new Audio()`, which does not exist outside a browser —
// same stand-in presence.test.ts uses.
vi.mock('../player', () => ({
  player: {
    state: { get: () => ({ playing: false }), subscribe: () => () => undefined },
    progress: { get: () => ({ positionSec: 0, durationSec: 0 }), subscribe: () => () => undefined },
  },
}))

const { MAX_MEMBERS, jamPositionSec, readJam } = await import('./jam')

const NOW = 1_700_000_000_000

const jam = (over: Record<string, unknown> = {}) =>
  ({
    id: 'j',
    hostUid: 'uid-host',
    members: ['uid-host'],
    trackId: 'youtube:dQw4w9WgXcQ',
    startedAtEpochMs: NOW - 30_000,
    playing: true,
    updatedAtEpochMs: NOW - 30_000,
    ...over,
  }) as Parameters<typeof jamPositionSec>[0]

describe('jamPositionSec', () => {
  // One subtraction, no separate position field: the host rewrites
  // startedAtEpochMs on every seek, so this keeps working across one.
  it('is the wall-clock time since the track was at zero', () => {
    expect(jamPositionSec(jam(), NOW)).toBe(30)
    expect(jamPositionSec(jam(), NOW + 10_000)).toBe(40)
  })

  // The host's pause write is what stops the clock, and the server stamped it.
  it('holds at the instant the host paused', () => {
    const paused = jam({ playing: false, startedAtEpochMs: NOW - 90_000, updatedAtEpochMs: NOW - 30_000 })
    expect(jamPositionSec(paused, NOW)).toBe(60)
    // The whole point: a minute later, still the same place.
    expect(jamPositionSec(paused, NOW + 60_000)).toBe(60)
  })

  // The host's own optimistic snapshot of a write that has not reached the
  // server yet has no stamp to hold on to.
  it('falls back to now when the server stamp has not landed', () => {
    expect(jamPositionSec(jam({ playing: false, updatedAtEpochMs: 0 }), NOW)).toBe(30)
  })

  it('reads a jam with no usable start time as the beginning of the track', () => {
    expect(jamPositionSec(jam({ startedAtEpochMs: 0 }), NOW)).toBe(0)
  })

  // Their clock is not ours; a start time slightly in the future must not seek
  // a follower to a negative position.
  it('never goes negative when the host clock runs ahead', () => {
    expect(jamPositionSec(jam({ startedAtEpochMs: NOW + 5_000 }), NOW)).toBe(0)
  })
})

describe('readJam', () => {
  it('keeps a well-formed room as written', () => {
    const room = readJam('j1', {
      hostUid: 'uid-host',
      members: ['uid-host', 'uid-guest'],
      trackId: 'audius:D7KyD',
      startedAtEpochMs: NOW,
      playing: true,
      updatedAt: { toMillis: () => NOW },
    })
    expect(room).toEqual({
      id: 'j1',
      hostUid: 'uid-host',
      members: ['uid-host', 'uid-guest'],
      trackId: 'audius:D7KyD',
      startedAtEpochMs: NOW,
      playing: true,
      updatedAtEpochMs: NOW,
    })
  })

  // Everything here was written by someone else's client. The rules cap the
  // member list too, so this is the second of two locks, not the only one.
  it('refuses a member list that would paint an unbounded strip', () => {
    const crowd = Array.from({ length: 200 }, (_, i) => `uid-${i}`)
    expect(readJam('j1', { members: crowd }).members).toHaveLength(MAX_MEMBERS)
    expect(readJam('j1', { members: ['uid-a', 42, null, { uid: 'b' }] }).members).toEqual(['uid-a'])
    expect(readJam('j1', { members: 'everyone' }).members).toEqual([])
  })

  it('refuses a track id it would not hand to the source', () => {
    expect(readJam('j1', { trackId: 'audius:../../tracks/other' }).trackId).toBe('')
    expect(readJam('j1', { trackId: 'spotify:abc' }).trackId).toBe('')
  })

  it('refuses a start time and a stamp that are not numbers from a clock', () => {
    expect(readJam('j1', { startedAtEpochMs: '1700000000000' }).startedAtEpochMs).toBe(0)
    expect(readJam('j1', { startedAtEpochMs: -1 }).startedAtEpochMs).toBe(0)
    expect(readJam('j1', { updatedAt: 1_700_000_000 }).updatedAtEpochMs).toBe(0)
    expect(readJam('j1', {}).updatedAtEpochMs).toBe(0)
  })

  it('treats anything but a literal true as not playing', () => {
    expect(readJam('j1', { playing: 'yes' }).playing).toBe(false)
    expect(readJam('j1', { playing: 1 }).playing).toBe(false)
    expect(readJam('j1', { playing: true }).playing).toBe(true)
  })
})
