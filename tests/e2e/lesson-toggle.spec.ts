import { expect, test } from '@playwright/test'
import { addChildren, addDailyAcademy } from './helpers'

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-11-04T09:00:00+09:00'))
})

test('출석 상태: 고른 단추를 한 번 더 누르면 취소, 저장하면 처음 상태로', async ({ page }) => {
  await addChildren(page, ['첫째'])
  await addDailyAcademy(page, { name: '수학학원', start: '16:00', end: '17:00' })
  const sheet = page.getByRole('dialog', { name: '수업 기록' })
  const row = page.locator('.day-panel .list-button').first()

  // 내일(예정) 수업을 결석으로 잘못 눌렀다가 다시 눌러 취소 → 저장할 것이 없어 저장 단추가 꺼짐
  await page.goto('/#/calendar?date=2026-11-05')
  await row.click()
  const absent = sheet.getByRole('radio', { name: '결석' })
  await absent.check()
  await expect(sheet.getByText('저장하면 보강 항목이 생깁니다.', { exact: false })).toBeVisible()
  await sheet.locator('.segment', { hasText: '결석' }).click()
  await expect(absent).not.toBeChecked()
  await expect(sheet.getByText('고른 것을 한 번 더 누르면 취소됩니다.', { exact: false })).toBeVisible()
  await expect(sheet.getByRole('button', { name: '저장' })).toBeDisabled()

  // 휴강으로 저장 → 다시 열어 휴강을 한 번 더 눌러 취소하고 저장 → 예정으로 돌아가고 보강도 없어짐
  await sheet.getByRole('radio', { name: '휴강' }).check()
  await sheet.getByRole('button', { name: '저장' }).click()
  await expect(row).toContainText('휴강')
  await row.click()
  await sheet.locator('.segment', { hasText: '휴강' }).click()
  await expect(sheet.getByText('선택을 취소했습니다. 저장하면 기록을 지우고 처음 상태(예정)로 돌아갑니다.')).toBeVisible()
  await expect(sheet.getByText('저장하면 이 수업의 보강이 지워집니다.')).toBeVisible()
  await sheet.getByRole('button', { name: '저장' }).click()
  await expect(sheet).toBeHidden()
  await expect(row).toContainText('예정')
  await page.goto('/#/makeups')
  await expect(page.getByText('11월 5일 (목) 휴강분')).toHaveCount(0)
})
