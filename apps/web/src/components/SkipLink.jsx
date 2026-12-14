import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'

/* "Skip to content" for keyboard users. Rendered into a node placed first in <body> (outside #root), so it is the first Tab
   stop and Focus view's screen layout is untouched. */
function SkipLink() {
  const [host, setHost] = useState(null)
  useEffect(() => {
    const el = document.createElement('div')
    document.body.prepend(el)
    setHost(el)
    return () => { el.remove() }
  }, [])
  const go = (e) => {
    e.preventDefault()
    const el = document.querySelector('[data-fs-active]') || document.querySelector('main, .ar-page, .va-page, .cd-page, .detail-page, .hx')
    if (!el) return
    if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '-1')
    el.focus()
  }
  if (!host) return null
  return createPortal(<a href="#main-content" className="skip-link" onClick={go}>Skip to content</a>, host)
}

export default SkipLink
