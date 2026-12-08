import { logEvent } from '../diagnostics'
import { createStore, type Store } from '../ui/store'
import { toast } from '../ui/toast'
import { currentUser } from './auth'
import { firebaseConfigured, firestoreDb } from './firebase'
import { safePhoto, trimName } from './friends'
import { currentJam } from './jam'

export interface JamMessage {
  id: string
  uid: string
  name: string
  photo: string
  text: string
  /** Epoch ms from the server's clock, or 0 for your own write before it has
   * landed — the thread is already in order, so nothing reads this for sort. */
  at: number
}

/** Matches the rule in firestore.rules, which counts UTF-16 units exactly the
 * way String.slice does (pinned by a case in firestore.rules.test.ts). The
 * server is the one enforcing it; this just stops the composer from offering
 * to send something that would bounce. */
export const MAX_TEXT = 500

/** The tail of the thread, not an archive. Same reasoning as everywhere else
 * here: this is a live room that ends with the session, and an unbounded
 * ordered read is an unbounded bill. */
const WINDOW = 50

/** The open room's thread, oldest first. Empty whenever this device is not in
 * a jam. */
export const jamMessages: Store<readonly JamMessage[]> = createStore<readonly JamMessage[]>([])

/** Every field here was typed by somebody else, so it gets the same treatment
 * as a presence row or a friend request: names trimmed, photos forced to
 * https before they reach an <img>, and the text capped to what the rules
 * allow in case a document predates them. */
export function readMessage(id: string, data: Record<string, unknown>): JamMessage {
  const at = data.createdAt as { toMillis?: () => number } | null | undefined
  return {
    id,
    uid: typeof data.uid === 'string' ? data.uid : '',
    name: trimName(data.name as string),
    photo: safePhoto(data.photo as string),
    text: typeof data.text === 'string' ? data.text.slice(0, MAX_TEXT) : '',
    at: typeof at?.toMillis === 'function' ? at.toMillis() : 0,
  }
}

// Same guard as jam.ts/friends.ts: a room change landing while the SDK import
// is still in flight must not leave the previous room's listener running
// against the new one's store.
let currentGeneration = 0
let stop: (() => void) | null = null
let watchedId = ''

function stopWatching(): void {
  stop?.()
  stop = null
  watchedId = ''
  jamMessages.set([])
}

async function watch(jamId: string, generation: number): Promise<void> {
  const [{ collection, limitToLast, onSnapshot, orderBy, query }, db] = await Promise.all([
    import('firebase/firestore'),
    firestoreDb(),
  ])
  if (generation !== currentGeneration) return // left the room while the SDK loaded

  stop = onSnapshot(
    // Scoped to this one room's subcollection, which is the whole reason the
    // rules can prove it — see the messages block in firestore.rules.
    query(collection(db, 'jams', jamId, 'messages'), orderBy('createdAt'), limitToLast(WINDOW)),
    (snap) => {
      if (generation !== currentGeneration) return
      jamMessages.set(snap.docs.map((d) => readMessage(d.id, d.data({ serverTimestamps: 'estimate' }))))
    },
    // Expected the moment the host ends the session: the parent is gone, so
    // the membership get() stops resolving. Not an error worth a toast.
    (error) => logEvent('jamChat:watch-failed', String(error)),
  )
}

/** Says something in the room this device is in. Fire-and-log like every
 * other write in this app — offline it queues. */
export async function sendMessage(raw: string): Promise<void> {
  const user = currentUser.get()
  const jam = currentJam.get()
  const text = raw.trim().slice(0, MAX_TEXT)
  if (!user || !jam || !text) return

  try {
    const [{ addDoc, collection, serverTimestamp }, db] = await Promise.all([
      import('firebase/firestore'),
      firestoreDb(),
    ])
    void addDoc(collection(db, 'jams', jam.id, 'messages'), {
      uid: user.uid,
      // Display-only hints, same as a friend request's fromName/fromPhoto:
      // there is no public profile collection to look a uid up in.
      name: trimName(user.displayName),
      photo: safePhoto(user.photoURL),
      text,
      // The rules require exactly this — the sender does not get to pick the
      // sort key of the thread they are posting into.
      createdAt: serverTimestamp(),
    }).catch((error: unknown) => {
      logEvent('jamChat:send-failed', String(error))
      toast('Could not send that message.')
    })
  } catch (error) {
    logEvent('jamChat:send-failed', String(error))
    toast('Could not send that message.')
  }
}

/** Keeps the thread in step with the room. Driven off currentJam rather than
 * from inside jam.ts, so jam.ts needs no knowledge that chat exists: joining
 * a room starts the listener, leaving or being thrown out of one stops it. */
export function initJamChat(): void {
  if (!firebaseConfigured) return

  currentJam.subscribe(() => {
    // currentJam re-emits on every host playback write, so only an actual
    // change of room may tear the listener down and start it again.
    const id = currentJam.get()?.id ?? ''
    if (id === watchedId) return
    const generation = ++currentGeneration
    stopWatching()
    if (!id) return
    watchedId = id
    void watch(id, generation).catch((e: unknown) => logEvent('jamChat:watch-failed', String(e)))
  })
}
