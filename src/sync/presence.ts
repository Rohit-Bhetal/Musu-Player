import { logEvent } from '../diagnostics'
import { player } from '../player'
import { currentTrackOf } from '../player/PlayerEngine'
import { createStore, type Store } from '../ui/store'
import { shareListening } from '../ui/settings'
import { currentUser } from './auth'
import { firebaseConfigured, firestoreDb } from './firebase'
import { friends, safePhoto, trimName } from './friends'

export interface Listening {
  uid: string
  name: string
  photo: string
  title: string
  artist: string
  /** '' when they have no cover art, or sent something that is not an https
   * URL — a blob: URL of their own downloaded copy means nothing to us. */
  artworkUrl: string
  /** '' when the friend's client sent an id we will not hand to the source. */
  trackId: string
  playing: boolean
  /** Playback position at the moment they wrote this, in seconds. */
  positionSec: number
  /** 0 when their source never reported one — the bar then has no scale. */
  durationSec: number
  /** Epoch ms, from the server's clock. */
  at: number
}

/** How far into the song they are now: where they were when they last wrote,
 * plus the wall-clock time since — but only while actually playing, so a
 * paused friend's bar holds still instead of running off the end.
 *
 * Deliberately not a heartbeat. One write per track change plus one per
 * play/pause flip is ~150/day for a heavy listener against Firestore's 20K
 * free daily writes; a 1Hz bar would burn that quota in two hours. */
export function elapsedSec(row: Listening, now = Date.now()): number {
  const drift = row.playing ? Math.max(0, now - row.at) / 1000 : 0
  const elapsed = row.positionSec + drift
  return row.durationSec > 0 ? Math.min(elapsed, row.durationSec) : elapsed
}

/** A presence row goes stale rather than being cleaned up: closing the app or
 * signing out cannot delete anything, so "listening now" has to mean "wrote
 * this recently". Five minutes is longer than most songs are left paused. */
const LIVE_MS = 5 * 60_000

/** One listener per friend (see the presence rules — the collection cannot be
 * queried, because a rule that reads another document cannot be proven across
 * a result set). This is a personal app; a friend list long enough to hit this
 * is a different feature. */
const MAX_WATCHED = 50

/** `at` is a server timestamp, but a friend's client still chooses when to
 * write — a row dated into the future would otherwise pin itself to the feed
 * forever, so skew is rejected in both directions. */
export function isLive(at: number, now = Date.now()): boolean {
  return at > 0 && Math.abs(now - at) < LIVE_MS
}

/** Track ids now arrive from other people, and `apiSource` interpolates the
 * part after the colon straight into an upstream URL path. Anything that is
 * not plainly one of our own ids is shown but not made playable. */
/** Seconds off another client, straight into a bar width — NaN, Infinity or a
 * negative would render as a broken or inverted bar. */
export function positiveNumber(raw: unknown): number {
  return typeof raw === 'number' && Number.isFinite(raw) && raw > 0 ? raw : 0
}

export function playableTrackId(raw: unknown): string {
  return typeof raw === 'string' && /^(audius|youtube|radio):[A-Za-z0-9_-]{1,64}$/.test(raw) ? raw : ''
}

export const friendsListening: Store<readonly Listening[]> = createStore<readonly Listening[]>([])

// ---------------------------------------------------------------- publish --

// What the last write said, so a pause/resume storm or a re-render does not
// turn into a write per event. player.state only changes on real transitions
// (position lives in player.progress), so this is belt-and-braces.
let published = ''

async function publish(): Promise<void> {
  const user = currentUser.get()
  const state = player.state.get()
  const track = currentTrackOf(state)
  const sharing = shareListening.get() && user !== null && track !== null
  const next = sharing ? `${track.id}|${String(state.playing)}` : ''
  if (next === published) return
  published = next

  if (!user) return // signed out: nothing we are allowed to write, the row goes stale
  try {
    const [{ deleteDoc, doc, serverTimestamp, setDoc }, db] = await Promise.all([
      import('firebase/firestore'),
      firestoreDb(),
    ])
    const ref = doc(db, 'presence', user.uid)
    // Not awaited, like every other write in this app — offline it queues.
    void (sharing
      ? setDoc(ref, {
          name: trimName(user.displayName),
          photo: safePhoto(user.photoURL),
          title: track.title,
          artist: track.artist,
          artworkUrl: safePhoto(track.artworkUrl),
          trackId: track.id,
          playing: state.playing,
          // Read, never subscribed to: player.progress ticks on every
          // timeupdate, and a write per tick is exactly the heartbeat this
          // design avoids. A snapshot plus `at` lets their side interpolate.
          positionSec: Math.round(player.progress.get().positionSec),
          durationSec: Math.round(track.durationSec ?? player.progress.get().durationSec ?? 0),
          at: serverTimestamp(),
        })
      : deleteDoc(ref)
    ).catch((error: unknown) => logEvent('presence:publish-failed', String(error)))
  } catch (error) {
    logEvent('presence:publish-failed', String(error))
  }
}

// ------------------------------------------------------------- subscribe --

let stopWatching: (() => void)[] = []
let watchedKey = ''
const rows = new Map<string, Listening>()

function stopWatchingFriends(): void {
  for (const stop of stopWatching) stop()
  stopWatching = []
  watchedKey = ''
  rows.clear()
  emit()
}

// The expiry sweep below runs on a clock, and a fresh array is never
// Object.is-equal to the last one, so without this every device re-rendered
// Home once a minute forever — including the signed-out ones with no rows.
let emitted = ''

function emit(): void {
  const now = Date.now()
  const next = [...rows.values()].filter((row) => isLive(row.at, now)).sort((a, b) => b.at - a.at)
  const signature = next.map((r) => `${r.uid}:${r.at}:${r.trackId}:${String(r.playing)}`).join('|')
  if (signature === emitted) return
  emitted = signature
  friendsListening.set(next)
}

async function watchFriends(): Promise<void> {
  const list = friends.get().slice(0, MAX_WATCHED)
  const key = list.map((f) => f.uid).join(',')
  if (key === watchedKey) return // same people, keep the listeners we have
  stopWatchingFriends()
  watchedKey = key
  if (list.length === 0) return

  const [{ doc, onSnapshot }, db] = await Promise.all([import('firebase/firestore'), firestoreDb()])
  if (watchedKey !== key) return // the list changed again while the SDK loaded

  for (const friend of list) {
    stopWatching.push(
      onSnapshot(
        doc(db, 'presence', friend.uid),
        (snap) => {
          const at = snap.get('at') as { toMillis?: () => number } | undefined
          if (!snap.exists() || typeof at?.toMillis !== 'function') {
            rows.delete(friend.uid)
          } else {
            rows.set(friend.uid, {
              uid: friend.uid,
              // Our own copy of their name wins over the one they broadcast:
              // it is the one we already showed in the friends list.
              name: friend.name || trimName(snap.get('name') as string),
              photo: friend.photo || safePhoto(snap.get('photo') as string),
              title: trimName(snap.get('title') as string),
              artist: trimName(snap.get('artist') as string),
              artworkUrl: safePhoto(snap.get('artworkUrl') as string),
              trackId: playableTrackId(snap.get('trackId')),
              playing: snap.get('playing') === true,
              positionSec: positiveNumber(snap.get('positionSec')),
              durationSec: positiveNumber(snap.get('durationSec')),
              at: at.toMillis(),
            })
          }
          emit()
        },
        // Expected once they remove us — the rule stops resolving, not an
        // error worth a toast.
        (error) => {
          rows.delete(friend.uid)
          emit()
          logEvent('presence:watch-failed', String(error))
        },
      ),
    )
  }
  emit()
}

/** Publishes what this device is playing (only with Settings > Friends >
 * "Share what I'm playing" on) and watches what friends are playing. Dormant
 * until someone signs in, like every other cloud feature here. */
export function initPresence(): void {
  if (!firebaseConfigured) return

  player.state.subscribe(() => void publish())
  shareListening.subscribe(() => void publish())

  currentUser.subscribe(() => {
    published = ''
    stopWatchingFriends()
    if (!currentUser.get()) return
    void publish()
    void watchFriends().catch((e: unknown) => logEvent('presence:watch-failed', String(e)))
  })

  friends.subscribe(() => {
    if (!currentUser.get()) return
    void watchFriends().catch((e: unknown) => logEvent('presence:watch-failed', String(e)))
  })

  // Rows expire on a clock, not on an event, so the feed has to re-filter
  // itself or a friend who stopped listening lingers until their next write.
  setInterval(emit, 60_000)
}
