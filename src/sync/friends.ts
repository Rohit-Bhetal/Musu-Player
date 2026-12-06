import { logEvent } from '../diagnostics'
import { createStore, type Store } from '../ui/store'
import { toast } from '../ui/toast'
import { currentUser, type AuthUser } from './auth'
import { firebaseConfigured, firestoreDb } from './firebase'

export interface Invite {
  uid: string
  name: string
  photo: string
}

export interface FriendRequest {
  id: string
  from: string
  name: string
  photo: string
}

export interface Friend {
  uid: string
  name: string
  photo: string
}

/** Someone else's uid out of a link they sent us. Firebase uids are short
 * alphanumeric strings; anything else is a mangled or hand-written link and
 * would only ever create a request document nobody can read. */
const UID = /^[A-Za-z0-9]{1,128}$/

/** Display names and photos travel through an invite link and through fields
 * the *other* client wrote, so both arrive as plain untrusted strings. Names
 * are capped (React escapes them, but a 10KB one still wrecks a row) and a
 * photo has to be https before it reaches an <img src>. */
export const trimName = (raw: string | null | undefined): string => (raw ?? '').trim().slice(0, 60)
export const safePhoto = (raw: string | null | undefined): string => (raw && /^https:\/\//i.test(raw) ? raw : '')

/** Reads `?addFriend=<uid>&name=&photo=` off a shared link. Pure so the link
 * format is checkable without a browser. */
export function parseInvite(search: string): Invite | null {
  const params = new URLSearchParams(search)
  const uid = params.get('addFriend')?.trim() ?? ''
  if (!UID.test(uid)) return null
  return { uid, name: trimName(params.get('name')), photo: safePhoto(params.get('photo')) }
}

/** The link you hand a friend. Name and photo ride along purely so their
 * device can show who is asking before anything is written — there is no
 * public profile collection to look a uid up in. */
export function inviteUrl(user: AuthUser, origin = location.origin + location.pathname): string {
  const url = new URL(origin)
  url.searchParams.set('addFriend', user.uid)
  if (user.displayName) url.searchParams.set('name', user.displayName)
  if (user.photoURL) url.searchParams.set('photo', user.photoURL)
  return url.toString()
}

/** The invite this app was opened with, if any — consumed by Settings, which
 * asks before sending anything. Never fires on its own. */
export const pendingInvite: Store<Invite | null> = createStore<Invite | null>(null)
export const incomingRequests: Store<readonly FriendRequest[]> = createStore<readonly FriendRequest[]>([])
export const friends: Store<readonly Friend[]> = createStore<readonly Friend[]>([])

export function dismissInvite(): void {
  pendingInvite.set(null)
}

export async function sendFriendRequest(invite: Invite): Promise<void> {
  const user = currentUser.get()
  if (!user) return
  if (user.uid === invite.uid) {
    toast('That is your own invite link.')
    dismissInvite()
    return
  }
  try {
    const [{ addDoc, collection, serverTimestamp }, db] = await Promise.all([
      import('firebase/firestore'),
      firestoreDb(),
    ])
    // Not awaited. Offline, Firestore's cache durably queues the write and
    // leaves the promise pending until it reaches a server, which would mean
    // tapping Send on a train did nothing visible at all. The request is
    // genuinely on its way either way, so report it like every other write in
    // this app and only surface an error if one actually comes back.
    void addDoc(collection(db, 'friendRequests'), {
      from: user.uid,
      fromName: trimName(user.displayName),
      fromPhoto: safePhoto(user.photoURL),
      to: invite.uid,
      // Kept from the link so that, once they accept, this device can name
      // them without reading anything it is not allowed to read.
      toName: invite.name,
      toPhoto: invite.photo,
      status: 'pending',
      createdAt: serverTimestamp(),
    }).catch((error: unknown) => {
      logEvent('friends:request-failed', String(error))
      toast('Could not send that friend request.')
    })
    toast('Friend request sent.')
    dismissInvite()
  } catch (error) {
    logEvent('friends:request-failed', String(error))
    toast('Could not send that friend request.')
  }
}

export async function respondToRequest(id: string, status: 'accepted' | 'declined'): Promise<void> {
  const user = currentUser.get()
  const request = incomingRequests.get().find((r) => r.id === id)
  if (!user || !request) return
  try {
    const [{ doc, setDoc, serverTimestamp, updateDoc }, db] = await Promise.all([
      import('firebase/firestore'),
      firestoreDb(),
    ])
    // Our own record first, then the status the other side is watching. The
    // other way round, a failure between the two steps would leave them
    // writing their half of a friendship we never stored — and they delete
    // the request afterwards, so there would be nothing left to retry from.
    // Chained but not awaited: queued writes keep their order offline, and
    // the local cache drops the row from the list straight away either way.
    // The document itself stays until the sender's own listener has acted on
    // it — deleting here would mean they only ever learn the answer while
    // both devices happen to be online at the same moment.
    const own =
      status === 'accepted'
        ? setDoc(doc(db, 'users', user.uid, 'friends', request.from), {
            name: request.name,
            photo: request.photo,
            since: serverTimestamp(),
          })
        : Promise.resolve()
    void own
      .then(() => updateDoc(doc(db, 'friendRequests', id), { status }))
      .catch((error: unknown) => {
        logEvent('friends:respond-failed', String(error))
        toast('Could not answer that friend request.')
      })
  } catch (error) {
    logEvent('friends:respond-failed', String(error))
    toast('Could not answer that friend request.')
  }
}

/** Only ever removes *our* side — the rules (rightly) forbid writing into
 * anyone else's subtree, so they keep us until they remove us too.
 * shortcut: one-sided unfriend, revisit if this ever grows Cloud Functions. */
export async function removeFriend(uid: string): Promise<void> {
  const user = currentUser.get()
  if (!user) return
  try {
    const [{ deleteDoc, doc }, db] = await Promise.all([import('firebase/firestore'), firestoreDb()])
    void deleteDoc(doc(db, 'users', user.uid, 'friends', uid)).catch((error: unknown) =>
      logEvent('friends:remove-failed', String(error)),
    )
  } catch (error) {
    logEvent('friends:remove-failed', String(error))
  }
}

// Same guard as cloudSync: an auth change that lands while the SDK import is
// still in flight must not leave the previous account's listeners running.
let currentGeneration = 0
let stops: (() => void)[] = []

function stopListening(): void {
  for (const stop of stops) stop()
  stops = []
  incomingRequests.set([])
  friends.set([])
}

async function listen(uid: string, generation: number): Promise<void> {
  const [{ collection, deleteDoc, doc, onSnapshot, query, serverTimestamp, setDoc, where }, db] = await Promise.all([
    import('firebase/firestore'),
    firestoreDb(),
  ])
  if (generation !== currentGeneration) return // signed out again while the SDK loaded

  const requests = query(
    collection(db, 'friendRequests'),
    where('to', '==', uid),
    where('status', '==', 'pending'),
  )
  stops.push(
    onSnapshot(
      requests,
      (snap) =>
        incomingRequests.set(
          snap.docs.map((d) => ({
            id: d.id,
            from: String(d.get('from') ?? ''),
            name: trimName(d.get('fromName') as string),
            photo: safePhoto(d.get('fromPhoto') as string),
          })),
        ),
      (error) => logEvent('friends:requests-failed', String(error)),
    ),
  )

  // The other half of an acceptance: whoever sent the request writes their own
  // side of the friendship when they next see the answer, because neither
  // device may write into the other's subtree.
  stops.push(
    onSnapshot(
      query(collection(db, 'friendRequests'), where('from', '==', uid)),
      (snap) => {
        for (const d of snap.docs) {
          const status = d.get('status') as string
          const to = String(d.get('to') ?? '')
          // An empty id would throw out of this loop and strand every later
          // document in the snapshot; only our own client writes these, so
          // this is belt-and-braces rather than an expected case.
          if (!to || (status !== 'accepted' && status !== 'declined')) continue
          const write =
            status === 'accepted'
              ? setDoc(doc(db, 'users', uid, 'friends', to), {
                  name: trimName(d.get('toName') as string),
                  photo: safePhoto(d.get('toPhoto') as string),
                  since: serverTimestamp(),
                })
              : Promise.resolve()
          // Only once our own side is stored, so a failure here leaves the
          // request to be retried on the next launch rather than losing it.
          void write
            .then(() => deleteDoc(d.ref))
            .catch((e: unknown) => logEvent('friends:accept-failed', String(e)))
        }
      },
      (error) => logEvent('friends:answers-failed', String(error)),
    ),
  )

  stops.push(
    onSnapshot(
      collection(db, 'users', uid, 'friends'),
      (snap) =>
        friends.set(
          snap.docs
            .map((d) => ({
              uid: d.id,
              name: trimName(d.get('name') as string),
              photo: safePhoto(d.get('photo') as string),
            }))
            .sort((a, b) => a.name.localeCompare(b.name)),
        ),
      (error) => logEvent('friends:list-failed', String(error)),
    ),
  )
}

/** Live friend list and friend requests, plus the invite this launch carries.
 * Call before the first render — App reads `pendingInvite` to decide which
 * tab to open on. Everything else stays dormant until someone signs in. */
export function initFriends(): void {
  if (!firebaseConfigured) return

  const invite = parseInvite(location.search)
  if (invite) {
    pendingInvite.set(invite)
    // Out of the URL so a reload (or a shared screenshot of the address bar)
    // does not re-prompt, and so the uid does not linger in history.
    history.replaceState(null, '', location.pathname)
  }

  currentUser.subscribe(() => {
    const generation = ++currentGeneration
    stopListening()
    const user = currentUser.get()
    if (!user) return
    void listen(user.uid, generation).catch((e: unknown) => logEvent('friends:listen-failed', String(e)))
  })
}
