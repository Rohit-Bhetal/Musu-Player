import type { CSSProperties, JSX } from 'react'
import { Icon } from './Icon'

// A hashed, stable tone for the no-art placeholder, so a catalogue of
// tracks/playlists with no cover art reads as distinct identities instead of
// a wall of identical grey boxes. >>> 0 keeps the hash unsigned so `% 360`
// never goes negative.
function hashHue(seed: string): number {
  let h = 0
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0
  return h % 360
}

/** Exported so anything with its own placeholder box — Playlists' row icon,
 * for one — can use the same hashed identity colour instead of a flat grey.
 *
 * Flat, and deliberately low-chroma (0.055, a tint rather than a hue). It was
 * a 135deg two-stop gradient at 65% saturation, which put a wall of saturated
 * gradient squares next to real cover art — the loudest thing on a screen
 * being the tracks that have no artwork. A missing sleeve should read as a
 * blank sleeve, not as the brightest record in the crate. L 0.45 keeps the
 * knocked-out glyph above 3:1 at every hue. */
export function placeholderTint(seed: string): string {
  return `oklch(0.45 0.055 ${hashHue(seed)})`
}

/** `size` is any CSS length; the box is always square. */
export function Artwork({
  src,
  size,
  alt = '',
  radius,
  seed,
}: {
  src?: string | null
  size: number | string
  alt?: string
  radius?: number
  /** Hashed into the no-art placeholder's gradient — pass a stable id
   * (track/playlist id), not the title, so the colour never changes between
   * renders. Omit to keep the plain muted-icon box. */
  seed?: string
}): JSX.Element {
  const style: CSSProperties = {
    width: size,
    aspectRatio: '1 / 1',
    // --r-art, not a size-proportional curve: artwork is a sleeve and a
    // sleeve has square corners at every size. See styles.css's shape block.
    borderRadius: radius ?? 'var(--r-art)',
  }
  if (!src) {
    return (
      <div
        className="art"
        style={{
          ...style,
          display: 'grid',
          placeItems: 'center',
          color: seed ? 'oklch(1 0 0 / 0.92)' : 'var(--muted)',
          background: seed ? placeholderTint(seed) : undefined,
        }}
      >
        <Icon name="music" size={typeof size === 'number' ? Math.min(28, size * 0.4) : 48} />
      </div>
    )
  }
  return <img className="art" style={style} src={src} alt={alt} loading="lazy" decoding="async" />
}
