// Colour palettes. "default" is the original look (no attribute); the others are set as data-palette on <html>.
// The light/dark toggle (data-theme) works independently, so every palette has a light and a dark mode.
export const PALETTES = [
  { id: 'default', name: 'Classic', note: 'Blue & cyan', swatch: ['#2563EB', '#06B6D4', '#F7F9FC'] },
  { id: 'ocean', name: 'Ocean', note: 'Deep navy blues', swatch: ['#021024', '#5483B3', '#C1E8FF'] },
  { id: 'slate', name: 'Slate', note: 'Cool steel greys', swatch: ['#06141B', '#4A5C6A', '#CCD0CF'] },
  { id: 'plum', name: 'Plum', note: 'Aubergine & rose', swatch: ['#190019', '#854F6C', '#FBE4D8'] },
  { id: 'blush', name: 'Blush', note: 'Soft teal & pink', swatch: ['#5D6B6B', '#B0D7D8', '#F7CBCA'] },
]

const IDS = PALETTES.map((p) => p.id)

export function getPalette() {
  const v = document.documentElement.getAttribute('data-palette')
  return v && IDS.includes(v) ? v : 'default'
}

/** Keep the browser UI colour (iOS status bar, Android address bar) in step with the page. */
function syncMeta() {
  try {
    const bg = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim()
    const meta = document.querySelector('meta[name="theme-color"]')
    if (meta && bg) meta.setAttribute('content', bg)
  } catch { /* ignore */ }
}

export function setPalette(id) {
  const next = IDS.includes(id) ? id : 'default'
  const root = document.documentElement
  if (next === 'default') root.removeAttribute('data-palette')
  else root.setAttribute('data-palette', next)
  try { localStorage.setItem('palette', next) } catch { /* private mode */ }
  syncMeta()
  window.dispatchEvent(new CustomEvent('palette-change', { detail: { id: next } }))
}

/** Run once before the first render: apply the saved mode and palette to every page, even on a direct load. */
export function initTheme() {
  const root = document.documentElement
  let mode = null
  let palette = null
  try { mode = localStorage.getItem('theme'); palette = localStorage.getItem('palette') } catch { /* ignore */ }
  if (mode !== 'light' && mode !== 'dark') {
    mode = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  }
  root.setAttribute('data-theme', mode)
  if (palette && palette !== 'default' && IDS.includes(palette)) root.setAttribute('data-palette', palette)
  syncMeta()
  new MutationObserver(syncMeta).observe(root, { attributes: true, attributeFilter: ['data-theme', 'data-palette'] })
}
