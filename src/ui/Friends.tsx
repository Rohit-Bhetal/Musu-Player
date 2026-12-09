import type { JSX } from 'react'
import { useEffect, useState } from 'react'
import type { Track } from '../source/MusicSource'
import { source } from '../source'
import { currentUser, signInWithGoogle } from '../sync/auth'
import { firebaseConfigured } from '../sync/firebase'
import {
  dismissInvite,
  friends,
  incomingRequests,
  inviteUrl,
  pendingInvite,
  removeFriend,
  respondToRequest,
  sendFriendRequest,
  type Friend,
} from '../sync/friends'
import { elapsedSec, friendsListening, type Listening } from '../sync/presence'
import { currentJam, inviteToJam, startJam, type Jam } from '../sync/jam'
import { Artwork } from './Artwork'
import { Avatar as AvatarRoot, AvatarFallback, AvatarImage } from '../components/ui/avatar'
import { PillIndicator } from '../components/kibo-ui/pill'
import { share } from './share'
import { setShareListening, shareListening } from './settings'
import { useStore } from './store'
import { toast } from './toast'
import { Icon } from './Icon'

export function Avatar({ name, photo }: { name: string; photo: string }): JSX.Element {
  return (
    <AvatarRoot className="friend-avatar">
      {photo ? <AvatarImage src={photo} alt="" referrerPolicy="no-referrer" /> : null}
      <AvatarFallback>{(name || '?').charAt(0).toUpperCase()}</AvatarFallback>
    </AvatarRoot>
  )
}

const clock = (sec: number): string => {
  const whole = Math.max(0, Math.floor(sec))
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`
}

/** Album art, the track, and a bar that keeps moving — the profile card from
 * the Discord pattern. Expanded under the row rather than floating over it:
 * a popover anchored to a row inside a sheet has nowhere to go on a phone. */
function Profile({
  now,
  onPlay,
}: {
  now: Listening
  onPlay: (queue: Track[], index: number) => void
}): JSX.Element {
  const [tick, setTick] = useState(() => Date.now())

  // Only while a card is open, and only once a second — the bar is
  // interpolated locally; nothing is being fetched here.
  useEffect(() => {
    if (!now.playing) return
    const id = window.setInterval(() => setTick(Date.now()), 1000)
    return () => window.clearInterval(id)
  }, [now.playing])

  const elapsed = elapsedSec(now, tick)
  const pct = now.durationSec > 0 ? Math.min(100, (elapsed / now.durationSec) * 100) : 0

  return (
    <div className="friend-profile">
      <Artwork src={now.artworkUrl} size={56} alt="" seed={now.uid} />

      <div className="friend-profile-main">
        <span className="friend-profile-track">{now.title}</span>
        <span className="friend-profile-artist">{now.artist}</span>

        {now.durationSec > 0 ? (
          <>
            <span
              className="friend-progress"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={Math.round(now.durationSec)}
              aria-valuenow={Math.round(elapsed)}
              aria-label={`${now.title} progress`}
            >
              <span className="friend-progress-fill" style={{ width: `${pct}%` }} />
            </span>
            <span className="friend-profile-time">
              {clock(elapsed)} / {clock(now.durationSec)}
            </span>
          </>
        ) : null}
      </div>

      {now.trackId ? (
        <button
          type="button"
          className="chip on friend-profile-play"
          onClick={() => {
            void source
              .getTrack(now.trackId)
              .then((track) => onPlay([track], 0))
              .catch(() => toast('Could not load that song.'))
          }}
        >
          Play
        </button>
      ) : null}
    </div>
  )
}

/** The jam offer for one friend, or null when there is nothing to offer: you
 * are following somebody else's room and cannot host a second one, or they are
 * already in yours. Inviting *is* the invitation — friends already have
 * standing trust, so there is no accept step the way a friend request has one.
 *
 * Exported for Library's JamHero, which needs the identical rule for the one
 * friend it surfaces on Home. Two copies of this would drift the first time
 * MAX_MEMBERS or the host check moved. */
export function jamOffer(jam: Jam | null, myUid: string, uid: string): { label: string; run: () => void } | null {
  if (!jam) return { label: 'Start a jam', run: () => void startJam([uid]) }
  if (jam.hostUid !== myUid || jam.members.includes(uid)) return null
  return { label: 'Add to jam', run: () => void inviteToJam(uid) }
}

/** One person: name, what they are playing underneath it, and the profile
 * card on tap. Deliberately the only list — a separate "listening now" feed
 * would be the same people twice. */
function FriendRow({
  friend,
  now,
  offer,
  open,
  onToggle,
  onPlay,
}: {
  friend: Friend
  now: Listening | undefined
  offer: { label: string; run: () => void } | null
  open: boolean
  onToggle: () => void
  onPlay: (queue: Track[], index: number) => void
}): JSX.Element {
  const status = now ? `${now.title} — ${now.artist}` : 'Not listening'

  return (
    <div className={open ? 'friend-entry open' : 'friend-entry'}>
      <button type="button" className="card-row friend-row" aria-expanded={open} onClick={onToggle}>
        <Avatar name={friend.name} photo={friend.photo} />
        <span className="friend-lines">
          <span className="friend-name-line">{friend.name || 'Someone'}</span>
          <span className="friend-status">
            {now?.playing ? <PillIndicator variant="success" pulse /> : null}
            {status}
          </span>
        </span>
      </button>

      {open ? (
        <>
          {now ? <Profile now={now} onPlay={onPlay} /> : null}
          <div className="card-row friend-entry-actions">
            {offer ? (
              <button type="button" className="chip on" onClick={offer.run}>
                {offer.label}
              </button>
            ) : null}
            <button
              type="button"
              className="chip"
              onClick={() => {
                if (confirm(`Remove ${friend.name || 'this friend'}? They will still have you.`)) {
                  void removeFriend(friend.uid)
                }
              }}
            >
              Remove friend
            </button>
          </div>
        </>
      ) : null}
    </div>
  )
}

function Invite(): JSX.Element | null {
  const invite = useStore(pendingInvite)
  const user = useStore(currentUser)
  if (!invite) return null

  return (
    <section>
      <h2 className="t-label">Friend invite</h2>
      <div className="card">
        <div className="card-row">
          <span className="friend-name">
            <Avatar name={invite.name} photo={invite.photo} />
            {invite.name || 'Someone'}
          </span>
          <span className="value">wants to be friends</span>
        </div>
        <div className="card-row">
          {user ? (
            <>
              <span>Send a friend request?</span>
              <span className="friend-actions">
                <button type="button" className="chip on" onClick={() => void sendFriendRequest(invite)}>
                  Send
                </button>
                <button type="button" className="chip" onClick={dismissInvite}>
                  Not now
                </button>
              </span>
            </>
          ) : (
            <>
              <span>Sign in to answer this</span>
              <button type="button" className="chip on" onClick={() => void signInWithGoogle()}>
                Sign in
              </button>
            </>
          )}
        </div>
      </div>
    </section>
  )
}

export function Friends({
  onPlay,
  onClose,
}: {
  onPlay: (queue: Track[], index: number) => void
  onClose: () => void
}): JSX.Element {
  const user = useStore(currentUser)
  const requests = useStore(incomingRequests)
  const list = useStore(friends)
  const listening = useStore(friendsListening)
  const sharing = useStore(shareListening)
  const jam = useStore(currentJam)
  const [openUid, setOpenUid] = useState<string | null>(null)

  if (!firebaseConfigured) {
    return <p className="empty is-error">
        <Icon name="friends" size={22} />
        Cloud backup is not configured for this build, so friends are unavailable.
      </p>
  }

  if (!user) {
    return (
      <>
        <Invite />
        <p className="empty">
          <Icon name="friends" size={22} />
          Sign in to add friends and see what they are playing.
          <br />
          <button type="button" className="chip on" style={{ marginTop: 14 }} onClick={() => void signInWithGoogle()}>
            Sign in with Google
          </button>
        </p>
      </>
    )
  }

  const nowByUid = new Map(listening.map((row) => [row.uid, row]))
  // Whoever is playing something floats up; the rest stay alphabetical, so the
  // list does not reshuffle itself every time somebody changes song.
  const ordered = [...list].sort((a, b) => {
    const live = Number(nowByUid.has(b.uid)) - Number(nowByUid.has(a.uid))
    return live !== 0 ? live : a.name.localeCompare(b.name)
  })

  return (
    <>
      <Invite />

      {requests.length > 0 ? (
        <section>
          <h2 className="t-label">Requests</h2>
          <div className="card">
            {requests.map((request) => (
              <div key={request.id} className="card-row">
                <span className="friend-name">
                  <Avatar name={request.name} photo={request.photo} />
                  {request.name || 'Someone'}
                </span>
                <span className="friend-actions">
                  <button
                    type="button"
                    className="chip on"
                    onClick={() => void respondToRequest(request.id, 'accepted')}
                  >
                    Accept
                  </button>
                  <button type="button" className="chip" onClick={() => void respondToRequest(request.id, 'declined')}>
                    Decline
                  </button>
                </span>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      <h2 className="t-label">{list.length === 0 ? 'No friends yet' : `Friends · ${list.length}`}</h2>
      <div className="card">
        {ordered.map((friend) => (
          <FriendRow
            key={friend.uid}
            friend={friend}
            now={nowByUid.get(friend.uid)}
            offer={jamOffer(jam, user.uid, friend.uid)}
            open={openUid === friend.uid}
            onToggle={() => setOpenUid((id) => (id === friend.uid ? null : friend.uid))}
            onPlay={(queue, index) => {
              onPlay(queue, index)
              onClose() // the panel has done its job — get out of the way of the music
            }}
          />
        ))}
        <div className="card-row">
          <span>Add a friend</span>
          <button
            type="button"
            className="chip"
            onClick={() => {
              const url = inviteUrl(user)
              void share({ title: 'Add me on Musu Player', url }, url, 'Could not share your invite link')
            }}
          >
            Share invite link
          </button>
        </div>
      </div>

      <h2 className="t-label">Privacy</h2>
      <div className="card">
        <div className="card-row">
          <span id="share-listening-label">
            Share what I&apos;m playing
            <span className="muted listening-hint">Friends see your current song. Off hides you at once.</span>
          </span>
          <button
            type="button"
            className="chip"
            role="switch"
            aria-checked={sharing}
            aria-labelledby="share-listening-label"
            onClick={() => setShareListening(!sharing)}
          >
            {sharing ? 'On' : 'Off'}
          </button>
        </div>
      </div>
    </>
  )
}
