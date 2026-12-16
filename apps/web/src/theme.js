// Light / dark theme. Dark is the default design; a visitor's system setting picks light when it asks for it,
// and an explicit toggle is remembered in localStorage. Without a saved choice the site follows the system live.
import { useSyncExternalStore } from 'react'

const KEY = 'theme'
const EVENT = 'theme-sync'

function saved() {
  try {
    const v = localStorage.getItem(KEY)
    return v === 'light' || v === 'dark' ? v : null
  } catch { return null }
}

function lightQuery() {
  return window.matchMedia ? window.matchMedia('(prefers-color-scheme: light)') : null
}

function systemTheme() {
  const q = lightQuery()
  return q && q.matches ? 'light' : 'dark'
}

export function getTheme() {
  return document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark'
}

/** Keep the browser UI colour (iOS status bar, Android address bar) in step with the page. */
function syncMeta() {
  try {
    const bg = getComputedStyle(document.documentElement).getPropertyValue('--color-bg').trim()
    const meta = document.querySelector('meta[name="theme-color"]')
    if (meta && bg) meta.setAttribute('content', bg)
  } catch { /* ignore */ }
}

function apply(mode) {
  document.documentElement.setAttribute('data-theme', mode)
  syncMeta()
  window.dispatchEvent(new Event(EVENT))
}

/** Explicit choice from a toggle: apply it and remember it. */
export function setTheme(mode) {
  const next = mode === 'light' ? 'light' : 'dark'
  try { localStorage.setItem(KEY, next) } catch { /* private mode */ }
  apply(next)
}

export function toggleTheme() {
  setTheme(getTheme() === 'dark' ? 'light' : 'dark')
}

function subscribe(cb) {
  window.addEventListener(EVENT, cb)
  return () => window.removeEventListener(EVENT, cb)
}

/** Current theme for components; re-renders when any toggle (or the system, with no saved choice) changes it. */
export function useTheme() {
  return useSyncExternalStore(subscribe, getTheme, () => 'dark')
}

/** Run once before the first render (index.html has already set the attribute to avoid a flash). */
export function initTheme() {
  try { localStorage.removeItem('palette') } catch { /* the old palette picker is gone */ }
  document.documentElement.removeAttribute('data-palette')
  apply(saved() || systemTheme())
  const q = lightQuery()
  if (q && q.addEventListener) {
    q.addEventListener('change', () => { if (!saved()) apply(systemTheme()) })
  }
}
