import type { JSX } from 'react'
import type { Track } from '../source/MusicSource'
import { source } from '../source'
import { friendsListening } from '../sync/presence'
import { Artwork } from './Artwork'
import { useStore } from './store'
import { toast } from './toast'

/** What friends are playing right now — only those who turned sharing on, and
 * only while they still have us in their own friends list (the presence rule
 * in firestore.rules enforces that half). Renders nothing at all when there is
 * nobody to show, so the screen stays quiet rather than showing an empty box. */
export function FriendsListening({ onPlay }: { onPlay: (queue: Track[], index: number) => void }): JSX.Element | null {
  const rows = useStore(friendsListening)
  if (rows.length === 0) return null

  return (
    <section>
      <h2>Listening now</h2>
      <div className="card">
        {rows.map((row) => {
          // No trackId means their client sent an id we would not hand to the
          // source — still worth showing, just not tappable.
          const playable = row.trackId !== ''
          const who = row.name || 'A friend'
          return (
            <button
              key={row.uid}
              type="button"
              className="card-row listening-row"
              disabled={!playable}
              aria-label={playable ? `Play ${row.title} by ${row.artist}` : `${who} is playing ${row.title}`}
              onClick={() => {
                void source
                  .getTrack(row.trackId)
                  .then((track) => onPlay([track], 0))
                  .catch(() => toast('Could not load that song.'))
              }}
            >
              <span className="listening-art">
                <Artwork src={row.artworkUrl} size={52} alt="" radius={10} seed={row.uid} />
                <span className="account-avatar listening-badge">
                  {row.photo ? (
                    <img src={row.photo} alt="" referrerPolicy="no-referrer" />
                  ) : (
                    <span>{who.charAt(0).toUpperCase()}</span>
                  )}
                </span>
              </span>

              <span className="listening-what">
                <span className="listening-track">{row.title}</span>
                <span className="listening-who">
                  {/* the live tell: a dot only while they are actually playing */}
                  {row.playing ? <span className="pulse-dot" aria-hidden="true" /> : null}
                  {who}
                  {row.artist ? ` · ${row.artist}` : ''}
                  {row.playing ? '' : ' · paused'}
                </span>
              </span>
            </button>
          )
        })}
      </div>
    </section>
  )
}
