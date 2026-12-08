import { describe, expect, it, vi } from 'vitest'

// jamChat pulls in jam.ts, which pulls in PlayerEngine — and that needs
// `new Audio()`, which does not exist outside a browser. Same stand-in
// jam.test.ts and presence.test.ts use.
vi.mock('../player', () => ({
  player: {
    state: { get: () => ({ playing: false }), subscribe: () => () => undefined },
    progress: { get: () => ({ positionSec: 0, durationSec: 0 }), subscribe: () => () => undefined },
  },
}))

const { MAX_TEXT, readMessage } = await import('./jamChat')

const NOW = 1_700_000_000_000

describe('readMessage', () => {
  it('keeps a well-formed message as written', () => {
    expect(
      readMessage('m1', {
        uid: 'uid-bob',
        name: 'Bob',
        photo: 'https://example/bob.jpg',
        text: 'this one goes hard',
        createdAt: { toMillis: () => NOW },
      }),
    ).toEqual({
      id: 'm1',
      uid: 'uid-bob',
      name: 'Bob',
      photo: 'https://example/bob.jpg',
      text: 'this one goes hard',
      at: NOW,
    })
  })

  // Everything here was typed by someone else. The rules cap the text too, so
  // this is the second of two locks, not the only one — a document written
  // before the cap existed would still arrive through it.
  it('caps text at what the rules allow', () => {
    expect(readMessage('m1', { text: 'x'.repeat(900) }).text).toHaveLength(MAX_TEXT)
    expect(readMessage('m1', { text: 42 }).text).toBe('')
    expect(readMessage('m1', {}).text).toBe('')
  })

  // A 10KB display name would wreck the row, and a non-https photo (a blob:
  // URL of their own copy, say) means nothing to this device.
  it('trims the name and refuses a photo that is not https', () => {
    expect(readMessage('m1', { name: ' '.repeat(10) + 'B'.repeat(200) }).name).toHaveLength(60)
    expect(readMessage('m1', { photo: 'javascript:alert(1)' }).photo).toBe('')
    expect(readMessage('m1', { photo: 'blob:https://x/y' }).photo).toBe('')
    expect(readMessage('m1', { photo: 'https://example/b.jpg' }).photo).toBe('https://example/b.jpg')
  })

  it('refuses a uid and a stamp that are not what they claim to be', () => {
    expect(readMessage('m1', { uid: { uid: 'bob' } }).uid).toBe('')
    expect(readMessage('m1', { createdAt: NOW }).at).toBe(0)
    expect(readMessage('m1', {}).at).toBe(0)
  })
})
