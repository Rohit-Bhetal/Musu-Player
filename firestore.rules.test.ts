import { readFileSync } from 'node:fs'
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing'
import { collection, doc, getDoc, getDocs, query, setDoc, deleteDoc, updateDoc, where } from 'firebase/firestore'
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest'

// `npm run test:rules` boots the Firestore emulator and sets this. A plain
// `npm test` has no emulator, so the suite reports as skipped rather than
// failing — it is still a gate, just one you have to run on purpose.
const EMULATOR = process.env.FIRESTORE_EMULATOR_HOST

const A = 'uid-alice' // receives the request
const B = 'uid-bob' // sends it
const C = 'uid-carol' // neither party

const REQUEST = 'req1'

const pending = (over: Record<string, unknown> = {}) => ({
  from: B,
  fromName: 'Bob',
  fromPhoto: 'https://example/bob.jpg',
  to: A,
  toName: 'Alice',
  toPhoto: 'https://example/alice.jpg',
  status: 'pending',
  createdAt: new Date(),
  ...over,
})

describe.skipIf(!EMULATOR)('firestore.rules', () => {
  let env: RulesTestEnvironment

  beforeAll(async () => {
    const [host, port] = (EMULATOR ?? '').split(':')
    env = await initializeTestEnvironment({
      projectId: 'demo-musu-rules',
      firestore: { rules: readFileSync('firestore.rules', 'utf8'), host, port: Number(port) },
    })
  })

  afterAll(async () => {
    await env?.cleanup()
  })

  beforeEach(async () => {
    await env.clearFirestore()
  })

  const db = (uid: string | null) =>
    uid === null ? env.unauthenticatedContext().firestore() : env.authenticatedContext(uid).firestore()

  /** Plants a document straight past the rules, for the cases that need one
   * to already exist. */
  const seed = async (data: Record<string, unknown>, id = REQUEST) =>
    env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'friendRequests', id), data)
    })

  describe('creating a request', () => {
    it('lets the sender address one to someone else', async () => {
      await assertSucceeds(setDoc(doc(db(B), 'friendRequests', REQUEST), pending()))
    })

    it('refuses a request forged in someone else\'s name', async () => {
      await assertFails(setDoc(doc(db(C), 'friendRequests', REQUEST), pending()))
    })

    it('refuses a request to yourself', async () => {
      await assertFails(setDoc(doc(db(B), 'friendRequests', REQUEST), pending({ to: B })))
    })

    it('refuses one that arrives pre-accepted', async () => {
      await assertFails(setDoc(doc(db(B), 'friendRequests', REQUEST), pending({ status: 'accepted' })))
      await assertFails(setDoc(doc(db(B), 'friendRequests', REQUEST), pending({ status: 'declined' })))
    })

    it('refuses a signed-out write', async () => {
      await assertFails(setDoc(doc(db(null), 'friendRequests', REQUEST), pending()))
    })
  })

  describe('reading a request', () => {
    beforeEach(() => seed(pending()))

    it('is visible to both parties', async () => {
      await assertSucceeds(getDoc(doc(db(A), 'friendRequests', REQUEST)))
      await assertSucceeds(getDoc(doc(db(B), 'friendRequests', REQUEST)))
    })

    it('is invisible to a stranger', async () => {
      await assertFails(getDoc(doc(db(C), 'friendRequests', REQUEST)))
      await assertFails(getDoc(doc(db(null), 'friendRequests', REQUEST)))
    })

    // The two queries friends.ts actually issues. An unconstrained listing
    // would hand a stranger the whole collection, so it has to be refused.
    it('allows only the queries scoped to yourself', async () => {
      const requests = (uid: string) => collection(db(uid), 'friendRequests')
      await assertSucceeds(getDocs(query(requests(A), where('to', '==', A), where('status', '==', 'pending'))))
      await assertSucceeds(getDocs(query(requests(B), where('from', '==', B))))
      await assertFails(getDocs(query(requests(C), where('to', '==', A))))
      await assertFails(getDocs(requests(A)))
    })
  })

  describe('answering a request', () => {
    beforeEach(() => seed(pending()))

    it('lets the recipient accept or decline', async () => {
      await assertSucceeds(updateDoc(doc(db(A), 'friendRequests', REQUEST), { status: 'accepted' }))
      await seed(pending())
      await assertSucceeds(updateDoc(doc(db(A), 'friendRequests', REQUEST), { status: 'declined' }))
    })

    it('refuses the sender answering their own request', async () => {
      await assertFails(updateDoc(doc(db(B), 'friendRequests', REQUEST), { status: 'accepted' }))
    })

    it('refuses a stranger answering it', async () => {
      await assertFails(updateDoc(doc(db(C), 'friendRequests', REQUEST), { status: 'accepted' }))
    })

    it('refuses any status other than accepted or declined', async () => {
      await assertFails(updateDoc(doc(db(A), 'friendRequests', REQUEST), { status: 'pending' }))
      await assertFails(updateDoc(doc(db(A), 'friendRequests', REQUEST), { status: 'friends' }))
    })

    it('refuses editing anything but the status', async () => {
      await assertFails(updateDoc(doc(db(A), 'friendRequests', REQUEST), { status: 'accepted', from: C }))
      await assertFails(updateDoc(doc(db(A), 'friendRequests', REQUEST), { status: 'accepted', toName: 'Mallory' }))
      await assertFails(updateDoc(doc(db(A), 'friendRequests', REQUEST), { fromName: 'Mallory' }))
    })

    it('refuses moving a request back out of a terminal state', async () => {
      await seed(pending({ status: 'accepted' }))
      await assertFails(updateDoc(doc(db(A), 'friendRequests', REQUEST), { status: 'declined' }))
      await seed(pending({ status: 'declined' }))
      await assertFails(updateDoc(doc(db(A), 'friendRequests', REQUEST), { status: 'accepted' }))
    })
  })

  describe('deleting a request', () => {
    beforeEach(() => seed(pending()))

    it('is allowed for either party and nobody else', async () => {
      await assertFails(deleteDoc(doc(db(C), 'friendRequests', REQUEST)))
      await assertSucceeds(deleteDoc(doc(db(B), 'friendRequests', REQUEST)))
      await seed(pending())
      await assertSucceeds(deleteDoc(doc(db(A), 'friendRequests', REQUEST)))
    })
  })

  // The existing users/{uid}/{document=**} block is recursive, so the friends
  // subcollection is already owner-only. This pins that, because the whole
  // accept flow depends on each side writing its own record and nobody
  // reaching into anyone else's.
  describe('the friends subcollection', () => {
    beforeEach(() =>
      env.withSecurityRulesDisabled(async (ctx) => {
        await setDoc(doc(ctx.firestore(), 'users', A, 'friends', B), { name: 'Bob', photo: '', since: new Date() })
      }),
    )

    it('is readable and writable by its owner', async () => {
      await assertSucceeds(getDoc(doc(db(A), 'users', A, 'friends', B)))
      await assertSucceeds(setDoc(doc(db(A), 'users', A, 'friends', C), { name: 'Carol', photo: '' }))
      await assertSucceeds(getDocs(collection(db(A), 'users', A, 'friends')))
      await assertSucceeds(deleteDoc(doc(db(A), 'users', A, 'friends', B))) // removeFriend()
    })

    it('is sealed off from everyone else, the other party included', async () => {
      await assertFails(getDoc(doc(db(B), 'users', A, 'friends', B)))
      await assertFails(getDocs(collection(db(B), 'users', A, 'friends')))
      await assertFails(setDoc(doc(db(B), 'users', A, 'friends', B), { name: 'Mallory', photo: '' }))
      await assertFails(deleteDoc(doc(db(C), 'users', A, 'friends', B)))
      await assertFails(getDoc(doc(db(null), 'users', A, 'friends', B)))
    })
  })

  // presence/{uid} is readable only by someone that uid has in their *own*
  // friends list, so the friend graph above is the access control.
  describe('presence', () => {
    const nowPlaying = { name: 'Alice', photo: '', title: 'song', artist: 'band', trackId: 'youtube:x', playing: true }

    /** A keeps B as a friend — which is what lets B see A's presence. */
    const befriend = (owner: string, viewer: string) =>
      env.withSecurityRulesDisabled(async (ctx) => {
        await setDoc(doc(ctx.firestore(), 'users', owner, 'friends', viewer), { name: 'x', photo: '' })
      })

    beforeEach(async () => {
      await env.withSecurityRulesDisabled(async (ctx) => {
        await setDoc(doc(ctx.firestore(), 'presence', A), nowPlaying)
      })
    })

    it('is written only by the person it describes', async () => {
      await assertSucceeds(setDoc(doc(db(A), 'presence', A), nowPlaying))
      await assertFails(setDoc(doc(db(B), 'presence', A), nowPlaying))
      await assertFails(deleteDoc(doc(db(B), 'presence', A)))
      await assertFails(setDoc(doc(db(null), 'presence', A), nowPlaying))
    })

    it('is readable by someone the owner keeps as a friend', async () => {
      await befriend(A, B)
      await assertSucceeds(getDoc(doc(db(B), 'presence', A)))
      await assertSucceeds(getDoc(doc(db(A), 'presence', A))) // always your own
    })

    it('is invisible to a stranger and to a signed-out reader', async () => {
      await assertFails(getDoc(doc(db(C), 'presence', A)))
      await assertFails(getDoc(doc(db(null), 'presence', A)))
    })

    // The point of the design: your audience is your own friends list, so
    // Remove cuts someone off without their cooperation.
    it('stops being readable the moment the owner removes that friend', async () => {
      await befriend(A, B)
      await assertSucceeds(getDoc(doc(db(B), 'presence', A)))
      await env.withSecurityRulesDisabled(async (ctx) => {
        await deleteDoc(doc(ctx.firestore(), 'users', A, 'friends', B))
      })
      await assertFails(getDoc(doc(db(B), 'presence', A)))
    })

    // B having A as a friend says nothing about whether A wants B watching.
    it('does not leak just because the reader keeps the owner as a friend', async () => {
      await befriend(B, A) // B's list, not A's
      await assertFails(getDoc(doc(db(B), 'presence', A)))
    })

    it('cannot be listed as a collection, only read one friend at a time', async () => {
      await befriend(A, B)
      await assertFails(getDocs(collection(db(B), 'presence')))
    })
  })
})
