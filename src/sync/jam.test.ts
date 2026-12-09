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
    positionSec: 30,
    playing: true,
    receivedAtEpochMs: NOW,
    updatedAtEpochMs: NOW,
    ...over,
  }) as Parameters<typeof jamPositionSec>[0]

describe('jamPositionSec', () => {
  it('advances from where the host was by the time since that arrived', () => {
    expect(jamPositionSec(jam(), NOW)).toBe(30)
    expect(jamPositionSec(jam(), NOW + 10_000)).toBe(40)
  })

  it('holds where the host paused', () => {
    const paused = jam({ playing: false, positionSec: 60 })
    expect(jamPositionSec(paused, NOW)).toBe(60)
    // The whole point: a minute later, still the same place.
    expect(jamPositionSec(paused, NOW + 60_000)).toBe(60)
  })

  // The regression this function exists to prevent. Both fields it reads are
  // produced by the device reading them, so a host whose clock is an hour out
  // — or a server whose clock is — cannot move the answer. The old version
  // subtracted the host's clock from ours and put the follower that far wrong,
  // once a second, for the whole session.
  it('is unmoved by how wrong the host clock is', () => {
    const hostAnHourFast = { positionSec: 30, playing: true, startedAtEpochMs: NOW + 3_600_000 }
    const onThisDevice = readJam('j', hostAnHourFast, NOW)
    expect(jamPositionSec(onThisDevice, NOW + 10_000)).toBe(40)
  })

  it('reads a jam with no position as the beginning of the track', () => {
    expect(jamPositionSec(jam({ positionSec: 0 }), NOW)).toBe(0)
  })

  // A snapshot can only arrive after it was stamped, but the stamp is a clock
  // and clocks get set backwards; never seek a follower to a negative position.
  it('never goes negative', () => {
    expect(jamPositionSec(jam({ positionSec: 0, receivedAtEpochMs: NOW + 5_000 }), NOW)).toBe(0)
  })
})

describe('readJam', () => {
  it('keeps a well-formed room as written', () => {
    const room = readJam(
      'j1',
      {
        hostUid: 'uid-host',
        members: ['uid-host', 'uid-guest'],
        trackId: 'audius:D7KyD',
        positionSec: 42.5,
        playing: true,
        updatedAt: { toMillis: () => NOW },
      },
      NOW,
    )
    expect(room).toEqual({
      id: 'j1',
      hostUid: 'uid-host',
      members: ['uid-host', 'uid-guest'],
      trackId: 'audius:D7KyD',
      positionSec: 42.5,
      playing: true,
      receivedAtEpochMs: NOW,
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

  it('refuses a position and a stamp that are not numbers from a clock', () => {
    expect(readJam('j1', { positionSec: '42' }).positionSec).toBe(0)
    expect(readJam('j1', { positionSec: -1 }).positionSec).toBe(0)
    expect(readJam('j1', { positionSec: Number.POSITIVE_INFINITY }).positionSec).toBe(0)
    expect(readJam('j1', { updatedAt: 1_700_000_000 }).updatedAtEpochMs).toBe(0)
    expect(readJam('j1', {}).updatedAtEpochMs).toBe(0)
  })

  it('treats anything but a literal true as not playing', () => {
    expect(readJam('j1', { playing: 'yes' }).playing).toBe(false)
    expect(readJam('j1', { playing: 1 }).playing).toBe(false)
    expect(readJam('j1', { playing: true }).playing).toBe(true)
  })
})
