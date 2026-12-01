import { expect, test } from '@playwright/test'
import { addChildren, addDailyAcademy } from './helpers'

// 오늘을 2026-12-01(화)로 고정합니다. 12월 25일(금)은 성탄절입니다.
test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-01T09:00:00+09:00'))
})

test('공휴일(빨간날): 달력 숫자 빨강, 날짜 제목에 이름, 넓은 화면은 칸 안에도, 날짜 고르기 창도 빨강', async ({ page }, testInfo) => {
  await addChildren(page, ['첫째'])
  await addDailyAcademy(page, { name: '수학학원', start: '16:00', end: '17:00' })

  await page.goto('/#/calendar?date=2026-12-25&view=month')
  const christmas = page.getByRole('button', { name: /^2026년 12월 25일 \(금\), 성탄절/ })
  await expect(christmas).toHaveClass(/is-holiday/)
  // 평일은 그대로
  await expect(page.getByRole('button', { name: /^2026년 12월 24일 \(목\)/ })).not.toHaveClass(/is-holiday/)
  // 고른 날 제목에 이름
  await expect(page.locator('.day-panel .day-title')).toContainText('12월 25일 (금)· 성탄절')
  // 공휴일이어도 수업은 그대로 (학원 휴강과 관계없음)
  await expect(page.locator('.day-panel .list-button').first()).toContainText('수학학원')

  // 칸 안의 이름: 768px 이상에서만
  const name = christmas.locator('.day-holiday')
  if ((page.viewportSize()?.width ?? 0) >= 768) await expect(name).toBeVisible()
  else await expect(name).toBeHidden()
  await page.screenshot({ path: testInfo.outputPath('calendar.png'), fullPage: true })

  // 주 보기: 성탄절 제목이 빨강
  await page.goto('/#/calendar?date=2026-12-25&view=week')
  await expect(page.locator('.week-day h2', { hasText: '12월 25일' })).toHaveClass(/is-holiday/)

  // 날짜 고르기 창(학원 수강 시작일)에서도 빨강, 이름은 칸 안에 안 나옴
  await page.goto('/#/settings/academies/new')
  await page.getByRole('button', { name: /수강 시작일/ }).click()
  const picker = page.getByRole('dialog', { name: '수강 시작일 고르기' })
  const pickerDay = picker.getByRole('button', { name: /^2026년 12월 25일 \(금\), 성탄절/ })
  await expect(pickerDay).toHaveClass(/is-holiday/)
  await expect(pickerDay.locator('.day-holiday')).toHaveCount(0)
})
