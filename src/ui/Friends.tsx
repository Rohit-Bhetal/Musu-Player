import type { JSX } from 'react'
import type { Track } from '../source/MusicSource'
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
} from '../sync/friends'
import { FriendsListening } from './FriendsListening'
import { share } from './share'
import { setShareListening, shareListening } from './settings'
import { useStore } from './store'

/** Their Google photo if they have one, their initial if not — same mark the
 * topbar uses for your own account. */
function Avatar({ name, photo }: { name: string; photo: string }): JSX.Element {
  return (
    <span className="account-avatar friend-avatar">
      {photo ? (
        <img src={photo} alt="" referrerPolicy="no-referrer" />
      ) : (
        <span>{(name || '?').charAt(0).toUpperCase()}</span>
      )}
    </span>
  )
}

function Row({ name, photo, children }: { name: string; photo: string; children?: JSX.Element }): JSX.Element {
  return (
    <div className="card-row">
      <span className="friend-name">
        <Avatar name={name} photo={photo} />
        {name || 'Someone'}
      </span>
      {children}
    </div>
  )
}

/** The confirm step for a `?addFriend=` link. Nothing is written until this is
 * tapped — opening someone's link must never quietly announce you to them. */
function Invite(): JSX.Element | null {
  const invite = useStore(pendingInvite)
  const user = useStore(currentUser)
  if (!invite) return null

  return (
    <section>
      <h2>Friend invite</h2>
      <div className="card">
        <Row name={invite.name} photo={invite.photo}>
          <span className="value">wants to be friends</span>
        </Row>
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
              <button type="button" className="chip" onClick={() => void signInWithGoogle()}>
                Sign in
              </button>
            </>
          )}
        </div>
      </div>
    </section>
  )
}

/** The friends panel: whatever is live, who is waiting, who you have, and the
 * one privacy switch. Rendered inside FriendsBall's sheet — the sheet head
 * carries the title, so there is deliberately no <h1> here. */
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
  const sharing = useStore(shareListening)

  if (!firebaseConfigured) {
    return <p className="empty">Cloud backup is not configured for this build, so friends are unavailable.</p>
  }

  if (!user) {
    return (
      <>
        <Invite />
        <p className="empty">
          Sign in to add friends and see what they are playing.
          <br />
          <button type="button" className="chip" style={{ marginTop: 14 }} onClick={() => void signInWithGoogle()}>
            Sign in with Google
          </button>
        </p>
      </>
    )
  }

  return (
    <>
      <Invite />

      <FriendsListening
        onPlay={(queue, index) => {
          onPlay(queue, index)
          onClose() // the panel has done its job — get out of the way of the music
        }}
      />

      {requests.length > 0 ? (
        <section>
          <h2>Requests</h2>
          <div className="card">
            {requests.map((request) => (
              <Row key={request.id} name={request.name} photo={request.photo}>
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
              </Row>
            ))}
          </div>
        </section>
      ) : null}

      <h2>{list.length === 0 ? 'No friends yet' : `Your friends · ${list.length}`}</h2>
      <div className="card">
        {list.map((friend) => (
          <Row key={friend.uid} name={friend.name} photo={friend.photo}>
            <button
              type="button"
              className="chip"
              aria-label={`Remove ${friend.name || 'this friend'}`}
              onClick={() => {
                if (confirm(`Remove ${friend.name || 'this friend'}? They will still have you.`)) {
                  void removeFriend(friend.uid)
                }
              }}
            >
              Remove
            </button>
          </Row>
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

      <h2>Privacy</h2>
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
