import { describe, expect, it } from 'vitest'
import { addDays } from './date'
import { dayColorClass, holidayName } from './holidays'

function holidaysOf(year: number): string[] {
  const result: string[] = []
  for (let date = `${year}-01-01`; date <= `${year}-12-31`; date = addDays(date, 1)) {
    const name = holidayName(date)
    if (name) result.push(`${date.slice(5)} ${name}`)
  }
  return result
}

describe('공휴일 (빨간날)', () => {
  it('2025년: 정부 발표와 같음 (어린이날·부처님오신날 겹침, 추석 일요일 대체공휴일)', () => {
    expect(holidaysOf(2025)).toEqual([
      '01-01 신정',
      '01-27 임시공휴일',
      '01-28 설날 연휴',
      '01-29 설날',
      '01-30 설날 연휴',
      '03-01 삼일절',
      '03-03 대체공휴일',
      '05-05 어린이날 · 부처님오신날',
      '05-06 대체공휴일',
      '06-03 대통령선거',
      '06-06 현충일',
      '08-15 광복절',
      '10-03 개천절',
      '10-05 추석 연휴',
      '10-06 추석',
      '10-07 추석 연휴',
      '10-08 대체공휴일',
      '10-09 한글날',
      '12-25 성탄절',
    ])
  })

  it('2026년: 삼일절·부처님오신날(일), 광복절·개천절(토) 대체공휴일, 추석이 토요일까지면 대체 없음', () => {
    expect(holidaysOf(2026)).toEqual([
      '01-01 신정',
      '02-16 설날 연휴',
      '02-17 설날',
      '02-18 설날 연휴',
      '03-01 삼일절',
      '03-02 대체공휴일',
      '05-05 어린이날',
      '05-24 부처님오신날',
      '05-25 대체공휴일',
      '06-03 지방선거',
      '06-06 현충일',
      '08-15 광복절',
      '08-17 대체공휴일',
      '09-24 추석 연휴',
      '09-25 추석',
      '09-26 추석 연휴',
      '10-03 개천절',
      '10-05 대체공휴일',
      '10-09 한글날',
      '12-25 성탄절',
    ])
  })

  it('2027년: 설날이 일요일이면 연휴 다음 평일, 토요일 성탄절은 월요일', () => {
    const list = holidaysOf(2027)
    expect(list).toContain('02-07 설날')
    expect(list).toContain('02-09 대체공휴일')
    expect(list).toContain('08-16 대체공휴일')
    expect(list).toContain('10-04 대체공휴일')
    expect(list).toContain('10-11 대체공휴일')
    expect(list).toContain('12-27 대체공휴일')
  })

  it('2028년: 추석 연휴와 개천절이 겹치면 대체공휴일 하루', () => {
    const list = holidaysOf(2028)
    expect(list).toContain('10-03 추석 · 개천절')
    expect(list).toContain('10-05 대체공휴일')
    expect(list.filter((item) => item.startsWith('10-0'))).toEqual([
      '10-02 추석 연휴',
      '10-03 추석 · 개천절',
      '10-04 추석 연휴',
      '10-05 대체공휴일',
      '10-09 한글날',
    ])
  })

  it('표에 있는 해(2025~2030)만, 평일은 공휴일 아님, 색 클래스', () => {
    expect(holidaysOf(2030).length).toBeGreaterThan(14)
    expect(holidaysOf(2031)).toEqual([])
    expect(holidayName('2026-12-24')).toBeUndefined()
    expect(dayColorClass('2026-12-25')).toBe('wd-5 is-holiday')
    expect(dayColorClass('2026-12-24')).toBe('wd-4')
  })
})
