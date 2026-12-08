import type { JSX } from 'react'
import { currentUser } from '../sync/auth'
import { friends } from '../sync/friends'
import { currentJam, leaveJam } from '../sync/jam'
import { Avatar, AvatarFallback, AvatarGroup, AvatarImage } from '../components/ui/avatar'
import { PillIndicator } from '../components/kibo-ui/pill'
import { useStore } from './store'

/** The jam strip: who you are listening with, and the way out.
 *
 * A third pill in the dock rather than a screen of its own — the same compact,
 * always-there shape as the mini player and the friends ball, which is how
 * this app carries ambient state. Its height is .app's --jam-h, so every
 * screen's bottom padding stays honest while it is up. */
export function JamBar(): JSX.Element | null {
  const jam = useStore(currentJam)
  const user = useStore(currentUser)
  const list = useStore(friends)
  if (!jam || !user) return null

  const hosting = jam.hostUid === user.uid
  const byUid = new Map(list.map((friend) => [friend.uid, friend]))
  // Everyone but me, the host first — they are who the room is following.
  const others = jam.members
    .filter((uid) => uid !== user.uid)
    .sort((a, b) => Number(b === jam.hostUid) - Number(a === jam.hostUid))

  const label = hosting
    ? others.length === 0
      ? 'Jam · just you so far'
      : `Jamming with ${others.length} friend${others.length === 1 ? '' : 's'}`
    : `Jamming with ${byUid.get(jam.hostUid)?.name || 'a friend'}`

  return (
    <div className="jam-bar">
      {/* the same live tell the friend rows and the ball use */}
      <span className="jam-live" aria-hidden="true">
        <PillIndicator variant="success" pulse />
      </span>

      {others.length > 0 ? (
        <AvatarGroup>
          {others.map((uid) => {
            const friend = byUid.get(uid)
            return (
              <Avatar key={uid} size="sm">
                {friend?.photo ? <AvatarImage src={friend.photo} alt="" referrerPolicy="no-referrer" /> : null}
                <AvatarFallback>{(friend?.name || '?').charAt(0).toUpperCase()}</AvatarFallback>
              </Avatar>
            )
          })}
        </AvatarGroup>
      ) : null}

      <span className="jam-label">{label}</span>

      <button type="button" className="chip jam-leave" onClick={() => void leaveJam()}>
        {hosting ? 'End' : 'Leave'}
      </button>
    </div>
  )
}
