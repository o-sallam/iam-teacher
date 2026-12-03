import React, { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

// A select-only combobox. Focus stays on the trigger while the list is open.
export default function Select({ id, label, value, options, onChange, disabled = false }) {
  const generatedId = useId()
  const controlId = id || generatedId
  const listId = `${controlId}-list`
  const trigger = useRef(null)
  const menu = useRef(null)
  const search = useRef({ text: '', time: 0 })
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const [position, setPosition] = useState({})
  const selected = options.findIndex(option => String(option.value) === String(value))
  const enabled = options.map((option, index) => option.disabled ? -1 : index).filter(index => index !== -1)
  const optionId = index => `${listId}-${index}`

  const show = (last = false) => {
    if (disabled) return
    setActive(selected !== -1 && !options[selected].disabled ? selected : enabled[last ? enabled.length - 1 : 0] ?? -1)
    search.current = { text: '', time: 0 }
    setOpen(true)
  }
  const choose = index => {
    if (!options[index] || options[index].disabled) return
    onChange(options[index].value)
    setOpen(false)
    trigger.current?.focus()
  }
  useLayoutEffect(() => {
    if (!open) return
    const place = () => {
      const rect = trigger.current.getBoundingClientRect()
      const below = window.innerHeight - rect.bottom - 12
      const above = rect.top - 12
      const upwards = below < 220 && above > below
      const maxHeight = Math.max(0, Math.min(300, upwards ? above - 6 : below - 6))
      setPosition({
        position: 'fixed', width: Math.min(rect.width, window.innerWidth - 16),
        left: Math.max(8, Math.min(rect.left, window.innerWidth - rect.width - 8)),
        ...(upwards ? { bottom: window.innerHeight - rect.top + 6 } : { top: rect.bottom + 6 }),
        maxHeight,
      })
    }
    place()
    window.addEventListener('resize', place)
    window.addEventListener('scroll', place, true)
    return () => { window.removeEventListener('resize', place); window.removeEventListener('scroll', place, true) }
  }, [open])

  useEffect(() => {
    if (!open) return
    const outside = event => {
      if (!trigger.current?.contains(event.target) && !menu.current?.contains(event.target)) setOpen(false)
    }
    document.addEventListener('pointerdown', outside)
    return () => document.removeEventListener('pointerdown', outside)
  }, [open])

  useEffect(() => {
    if (open && active >= 0) document.getElementById(optionId(active))?.scrollIntoView?.({ block: 'nearest' })
  }, [open, active])

  const keyDown = event => {
    if (event.key === 'Escape' && open) {
      event.preventDefault()
      event.stopPropagation()
      setOpen(false)
      return
    }
    if (event.key === 'Tab') { setOpen(false); return }
    if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
      event.preventDefault()
      if (!open) {
        show(event.key === 'ArrowUp')
        if (event.key === 'Home') setActive(enabled[0] ?? -1)
        if (event.key === 'End') setActive(enabled[enabled.length - 1] ?? -1)
        return
      }
      const current = enabled.indexOf(active)
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? enabled.length - 1
        : (current + (event.key === 'ArrowDown' ? 1 : -1) + enabled.length) % enabled.length
      setActive(enabled[next] ?? -1)
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      if (open) choose(active)
      else show()
    } else if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
      event.preventDefault()
      if (!open) show()
      const now = Date.now()
      const text = (now - search.current.time < 700 ? search.current.text : '') + event.key.toLocaleLowerCase()
      search.current = { text, time: now }
      const match = enabled.find(index => options[index].label.toLocaleLowerCase().startsWith(text))
      if (match !== undefined) setActive(match)
    }
  }
  return <div className="custom-select">
    <button id={controlId} ref={trigger} type="button" className="select-trigger" role="combobox"
      aria-label={label} aria-haspopup="listbox" aria-expanded={open} aria-controls={open ? listId : undefined}
      aria-activedescendant={open && active >= 0 ? optionId(active) : undefined} disabled={disabled}
      onClick={() => open ? setOpen(false) : show()} onKeyDown={keyDown}
      onBlur={event => { if (!menu.current?.contains(event.relatedTarget)) setOpen(false) }}>
      <span className="select-value">{options[selected]?.label || 'اختر…'}</span>
      <svg className="select-chevron" aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none"><path d="m6 9 6 6 6-6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
    </button>
    {open && createPortal(<div ref={menu} id={listId} role="listbox" aria-label={label} className="select-menu" style={position} dir="rtl"
      onMouseDown={event => event.preventDefault()}>
      {options.map((option, index) => <div key={option.value} id={optionId(index)} role="option"
        aria-selected={selected === index} aria-disabled={Boolean(option.disabled)}
        className={`select-option ${active === index ? 'is-active' : ''}`}
        onPointerMove={() => { if (!option.disabled) setActive(index) }} onClick={() => choose(index)}>
        <span>{option.label}</span><span className="select-check" aria-hidden="true">{selected === index ? '✓' : ''}</span>
      </div>)}
    </div>, trigger.current?.closest('[role="dialog"]') || document.body)}
  </div>
}
