import { useState, useEffect, useCallback } from 'react'
import { PERIODS, GRADE_NAMES, STAGES } from './timetableApi.jsx'

import { fetchSharedSchedule, readSchedule, saveLesson, saveSharedSchedule, SCHEDULE_KEY } from './schedule.js'

// Count items per grade and type
function countItems(items) {
  const gc = Object.fromEntries(Object.keys(GRADE_NAMES).map(g => [g, 0]));
  const tc = { prog: 0, str: 0, fin: 0 };
  
  items.forEach(it => {
    gc[it.g] = (gc[it.g] || 0) + 1;
    tc[it.t] = (tc[it.t] || 0) + 1;
  });
  
  return { gc, tc };
}

export function useTimetable() {
  const [filter, setFilter] = useState({ k: 'all', v: null })
  const [initial] = useState(readSchedule)
  const [items, setItems] = useState(initial.items)
  const [scheduleError, setScheduleError] = useState(initial.error)
  const [subject, setSubject] = useState('all')

  const syncSharedSchedule = useCallback(async () => {
    try {
      const sharedItems = await fetchSharedSchedule()
      if (sharedItems) {
        setItems(sharedItems)
        localStorage.setItem(SCHEDULE_KEY, JSON.stringify(sharedItems))
        setScheduleError('')
      }
    } catch {
      // Static hosting has no API; localStorage remains the offline fallback.
    }
  }, [])

  useEffect(() => { syncSharedSchedule() }, [syncSharedSchedule])

  const persist = next => {
    try {
      localStorage.setItem(SCHEDULE_KEY, JSON.stringify(next))
      setScheduleError('')
      saveSharedSchedule(next).catch(() => {})
    } catch {
      setScheduleError('تعذر حفظ الجدول على هذا الجهاز. تغييراتك ظاهرة الآن فقط؛ أعد محاولة الحفظ قبل إغلاق الصفحة.')
    }
  }
  const updateLesson = lesson => {
    const result = saveLesson(items, lesson)
    if (result.error) return result.error
    setItems(result.items)
    persist(result.items)
    return ''
  }
  const [today, setToday] = useState(null)
  const [currentPeriod, setCurrentPeriod] = useState(null)
  const [now, setNow] = useState(() => new Date())
  
  // Update today/current period every 60 seconds
  useEffect(() => {
    const updateNow = () => {
      const d = new Date()
      setNow(d)
      const day = d.getDay()
      const m = d.getHours() * 60 + d.getMinutes()
      
      setToday(day <= 4 ? day : null)
      
      let period = null
      PERIODS.forEach(p => {
        if (!p.brk && p.r && m >= p.r[0] && m < p.r[1]) {
          period = p.n
        }
      })
      setCurrentPeriod(period)
    }
    
    updateNow()
    const interval = setInterval(updateNow, 60000)
    return () => clearInterval(interval)
  }, [])
  
  const matches = useCallback((it) => {
    if (subject !== 'all' && it.t !== subject) return false
    if (filter.k === 'all') return true
    if (filter.k === 'grade') return it.g === filter.v
    if (filter.k === 'stage') return it.st === filter.v
    return it.t === filter.v
  }, [filter, subject])
  
  const counts = countItems(items)
  
  const chipCounts = {
    ...counts.gc,
    ...Object.fromEntries(Object.entries(STAGES).map(([key, stage]) => [
      key, stage.grades.reduce((sum, grade) => sum + (counts.gc[grade] || 0), 0)
    ])),
    prog: counts.tc.prog || 0,
    str: counts.tc.str || 0,
    fin: counts.tc.fin || 0
  }
  
  return {
    subject, setSubject, updateLesson, scheduleError, retryScheduleSave: () => persist(items),
    filter,
    setFilter,
    matches,
    chipCounts,
    today,
    currentPeriod,
    weekDates: Array.from({ length: 5 }, (_, day) => new Date(now.getFullYear(), now.getMonth(), now.getDate() - now.getDay() + day).getDate()),
    items,
    now
  }
}
