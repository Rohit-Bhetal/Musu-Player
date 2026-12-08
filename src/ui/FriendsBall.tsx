import type { JSX } from 'react'
import { useEffect, useRef, useState } from 'react'
import type { Track } from '../source/MusicSource'
import { currentUser } from '../sync/auth'
import { firebaseConfigured } from '../sync/firebase'
import { incomingRequests, pendingInvite } from '../sync/friends'
import { friendsListening } from '../sync/presence'
import { Avatar, AvatarFallback, AvatarImage } from '../components/ui/avatar'
import { PillIndicator } from '../components/kibo-ui/pill'
import { Friends } from './Friends'
import { Icon } from './Icon'
import { useStore } from './store'

/** The floating friends button, and the panel it opens.
 *
 * A dock tab would have made seven of them — at 360px that leaves ~37px of
 * label each and the longest two start ellipsing. This keeps the dock at six
 * and gives friends their own always-reachable affordance instead. */
export function FriendsBall({ onPlay }: { onPlay: (queue: Track[], index: number) => void }): JSX.Element | null {
  const invite = useStore(pendingInvite)
  const requests = useStore(incomingRequests)
  const listening = useStore(friendsListening)
  const user = useStore(currentUser)
  // Opened from someone's `?addFriend=` link: show the confirm straight away
  // rather than making them find the ball.
  const [open, setOpen] = useState(() => pendingInvite.get() !== null)
  const trigger = useRef<HTMLButtonElement>(null)
  const sheet = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (invite) setOpen(true)
  }, [invite])

  // Same shape as TrackMenu's sheet: focus moves in on open, Escape closes.
  useEffect(() => {
    if (!open) return
    sheet.current?.focus()
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open])

  const close = (): void => {
    setOpen(false)
    trigger.current?.focus() // never strand the keyboard at the top of the page
  }

  if (!firebaseConfigured) return null

  // Friends is a signed-in feature, so there is no ball at all when signed
  // out — the way in is the topbar's Sign in. The one exception is arriving
  // on someone's `?addFriend=` link: hiding it there would dead-end the link
  // with no way to accept it.
  if (!user && !invite) return null

  // The face of whoever is playing something, so the ball itself says there is
  // something to look at — falling back to the plain glyph when nobody is.
  const front = listening[0]
  const badge = requests.length

  return (
    <>
      <button
        ref={trigger}
        type="button"
        className={open ? 'friend-ball open' : 'friend-ball'}
        aria-haspopup="dialog"
        aria-label={
          badge > 0
            ? `Friends — ${badge} pending request${badge === 1 ? '' : 's'}`
            : front
              ? `Friends — ${front.name || 'a friend'} is listening`
              : 'Friends'
        }
        aria-expanded={open}
        onClick={() => (open ? close() : setOpen(true))}
      >
        <Avatar className="size-full">
          {front?.photo ? <AvatarImage src={front.photo} alt="" referrerPolicy="no-referrer" /> : null}
          <AvatarFallback className="bg-transparent">
            <Icon name="friends" size={24} />
          </AvatarFallback>
        </Avatar>
        {/* a live tell on the ball itself, same indicator the rows use */}
        {user && front?.playing ? (
          <span className="friend-ball-live" aria-hidden="true">
            <PillIndicator variant="success" pulse />
          </span>
        ) : null}
        {badge > 0 ? <span className="friend-ball-badge">{badge > 9 ? '9+' : badge}</span> : null}
      </button>

      {open ? (
        <div className="sheet-backdrop" onClick={close}>
          <div
            ref={sheet}
            tabIndex={-1}
            className="sheet friend-sheet"
            role="dialog"
            aria-modal="true"
            aria-label="Friends"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="sheet-head">
              <span className="sheet-title">Friends</span>
            </div>

            <div className="friend-sheet-body">
              <Friends onPlay={onPlay} onClose={close} />
            </div>

            <button type="button" className="sheet-cancel" onClick={close}>
              Close
            </button>
          </div>
        </div>
      ) : null}
    </>
  )
}
