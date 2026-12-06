import type { JSX } from 'react'
import { currentUser, signInWithGoogle } from '../sync/auth'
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
import { share } from './share'
import { setShareListening, shareListening } from './settings'
import { useStore } from './store'

/** Their Google photo if they have one, their initial if not — same 22px
 * mark the topbar already uses for your own account. */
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

/** The confirm step for a `?addFriend=` link. Nothing is written until this
 * is tapped — opening someone's link must never quietly announce you to them. */
function Invite(): JSX.Element | null {
  const invite = useStore(pendingInvite)
  const user = useStore(currentUser)
  if (!invite) return null

  return (
    <div className="card">
      <Row name={invite.name} photo={invite.photo}>
        <span className="value">wants to be friends</span>
      </Row>
      <div className="card-row">
        {user ? (
          <>
            <span>Send a friend request?</span>
            <span className="friend-actions">
              <button type="button" className="chip" onClick={() => void sendFriendRequest(invite)}>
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
              Sign in with Google
            </button>
          </>
        )}
      </div>
    </div>
  )
}

export function Friends(): JSX.Element {
  const user = useStore(currentUser)
  const requests = useStore(incomingRequests)
  const list = useStore(friends)
  const sharing = useStore(shareListening)

  if (!user) {
    return (
      <>
        <Invite />
        <div className="card">
          <div className="card-row">
            <span>Add friends</span>
            <span className="value">Sign in above first</span>
          </div>
        </div>
      </>
    )
  }

  return (
    <>
      <Invite />

      {requests.length > 0 ? (
        <div className="card">
          {requests.map((request) => (
            <Row key={request.id} name={request.name} photo={request.photo}>
              <span className="friend-actions">
                <button type="button" className="chip" onClick={() => void respondToRequest(request.id, 'accepted')}>
                  Accept
                </button>
                <button type="button" className="chip" onClick={() => void respondToRequest(request.id, 'declined')}>
                  Decline
                </button>
              </span>
            </Row>
          ))}
        </div>
      ) : null}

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
          <span id="share-listening-label">Share what I&apos;m playing</span>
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
        <div className="card-row">
          <span>{list.length === 0 ? 'No friends yet' : 'Add a friend'}</span>
          <button
            type="button"
            className="chip"
            onClick={() => {
              const url = inviteUrl(user)
              void share(
                { title: 'Add me on Musu Player', url },
                url,
                'Could not share your invite link',
              )
            }}
          >
            Share invite link
          </button>
        </div>
      </div>
    </>
  )
}
