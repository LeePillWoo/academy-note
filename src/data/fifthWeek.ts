import { endOfMonth, type DateStr } from '../utils/date'
import { isFifthWeekOff } from './academyRules'
import { plannedLessons } from './lessonPlan'
import { makeupDeadline } from './makeupRules'
import type { Change, Database, Lesson, Makeup } from './types'

/**
 * 5주차 휴강의 보강 맞추기.
 *
 * 5주차 휴강 자체는 기록 없이 날짜로 계산합니다. (lessonPlan.ts)
 * 다만 보강은 날짜를 잡고 완료를 남겨야 해서 저장해야 하므로, '5주차 휴강도 보강'을 켠 학원은
 * 이번 달까지의 5주차 휴강을 휴강 기록과 보강으로 만들어 둡니다. 달이 바뀌면 그 달 것이 생깁니다.
 *
 * id를 학원과 날짜로 정해 두어, 가족 공유로 두 폰이 같이 만들어도 하나로 합쳐집니다.
 */
const PREFIX = 'fifth-week|'

export function fifthWeekLessonId(academyId: string, date: DateStr): string {
  return `${PREFIX}${academyId}|${date}`
}

function fifthWeekMakeupId(academyId: string, date: DateStr): string {
  return `${PREFIX}makeup|${academyId}|${date}`
}

/** 5주차 휴강으로 자동으로 만든 기록인지 */
export function isFifthWeekRecord(lesson: Lesson): boolean {
  return lesson.id.startsWith(PREFIX)
}

/**
 * 만들어야 할 5주차 휴강 기록·보강과, 더는 맞지 않는 자동 기록(옵션·보강을 끔, 일정이 바뀜)을 지우는 변경.
 * 할 일이 없으면 빈 목록입니다.
 * - 그날 이미 다른 기록(출석으로 바꿈, 직접 휴강 기록 등)이 있으면 만들지 않습니다.
 * - 자동 기록을 출석·결석으로 바꿨거나 보강을 다녀왔으면 지우지 않습니다.
 */
export function fifthWeekChanges(data: Database, todayStr: DateStr, now: string): Change[] {
  const changes: Change[] = []
  const until = endOfMonth(todayStr)
  const recorded = new Set(data.lessons.filter((lesson) => lesson.status !== 'makeup').map((lesson) => `${lesson.academyId}|${lesson.date}`))
  const wanted = new Set<string>()

  for (const academy of data.academies) {
    const rule = academy.fifthWeekOff
    if (!rule?.makeup) continue
    for (const planned of plannedLessons(academy, rule.since, until)) {
      if (!isFifthWeekOff(academy, planned.date)) continue
      const id = fifthWeekLessonId(academy.id, planned.date)
      wanted.add(id)
      if (recorded.has(`${academy.id}|${planned.date}`)) continue
      const lesson: Lesson = {
        id,
        academyId: academy.id,
        date: planned.date,
        start: planned.start,
        end: planned.end,
        status: 'cancelled',
        memo: '5주차 휴강',
        createdAt: now,
        updatedAt: now,
      }
      const makeup: Makeup = {
        id: fifthWeekMakeupId(academy.id, planned.date),
        academyId: academy.id,
        lessonId: id,
        missedOn: planned.date,
        reason: 'cancelled',
        deadline: makeupDeadline(academy.makeupRule, planned.date),
        status: 'open',
        memo: '',
        createdAt: now,
        updatedAt: now,
      }
      changes.push({ type: 'put', collection: 'lessons', item: lesson }, { type: 'put', collection: 'makeups', item: makeup })
    }
  }

  for (const lesson of data.lessons) {
    if (!isFifthWeekRecord(lesson) || wanted.has(lesson.id) || lesson.status !== 'cancelled') continue
    const makeup = data.makeups.find((item) => item.lessonId === lesson.id)
    if (makeup?.status === 'done') continue
    changes.push({ type: 'remove', collection: 'lessons', id: lesson.id })
    if (makeup) changes.push({ type: 'remove', collection: 'makeups', id: makeup.id })
  }
  return changes
}
