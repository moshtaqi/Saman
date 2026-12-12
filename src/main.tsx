import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import App from './App'
import { ErrorBoundary } from '@/components/ErrorBoundary'
import { installTauriBridge } from '@/desktop/tauriBridge'
import { OverlayCard } from '@/features/pomodoro/OverlayCard'
import '@/styles/index.css'

// must run before the first paint, so the shell surface exists on mount
installTauriBridge()

const root = createRoot(document.getElementById('root')!)

/**
 * The overlay window loads this same bundle at `#/overlay`, and gets a bare
 * card instead of the app.
 *
 * The branch is the whole safety mechanism. `App` owns the pomodoro engine —
 * the 500ms tick that records sessions and advances phases — along with the
 * reminder and backup loops. Mounting it twice would run all of that twice and
 * record every finished session two or three times over. Rendering the card
 * directly means the second window structurally cannot do any of it.
 */
// The shell flags this window before any page script runs; the hash is kept as
// a fallback for a browser where the flag cannot be injected.
const isOverlayWindow =
  (window as unknown as { __SAMAN_OVERLAY__?: boolean }).__SAMAN_OVERLAY__ === true ||
  window.location.hash.startsWith('#/overlay')

if (isOverlayWindow) {
  // The 320px floor keeps the app shell usable at its narrowest; the card lives
  // in a 288px window, where that floor pushes its left edge — the close button
  // with it — off screen. Marking the document lets the stylesheet stand down.
  document.documentElement.dataset.surface = 'overlay'
  root.render(
    <StrictMode>
      <ErrorBoundary>
        <OverlayCard />
      </ErrorBoundary>
    </StrictMode>,
  )
} else {
  root.render(
    <StrictMode>
      <ErrorBoundary>
        <HashRouter>
          <App />
        </HashRouter>
      </ErrorBoundary>
    </StrictMode>,
  )
}
