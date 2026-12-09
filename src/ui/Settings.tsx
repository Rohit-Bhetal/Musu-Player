import type { JSX } from 'react'
import { useEffect, useState } from 'react'
import { downloads, formatBytes, removeAll } from '../storage/downloads'
import { isStandalone, online, swState } from '../pwa/pwa'
import { debugConsoleEnabled, setDebugConsole } from '../debug/eruda'
import { diagEvents } from '../diagnostics'
import { currentUser, signInWithGoogle, signOut } from '../sync/auth'
import { firebaseConfigured } from '../sync/firebase'
import { useStore } from './store'
import { hideMiniWhenPaused, setHideMiniWhenPaused } from './settings'

function Value({ label, value }: { label: string; value: string }): JSX.Element {
  return (
    <div className="card-row">
      <span>{label}</span>
      <span className="value">{value}</span>
    </div>
  )
}

function Storage(): JSX.Element {
  const records = useStore(downloads)
  const [estimate, setEstimate] = useState<StorageEstimate | null>(null)
  const [persisted, setPersisted] = useState<boolean | null>(null)
  const done = records.filter((r) => r.status === 'done')
  // Only the set of *finished* ids, not the whole records array: a download
  // in progress calls downloads.set() on every network chunk, and depending
  // on `records` directly re-asked the OS for a storage estimate on every one
  // of those — once per download tick instead of once per finish.
  const doneKey = done.map((r) => r.trackId).join(',')

  useEffect(() => {
    void navigator.storage?.estimate?.().then(setEstimate).catch(() => undefined)
    void navigator.storage?.persisted?.().then(setPersisted).catch(() => undefined)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doneKey])

  const downloadedBytes = done.reduce((total, r) => total + r.bytesTotal, 0)
  const used = estimate?.usage ?? 0
  const quota = estimate?.quota ?? 0

  return (
    <div className="card">
      <Value label="Downloaded songs" value={String(done.length)} />
      <Value label="Downloaded audio" value={formatBytes(downloadedBytes)} />
      <Value
        label="All app storage"
        value={quota > 0 ? `${formatBytes(used)} of ${formatBytes(quota)}` : formatBytes(used)}
      />
      <Value
        label="Persistent storage"
        // Without this iOS may evict downloads when space runs low.
        value={persisted === null ? 'Unknown' : persisted ? 'Granted' : 'Not granted'}
      />
      {done.length > 0 ? (
        <div className="card-row">
          <span>Delete all downloads</span>
          <button
            type="button"
            className="chip"
            onClick={() => {
              if (confirm('Delete every downloaded song from this device?')) void removeAll()
            }}
          >
            Delete
          </button>
        </div>
      ) : null}
    </div>
  )
}

interface ExtractorHealth {
  status: string
  uptime_s?: number
  bgutil?: string
  cookies?: string
}

/** Anything but "ok" means YouTube tracks fail the bot check while the
 * extractor itself still looks perfectly healthy — the one state worth
 * spelling out rather than leaving as a status word. */
const COOKIE_LABEL: Record<string, string> = {
  ok: 'Loaded',
  unset: 'Not configured — YouTube will not play',
  missing: 'File not found — YouTube will not play',
  unwritable: 'Read-only — will stop working at the next rotation',
}

const formatUptime = (seconds: number): string => {
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  return h > 0 ? `${h}h ${m}m` : `${m}m`
}

/** Polls the Termux-hosted extractor's own /health (see extractor/server.py
 * and extractor/termux/README.md) through our same-origin proxy — the
 * phone's tunnel URL never reaches the browser. */
function ServerHealth(): JSX.Element {
  const [health, setHealth] = useState<ExtractorHealth | null>(null)
  const [checkedAt, setCheckedAt] = useState<number | null>(null)
  const [unreachable, setUnreachable] = useState(false)

  useEffect(() => {
    let cancelled = false
    const check = () => {
      fetch('/api/youtube/health')
        .then((res) => res.json())
        .then((data: ExtractorHealth) => {
          if (cancelled) return
          setUnreachable(data.status !== 'ok')
          setHealth(data)
          setCheckedAt(Date.now())
        })
        .catch(() => {
          if (cancelled) return
          setUnreachable(true)
          setCheckedAt(Date.now())
        })
    }
    check()
    const id = setInterval(check, 30_000)
    return () => {
      cancelled = true
      clearInterval(id)
    }
  }, [])

  return (
    <div className="card">
      <Value label="Extractor" value={health === null ? 'Checking…' : unreachable ? 'Offline' : 'Online'} />
      {health?.uptime_s !== undefined ? <Value label="Uptime" value={formatUptime(health.uptime_s)} /> : null}
      {health?.bgutil ? <Value label="POT server (bgutil)" value={health.bgutil === 'up' ? 'Up' : 'Down'} /> : null}
      {/* absent on an extractor older than this field — not a problem to report */}
      {health?.cookies ? (
        <Value label="YouTube cookies" value={COOKIE_LABEL[health.cookies] ?? health.cookies} />
      ) : null}
      {checkedAt ? <Value label="Last checked" value={new Date(checkedAt).toLocaleTimeString()} /> : null}
    </div>
  )
}

function Account(): JSX.Element | null {
  const user = useStore(currentUser)
  if (!firebaseConfigured) return null

  return (
    <div className="card">
      {user ? (
        <>
          <Value label="Signed in as" value={user.email ?? user.displayName ?? user.uid} />
          <div className="card-row">
            <span>Cloud backup</span>
            <button type="button" className="chip" onClick={() => void signOut()}>
              Sign out
            </button>
          </div>
        </>
      ) : (
        <div className="card-row">
          <span>Back up playlists &amp; history</span>
          <button type="button" className="chip" onClick={() => void signInWithGoogle()}>
            Sign in with Google
          </button>
        </div>
      )}
    </div>
  )
}

export function Settings(): JSX.Element {
  const sw = useStore(swState)
  const isOnline = useStore(online)
  const events = useStore(diagEvents)
  const [debug, setDebug] = useState(debugConsoleEnabled)
  const hideMini = useStore(hideMiniWhenPaused)

  // The wrapper exists only to scope the glass-pane treatment to this screen:
  // ".card" is shared with Playlists and the Friends sheet, which stay as they
  // are. See the ".settings" block in styles.css.
  return (
    <div className="settings">
      <h1>Settings</h1>

      {firebaseConfigured ? (
        <>
          <h2 className="t-label">Account</h2>
          <Account />
        </>
      ) : null}

      <h2 className="t-label">Playback</h2>
      <div className="card">
        <div className="card-row">
          <span id="hide-mini-label">Hide mini player when paused</span>
          <button
            type="button"
            className="chip"
            role="switch"
            aria-checked={hideMini}
            aria-labelledby="hide-mini-label"
            onClick={() => setHideMiniWhenPaused(!hideMini)}
          >
            {hideMini ? 'On' : 'Off'}
          </button>
        </div>
      </div>

      <h2 className="t-label">Storage</h2>
      <Storage />

      <h2 className="t-label">Debugging</h2>
      <div className="card">
        <div className="card-row">
          <span id="debug-label">Debug console</span>
          <button
            type="button"
            className="chip"
            role="switch"
            aria-checked={debug}
            aria-labelledby="debug-label"
            onClick={() => {
              const next = !debug
              setDebug(next)
              void setDebugConsole(next)
            }}
          >
            {debug ? 'On' : 'Off'}
          </button>
        </div>
      </div>

      <h2 className="t-label">Diagnostics</h2>
      <div className="card">
        <Value label="Installed (standalone)" value={isStandalone() ? 'Yes' : 'No — running in Safari'} />
        <Value label="Service worker" value={sw} />
        <Value label="Network" value={isOnline ? 'Online' : 'Offline'} />
      </div>

      <h2 className="t-label">Server health</h2>
      <ServerHealth />

      <h2 className="t-label">Player log</h2>
      {events.length === 0 ? (
        <p className="muted" style={{ fontSize: 13 }}>
          Nothing yet — play something.
        </p>
      ) : (
        <ol className="log">
          {[...events].reverse().map((e) => (
            <li key={`${e.at}-${e.kind}-${e.detail ?? ''}`}>
              <code>{new Date(e.at).toLocaleTimeString()}</code> {e.kind}
              {e.detail ? <span className="muted"> · {e.detail}</span> : null}
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}
