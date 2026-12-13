import { useEffect, useState } from 'react'
import { Maximize2, Rows3 } from 'lucide-react'
import { getView, setView } from '../view'

/** Button that switches between the classic scrolling site and the one-screen-at-a-time focus view. variant: 'nav' | 'bar'. */
export default function ViewToggle({ variant = 'nav' }) {
  const [view, setLocal] = useState(getView())
  useEffect(() => {
    const sync = () => setLocal(getView())
    window.addEventListener('view-change', sync)
    return () => window.removeEventListener('view-change', sync)
  }, [])
  const focus = view === 'focus'
  const label = focus ? 'Switch to classic scrolling view' : 'Switch to focus view (one screen at a time)'
  return (
    <button
      type="button"
      className={`${variant === 'bar' ? 'cd-icon' : 'theme-toggle'} view-toggle${focus ? ' on' : ''}`}
      onClick={() => setView(focus ? 'classic' : 'focus')}
      aria-label={label}
      aria-pressed={focus}
      title={label}
    >
      {focus ? <Rows3 size={16} /> : <Maximize2 size={16} />}
    </button>
  )
}
