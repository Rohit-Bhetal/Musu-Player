import { describe, expect, it } from 'vitest'
import type { AuthUser } from './auth'
import { inviteUrl, parseInvite } from './friends'

const ORIGIN = 'https://musu.example/'

const user = (over: Partial<AuthUser> = {}): AuthUser => ({
  uid: 'abc123',
  email: 'a@example.com',
  displayName: 'Ada',
  photoURL: 'https://lh3.example/ada.jpg',
  ...over,
})

describe('inviteUrl', () => {
  it('carries the uid plus display-only hints', () => {
    expect(inviteUrl(user(), ORIGIN)).toBe(
      'https://musu.example/?addFriend=abc123&name=Ada&photo=https%3A%2F%2Flh3.example%2Fada.jpg',
    )
  })

  it('omits hints a Google account did not provide', () => {
    expect(inviteUrl(user({ displayName: null, photoURL: null }), ORIGIN)).toBe(
      'https://musu.example/?addFriend=abc123',
    )
  })

  it('round-trips through parseInvite', () => {
    const url = new URL(inviteUrl(user(), ORIGIN))
    expect(parseInvite(url.search)).toEqual({ uid: 'abc123', name: 'Ada', photo: 'https://lh3.example/ada.jpg' })
  })
})

describe('parseInvite', () => {
  it('ignores a URL with no invite on it', () => {
    expect(parseInvite('')).toBeNull()
    expect(parseInvite('?tab=settings')).toBeNull()
  })

  it('rejects a uid that is not shaped like a Firebase one', () => {
    expect(parseInvite('?addFriend=')).toBeNull()
    expect(parseInvite('?addFriend=../../etc')).toBeNull()
    expect(parseInvite('?addFriend=has%20space')).toBeNull()
    expect(parseInvite(`?addFriend=${'x'.repeat(129)}`)).toBeNull()
  })

  it('survives a link with no name or photo', () => {
    expect(parseInvite('?addFriend=abc123')).toEqual({ uid: 'abc123', name: '', photo: '' })
  })

  // The link arrives from whoever sent it, so both hints are hostile input:
  // the photo reaches an <img src> and the name reaches a fixed-height row.
  it('drops a photo that is not https', () => {
    expect(parseInvite('?addFriend=abc123&photo=javascript%3Aalert(1)')?.photo).toBe('')
    expect(parseInvite('?addFriend=abc123&photo=http%3A%2F%2Fx.example%2Fa.jpg')?.photo).toBe('')
    expect(parseInvite('?addFriend=abc123&photo=data%3Aimage%2Fpng%3Bbase64%2CAAAA')?.photo).toBe('')
  })

  it('caps an absurdly long name instead of letting it into a row', () => {
    expect(parseInvite(`?addFriend=abc123&name=${'a'.repeat(500)}`)?.name).toHaveLength(60)
  })
})
