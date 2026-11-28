import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'

// A dropdown whose options can show a flag (a native <select> can only show text). Keyboard:
// Enter, Space or the arrow keys open it; the arrows move; Enter picks; Escape closes.
export function Dropdown<T>({ label, items, value, keyOf, render, onChange, placeholder }: {
  label: string
  items: T[]
  value?: T
  keyOf: (t: T) => string
  render: (t: T) => ReactNode
  onChange: (t: T) => void
  placeholder?: string
}) {
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const box = useRef<HTMLDivElement>(null)
  const id = useId()
  const selected = value ? items.findIndex((t) => keyOf(t) === keyOf(value)) : -1

  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false) }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [open])

  const show = () => { setActive(Math.max(selected, 0)); setOpen(true) }
  const pick = (t: T) => { onChange(t); setOpen(false) }
  const onKey = (e: KeyboardEvent) => {
    if (!open) {
      if (['Enter', ' ', 'ArrowDown', 'ArrowUp'].includes(e.key)) { e.preventDefault(); show() }
      return
    }
    if (e.key === 'Escape') { e.preventDefault(); setOpen(false) }
    else if (e.key === 'ArrowDown') { e.preventDefault(); setActive((i) => Math.min(i + 1, items.length - 1)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((i) => Math.max(i - 1, 0)) }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (items[active]) pick(items[active]) }
  }

  return (
    <div className="dropdown" ref={box}>
      <span className="dropdown-label" id={`${id}-l`}>{label}</span>
      <button type="button" className="dropdown-trigger" aria-haspopup="listbox" aria-expanded={open}
        aria-labelledby={`${id}-l ${id}-v`} onClick={() => (open ? setOpen(false) : show())} onKeyDown={onKey}>
        <span id={`${id}-v`} className="dropdown-value">{value ? render(value) : <span className="muted">{placeholder ?? 'Choose…'}</span>}</span>
        <span className="caret" aria-hidden>▾</span>
      </button>
      {open && (
        <ul role="listbox" className="dropdown-list" aria-labelledby={`${id}-l`}>
          {items.map((t, i) => (
            <li key={keyOf(t)} role="option" aria-selected={i === selected}
              className={[i === active ? 'active' : '', i === selected ? 'selected' : ''].join(' ')}
              onMouseEnter={() => setActive(i)} onMouseDown={(e) => e.preventDefault()} onClick={() => pick(t)}>
              {render(t)}
              {i === selected && <span className="tick" aria-hidden>✓</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
