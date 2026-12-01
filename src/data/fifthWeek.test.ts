import { describe, expect, it } from 'vitest'
import { defaultMakeupRule } from './academyRules'
import { fifthWeekChanges, fifthWeekLessonId } from './fifthWeek'
import { buildLessonViews } from './lessonPlan'
import { makeupSyncChanges } from './makeupChanges'
import { applyChanges, emptyDatabase } from './storage'
import type { Academy, Database, FifthWeekOff, Lesson, MakeupRule } from './types'

// 2026년 12월: 화요일 1·8·15·22·29일, 목요일 3·10·17·24·31일 (5번), 토요일 5~26일 (4번)
function academy(fifthWeekOff?: FifthWeekOff, rule: Partial<MakeupRule> = {}): Academy {
  return {
    id: 'math',
    childId: 'c1',
    name: '수학학원',
    color: '#3b82f6',
    memo: '',
    order: 0,
    startedOn: '2026-10-01',
    schedules: [
      {
        id: 's1',
        startsOn: '2026-10-01',
        value: [
          { weekday: 1, start: '17:00', end: '18:00' },
          { weekday: 2, start: '17:00', end: '18:00' },
          { weekday: 4, start: '17:00', end: '18:00' },
          { weekday: 0, start: '10:00', end: '11:00' },
        ],
      },
    ],
    fees: [{ id: 'f1', startsOn: '2026-10-01', value: { type: 'monthly', amount: 250_000, dueDay: 5 } }],
    makeupRule: { ...defaultMakeupRule(), ...rule },
    fifthWeekOff,
    createdAt: '',
    updatedAt: '',
  }
}

const DECEMBER: FifthWeekOff = { since: '2026-12-01', makeup: false }

function record(date: string, status: Lesson['status'], id = date): Lesson {
  return { id, academyId: 'math', date, status, memo: '', createdAt: '', updatedAt: '' }
}

function db(academies: Academy[], lessons: Lesson[] = []): Database {
  return { ...emptyDatabase(), academies, lessons }
}

describe('5주차 휴강 (수업 목록)', () => {
  it('옵션을 켜지 않으면 5주차도 수업', () => {
    const views = buildLessonViews([academy()], [], '2026-12-29', '2026-12-31', '2026-12-01')
    expect(views.map((v) => [v.date, v.status, v.autoCancelled])).toEqual([
      ['2026-12-29', 'planned', false],
      ['2026-12-31', 'planned', false],
    ])
  })

  it('켜면 그 달의 5번째 같은 요일(29~31일)만 휴강, 켠 달 전은 그대로', () => {
    const views = buildLessonViews([academy(DECEMBER)], [], '2026-11-28', '2026-12-31', '2026-12-01')
    expect(views.filter((v) => v.status === 'cancelled').map((v) => v.date)).toEqual(['2026-12-29', '2026-12-31'])
    // 11월 30일(5번째 월요일)은 켜기 전 달이라 수업
    expect(views.find((v) => v.date === '2026-11-30')).toMatchObject({ status: 'attended', assumed: true })
    expect(views.find((v) => v.date === '2026-12-22')?.status).toBe('planned')
  })

  it('주말 수업도 5번째면 휴강', () => {
    // 2027년 1월 일요일: 3·10·17·24·31일
    const views = buildLessonViews([academy(DECEMBER)], [], '2027-01-24', '2027-01-31', '2026-12-01')
    expect(views.filter((v) => v.status === 'cancelled').map((v) => v.date)).toEqual(['2027-01-31'])
  })

  it('지난 5주차 휴강도 출석으로 보지 않음', () => {
    const [view] = buildLessonViews([academy(DECEMBER)], [], '2026-12-29', '2026-12-29', '2027-01-05')
    expect(view).toMatchObject({ status: 'cancelled', assumed: false, autoCancelled: true })
  })

  it('휴강하지 않기로 한 날(exceptions)은 평소처럼 수업, 자동 기록·보강도 지움', () => {
    const rule = { since: '2026-12-01', makeup: true }
    const [view] = buildLessonViews([academy({ ...rule, exceptions: ['2026-12-31'] })], [], '2026-12-31', '2026-12-31', '2026-12-01')
    expect(view).toMatchObject({ status: 'planned', autoCancelled: false })
    const on = db([academy(rule)])
    const created = applyChanges(on, fifthWeekChanges(on, '2026-12-01', 'now'))
    const excepted = { ...created, academies: [academy({ ...rule, exceptions: ['2026-12-31'] })] }
    const changes = fifthWeekChanges(excepted, '2026-12-01', 'now')
    expect(changes.map((change) => change.type === 'remove' && change.collection)).toEqual(['lessons', 'makeups'])
  })

  it('실제로 수업해서 출석으로 기록하면 출석', () => {
    const [view] = buildLessonViews([academy(DECEMBER)], [record('2026-12-29', 'attended')], '2026-12-29', '2026-12-29', '2027-01-05')
    expect(view).toMatchObject({ status: 'attended', autoCancelled: false })
  })
})

describe('5주차 휴강 보강', () => {
  it('보강을 켜면 이번 달까지의 5주차 휴강에 휴강 기록과 보강을 만들고, 다시 맞춰도 그대로', () => {
    const data = db([academy({ since: '2026-12-01', makeup: true })])
    const changes = fifthWeekChanges(data, '2026-12-01', 'now')
    const lessons = changes.flatMap((change) => (change.type === 'put' && change.collection === 'lessons' ? [change.item] : []))
    const makeups = changes.flatMap((change) => (change.type === 'put' && change.collection === 'makeups' ? [change.item] : []))
    expect(lessons.map((lesson) => [lesson.date, lesson.status])).toEqual([
      ['2026-12-29', 'cancelled'],
      ['2026-12-31', 'cancelled'],
    ])
    expect(makeups.map((makeup) => [makeup.missedOn, makeup.reason, makeup.deadline, makeup.lessonId])).toEqual([
      ['2026-12-29', 'cancelled', '2027-01-12', fifthWeekLessonId('math', '2026-12-29')],
      ['2026-12-31', 'cancelled', '2027-01-14', fifthWeekLessonId('math', '2026-12-31')],
    ])
    expect(fifthWeekChanges(applyChanges(data, changes), '2026-12-01', 'now')).toEqual([])
    // 다음 달이 되면 그 달 것이 생깁니다. (1월 31일 일요일)
    const january = fifthWeekChanges(applyChanges(data, changes), '2027-01-01', 'now')
    expect(january.filter((change) => change.type === 'put' && change.collection === 'lessons').length).toBe(1)
  })

  it('보강을 끄면 휴강 기록 없이 날짜로만 휴강', () => {
    expect(fifthWeekChanges(db([academy(DECEMBER)]), '2026-12-01', 'now')).toEqual([])
  })

  it('그날 기록이 이미 있으면(출석으로 바꿈 등) 만들지 않음', () => {
    const data = db([academy({ since: '2026-12-01', makeup: true })], [record('2026-12-29', 'attended', 'mine')])
    const changes = fifthWeekChanges(data, '2026-12-01', 'now')
    expect(changes.map((change) => (change.type === 'put' ? change.item.id : ''))).not.toContain(fifthWeekLessonId('math', '2026-12-29'))
    expect(changes.length).toBe(2)
  })

  it('옵션을 끄면 자동 기록과 보강을 지우고, 출석으로 바꾼 것과 다녀온 보강은 둠', () => {
    const on = db([academy({ since: '2026-12-01', makeup: true })])
    const created = applyChanges(on, fifthWeekChanges(on, '2026-12-01', 'now'))
    const id29 = fifthWeekLessonId('math', '2026-12-29')
    const id31 = fifthWeekLessonId('math', '2026-12-31')
    const edited: Database = {
      ...created,
      academies: [academy()],
      // 29일은 출석으로 바꿈
      lessons: created.lessons.map((lesson) => (lesson.id === id29 ? { ...lesson, status: 'attended' } : lesson)),
    }
    const changes = fifthWeekChanges(edited, '2026-12-01', 'now')
    expect(changes).toEqual([
      { type: 'remove', collection: 'lessons', id: id31 },
      { type: 'remove', collection: 'makeups', id: created.makeups.find((makeup) => makeup.lessonId === id31)!.id },
    ])

    const done: Database = {
      ...created,
      academies: [academy()],
      makeups: created.makeups.map((makeup) => ({ ...makeup, status: 'done' })),
    }
    expect(fifthWeekChanges(done, '2026-12-01', 'now')).toEqual([])
  })

  it('5주차 휴강일에 휴강을 기록하면 보강은 "5주차 휴강도 보강"을 따름', () => {
    const lesson = record('2026-12-29', 'cancelled', 'l1')
    const off = db([academy({ since: '2026-12-01', makeup: false }, { forCancellation: true })])
    expect(makeupSyncChanges(off, 'l1', lesson, 'now')).toEqual([])
    const on = db([academy({ since: '2026-12-01', makeup: true }, { forCancellation: false })])
    expect(makeupSyncChanges(on, 'l1', lesson, 'now')).toHaveLength(1)
    // 5주차가 아닌 날은 원래 규칙대로
    expect(makeupSyncChanges(on, 'l1', record('2026-12-22', 'cancelled', 'l1'), 'now')).toEqual([])
  })
})
