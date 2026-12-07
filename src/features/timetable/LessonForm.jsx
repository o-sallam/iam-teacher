import React, { useState } from 'react'
import Select from '../../components/Select.jsx'
import Modal from '../../components/Modal.jsx'
import { DAYS, PERIODS, TYPES, GRADE_NAMES } from './timetableApi.jsx'

export default function LessonForm({ lesson, items, onSave, onClose, lockedSlots }) {
  const editing = Boolean(lesson.id)
  const [values, setValues] = useState({ t: 'prog', g: 10, c: '', day: 0, period: 1, ...lesson })
  const [error, setError] = useState('')
  const change = event => {
    const { name, value } = event.target
    setValues(current => ({ ...current, [name]: ['g', 'day', 'period'].includes(name) ? Number(value) : value }))
    setError('')
  }
  const changeSelect = name => value => change({ target: { name, value } })
  const occupied = (day, period) => items.some(item => item.id !== lesson.id && item.day === day && item.period === period) || lockedSlots.has(`${day}-${period}`)
  const submit = event => {
    event.preventDefault()
    const result = onSave({
      ...values, id: lesson.id || globalThis.crypto.randomUUID(),
      c: values.c.trim(), s: TYPES[values.t].label, st: 'sec',
    })
    if (result) setError(result)
  }
  return <Modal title={editing ? 'تعديل الحصة وموعدها' : 'إضافة حصة'} onClose={onClose}>
    <p className="dialog-description">{editing ? 'عدّل بيانات الحصة أو اختر يومًا وحصة أخرى لنقلها.' : 'اختر المادة والفصل ثم حدّد موعدًا فارغًا في جدولك.'}</p>
    <form className="course-form schedule-form" onSubmit={submit}>
      <div className="form-pair">
        <label>المادة<Select label="المادة" value={values.t} onChange={changeSelect('t')} options={Object.entries(TYPES).map(([value, type]) => ({ value, label: type.label }))} /></label>
        <label>الصف<Select label="الصف" value={values.g} onChange={changeSelect('g')} options={Object.entries(GRADE_NAMES).map(([value, label]) => ({ value: Number(value), label }))} /></label>
      </div>
      <label htmlFor="class-name">الفصل</label>
      <input id="class-name" name="c" value={values.c} onChange={change} required maxLength={60} placeholder="مثال: 10/A" dir="auto" autoComplete="off" />
      <div className="form-pair">
        <label>اليوم<Select label="اليوم" value={values.day} onChange={day => {
          setValues(current => ({ ...current, day, period: occupied(day, current.period) ? (PERIODS.find(p => !p.brk && !occupied(day, p.n))?.n || current.period) : current.period }))
          setError('')
        }} options={DAYS.map((label, value) => ({ value, label }))} /></label>
        <label>الحصة والوقت<Select label="الحصة والوقت" value={values.period} onChange={changeSelect('period')} options={PERIODS.filter(p => !p.brk).map(p => ({ value: p.n, label: `${p.n} · ${p.t}${occupied(values.day, p.n) ? ' · مشغول' : ''}`, disabled: occupied(values.day, p.n) }))} /></label>
      </div>
      <p className="plan-note">يتكرر هذا الموعد أسبوعيًا. تُحفظ التغييرات تلقائيًا في ملف الجدول المشترك.</p>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="dialog-actions form-actions">
        <button className="action-button" type="submit">{editing ? 'حفظ التغييرات' : 'إضافة الحصة'}</button>
        <button className="action-button secondary-action" type="button" onClick={onClose}>إلغاء</button>
      </div>
    </form>
  </Modal>
}
