// Two ways to read the site: "classic" (normal scrolling pages) and "focus" (one screen at a time, no page scrolling).
// The choice lives on <html data-view="focus"> and in localStorage, exactly like the colour theme.

export function getView() {
  return document.documentElement.getAttribute('data-view') === 'focus' ? 'focus' : 'classic'
}

export function setView(next) {
  const root = document.documentElement
  if (next === 'focus') root.setAttribute('data-view', 'focus')
  else root.removeAttribute('data-view')
  try { localStorage.setItem('view', next === 'focus' ? 'focus' : 'classic') } catch { /* private mode */ }
  window.dispatchEvent(new CustomEvent('view-change', { detail: { view: next } }))
}

/** Run once before the first render so a saved choice is applied before anything paints. */
export function initView() {
  let v = null
  try { v = localStorage.getItem('view') } catch { /* ignore */ }
  // Classic scrolling is the default; focus view is applied only when the visitor chose it.
  if (v === 'focus') document.documentElement.setAttribute('data-view', 'focus')
  else document.documentElement.removeAttribute('data-view')
}
