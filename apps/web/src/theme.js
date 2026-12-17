// Light / dark theme and colour palette. Dark is the default design; a visitor's system setting picks light when it asks for it,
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

// Colour themes. Indigo is the default (no attribute); the others set data-palette on <html> and are remembered.
// Values live in styles/tokens.css; swatch = [dark background, dark accent, light background] for the picker.
export const DEFAULT_PALETTE = 'indigo'
export const PALETTES = [
  { id: 'indigo', name: 'Indigo', note: 'Indigo & amber', swatch: ['#0E121A', '#8C9BFF', '#F7F8FA'] },
  { id: 'slate', name: 'Slate', note: 'Cool steel greys', swatch: ['#06141B', '#5C8BA7', '#F1F4F5'] },
  { id: 'classic', name: 'Classic', note: 'Blue & cyan', swatch: ['#0B1220', '#5B8DEF', '#F7F9FC'] },
  { id: 'ocean', name: 'Ocean', note: 'Deep navy blues', swatch: ['#021024', '#628EBC', '#F2F8FE'] },
  { id: 'plum', name: 'Plum', note: 'Aubergine & rose', swatch: ['#190019', '#BA659A', '#FDF4EF'] },
  { id: 'blush', name: 'Blush', note: 'Soft teal & pink', swatch: ['#162020', '#52A0A5', '#F1F7F7'] },
]
const PALETTE_IDS = PALETTES.map((p) => p.id)
const PALETTE_KEY = 'palette'
const PALETTE_EVENT = 'palette-change'

function savedPalette() {
  try {
    const v = localStorage.getItem(PALETTE_KEY)
    return PALETTE_IDS.includes(v) ? v : null
  } catch { return null }
}

export function getPalette() {
  const v = document.documentElement.getAttribute('data-palette')
  return PALETTE_IDS.includes(v) ? v : DEFAULT_PALETTE
}

function applyPalette(id) {
  const root = document.documentElement
  if (id === DEFAULT_PALETTE) root.removeAttribute('data-palette')
  else root.setAttribute('data-palette', id)
  syncMeta()
  window.dispatchEvent(new Event(PALETTE_EVENT))
}

/** Explicit choice from the picker: apply it and remember it. */
export function setPalette(id) {
  const next = PALETTE_IDS.includes(id) ? id : DEFAULT_PALETTE
  try { localStorage.setItem(PALETTE_KEY, next) } catch { /* private mode */ }
  applyPalette(next)
}

function subscribePalette(cb) {
  window.addEventListener(PALETTE_EVENT, cb)
  return () => window.removeEventListener(PALETTE_EVENT, cb)
}

/** Current palette for components; re-renders when any picker changes it. */
export function usePalette() {
  return useSyncExternalStore(subscribePalette, getPalette, () => DEFAULT_PALETTE)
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
  applyPalette(savedPalette() || DEFAULT_PALETTE)
  apply(saved() || systemTheme())
  const q = lightQuery()
  if (q && q.addEventListener) {
    q.addEventListener('change', () => { if (!saved()) apply(systemTheme()) })
  }
}
