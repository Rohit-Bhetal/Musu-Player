import type { JSX } from 'react'
import type { Track } from '../source/MusicSource'
import { source } from '../source'
import { friendsListening } from '../sync/presence'
import { useStore } from './store'
import { toast } from './toast'

/** What friends are playing right now — only those who turned sharing on, and
 * only while they still have us in their own friends list (the presence rule
 * in firestore.rules is what enforces that half). Hidden entirely when there
 * is nothing to show, so Home stays unchanged for anyone not using this. */
export function FriendsListening({ onPlay }: { onPlay: (queue: Track[], index: number) => void }): JSX.Element | null {
  const rows = useStore(friendsListening)
  if (rows.length === 0) return null

  return (
    <section>
      <h2>Friends are listening</h2>
      <div className="card">
        {rows.map((row) => {
          // No trackId means their client sent an id we would not hand to the
          // source — still worth showing, just not tappable.
          const playable = row.trackId !== ''
          const label = `${row.name || 'A friend'} — ${row.title} by ${row.artist}`
          return (
            <button
              key={row.uid}
              type="button"
              className="card-row"
              disabled={!playable}
              aria-label={playable ? `Play ${row.title} by ${row.artist}` : label}
              onClick={() => {
                void source
                  .getTrack(row.trackId)
                  .then((track) => onPlay([track], 0))
                  .catch(() => toast('Could not load that song.'))
              }}
            >
              <span className="friend-name">
                <span className="account-avatar friend-avatar">
                  {row.photo ? (
                    <img src={row.photo} alt="" referrerPolicy="no-referrer" />
                  ) : (
                    <span>{(row.name || '?').charAt(0).toUpperCase()}</span>
                  )}
                </span>
                <span className="listening-what">
                  <span className="listening-track">{row.title}</span>
                  <span className="listening-who">
                    {row.name || 'A friend'}
                    {row.playing ? '' : ' · paused'}
                  </span>
                </span>
              </span>
            </button>
          )
        })}
      </div>
    </section>
  )
}
