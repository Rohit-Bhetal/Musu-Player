import type { FormEvent, JSX } from 'react'
import { useEffect, useRef, useState } from 'react'
import { currentUser } from '../sync/auth'
import { friends, type Friend } from '../sync/friends'
import { currentJam, leaveJam } from '../sync/jam'
import { jamMessages, MAX_TEXT, sendMessage } from '../sync/jamChat'
import { Avatar, AvatarFallback, AvatarGroup, AvatarImage } from '../components/ui/avatar'
import { PillIndicator } from '../components/kibo-ui/pill'
import { useStore } from './store'
import { Icon } from './Icon'

/** The room's thread.
 *
 * Deliberately not a column of coloured bubbles: under Sleeve the chrome is
 * achromatic, so authorship is carried the way the loaded track is carried in
 * a track list — a rule of ink down the leading edge of your own lines, plus
 * the weight of the name above them. Consecutive lines from one person share
 * a single face and name, which is what keeps eight people in a 380px panel
 * readable.
 *
 * Neither chat component that was installed for this is used, and both are
 * gone: reUI's Message/MessageGroup were four flex divs whose every concrete
 * decision (14px/12px text, a tinted round avatar well, left/right bubble
 * alignment) had to be overridden to meet the type scale and the achromatic
 * rule, and @cristianglezm/live-commentary-widget is an AI-commentary overlay
 * that ships a Tailwind preflight this stylesheet deliberately does not. */
function JamChat({ myUid, byUid }: { myUid: string; byUid: Map<string, Friend> }): JSX.Element {
  const messages = useStore(jamMessages)
  const list = useRef<HTMLDivElement>(null)
  const [draft, setDraft] = useState('')

  // A thread whose newest line is below the fold is not a chat. Instant, not
  // smooth: the panel is short and a scroll animation on every arriving
  // message is motion nobody asked for.
  useEffect(() => {
    const el = list.current
    if (el) el.scrollTop = el.scrollHeight
  }, [messages])

  function submit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault()
    if (!draft.trim()) return
    void sendMessage(draft)
    setDraft('') // the write is not awaited, so the field clears on the tap
  }

  return (
    <>
      {/* tabIndex, because a region that scrolls has to be reachable without
          a pointer; role="log" so arriving lines are announced */}
      <div className="jam-chat" ref={list} role="log" aria-label="Messages" tabIndex={0}>
        {messages.length === 0 ? (
          <p className="empty">
            <Icon name="lyrics" size={22} />
            Nobody has said anything yet.
          </p>
        ) : (
          messages.map((message, index) => {
            const mine = message.uid === myUid
            const friend = byUid.get(message.uid)
            // Our own copy of their name wins over the one their client sent
            // with the message — it is the one already on the friends list.
            const name = mine ? 'You' : friend?.name || message.name || 'Someone'
            const photo = friend?.photo || message.photo
            const run = index > 0 && messages[index - 1].uid === message.uid
            return (
              <div key={message.id} className={`jam-msg${mine ? ' mine' : ''}${run ? ' run' : ''}`}>
                {/* the gutter stays reserved on a continued line, so its text
                    keeps the same column as the line that named the speaker */}
                <span className="jam-msg-face">
                  {run ? null : (
                    <Avatar size="sm">
                      {photo ? <AvatarImage src={photo} alt="" referrerPolicy="no-referrer" /> : null}
                      <AvatarFallback>{name.charAt(0).toUpperCase()}</AvatarFallback>
                    </Avatar>
                  )}
                </span>
                <span className="jam-msg-body">
                  {run ? null : <span className="jam-msg-name">{name}</span>}
                  <span className="jam-msg-text">{message.text}</span>
                </span>
              </div>
            )
          })
        )}
      </div>

      {/* sheet-form, so .sheet-backdrop:has() centers the panel instead of
          docking it to the bottom, where the keyboard would cover it */}
      <form className="sheet-form jam-chat-form" onSubmit={submit}>
        <div className="search-field">
          <input
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="Say something"
            maxLength={MAX_TEXT}
            aria-label="Message"
          />
        </div>
        <button type="submit" className="chip sheet-submit" disabled={!draft.trim()}>
          Send
        </button>
      </form>
    </>
  )
}

/** The jam strip: who you are listening with, what is being said, and the way
 * out.
 *
 * A third pill in the dock rather than a screen of its own — the same compact,
 * always-there shape as the mini player and the friends ball, which is how
 * this app carries ambient state. Its height is .app's --jam-h, so every
 * screen's bottom padding stays honest while it is up. */
export function JamBar(): JSX.Element | null {
  const jam = useStore(currentJam)
  const user = useStore(currentUser)
  const list = useStore(friends)
  const messages = useStore(jamMessages)
  const [open, setOpen] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)
  const sheet = useRef<HTMLDivElement>(null)

  // The newest line this device has been shown. In memory only — a reload
  // re-reads the window as unseen, which for a room that ends with the
  // session is cheaper than a stored read cursor.
  // shortcut: no persisted read state, revisit if jams ever outlive a session.
  const latest = messages[messages.length - 1]?.id ?? ''
  const [seen, setSeen] = useState(latest)

  useEffect(() => {
    if (open) setSeen(latest)
  }, [open, latest])

  // Same shape as FriendsBall's and TrackMenu's sheets — each carries its own
  // copy, because the three differ in what else opening and closing has to
  // do, and a hook with an options bag for that is more moving parts than the
  // ten lines it would save.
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

  // Everything after the line we last showed. An id that has fallen out of
  // the window reads as -1, which counts the whole window as unseen.
  const unread = open ? 0 : messages.length - 1 - messages.findIndex((message) => message.id === seen)

  return (
    <>
      <div className="jam-bar">
        <button
          ref={trigger}
          type="button"
          className="jam-open"
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-label={
            unread > 0 ? `Jam chat — ${unread} new message${unread === 1 ? '' : 's'}. ${label}` : `Jam chat. ${label}`
          }
          onClick={() => (open ? close() : setOpen(true))}
        >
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

          {/* the ink block again: a count stamped on the strip, never a dot */}
          {unread > 0 ? (
            <span className="jam-unread" aria-hidden="true">
              {unread > 9 ? '9+' : unread}
            </span>
          ) : null}
        </button>

        <button type="button" className="chip jam-leave" onClick={() => void leaveJam()}>
          {hosting ? 'End' : 'Leave'}
        </button>
      </div>

      {open ? (
        <div className="sheet-backdrop" onClick={close}>
          <div
            ref={sheet}
            tabIndex={-1}
            className="sheet jam-sheet"
            role="dialog"
            aria-modal="true"
            aria-label="Jam chat"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="sheet-head">
              <span className="sheet-title">Jam chat</span>
              <span className="sheet-sub">{label}</span>
            </div>

            <JamChat myUid={user.uid} byUid={byUid} />

            <button type="button" className="sheet-cancel" onClick={close}>
              Close
            </button>
          </div>
        </div>
      ) : null}
    </>
  )
}
