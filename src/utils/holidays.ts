import { addDays, dateParts, makeDate, weekdayOf, type DateStr } from './date'

/**
 * 한국 공휴일(빨간날). 달력 표시에만 쓰고, 수업·휴강·회차 계산에는 쓰지 않습니다.
 *
 * - 양력 공휴일과 대체공휴일은 규칙으로 계산합니다.
 * - 설날·부처님오신날·추석은 음력이라 해마다 양력 날짜를 표로 둡니다. (한국천문연구원 음력 기준, korean-lunar-calendar로 계산)
 * - 선거일·임시공휴일은 미리 알 수 없어서 정해진 것만 넣습니다. 새로 정해지면 아래 표에 더하고 업데이트합니다.
 * - 표에 없는 해(2025년 전, 2030년 뒤)는 공휴일 표시가 없습니다. (해마다 늘림)
 */
const LUNAR: Record<number, { seollal: DateStr; buddha: DateStr; chuseok: DateStr }> = {
  2025: { seollal: '2025-01-29', buddha: '2025-05-05', chuseok: '2025-10-06' },
  2026: { seollal: '2026-02-17', buddha: '2026-05-24', chuseok: '2026-09-25' },
  2027: { seollal: '2027-02-07', buddha: '2027-05-13', chuseok: '2027-09-15' },
  2028: { seollal: '2028-01-27', buddha: '2028-05-02', chuseok: '2028-10-03' },
  2029: { seollal: '2029-02-13', buddha: '2029-05-20', chuseok: '2029-09-22' },
  2030: { seollal: '2030-02-03', buddha: '2030-05-09', chuseok: '2030-09-12' },
}

/** 선거일, 임시공휴일 */
const SPECIAL: Record<DateStr, string> = {
  '2025-01-27': '임시공휴일',
  '2025-06-03': '대통령선거',
  '2026-06-03': '지방선거',
  '2028-04-12': '국회의원선거',
}

export const HOLIDAY_YEARS = { from: 2025, to: 2030 }

/** 대체공휴일이 있는 날인지 (신정·현충일·선거일은 없음) */
type Kind = 'fixed' | 'substitutable' | 'lunarBreak'

interface Base {
  date: DateStr
  name: string
  kind: Kind
  /** 설·추석 연휴의 마지막 날 (대체공휴일은 연휴 다음부터) */
  breakEnd?: DateStr
}

function baseHolidays(year: number): Base[] {
  const lunar = LUNAR[year]
  if (!lunar) return []
  const fixed = (month: number, day: number, name: string, kind: Kind = 'substitutable'): Base => ({
    date: makeDate(year, month, day),
    name,
    kind,
  })
  // 설·추석은 전날·당일·다음날 사흘
  const lunarBreak = (day: DateStr, name: string): Base[] =>
    [-1, 0, 1].map((offset) => ({
      date: addDays(day, offset),
      name: offset === 0 ? name : `${name} 연휴`,
      kind: 'lunarBreak',
      breakEnd: addDays(day, 1),
    }))
  return [
    fixed(1, 1, '신정', 'fixed'),
    ...lunarBreak(lunar.seollal, '설날'),
    fixed(3, 1, '삼일절'),
    fixed(5, 5, '어린이날'),
    { date: lunar.buddha, name: '부처님오신날', kind: 'substitutable' },
    fixed(6, 6, '현충일', 'fixed'),
    fixed(8, 15, '광복절'),
    ...lunarBreak(lunar.chuseok, '추석'),
    fixed(10, 3, '개천절'),
    fixed(10, 9, '한글날'),
    fixed(12, 25, '성탄절'),
    ...Object.entries(SPECIAL)
      .filter(([date]) => dateParts(date).year === year)
      .map(([date, name]): Base => ({ date, name, kind: 'fixed' })),
  ]
}

/**
 * 그해 공휴일 (날짜 → 이름). 대체공휴일 규칙 (공휴일에 관한 법률 시행령 제3조):
 * - 설·추석 연휴가 일요일이나 다른 공휴일과 겹치면 연휴 다음의 첫 평일
 * - 삼일절·어린이날·부처님오신날·광복절·개천절·한글날·성탄절이 토·일요일이나 다른 공휴일과 겹치면 다음 첫 평일
 * - 신정·현충일은 대체공휴일이 없음
 */
function holidaysOfYear(year: number): Map<DateStr, string> {
  const bases = baseHolidays(year)
  const byDate = new Map<DateStr, Base[]>()
  for (const base of bases) byDate.set(base.date, [...(byDate.get(base.date) ?? []), base])

  // 대체공휴일을 줘야 하는 경우와, 그 다음 날부터 찾을 날짜
  const triggers: DateStr[] = []
  for (const [date, list] of byDate) {
    const weekday = weekdayOf(date)
    const lunarDay = list.find((base) => base.kind === 'lunarBreak')
    const from = lunarDay?.breakEnd ?? date
    const canSubstitute = list.some((base) => base.kind !== 'fixed')
    if (!canSubstitute) continue
    let lost = list.length - 1
    if (weekday === 0) lost++
    else if (weekday === 6 && list.some((base) => base.kind === 'substitutable')) lost++
    for (let i = 0; i < lost; i++) triggers.push(from)
  }

  const result = new Map<DateStr, string>()
  for (const [date, list] of byDate) result.set(date, list.map((base) => base.name).join(' · '))
  for (const from of triggers.sort()) {
    let date = addDays(from, 1)
    while (weekdayOf(date) === 0 || weekdayOf(date) === 6 || result.has(date)) date = addDays(date, 1)
    result.set(date, '대체공휴일')
  }
  return result
}

const cache = new Map<number, Map<DateStr, string>>()

/** 공휴일이면 이름, 아니면 undefined. 예: '성탄절', '추석 연휴', '대체공휴일' */
export function holidayName(date: DateStr): string | undefined {
  const { year } = dateParts(date)
  let holidays = cache.get(year)
  if (!holidays) {
    holidays = holidaysOfYear(year)
    cache.set(year, holidays)
  }
  return holidays.get(date)
}

/** 달력 날짜 색 클래스: 공휴일은 빨강(is-holiday), 그 밖에는 요일(wd-0 일요일 빨강, wd-6 토요일 파랑) */
export function dayColorClass(date: DateStr): string {
  return holidayName(date) ? `wd-${weekdayOf(date)} is-holiday` : `wd-${weekdayOf(date)}`
}
