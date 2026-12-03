import React, { useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import Select from '../components/Select.jsx'
import Modal from '../components/Modal.jsx'

const options = [{ value: 1, label: 'الأحد' }, { value: 2, label: 'الاثنين', disabled: true }, { value: 3, label: 'الثلاثاء' }]
function Field({ onChange = () => {} }) {
  const [value, setValue] = useState(1)
  return <Select label="اليوم" value={value} options={options} onChange={next => { setValue(next); onChange(next) }} />
}
afterEach(cleanup)

describe('custom dropdown', () => {
  it('shows the selection and uses arrow keys to skip unavailable options', () => {
    const change = vi.fn()
    render(<Field onChange={change} />)
    const trigger = screen.getByRole('combobox', { name: 'اليوم' })
    trigger.focus()
    fireEvent.keyDown(trigger, { key: 'ArrowDown' })
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    expect(screen.getByRole('option', { name: 'الأحد' }).getAttribute('aria-selected')).toBe('true')
    fireEvent.keyDown(trigger, { key: 'ArrowDown' })
    expect(document.getElementById(trigger.getAttribute('aria-activedescendant')).textContent).toContain('الثلاثاء')
    fireEvent.keyDown(trigger, { key: 'Enter' })
    expect(trigger.textContent).toContain('الثلاثاء')
    expect(change).toHaveBeenCalledWith(3)
    expect(screen.queryByRole('listbox')).toBeNull()
    expect(document.activeElement).toBe(trigger)
  })

  it('supports Home, End, and typing to find an option without submitting a form', () => {
    const submit = vi.fn(event => event.preventDefault())
    render(<form onSubmit={submit}><Field /></form>)
    const trigger = screen.getByRole('combobox')
    fireEvent.keyDown(trigger, { key: 'End' })
    expect(document.getElementById(trigger.getAttribute('aria-activedescendant')).textContent).toContain('الثلاثاء')
    fireEvent.keyDown(trigger, { key: 'Home' })
    expect(document.getElementById(trigger.getAttribute('aria-activedescendant')).textContent).toContain('الأحد')
    fireEvent.keyDown(trigger, { key: 'Escape' })
    fireEvent.keyDown(trigger, { key: 'ا' })
    fireEvent.keyDown(trigger, { key: 'ل' })
    fireEvent.keyDown(trigger, { key: 'ث' })
    fireEvent.keyDown(trigger, { key: 'Enter' })
    expect(trigger.textContent).toContain('الثلاثاء')
    expect(submit).not.toHaveBeenCalled()
  })

  it('ignores disabled choices and dismisses on outside interaction or Tab', () => {
    const change = vi.fn()
    render(<><Field onChange={change} /><button>خارج القائمة</button></>)
    const trigger = screen.getByRole('combobox')
    fireEvent.click(trigger)
    fireEvent.click(screen.getByRole('option', { name: 'الاثنين' }))
    expect(change).not.toHaveBeenCalled()
    expect(screen.getByRole('listbox')).toBeTruthy()
    fireEvent.pointerDown(screen.getByRole('button', { name: 'خارج القائمة' }))
    expect(screen.queryByRole('listbox')).toBeNull()
    fireEvent.click(trigger)
    fireEvent.keyDown(trigger, { key: 'Tab' })
    expect(screen.queryByRole('listbox')).toBeNull()
  })

  it('keeps the popup inside a modal and consumes Escape before closing the modal', () => {
    const close = vi.fn()
    render(<Modal title="تعديل" onClose={close}><Field /></Modal>)
    const trigger = screen.getByRole('combobox')
    trigger.focus()
    fireEvent.click(trigger)
    expect(within(screen.getByRole('dialog')).getByRole('listbox')).toBeTruthy()
    fireEvent.keyDown(trigger, { key: 'Escape' })
    expect(screen.queryByRole('listbox')).toBeNull()
    expect(close).not.toHaveBeenCalled()
    fireEvent.keyDown(trigger, { key: 'Escape' })
    expect(close).toHaveBeenCalledTimes(1)
  })
})
