import React, { useState } from 'react'
import { DAYS, PERIODS, colorClass, body, getDates } from './timetableApi.jsx'

function SessionSummary({ session }) {
  if (session.status === 'untracked') return null
  const label = session.status === 'completed' ? '✓ تم التدريس' : session.status === 'deferred' ? 'متابعة بالحصة التالية' : session.status === 'setup' ? 'إعداد المنهج' : session.status === 'finished' ? 'مراجعة' : 'الدرس المقترح'
  return <span className={`slot-curriculum ${session.status === 'completed' ? 'slot-complete' : ''}`} dir="rtl" title={session.lesson?.title}>
    <span className="slot-status">{label}</span>
  </span>
}

function sessionLabel(session) {
  return `${session.s}، ${session.c}، ${DAYS[session.day]}، الحصة ${session.period}، ${session.lesson?.title || (session.status === 'setup' ? 'إعداد المنهج' : 'عرض تفاصيل الحصة')}`
}

export default function TimetableGrid({ items, dimmedItems, today, currentPeriod, onOpenSession, onEdit, onAdd, onMove, lockedSlots, editMode }) {
  const dates = getDates()
  const [dragging, setDragging] = useState(null)
  const [over, setOver] = useState(null)
  const locked = item => lockedSlots.has(`${item.day}-${item.period}`)
  const dragStart = (event, item) => {
    if (!editMode || locked(item)) { event.preventDefault(); return }
    event.dataTransfer.setData('application/x-teacher-class', item.id)
    event.dataTransfer.effectAllowed = 'move'
    setDragging(item.id)
  }
  const drop = (event, day, period) => {
    if (!editMode) return
    event.preventDefault()
    const id = event.dataTransfer.getData('application/x-teacher-class')
    if (id) onMove(id, day, period)
    setDragging(null)
    setOver(null)
  }
  const editButton = item => <button type="button" className="slot-edit" aria-label={`تعديل أو نقل ${item.s} ${item.c} ${DAYS[item.day]} الحصة ${item.period}`} title={locked(item) ? 'تراجع عن تسجيل الحصة قبل تعديلها' : 'تعديل أو نقل الحصة'} onClick={() => onEdit(item)}>تعديل</button>
  return <>
    <div className={`board ${dragging ? 'is-dragging' : ''}`} dir="ltr">
      <table id="tt">
        <caption className="print-title">الجدول الأسبوعي — أ/ عمر</caption>
        <thead><tr><th className="day"><span className="tm">اليوم / الحصة</span></th>{PERIODS.map((p, index) => p.brk
          ? <th key={index} className="brk"><span className="bl">استراحة</span><span className="tm">{p.t}</span></th>
          : <th scope="col" key={index}><span className="pn">{p.n}</span><span className="tm">{p.t}</span></th>)}</tr></thead>
        <tbody>{DAYS.map((day, dayIndex) => <tr key={day}>
          <th className={`day ${today === dayIndex ? 'today' : ''}`} scope="row" data-day={dayIndex}><span className="dn">{day}</span><span className="dd">{dates[dayIndex]}</span></th>
          {PERIODS.map((p, index) => {
            if (p.brk) return dayIndex === 0 ? <td key={index} className="brk" rowSpan={5}><span className="break-label">استراحة</span></td> : null
            const item = items.find(item => item.day === dayIndex && item.period === p.n)
            const key = `${dayIndex}-${p.n}`
            const dimmed = dimmedItems.has(key)
            const isNow = currentPeriod === p.n && today === dayIndex
            return <td key={index} data-day={dayIndex} data-p={p.n}
              className={`${item ? `lesson ${colorClass(item)}` : 'free'} ${isNow && item ? 'now' : ''} ${over === key ? 'drop-over' : ''} ${item?.id === dragging ? 'drag-source' : ''}`}
              onDragOver={event => { if (editMode && dragging) { event.preventDefault(); event.dataTransfer.dropEffect = item || lockedSlots.has(key) ? 'none' : 'move'; setOver(key) } }}
              onDragLeave={event => { if (!event.currentTarget.contains(event.relatedTarget)) setOver(null) }}
              onDrop={event => drop(event, dayIndex, p.n)}>
              {item ? <>
                <i className="live" title="الآن" />
                <div className={`class-card ${dimmed ? 'dim' : ''}`} draggable={editMode && !locked(item)} onDragStart={event => dragStart(event, item)} onDragEnd={() => { setDragging(null); setOver(null) }}>
                  {item.courseId || editMode ? <button type="button" className="slot session-button" aria-label={sessionLabel(item)} onClick={() => item.courseId ? onOpenSession(item) : onEdit(item)}>{body(item)}<SessionSummary session={item} /></button> : <div className="slot">{body(item)}</div>}
                  {editMode && <div className="slot-tools"><span className="drag-grip" aria-hidden="true">⠿</span>{editButton(item)}</div>}
                </div>
              </> : editMode && <button type="button" className="add-slot" aria-label={`إضافة حصة ${day} الحصة ${p.n}`} onClick={() => onAdd(dayIndex, p.n)}><span aria-hidden="true">+</span><span className="add-slot-label">إضافة حصة</span></button>}
            </td>
          })}
        </tr>)}</tbody>
      </table>
    </div>
    <div className="days" id="days">{DAYS.map((day, dayIndex) => {
      const dayItems = items.filter(item => item.day === dayIndex).sort((a, b) => a.period - b.period)
      const firstFree = PERIODS.find(p => !p.brk && !items.some(item => item.day === dayIndex && item.period === p.n) && !lockedSlots.has(`${dayIndex}-${p.n}`))
      return <section key={day} className={`day-card ${today === dayIndex ? 'today' : ''}`} data-day={dayIndex}>
        <h2><span className="dd">{dates[dayIndex]}</span>{day}{today === dayIndex && <span className="tag">اليوم</span>}<span className="count">{dayItems.length} حصص</span></h2>
        <ul>{dayItems.map(item => <li key={item.id} className={`row ${colorClass(item)} ${currentPeriod === item.period && today === dayIndex ? 'now' : ''}`} data-day={dayIndex} data-p={item.period}>
          <i className="live" title="الآن" />
          {(item.courseId || editMode) && <button type="button" className="mobile-session-button" aria-label={sessionLabel(item)} onClick={() => item.courseId ? onOpenSession(item) : onEdit(item)} />}
          <div className="when"><b>{item.period}</b><span>{PERIODS.find(p => p.n === item.period)?.t}</span></div>
          <div className={`what ${dimmedItems.has(`${dayIndex}-${item.period}`) ? 'dim' : ''}`}>{body(item)}<SessionSummary session={item} /></div>
          {editMode && editButton(item)}
        </li>)}</ul>
        {editMode && firstFree && <button type="button" className="day-add" onClick={() => onAdd(dayIndex, firstFree.n)}>+ إضافة حصة</button>}
      </section>
    })}</div>
  </>
}
