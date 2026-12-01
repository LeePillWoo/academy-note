import { expect, test } from '@playwright/test'
import { addChildren, addDailyAcademy } from './helpers'

// 오늘을 2026-12-01(화) 오전 9시로 고정합니다. 12월은 29~31일이 5번째 화·수·목요일입니다.
test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-01T09:00:00+09:00'))
})

test('5주차 휴강: 켠 달부터 29~31일 자동 휴강, 보강 생성, 실제 수업한 날은 출석으로', async ({ page }, testInfo) => {
  await addChildren(page, ['첫째'])
  // 11월 1일부터 매일 수업 (11월 30일은 5번째 월요일)
  await addDailyAcademy(page, { name: '수학학원', start: '16:00', end: '17:00' })

  const lessonSheet = page.getByRole('dialog', { name: '수업 기록' })
  const dayRows = page.locator('.day-panel .list-button')

  // 옵션을 켜기 전에는 12월 29일도 수업
  await page.goto('/#/calendar?date=2026-12-29')
  await expect(dayRows.first()).not.toContainText('휴강')

  // ── 학원 설정에서 5주차 휴강과 보강 켜기 ──
  await page.goto('/#/settings/academies')
  await page.getByRole('link', { name: /수학학원/ }).click()
  await expect(page.getByRole('checkbox', { name: '5주차 휴강도 보강' })).toHaveCount(0)
  await page.getByRole('checkbox', { name: '5주차는 휴강이에요' }).check()
  await expect(page.getByText('이번 달부터 적용합니다.')).toBeVisible()
  await page.getByRole('checkbox', { name: '5주차 휴강도 보강' }).check()
  await page.screenshot({ path: testInfo.outputPath('1-setting.png'), fullPage: true })
  await page.getByRole('button', { name: '저장' }).click()
  await expect(page.getByRole('heading', { name: '학원 수정' })).toHaveCount(0)

  // 다시 열면 적용 시작 달이 보임
  await page.getByRole('link', { name: /수학학원/ }).click()
  await expect(page.getByText('2026년 12월부터 적용 중입니다.')).toBeVisible()
  await page.getByRole('button', { name: '취소' }).click()

  // ── 달력: 29~31일은 휴강, 28일과 켜기 전 달(11월 30일)은 그대로 ──
  for (const date of ['2026-12-29', '2026-12-30', '2026-12-31']) {
    await page.goto(`/#/calendar?date=${date}`)
    await expect(dayRows.first()).toContainText('휴강')
  }
  await page.goto('/#/calendar?date=2026-12-28')
  await expect(dayRows.first()).not.toContainText('휴강')
  await page.goto('/#/calendar?date=2026-11-30')
  await expect(dayRows.first()).not.toContainText('휴강')

  // ── 보강 3개가 생김 ──
  await page.goto('/#/makeups')
  await expect(page.getByText('12월 29일 (화) 휴강분')).toBeVisible()
  await expect(page.getByText('12월 31일 (목) 휴강분')).toBeVisible()

  // ── 29일은 실제로 수업함: 출석으로 바꾸면 보강도 없어짐 ──
  await page.goto('/#/calendar?date=2026-12-29')
  await dayRows.first().click()
  await expect(lessonSheet.getByText('5주차 휴강일입니다.')).toBeVisible()
  await expect(lessonSheet.getByRole('radio', { name: '휴강' })).toBeChecked()
  await lessonSheet.getByRole('radio', { name: '출석' }).check()
  await expect(lessonSheet.getByText('저장하면 이 수업의 보강이 지워집니다.')).toBeVisible()
  await page.screenshot({ path: testInfo.outputPath('2-lesson-sheet.png') })
  await lessonSheet.getByRole('button', { name: '저장' }).click()
  await expect(lessonSheet).toBeHidden()
  await expect(dayRows.first()).toContainText('출석')

  await page.goto('/#/makeups')
  await expect(page.getByText('12월 29일 (화) 휴강분')).toHaveCount(0)
  await expect(page.getByText('12월 30일 (수) 휴강분')).toBeVisible()

  // ── 31일은 선생님과 합의해 휴강하지 않기로 함: 휴강을 한 번 더 눌러 취소하고 저장 → 예정, 보강도 없어짐 ──
  await page.goto('/#/calendar?date=2026-12-31')
  await dayRows.first().click()
  await lessonSheet.locator('.segment', { hasText: '휴강' }).click()
  await expect(lessonSheet.getByRole('radio', { name: '휴강' })).not.toBeChecked()
  await expect(lessonSheet.getByText('저장하면 이날은 5주차 휴강을 풀고 평소처럼 수업(예정)으로 둡니다.', { exact: false })).toBeVisible()
  await lessonSheet.getByRole('button', { name: '저장' }).click()
  await expect(lessonSheet).toBeHidden()
  await expect(dayRows.first()).toContainText('예정')
  await expect(dayRows.first()).not.toContainText('휴강')
  // 다시 열어도 그대로 (5주차 휴강 안내 없음, 아무것도 안 골라짐)
  await dayRows.first().click()
  await expect(lessonSheet.getByText('5주차 휴강일입니다.', { exact: false })).toHaveCount(0)
  await expect(lessonSheet.getByRole('radio', { name: '휴강' })).not.toBeChecked()
  await lessonSheet.getByRole('button', { name: '취소' }).click()
  await page.goto('/#/makeups')
  await expect(page.getByText('12월 31일 (목) 휴강분')).toHaveCount(0)
  await expect(page.getByText('12월 30일 (수) 휴강분')).toBeVisible()

  // 학원 설정을 다시 저장해도 풀어 둔 날은 그대로
  await page.goto('/#/settings/academies')
  await page.getByRole('link', { name: /수학학원/ }).click()
  await page.getByRole('button', { name: '저장' }).click()
  await expect(page.getByRole('heading', { name: '학원 수정' })).toHaveCount(0)
  await page.goto('/#/calendar?date=2026-12-31')
  await expect(dayRows.first()).toContainText('예정')
})
