import { readFileSync } from 'node:fs'
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing'
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limitToLast,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  deleteDoc,
  updateDoc,
  where,
} from 'firebase/firestore'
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

  // A jam is the first document a guest has to *discover* rather than read by
  // an id it already knows, so the listing cases below are as much a part of
  // the security model as the per-document ones around them. A is the host, B
  // a guest, C neither.
  describe('jams', () => {
    const JAM = 'jam1'
    const OTHER = 'jam2' // a room A is not in, so a wide listing has something to trip on

    const jam = (over: Record<string, unknown> = {}) => ({
      hostUid: A,
      members: [A, B],
      trackId: 'youtube:dQw4w9WgXcQ',
      startedAtEpochMs: 1_700_000_000_000,
      playing: true,
      createdAt: new Date(),
      updatedAt: new Date(),
      ...over,
    })

    const seedJam = (data: Record<string, unknown> = jam(), id = JAM) =>
      env.withSecurityRulesDisabled(async (ctx) => {
        await setDoc(doc(ctx.firestore(), 'jams', id), data)
      })

    describe('starting one', () => {
      it('lets the host open a room with themselves in it', async () => {
        await assertSucceeds(setDoc(doc(db(A), 'jams', JAM), jam()))
      })

      it('refuses a room hosted in someone else\'s name', async () => {
        await assertFails(setDoc(doc(db(C), 'jams', JAM), jam()))
        await assertFails(setDoc(doc(db(B), 'jams', JAM), jam({ members: [A, B] })))
      })

      // Otherwise the host could not read their own room back, and the leave
      // rule below would have no stable "everyone but me" to compare against.
      it('refuses a host who left themselves out of the members list', async () => {
        await assertFails(setDoc(doc(db(A), 'jams', JAM), jam({ members: [B] })))
        await assertFails(setDoc(doc(db(A), 'jams', JAM), jam({ members: [] })))
      })

      // members is an inbox every uid in it gets pushed into, so the cap is a
      // rule and not just a client-side slice.
      it('refuses more members than a jam is meant to hold', async () => {
        const crowd = [A, ...Array.from({ length: 8 }, (_, i) => `uid-extra-${i}`)]
        await assertFails(setDoc(doc(db(A), 'jams', JAM), jam({ members: crowd })))
        await assertFails(setDoc(doc(db(A), 'jams', JAM), jam({ members: 'everyone' })))
      })

      it('refuses a signed-out write', async () => {
        await assertFails(setDoc(doc(db(null), 'jams', JAM), jam()))
      })
    })

    describe('reading one', () => {
      beforeEach(() => seedJam())

      it('is visible to everyone in it', async () => {
        await assertSucceeds(getDoc(doc(db(A), 'jams', JAM)))
        await assertSucceeds(getDoc(doc(db(B), 'jams', JAM)))
      })

      it('is invisible to everyone else', async () => {
        await assertFails(getDoc(doc(db(C), 'jams', JAM)))
        await assertFails(getDoc(doc(db(null), 'jams', JAM)))
      })
    })

    // The whole reason jams can do what presence cannot: a query constrained
    // to `members array-contains <me>` can only ever return documents that
    // already satisfy the read rule, so Firestore can allow the listing.
    describe('listing them', () => {
      beforeEach(async () => {
        await seedJam()
        await seedJam(jam({ hostUid: C, members: [C] }), OTHER)
      })

      const jams = (uid: string | null) => collection(db(uid), 'jams')

      it('lets you find the rooms you are in, and only those', async () => {
        await assertSucceeds(getDocs(query(jams(A), where('members', 'array-contains', A))))
        await assertSucceeds(getDocs(query(jams(B), where('members', 'array-contains', B))))
        await assertSucceeds(getDocs(query(jams(C), where('members', 'array-contains', C))))
      })

      it('refuses a listing scoped to somebody else', async () => {
        await assertFails(getDocs(query(jams(C), where('members', 'array-contains', A))))
        await assertFails(getDocs(query(jams(A), where('members', 'array-contains', C))))
        await assertFails(getDocs(query(jams(null), where('members', 'array-contains', A))))
      })

      // "Rules are not filters": an unscoped listing is refused outright
      // rather than quietly returning the readable subset.
      it('refuses an unscoped listing of the whole collection', async () => {
        await assertFails(getDocs(jams(A)))
        await assertFails(getDocs(jams(C)))
      })
    })

    describe('the host driving playback', () => {
      beforeEach(() => seedJam())

      it('may rewrite the track, the clock and the play state', async () => {
        await assertSucceeds(
          updateDoc(doc(db(A), 'jams', JAM), {
            trackId: 'audius:D7KyD',
            startedAtEpochMs: 1_700_000_100_000,
            playing: false,
            updatedAt: new Date(),
          }),
        )
      })

      it('may invite another friend, or drop one', async () => {
        await assertSucceeds(updateDoc(doc(db(A), 'jams', JAM), { members: [A, B, C] }))
        await assertSucceeds(updateDoc(doc(db(A), 'jams', JAM), { members: [A] }))
      })

      it('may not hand the room to someone else or write themselves out of it', async () => {
        await assertFails(updateDoc(doc(db(A), 'jams', JAM), { hostUid: C }))
        await assertFails(updateDoc(doc(db(A), 'jams', JAM), { members: [B] }))
      })

      it('may not grow the room past the cap', async () => {
        const crowd = [A, ...Array.from({ length: 8 }, (_, i) => `uid-extra-${i}`)]
        await assertFails(updateDoc(doc(db(A), 'jams', JAM), { members: crowd }))
      })

      // Host-only control: a guest's own transport stays local to their device.
      it('is the only one who may touch playback', async () => {
        await assertFails(updateDoc(doc(db(B), 'jams', JAM), { playing: false }))
        await assertFails(updateDoc(doc(db(B), 'jams', JAM), { trackId: 'audius:D7KyD' }))
        await assertFails(updateDoc(doc(db(C), 'jams', JAM), { playing: false }))
      })
    })

    describe('leaving', () => {
      beforeEach(() => seedJam(jam({ members: [A, B, C] })))

      it('lets a guest take themselves out', async () => {
        await assertSucceeds(updateDoc(doc(db(B), 'jams', JAM), { members: [A, C] }))
      })

      it('refuses leaving with anything else in the same write', async () => {
        await assertFails(updateDoc(doc(db(B), 'jams', JAM), { members: [A, C], playing: false }))
      })

      it('refuses evicting somebody else on the way out', async () => {
        await assertFails(updateDoc(doc(db(B), 'jams', JAM), { members: [A] })) // B and C both gone
        await assertFails(updateDoc(doc(db(B), 'jams', JAM), { members: [B, C] })) // the host instead
      })

      it('refuses smuggling somebody in on the way out', async () => {
        await assertFails(updateDoc(doc(db(B), 'jams', JAM), { members: [A, C, 'uid-mallory'] }))
      })

      it('refuses a no-op "leave" from someone who was never in the room', async () => {
        await assertFails(updateDoc(doc(db('uid-mallory'), 'jams', JAM), { members: [A, C] }))
        await assertFails(updateDoc(doc(db(B), 'jams', JAM), { members: [A, B, C] }))
      })
    })

    describe('ending it', () => {
      beforeEach(() => seedJam())

      it('is the host\'s call and nobody else\'s', async () => {
        await assertFails(deleteDoc(doc(db(B), 'jams', JAM)))
        await assertFails(deleteDoc(doc(db(C), 'jams', JAM)))
        await assertSucceeds(deleteDoc(doc(db(A), 'jams', JAM)))
      })
    })

    // The thread hangs off one jam whose id the reader already has, so unlike
    // a friend-scoped comment feed its listing is scoped to a single parent
    // path and the membership get() is constant across the result set. These
    // cases are what proves that, rather than it being an argument on paper.
    describe('chatting in one', () => {
      const MESSAGE = 'm1'

      const message = (over: Record<string, unknown> = {}) => ({
        uid: B,
        name: 'Bob',
        photo: 'https://example/bob.jpg',
        text: 'this one goes hard',
        createdAt: serverTimestamp(),
        ...over,
      })

      const messages = (uid: string | null, id = JAM) => collection(db(uid), 'jams', id, 'messages')

      /** Plants a message past the rules, for the cases that need one to
       * already exist. Its createdAt is a real stamp, not a sentinel. */
      const seedMessage = (over: Record<string, unknown> = {}, id = MESSAGE) =>
        env.withSecurityRulesDisabled(async (ctx) => {
          await setDoc(doc(ctx.firestore(), 'jams', JAM, 'messages', id), {
            ...message({ createdAt: new Date() }),
            ...over,
          })
        })

      beforeEach(() => seedJam())

      it('lets anyone in the room post', async () => {
        await assertSucceeds(setDoc(doc(messages(A), MESSAGE), message({ uid: A, name: 'Alice' })))
        await assertSucceeds(setDoc(doc(messages(B), 'm2'), message()))
      })

      it('refuses a message from outside the room', async () => {
        await assertFails(setDoc(doc(messages(C), MESSAGE), message({ uid: C })))
        await assertFails(setDoc(doc(messages(null), MESSAGE), message({ uid: C })))
      })

      it('refuses posting under someone else\'s name', async () => {
        await assertFails(setDoc(doc(messages(B), MESSAGE), message({ uid: A })))
      })

      it('refuses text that is empty, oversized or not a string', async () => {
        await assertSucceeds(setDoc(doc(messages(B), 'ok'), message({ text: 'x'.repeat(500) })))
        await assertFails(setDoc(doc(messages(B), 'long'), message({ text: 'x'.repeat(501) })))
        await assertFails(setDoc(doc(messages(B), 'empty'), message({ text: '' })))
        await assertFails(setDoc(doc(messages(B), 'nan'), message({ text: 42 })))
        await assertFails(setDoc(doc(messages(B), 'none'), message({ text: null })))
      })

      // What size() counts decides whether jamChat.ts's own cap can agree
      // with this one, and the two disagreeing would mean a message the
      // composer accepted being rejected by the server. Measured here, not
      // assumed: 250 of these is 1000 UTF-8 bytes and passes, 300 is 600
      // UTF-16 units and does not — so size() is UTF-16 units, exactly what
      // a JS .length and .slice() count, and a plain slice is the right cap.
      it('counts a multi-byte character the way a JS slice does', async () => {
        await assertSucceeds(setDoc(doc(messages(B), 'emoji'), message({ text: '🎧'.repeat(250) })))
        await assertFails(setDoc(doc(messages(B), 'crowd'), message({ text: '🎧'.repeat(300) })))
      })

      // A message is one of fifty a live listener pushes to everyone in the
      // room, so an unbounded field is bandwidth every member pays for. The
      // key set is closed for the same reason — capping name and photo would
      // mean nothing if a sender could just attach a megabyte of `notes`.
      it('refuses a field nobody asked for, or a bounded one gone unbounded', async () => {
        await assertFails(setDoc(doc(messages(B), 'extra'), message({ notes: 'x'.repeat(900) })))
        await assertFails(setDoc(doc(messages(B), 'noname'), message({ name: 'B'.repeat(201) })))
        await assertFails(setDoc(doc(messages(B), 'nophoto'), message({ photo: 'h'.repeat(2049) })))
        await assertFails(setDoc(doc(messages(B), 'typed'), message({ name: 42 })))
      })

      // The empty strings trimName()/safePhoto() produce for an account with
      // no display name or picture still have to be postable.
      it('accepts a sender with no name and no picture', async () => {
        await assertSucceeds(setDoc(doc(messages(B), 'bare'), message({ name: '', photo: '' })))
      })

      // Without this the sender picks the sort key, so a message can be
      // backdated into the middle of the thread or pinned to the end of it.
      it('refuses a timestamp the sender chose', async () => {
        await assertFails(setDoc(doc(messages(B), 'dated'), message({ createdAt: new Date(0) })))
        await assertFails(setDoc(doc(messages(B), 'none'), message({ createdAt: null })))
      })

      it('is readable, one message and as a thread, by everyone in the room', async () => {
        await seedMessage()
        await assertSucceeds(getDoc(doc(messages(A), MESSAGE)))
        // The exact query jamChat.ts issues.
        await assertSucceeds(getDocs(query(messages(A), orderBy('createdAt'), limitToLast(50))))
        await assertSucceeds(getDocs(query(messages(B), orderBy('createdAt'), limitToLast(50))))
        await assertSucceeds(getDocs(messages(B)))
      })

      it('is invisible to everyone else', async () => {
        await seedMessage()
        await assertFails(getDoc(doc(messages(C), MESSAGE)))
        await assertFails(getDocs(query(messages(C), orderBy('createdAt'), limitToLast(50))))
        await assertFails(getDoc(doc(messages(null), MESSAGE)))
      })

      it('cannot be edited once posted, by anyone', async () => {
        await seedMessage()
        await assertFails(updateDoc(doc(messages(B), MESSAGE), { text: 'something else' }))
        await assertFails(updateDoc(doc(messages(A), MESSAGE), { text: 'something else' }))
        await assertFails(setDoc(doc(messages(B), MESSAGE), message({ text: 'overwritten' })))
      })

      it('can be taken back only by whoever said it', async () => {
        await seedMessage()
        await assertFails(deleteDoc(doc(messages(A), MESSAGE))) // the host, but not the author
        await assertFails(deleteDoc(doc(messages(C), MESSAGE)))
        await assertSucceeds(deleteDoc(doc(messages(B), MESSAGE)))
      })

      // Firestore does not cascade-delete subcollections, so the messages
      // outlive the room. The membership get() has nothing left to resolve
      // against, which seals the thread rather than leaving it open.
      describe('once the host ends the jam', () => {
        beforeEach(async () => {
          await seedMessage()
          await env.withSecurityRulesDisabled(async (ctx) => {
            await deleteDoc(doc(ctx.firestore(), 'jams', JAM))
          })
        })

        it('is sealed: nobody can read it or add to it, not even the host', async () => {
          await assertFails(getDoc(doc(messages(A), MESSAGE)))
          await assertFails(getDoc(doc(messages(B), MESSAGE)))
          await assertFails(getDocs(query(messages(A), orderBy('createdAt'), limitToLast(50))))
          await assertFails(setDoc(doc(messages(A), 'after'), message({ uid: A })))
          await assertFails(setDoc(doc(messages(B), 'after'), message()))
        })

        // Deliberate: delete does not consult the parent, so ending a jam
        // cannot trap what you said in a room you can no longer open.
        it('still lets you take back your own words', async () => {
          await assertFails(deleteDoc(doc(messages(A), MESSAGE)))
          await assertSucceeds(deleteDoc(doc(messages(B), MESSAGE)))
        })
      })
    })
  })
})
