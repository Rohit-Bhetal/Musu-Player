import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './ui/App'
import { setupPWA } from './pwa/pwa'
import { restoreDebugConsole } from './debug/eruda'
import { initPlaylists } from './storage/playlists'
import { initHistory } from './storage/history'
import { initAuth } from './sync/auth'
import { initCloudSync } from './sync/cloudSync'
import { initFriends } from './sync/friends'
import { initPresence } from './sync/presence'
import { initJam } from './sync/jam'
import { initJamChat } from './sync/jamChat'
import { initTheme } from './ui/settings'
import './ui/styles.css'

initTheme() // before first paint, so there is no flash of the system theme
setupPWA()
restoreDebugConsole()
initFriends() // reads ?addFriend= off the URL, which App needs before it first renders
initPresence()
initJam()
initJamChat() // after initJam: it watches currentJam, which initJam owns

// Local stores finish loading before cloud sync starts — otherwise a pull
// landing before initPlaylists()/initHistory() finish would have its merge
// overwritten by the plain on-disk load that follows it.
void Promise.all([initPlaylists(), initHistory()]).then(() => {
  void initAuth()
  initCloudSync()
})

const root = document.getElementById('root')
if (!root) throw new Error('#root missing')

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
