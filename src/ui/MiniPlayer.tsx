import type { JSX } from 'react'
import { player } from '../player'
import { currentTrackOf } from '../player/PlayerEngine'
import { useStore } from './store'
import { Artwork } from './Artwork'
import { Icon } from './Icon'
import { hideMiniWhenPaused } from './settings'

function MiniProgress(): JSX.Element {
  const { positionSec, durationSec } = useStore(player.progress)
  const pct = durationSec > 0 ? Math.min(100, (positionSec / durationSec) * 100) : 0
  return <div className="mini-progress" style={{ width: `${pct}%` }} aria-hidden="true" />
}

/** The wait between a tap and audio. A cold YouTube resolve through the
 * extractor can take seconds, and until now the app showed nothing at all for
 * it — player.state.loading has existed since the engine was written and no
 * component had ever read it. The bar replaces the progress fill rather than
 * sitting beside it: a determinate fill frozen at 0 % while a second
 * indicator spins is two things saying different things about the same
 * track. The sr-only status is what carries this to a screen reader, and it
 * is also the reduced-motion fallback's real answer. */
export function LoadWave({ label }: { label: string }): JSX.Element {
  return (
    <>
      <span className="load-wave" aria-hidden="true" />
      <span className="sr-only" role="status">
        {label}
      </span>
    </>
  )
}

export function MiniPlayer({ onOpen }: { onOpen: () => void }): JSX.Element | null {
  const state = useStore(player.state)
  const hideWhenPaused = useStore(hideMiniWhenPaused)
  const track = currentTrackOf(state)
  if (!track) return null
  // Slides away rather than unmounting: an instant disappearance (and the tab
  // bar snapping up to fill the gap) was the actual complaint, not the hiding
  // itself. Staying mounted also means the dock's reserved height never has
  // to change — see App.tsx's hasMini.
  const tucked = hideWhenPaused && !state.playing

  return (
    <div
      className={tucked ? 'mini mini-tucked' : 'mini'}
      aria-busy={state.loading || undefined}
      aria-hidden={tucked || undefined}
      inert={tucked || undefined}
    >
      {state.loading ? <LoadWave label={`Loading ${track.title}`} /> : <MiniProgress />}
      <button type="button" className="mini-open" onClick={onOpen} aria-label={`Now playing: ${track.title}. Open full player`}>
        {/* Metrics.MiniPlayerArtworkSize = 38dp; corner comes from --r-art */}
        <Artwork src={track.artworkUrl} size={38} alt="" seed={track.id} />
        <span className="row-text">
          <span className="row-title">{track.title}</span>
          <span className="row-sub">{track.artist}</span>
        </span>
      </button>
      <button
        type="button"
        className="mini-btn"
        aria-label={state.playing ? 'Pause' : 'Play'}
        onClick={() => player.toggle()}
      >
        {/* Metrics.MiniPlayerPlayIconSize = 22dp / MiniPlayerIconSize = 18dp */}
        <Icon name={state.playing ? 'pause' : 'play'} size={22} />
      </button>
      <button type="button" className="mini-btn" aria-label="Next song" onClick={() => void player.next()}>
        <Icon name="next" size={18} />
      </button>
    </div>
  )
}
