import { logEvent } from '../diagnostics'
import { player } from '../player'
import { currentTrackOf } from '../player/PlayerEngine'
import { source } from '../source'
import { createStore, type Store } from '../ui/store'
import { toast } from '../ui/toast'
import { currentUser } from './auth'
import { firebaseConfigured, firestoreDb } from './firebase'
import { playableTrackId, positiveNumber } from './presence'

export interface Jam {
  id: string
  hostUid: string
  /** Always includes the host. This is also the invite list: being added to it
   * is how a guest finds out the jam exists. */
  members: readonly string[]
  /** '' when the host's client sent an id we will not hand to the source. */
  trackId: string
  /** How far into the track the host was when it last wrote, in seconds. */
  positionSec: number
  playing: boolean
  /** *This* device's clock when that write arrived — never anybody else's.
   * See jamPositionSec. */
  receivedAtEpochMs: number
  /** Epoch ms, from the server's clock — the instant of the host's last write.
   * Only ever compared against another copy of itself, to pick the live room
   * out of two. */
  updatedAtEpochMs: number
}

/** Matches the rule in firestore.rules; the server is the one enforcing it. */
export const MAX_MEMBERS = 8

/** How far out of step a follower has to be before it is worth a seek. Below
 * this nobody can hear the difference, and every nudge costs the audio element
 * a fresh range request. */
const DRIFT_SEC = 0.75

/** How often a follower re-checks its position, and the floor between one
 * host clock write and the next. */
const RESYNC_MS = 1000
const CLOCK_WRITE_MS = 5000

/**
 * Where the room is in the current track, now.
 *
 * The host writes where it *is*, and this device stamps when that arrived by
 * its own clock — so the only subtraction here is one device's Date.now()
 * minus an earlier Date.now() of the same device. That is the whole point.
 *
 * It used to anchor to the host's own clock (and, while paused, to the
 * server's, which is a third clock again), which only works while every
 * device agrees on what time it is. Nothing bounds how far apart two phones'
 * clocks are, and DRIFT_SEC below allows 0.75s: a device a minute out put its
 * follower a minute wrong and re-seeked it there once a second, for the whole
 * session. Paused, the error was the host's offset from Google's clock
 * instead — a different wrong answer, so resuming moved it again.
 *
 * What is left is the one-way delay between the host's write and this
 * snapshot — a fraction of a second, and it cannot accumulate, because every
 * write re-anchors it.
 */
export function jamPositionSec(jam: Jam, now = Date.now()): number {
  if (!jam.playing) return jam.positionSec
  return Math.max(0, jam.positionSec + (now - jam.receivedAtEpochMs) / 1000)
}

/** The jam this device is in, or null. At most one — see watch(). */
export const currentJam: Store<Jam | null> = createStore<Jam | null>(null)

// ---------------------------------------------------------------- reading --

function toMillis(raw: unknown): number {
  const at = raw as { toMillis?: () => number } | null | undefined
  return typeof at?.toMillis === 'function' ? at.toMillis() : 0
}

/** Every field here was written by somebody else's client, so it gets the same
 * treatment as a presence row: ids through playableTrackId before they can
 * reach the source, numbers through positiveNumber, and the member list capped
 * at what the rules allow so a forged one cannot paint an unbounded strip. */
export function readJam(id: string, data: Record<string, unknown>, receivedAtEpochMs = Date.now()): Jam {
  const members = Array.isArray(data.members) ? (data.members as unknown[]) : []
  return {
    id,
    hostUid: typeof data.hostUid === 'string' ? data.hostUid : '',
    members: members.filter((uid): uid is string => typeof uid === 'string').slice(0, MAX_MEMBERS),
    trackId: playableTrackId(data.trackId),
    positionSec: positiveNumber(data.positionSec),
    playing: data.playing === true,
    receivedAtEpochMs,
    updatedAtEpochMs: toMillis(data.updatedAt),
  }
}

/** Keeps the arrival stamp of the last write that actually moved playback.
 * Every other write to the room carries the same position — an invite,
 * someone leaving, the host's own serverTimestamp resolving a moment after
 * the estimate — and restamping those would make the room appear to jump back
 * to wherever it was when the host last pressed something. */
function stamped(room: Jam | null): Jam | null {
  const previous = currentJam.get()
  if (!room || !previous || previous.id !== room.id) return room
  const moved =
    previous.trackId !== room.trackId ||
    previous.playing !== room.playing ||
    previous.positionSec !== room.positionSec
  return moved ? room : { ...room, receivedAtEpochMs: previous.receivedAtEpochMs }
}

// Same guard as friends.ts/cloudSync: an auth change landing while the SDK
// import is still in flight must not leave the previous account's listener
// running against the new one's store.
let currentGeneration = 0
let stop: (() => void) | null = null

function stopWatching(): void {
  stop?.()
  stop = null
  currentJam.set(null)
}

async function watch(uid: string, generation: number): Promise<void> {
  const [{ collection, onSnapshot, query, where }, db] = await Promise.all([
    import('firebase/firestore'),
    firestoreDb(),
  ])
  if (generation !== currentGeneration) return // signed out again while the SDK loaded

  // One listener does both jobs: it is how a guest discovers they were invited
  // (the rules allow exactly this listing — see firestore.rules) and how both
  // sides see every later change, including the host deleting the room.
  stop = onSnapshot(
    query(collection(db, 'jams'), where('members', 'array-contains', uid)),
    (snap) => {
      if (generation !== currentGeneration) return
      // Being in two at once should not happen, but a host tapping Start twice
      // offline would manage it; take the live one rather than throwing.
      const rooms = snap.docs
        .map((d) => readJam(d.id, d.data({ serverTimestamps: 'estimate' })))
        .sort((a, b) => b.updatedAtEpochMs - a.updatedAtEpochMs)
      currentJam.set(stamped(rooms[0] ?? null))
    },
    (error) => logEvent('jam:watch-failed', String(error)),
  )
}

// --------------------------------------------------------------- hosting --

// What the last write said, so the progress ticks below do not turn into a
// write each. Keyed by jam id so ending one and starting another cannot be
// mistaken for "nothing changed".
let published = ''
let lastClockWrite = 0

// publish() can run once a second for a whole jam; without this a rejected
// write (stale rules, revoked membership) would toast every tick instead of
// once. Keyed by jam id, like `published`, so a later jam gets its own toast.
let publishFailureToastedFor = ''

function reportPublishFailure(jamId: string, error: unknown): void {
  logEvent('jam:publish-failed', String(error))
  if (publishFailureToastedFor === jamId) return
  publishFailureToastedFor = jamId
  toast('This jam has stopped syncing.')
}

async function publish(jam: Jam): Promise<void> {
  const state = player.state.get()
  const track = currentTrackOf(state)
  const trackId = track?.id ?? ''
  const positionSec = player.progress.get().positionSec
  const now = Date.now()

  // A seek changes neither the track nor the play state, and position is not a
  // field — so the only tell is the host's own clock no longer predicting
  // where its audio actually is. That is the same comparison every follower
  // makes, which is what keeps this a seek detector rather than a heartbeat:
  // during ordinary playback the prediction tracks reality and nothing is
  // written at all. The floor stops a stalling audio element (position frozen
  // while the wall clock runs on) from writing once a second forever.
  const seeked =
    state.playing &&
    now - lastClockWrite > CLOCK_WRITE_MS &&
    Math.abs(positionSec - jamPositionSec(jam, now)) > DRIFT_SEC

  const next = `${jam.id}|${trackId}|${String(state.playing)}`
  if (next === published && !seeked) return
  published = next
  lastClockWrite = now

  try {
    const [{ doc, serverTimestamp, updateDoc }, db] = await Promise.all([
      import('firebase/firestore'),
      firestoreDb(),
    ])
    // Not awaited, like every other write in this app — offline it queues.
    void updateDoc(doc(db, 'jams', jam.id), {
      trackId,
      playing: state.playing,
      // Not rounded, unlike presence's: the follower's drift threshold is
      // under a second, so whole seconds here would be most of its budget.
      positionSec,
      updatedAt: serverTimestamp(),
    }).catch((error: unknown) => reportPublishFailure(jam.id, error))
  } catch (error) {
    reportPublishFailure(jam.id, error)
  }
}

// ------------------------------------------------------------- following --

// The track we are already fetching for the room, so a tick landing mid-fetch
// does not start a second one. Deliberately not "the track we ever loaded":
// a guest who skips to something else must be pulled back on the next tick.
let resolving = false
let lastNudge = 0
// The room state this device has already pushed into its own player, keyed by
// jam id for the same reason `published` is.
let followed = ''

function follow(jam: Jam): void {
  if (!jam.trackId) return // host is playing nothing, or an id we will not resolve

  if (currentTrackOf(player.state.get())?.id !== jam.trackId) {
    if (resolving) return
    resolving = true
    void source
      .getTrack(jam.trackId)
      .then((track) => player.playQueue([track], 0))
      .then(() => {
        // playQueue autoplays; a room that is paused has to be put back.
        if (currentJam.get()?.playing === false) player.pause()
      })
      .catch((error: unknown) => logEvent('jam:track-failed', String(error)))
      .finally(() => {
        resolving = false
      })
    return
  }

  const state = player.state.get()
  const next = `${jam.id}|${jam.trackId}|${String(jam.playing)}`
  if (jam.playing !== state.playing) {
    // Only on a real change — re-asserting every tick would both fight a guest
    // who paused on purpose and, on iOS, spam a play() that is rejected
    // outside a gesture. Their own tap is what gets them going again, and the
    // nudge below lands them in the right place within a second of it.
    if (next !== followed) {
      followed = next
      if (jam.playing) void player.play()
      else player.pause()
    }
    return
  }
  // Already agree — record it, so a guest's own later tap away from this
  // state reads as their choice next tick instead of a jam state we have not
  // pushed yet and fight it back (this was leaving a guest's manual pause/play
  // overridden a tick later, since `followed` had never recorded the state
  // they drifted away from as already-applied).
  followed = next

  // Position only while both ends are actually playing: seeking a paused
  // element to a target that keeps moving would be one range request a second
  // for nothing, and a guest who paused gets snapped back when they resume.
  const now = Date.now()
  if (!jam.playing || !state.playing || now - lastNudge < RESYNC_MS) return
  const target = jamPositionSec(jam, now)
  if (Math.abs(player.progress.get().positionSec - target) > DRIFT_SEC) {
    lastNudge = now
    player.seekTo(target)
  }
}

function sync(): void {
  const uid = currentUser.get()?.uid
  const jam = currentJam.get()
  if (!jam || uid === undefined) return
  if (jam.hostUid === uid) void publish(jam)
  else follow(jam)
}

// ---------------------------------------------------------------- actions --

/** Opens a room around whatever is playing right now and invites `uids`. The
 * invite *is* the membership — friends already have standing trust, so there
 * is no second accept step the way a friend request has one. */
export async function startJam(uids: readonly string[]): Promise<void> {
  const user = currentUser.get()
  if (!user) return
  if (currentJam.get()) {
    toast('You are already in a jam.')
    return
  }
  // Deduped: a uid listed twice could never leave, because the rules require a
  // leave to drop the member count by exactly one.
  const members = [...new Set([user.uid, ...uids])].slice(0, MAX_MEMBERS)
  const state = player.state.get()

  try {
    const [{ addDoc, collection, serverTimestamp }, db] = await Promise.all([
      import('firebase/firestore'),
      firestoreDb(),
    ])
    void addDoc(collection(db, 'jams'), {
      hostUid: user.uid,
      members,
      trackId: currentTrackOf(state)?.id ?? '',
      positionSec: player.progress.get().positionSec,
      playing: state.playing,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    }).catch((error: unknown) => {
      logEvent('jam:start-failed', String(error))
      toast('Could not start that jam.')
    })
    toast('Jam started.')
  } catch (error) {
    logEvent('jam:start-failed', String(error))
    toast('Could not start that jam.')
  }
}

/** Host only, and only into the room they already have open. */
export async function inviteToJam(uid: string): Promise<void> {
  const user = currentUser.get()
  const jam = currentJam.get()
  if (!user || !jam || jam.hostUid !== user.uid) return
  if (jam.members.includes(uid)) return
  if (jam.members.length >= MAX_MEMBERS) {
    toast(`A jam holds ${MAX_MEMBERS} people.`)
    return
  }
  try {
    const [{ doc, serverTimestamp, updateDoc }, db] = await Promise.all([
      import('firebase/firestore'),
      firestoreDb(),
    ])
    void updateDoc(doc(db, 'jams', jam.id), {
      members: [...jam.members, uid],
      updatedAt: serverTimestamp(),
    }).catch((error: unknown) => {
      logEvent('jam:invite-failed', String(error))
      toast('Could not add them to the jam.')
    })
  } catch (error) {
    logEvent('jam:invite-failed', String(error))
    toast('Could not add them to the jam.')
  }
}

/** The host ending it ends it for everyone — there is no host transfer, by
 * design. Anyone else just takes themselves out. */
export async function leaveJam(): Promise<void> {
  const user = currentUser.get()
  const jam = currentJam.get()
  if (!user || !jam) return
  try {
    const [{ deleteDoc, doc, updateDoc }, db] = await Promise.all([
      import('firebase/firestore'),
      firestoreDb(),
    ])
    const ref = doc(db, 'jams', jam.id)
    void (
      jam.hostUid === user.uid
        ? deleteDoc(ref)
        : // `members` and nothing else: the leave rule rejects a write that
          // touches any other field, updatedAt included. The new array is
          // computed here rather than with arrayRemove() so the rules see
          // exactly the list being compared against.
          updateDoc(ref, { members: jam.members.filter((member) => member !== user.uid) })
    ).catch((error: unknown) => {
      logEvent('jam:leave-failed', String(error))
      toast('Could not leave that jam.')
    })
    // The listener drops it anyway, but not until the write lands — and the
    // strip has to go the moment it is tapped.
    currentJam.set(null)
  } catch (error) {
    logEvent('jam:leave-failed', String(error))
    toast('Could not leave that jam.')
  }
}

/** Watches for the jam this account is in, drives it while hosting and follows
 * it while not. Dormant until someone signs in, like every other cloud feature
 * here. */
export function initJam(): void {
  if (!firebaseConfigured) return

  currentUser.subscribe(() => {
    const generation = ++currentGeneration
    published = ''
    followed = ''
    stopWatching()
    const user = currentUser.get()
    if (!user) return
    void watch(user.uid, generation).catch((e: unknown) => logEvent('jam:watch-failed', String(e)))
  })

  player.state.subscribe(sync)
  // The only tell a host has seeked. sync() returns immediately unless this
  // device is actually in a jam, so an ordinary session pays two store reads
  // per timeupdate and nothing else.
  player.progress.subscribe(sync)
  currentJam.subscribe(sync)
  setInterval(sync, RESYNC_MS)
}
