import React, { useState, useEffect } from 'react'
import { useTimetable } from './useTimetable.js'
import TimetableGrid from './TimetableGrid.jsx'
import Select from '../../components/Select.jsx'
import LessonForm from './LessonForm.jsx'
import { TYPES, GRADE_NAMES, PERIODS } from './timetableApi.jsx'
import { useTeachingProgress } from '../curriculum/useTeachingProgress.js'
import { completeSession, deferSession, planWeek, undoSession, sessionForItem } from '../curriculum/curriculum.js'
import TeachingProgressPanel from '../curriculum/TeachingProgressPanel.jsx'
import SessionDetails from '../curriculum/SessionDetails.jsx'
import CourseManager from '../curriculum/CourseManager.jsx'
import StorageNotice from '../curriculum/StorageNotice.jsx'

function TimetablePage({ onSubtitleChange }) {
  const { filter, setFilter, subject, setSubject, matches, chipCounts, today, currentPeriod, items, now, updateLesson, scheduleError, retryScheduleSave } = useTimetable()
  const { progress, update, storageError, retrySave } = useTeachingProgress()
  const [selectedKey, setSelectedKey] = useState(null)
  const [managingCourse, setManagingCourse] = useState(null)
  const [editMode, setEditMode] = useState(false)
  const [editing, setEditing] = useState(null)
  const [notice, setNotice] = useState('')
  const sessions = planWeek(items, progress.courses, now)
  const selectedSession = sessions.find(session => session.key === selectedKey)
  // Recorded dates remain protected even if a class was removed in an older version.
  const lockedSlots = new Set()
  for (let day = 0; day < 5; day++) for (let period = 1; period <= 6; period++) {
    const { key } = sessionForItem({ day, period }, now)
    if (Object.values(progress.courses).some(course => course.sessions[key])) lockedSlots.add(`${day}-${period}`)
  }
  const manageCourse = courseId => { setSelectedKey(null); setManagingCourse(courseId) }
  useEffect(() => {
    const month = now.toLocaleDateString('ar-EG-u-nu-latn', { month: 'long', year: 'numeric' })
    onSubtitleChange?.(`${month} · ${items.length} حصة في الأسبوع`)
  }, [items.length, onSubtitleChange, now])

  const openEdit = item => {
    if (!editMode) return
    if (lockedSlots.has(`${item.day}-${item.period}`)) {
      setNotice('هذه الحصة لها سجل تدريس. افتح تفاصيلها وتراجع عن التسجيل قبل تعديل موعدها أو بياناتها.')
      return
    }
    setSelectedKey(null)
    setEditing(items.find(original => original.id === item.id))
  }
  const add = (day, period) => { if (!editMode) return; setNotice(''); setEditing({ day, period }) }
  const addFirstFree = () => {
    for (let day = 0; day < 5; day++) {
      const period = PERIODS.find(p => !p.brk && !items.some(item => item.day === day && item.period === p.n) && !lockedSlots.has(`${day}-${p.n}`))
      if (period) return add(day, period.n)
    }
    setNotice('الجدول ممتلئ. يمكنك تعديل موعد أي حصة من زر تعديل.')
  }
  const save = lesson => {
    if (!editMode) return 'افتح وضع تعديل الجدول أولًا.'
    const original = items.find(item => item.id === lesson.id)
    if (lockedSlots.has(`${lesson.day}-${lesson.period}`) || (original && lockedSlots.has(`${original.day}-${original.period}`))) return 'هذا الموعد مرتبط بسجل تدريس. تراجع عن التسجيل أولًا.'
    const error = updateLesson(lesson)
    if (!error) { setEditing(null); setNotice(original ? 'تم تعديل الحصة.' : 'تمت إضافة الحصة.') }
    return error
  }
  const move = (id, day, period) => {
    if (!editMode) return
    const item = items.find(item => item.id === id)
    if (!item || (item.day === day && item.period === period)) return
    const error = save({ ...item, day, period })
    setNotice(error || 'تم نقل الحصة إلى الموعد الجديد.')
  }
  const dimmedItems = new Set(items.filter(item => !matches(item)).map(item => `${item.day}-${item.period}`))
  const hits = items.filter(matches).length
  const filtered = filter.k !== 'all' || subject !== 'all'
  const exportPdf = () => window.print()

  return (
    <>
      <section className={`schedule-section ${editMode ? 'is-editing' : 'is-viewing'}`} aria-labelledby="schedule-title" dir="rtl">
        <div className="schedule-heading">
          <div><h2 id="schedule-title">الجدول الأسبوعي</h2><p>أسبوعك الدراسي، في مكان واحد.</p></div>
          <div className="schedule-actions">
            <button type="button" className="action-button pdf-action" onClick={exportPdf}>حفظ PDF</button>
            {editMode && <button type="button" className="action-button secondary-action add-class" onClick={addFirstFree}><span aria-hidden="true">+</span> إضافة حصة</button>}
            <button type="button" className="action-button edit-mode-toggle" aria-pressed={editMode} onClick={() => { setEditMode(current => !current); setEditing(null); setNotice('') }}>{editMode ? 'تم التعديل' : 'تعديل الجدول'}</button>
          </div>
        </div>
        <div className="schedule-toolbar">
          <div className="grade-filter" role="group" aria-label="تصفية حسب الصف">
            <button type="button" className="filter-tab" aria-pressed={filter.k === 'all'} onClick={() => { setFilter({ k: 'all', v: null }); setSubject('all') }}>الكل</button>
            {Object.entries(GRADE_NAMES).map(([grade, label]) => <button type="button" key={grade} className="filter-tab" aria-pressed={filter.k === 'grade' && filter.v === Number(grade)} onClick={() => setFilter({ k: 'grade', v: Number(grade) })}>{label}<span>{chipCounts[grade]}</span></button>)}
          </div>
          <label className="subject-filter">المادة<Select label="المادة" value={subject} onChange={setSubject} options={[{ value: 'all', label: 'كل المواد' }, ...Object.entries(TYPES).map(([value, type]) => ({ value, label: type.label }))]} /></label>
          {filtered && <span className="filter-result" role="status">{hits} من {items.length} حصص</span>}
        </div>
        {filtered && hits === 0 && <div className="empty" role="status">لا توجد حصص تطابق اختيارك.<button type="button" className="text-action" onClick={() => { setFilter({ k: 'all', v: null }); setSubject('all') }}>عرض الكل</button></div>}
        <TimetableGrid items={sessions} dimmedItems={dimmedItems} today={today} currentPeriod={currentPeriod}
          editMode={editMode} onOpenSession={session => setSelectedKey(session.key)} onEdit={openEdit} onAdd={add} onMove={move} lockedSlots={lockedSlots} />
        <div className="schedule-footer">{editMode ? <><span className="desktop-hint">وضع التعديل · اسحب الحصة إلى خانة فارغة لتغيير موعدها</span><span className="mobile-hint">وضع التعديل · اختر تعديل بجوار الحصة لتغيير الموعد</span><span>تُحفظ التغييرات تلقائيًا</span></> : <span>اضغط على الحصة لعرض تفاصيل الدرس</span>}</div>
        {notice && <div className="schedule-notice" role="status"><span>{notice}</span><button type="button" aria-label="إخفاء الرسالة" onClick={() => setNotice('')}>×</button></div>}
        {scheduleError && <div className="storage-error" role="alert"><span>{scheduleError}</span><button type="button" className="text-action" onClick={retryScheduleSave}>إعادة حفظ الجدول</button></div>}
      </section>
      <TeachingProgressPanel courses={progress.courses} onManage={manageCourse} />
      {!selectedSession && !managingCourse && <StorageNotice error={storageError} onRetry={retrySave} />}
      {editing && <LessonForm key={editing.id || `${editing.day}-${editing.period}`} lesson={editing} items={items} onSave={save} onClose={() => setEditing(null)} lockedSlots={lockedSlots} />}
      {selectedSession && progress.courses[selectedSession.courseId] && <SessionDetails
        key={selectedSession.key}
        session={selectedSession}
        course={progress.courses[selectedSession.courseId]}
        onClose={() => setSelectedKey(null)}
        onComplete={() => update(current => completeSession(current, selectedSession.key, items, new Date()))}
        onDefer={() => update(current => deferSession(current, selectedSession.key, items, new Date()))}
        onUndo={() => update(current => undoSession(current, selectedSession.courseId, selectedSession.key))}
        onManage={() => manageCourse(selectedSession.courseId)}
        storageError={storageError}
        onRetrySave={retrySave}
      />}
      {managingCourse && <CourseManager
        key={managingCourse}
        courseId={managingCourse}
        course={progress.courses[managingCourse]}
        update={update}
        onClose={() => setManagingCourse(null)}
        storageError={storageError}
        onRetrySave={retrySave}
      />}
    </>
  )
}

export default TimetablePage
