import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import App from '../App.jsx'
import { DAYS } from '../features/timetable/timetableApi.jsx'
import { defaultSchedule, SCHEDULE_KEY, readSchedule } from '../features/timetable/schedule.js'
import { createDefaultProgress, completeSession, STORAGE_KEY } from '../features/curriculum/curriculum.js'

const sunday = new Date(2026, 10, 1, 8, 10)
function freeSlot(items = defaultSchedule(), except = []) {
  for (let day = 0; day < 5; day++) for (let period = 1; period <= 6; period++) {
    if (!items.some(item => item.day === day && item.period === period) && !except.some(item => item.day === day && item.period === period)) return { day, period }
  }
}
function cell(container, day, period) { return container.querySelector(`td[data-day="${day}"][data-p="${period}"]`) }
function dropClass(container, item, target) {
  const values = new Map()
  const dataTransfer = { setData: (key, value) => values.set(key, value), getData: key => values.get(key), effectAllowed: '', dropEffect: '' }
  fireEvent.dragStart(cell(container, item.day, item.period).querySelector('.class-card'), { dataTransfer })
  fireEvent.dragOver(cell(container, target.day, target.period), { dataTransfer })
  fireEvent.drop(cell(container, target.day, target.period), { dataTransfer })
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(sunday)
  const entries = new Map()
  vi.stubGlobal('localStorage', { getItem: key => entries.get(key) ?? null, setItem: (key, value) => entries.set(key, String(value)) })
})
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.useRealTimers() })

describe('schedule editing', () => {
  it('only allows schedule changes while edit mode is open', () => {
    const item = defaultSchedule()[0], target = freeSlot()
    const { container } = render(<App />)
    expect(container.querySelector('.slot-edit')).toBeNull()
    expect(container.querySelector('.add-slot')).toBeNull()
    expect(cell(container, item.day, item.period).querySelector('.class-card').draggable).toBe(false)
    dropClass(container, item, target)
    expect(localStorage.getItem(SCHEDULE_KEY)).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'تعديل الجدول' }))
    expect(screen.getByRole('button', { name: 'تم التعديل' }).getAttribute('aria-pressed')).toBe('true')
    expect(container.querySelector('.slot-edit')).toBeTruthy()
    expect(cell(container, item.day, item.period).querySelector('.class-card').draggable).toBe(true)
    dropClass(container, item, target)
    fireEvent.click(screen.getByRole('button', { name: 'تم التعديل' }))
    expect(container.querySelector('.slot-edit')).toBeNull()
    expect(container.querySelector('.day-add')).toBeNull()
    expect(cell(container, target.day, target.period).querySelector('.class-card').draggable).toBe(false)
    dropClass(container, { ...item, ...target }, item)
    expect(cell(container, target.day, target.period).textContent).toContain(item.c)
    expect(screen.getByRole('button', { name: 'تعديل الجدول' }).getAttribute('aria-pressed')).toBe('false')
  })

  it('puts the schedule before teaching progress and combines simple filters', () => {
    const { container } = render(<App />)
    expect(container.querySelector('.schedule-section').compareDocumentPosition(container.querySelector('.teaching-progress')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /1 ثانوي/ }))
    fireEvent.click(screen.getByRole('combobox', { name: 'المادة' }))
    fireEvent.click(screen.getByRole('option', { name: 'ثقافة مالية' }))
    const matches = defaultSchedule().filter(item => item.g === 10 && item.t === 'fin')
    expect(container.querySelectorAll('td.lesson .class-card:not(.dim)')).toHaveLength(matches.length)
    fireEvent.click(screen.getByRole('button', { name: 'الكل' }))
    expect(container.querySelectorAll('td.lesson .class-card.dim')).toHaveLength(0)
  })

  it('adds a class from an empty slot and restores it on reload', () => {
    const slot = freeSlot()
    const view = render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'تعديل الجدول' }))
    fireEvent.click(cell(view.container, slot.day, slot.period).querySelector('button'))
    const dialog = screen.getByRole('dialog')
    fireEvent.change(within(dialog).getByLabelText('الفصل'), { target: { value: '10/C' } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'إضافة الحصة' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(cell(view.container, slot.day, slot.period).textContent).toContain('10/C')
    expect(JSON.parse(localStorage.getItem(SCHEDULE_KEY))).toHaveLength(defaultSchedule().length + 1)
    view.unmount()
    const reload = render(<App />)
    expect(cell(reload.container, slot.day, slot.period).textContent).toContain('10/C')
  })

  it('edits class details and changes its time through the mobile edit control', () => {
    const item = defaultSchedule()[0]
    const target = freeSlot()
    const { container } = render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'تعديل الجدول' }))
    fireEvent.click(container.querySelector(`li.row[data-day="${item.day}"][data-p="${item.period}"] .slot-edit`))
    const dialog = screen.getByRole('dialog')
    fireEvent.change(within(dialog).getByLabelText('الفصل'), { target: { value: '11/C' } })
    fireEvent.click(within(dialog).getByRole('combobox', { name: 'اليوم' }))
    fireEvent.click(within(dialog).getByRole('option', { name: DAYS[target.day] }))
    fireEvent.click(within(dialog).getByRole('combobox', { name: 'الحصة والوقت' }))
    fireEvent.click(within(dialog).getByRole('option', { name: new RegExp(`^${target.period} ·`) }))
    fireEvent.click(within(dialog).getByRole('button', { name: 'حفظ التغييرات' }))
    expect(cell(container, item.day, item.period).classList.contains('free')).toBe(true)
    expect(cell(container, target.day, target.period).textContent).toContain('11/C')
  })

  it('moves a class by dragging without changing the number of classes', () => {
    const item = defaultSchedule()[0], target = freeSlot()
    const { container } = render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'تعديل الجدول' }))
    dropClass(container, item, target)
    expect(cell(container, item.day, item.period).classList.contains('free')).toBe(true)
    expect(cell(container, target.day, target.period).textContent).toContain(item.c)
    const saved = JSON.parse(localStorage.getItem(SCHEDULE_KEY))
    expect(saved).toHaveLength(defaultSchedule().length)
    expect(saved.find(candidate => candidate.id === item.id)).toMatchObject(target)
  })

  it('rejects dropping onto another class without overwriting it', () => {
    const [item, occupied] = defaultSchedule()
    const { container } = render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'تعديل الجدول' }))
    dropClass(container, item, occupied)
    expect(screen.getByText(/هذا الموعد مشغول/)).toBeTruthy()
    expect(cell(container, item.day, item.period).textContent).toContain(item.c)
    expect(cell(container, occupied.day, occupied.period).textContent).toContain(occupied.c)
    expect(localStorage.getItem(SCHEDULE_KEY)).toBeNull()
  })

  it('protects recorded teaching progress when editing or dragging', () => {
    const items = defaultSchedule()
    const progress = completeSession(createDefaultProgress(), '2026-11-01:1', items, sunday)
    localStorage.setItem(STORAGE_KEY, JSON.stringify(progress))
    const { container } = render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'تعديل الجدول' }))
    const recorded = cell(container, 0, 1)
    expect(recorded.querySelector('.class-card').draggable).toBe(false)
    fireEvent.click(recorded.querySelector('.slot-edit'))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.getByText(/هذه الحصة لها سجل تدريس/)).toBeTruthy()
    const moving = items.find(item => item.day !== 0)
    dropClass(container, moving, { day: 0, period: 1 })
    expect(screen.getByText(/هذا الموعد مرتبط بسجل تدريس/)).toBeTruthy()
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY))).toEqual(progress)
  })

  it('keeps changes visible after a save failure and retries saving', () => {
    const item = defaultSchedule()[0], target = freeSlot()
    const { container } = render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'تعديل الجدول' }))
    vi.spyOn(localStorage, 'setItem').mockImplementationOnce(() => { throw new Error('Full') })
    dropClass(container, item, target)
    expect(screen.getByRole('alert').textContent).toContain('تعذر حفظ الجدول')
    expect(cell(container, target.day, target.period).textContent).toContain(item.c)
    fireEvent.click(screen.getByRole('button', { name: 'إعادة حفظ الجدول' }))
    expect(screen.queryByRole('alert')).toBeNull()
    expect(JSON.parse(localStorage.getItem(SCHEDULE_KEY)).find(candidate => candidate.id === item.id)).toMatchObject(target)
  })

  it('rejects malformed and overlapping saved schedules without silently overwriting them', () => {
    const items = defaultSchedule()
    localStorage.setItem(SCHEDULE_KEY, JSON.stringify([...items, { ...items[0], id: 'duplicate' }]))
    const result = readSchedule()
    expect(result.items).toEqual(items)
    expect(result.error).toContain('تعذر قراءة الجدول')
    expect(JSON.parse(localStorage.getItem(SCHEDULE_KEY))).toHaveLength(items.length + 1)
  })
})
