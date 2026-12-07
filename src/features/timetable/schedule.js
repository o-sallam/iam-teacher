import { DATA, TYPES, GRADE_NAMES } from './timetableApi.jsx'

export const SCHEDULE_KEY = 'iam-teacher.schedule.v1'
export const SCHEDULE_API = `${import.meta.env.VITE_API_URL || ''}/api/schedule`
export const defaultSchedule = () => DATA.flatMap((day, dayIndex) => Object.entries(day).map(([period, item]) => ({
  ...item, id: `initial-${dayIndex}-${period}`, day: dayIndex, period: Number(period),
})))

export function validateSchedule(items) {
  if (!Array.isArray(items) || items.length > 30) return false
  const ids = new Set(), slots = new Set()
  return items.every(item => {
    if (!item || typeof item.id !== 'string' || !item.id || ids.has(item.id) ||
      !Number.isInteger(item.day) || item.day < 0 || item.day > 4 ||
      !Number.isInteger(item.period) || item.period < 1 || item.period > 6 ||
      !Object.hasOwn(TYPES, item.t) || !Object.hasOwn(GRADE_NAMES, item.g) ||
      typeof item.c !== 'string' || !item.c.trim() || typeof item.s !== 'string' ||
      !item.s.trim() || item.st !== 'sec' || slots.has(`${item.day}-${item.period}`)) return false
    ids.add(item.id)
    slots.add(`${item.day}-${item.period}`)
    return true
  })
}

export function readSchedule() {
  try {
    const saved = localStorage.getItem(SCHEDULE_KEY)
    if (saved === null) return { items: defaultSchedule(), error: '' }
    const items = JSON.parse(saved)
    if (!validateSchedule(items)) throw new Error('Invalid schedule')
    return { items, error: '' }
  } catch {
    return { items: defaultSchedule(), error: 'تعذر قراءة الجدول المحفوظ. يظهر الجدول الأساسي؛ لن يُستبدل المحفوظ إلا عند حفظ تغيير جديد.' }
  }
}

export async function fetchSharedSchedule() {
  if (typeof fetch !== 'function') return null
  const response = await fetch(SCHEDULE_API, { headers: { Accept: 'application/json' } })
  if (!response.ok) throw new Error(`Shared schedule request failed: ${response.status}`)
  const payload = await response.json()
  if (!validateSchedule(payload.items)) throw new Error('Invalid shared schedule')
  return payload.items
}

export async function saveSharedSchedule(items) {
  if (typeof fetch !== 'function') return
  const response = await fetch(SCHEDULE_API, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ items }),
  })
  if (!response.ok) throw new Error(`Shared schedule save failed: ${response.status}`)
}

export function saveLesson(items, lesson) {
  if (items.some(item => item.id !== lesson.id && item.day === lesson.day && item.period === lesson.period)) {
    return { error: 'هذا الموعد مشغول بحصة أخرى. اختر موعدًا فارغًا.' }
  }
  const next = items.some(item => item.id === lesson.id)
    ? items.map(item => item.id === lesson.id ? lesson : item) : [...items, lesson]
  if (!validateSchedule(next)) return { error: 'أكمل بيانات الحصة واختر موعدًا صحيحًا.' }
  return { items: next, error: '' }
}
