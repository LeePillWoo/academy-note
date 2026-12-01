import { useData } from './DataProvider'
import { newId, nowIso } from './id'
import type { LessonView } from './lessonPlan'
import { isFifthWeekOff } from './academyRules'
import { makeupSyncChanges } from './makeupChanges'
import type { Change, Lesson, LessonStatus } from './types'

/** 수업 기록과 기록을 바꾸는 기능. 결석·휴강을 기록하면 보강도 함께 맞춥니다. */
export function useLessons() {
  const { data, apply, update } = useData()

  /** 수업에 출석/결석/휴강을 기록합니다. 이미 기록이 있으면 고칩니다. */
  async function recordLesson(view: LessonView, status: Exclude<LessonStatus, 'makeup'>, memo: string) {
    const now = nowIso()
    const lesson: Lesson = view.record
      ? { ...view.record, status, memo, updatedAt: now }
      : {
          id: newId(),
          academyId: view.academyId,
          date: view.date,
          start: view.start,
          end: view.end,
          status,
          memo,
          createdAt: now,
          updatedAt: now,
        }
    await apply([{ type: 'put', collection: 'lessons', item: lesson }, ...makeupSyncChanges(data, lesson.id, lesson, now)])
  }

  /** 기록을 지워 처음 상태(지난 수업은 출석, 앞으로는 예정)로 되돌립니다. 연결된 보강도 지웁니다. */
  async function clearLesson(id: string) {
    await apply([{ type: 'remove', collection: 'lessons', id }, ...makeupSyncChanges(data, id, null, nowIso())])
  }

  /**
   * 고른 것 없이 저장: 기록을 지우고 평소 수업(예정, 지난 수업은 자동 출석)으로 둡니다.
   * 5주차 휴강일이면 그날만 5주차 휴강에서 빼서 수업으로 둡니다. (선생님과 합의해 휴강하지 않기로 한 날)
   */
  async function resetLesson(view: LessonView) {
    await update((latest) => {
      const now = nowIso()
      const changes: Change[] = []
      const academy = latest.academies.find((item) => item.id === view.academyId)
      if (academy?.fifthWeekOff && isFifthWeekOff(academy, view.date)) {
        const exceptions = [...(academy.fifthWeekOff.exceptions ?? []), view.date].sort()
        changes.push({
          type: 'put',
          collection: 'academies',
          item: { ...academy, fifthWeekOff: { ...academy.fifthWeekOff, exceptions }, updatedAt: now },
        })
      }
      const record = view.record && latest.lessons.find((lesson) => lesson.id === view.record!.id)
      if (record) changes.push({ type: 'remove', collection: 'lessons', id: record.id }, ...makeupSyncChanges(latest, record.id, null, now))
      return changes
    })
  }

  return { lessons: data.lessons, recordLesson, clearLesson, resetLesson }
}
