import { expect, test } from '@playwright/test'

const API = 'https://api.github.com/repos/LeePillWoo/academy-note/releases/latest'
const apkUrl = 'https://github.com/LeePillWoo/academy-note/releases/download/v9.9.0/academy-note.apk'

test('설정 > 업데이트 확인: 누를 때만 확인, 최신·새 버전·실패 안내', async ({ page }, testInfo) => {
  let calls = 0
  let reply: { status: number; body?: unknown } = { status: 200, body: { tag_name: 'v1.0.0', assets: [{ name: 'academy-note.apk', browser_download_url: apkUrl }] } }
  await page.route(API, (route) => {
    calls++
    return route.fulfill({ status: reply.status, contentType: 'application/json', body: JSON.stringify(reply.body ?? {}) })
  })

  await page.goto('/#/settings')
  const card = page.locator('.update-card')
  await expect(card.getByRole('heading')).toHaveText(/^앱 버전 \d+\.\d+\.\d+$/)
  // 화면을 열기만 해서는 확인하지 않음
  expect(calls).toBe(0)

  // 같거나 낮은 버전이면 최신
  await card.getByRole('button', { name: '업데이트 확인' }).click()
  await expect(card.getByText('최신 버전입니다.')).toBeVisible()
  expect(calls).toBe(1)

  // 새 버전이 있으면 바뀐 점과 받기 단추 (웹에서는 APK 내려받기 링크)
  reply = {
    status: 200,
    body: {
      tag_name: 'v9.9.0',
      name: '학원노트 v9.9.0',
      body: '## 바뀐 점\n\n### 새 기능\n**좋은** 기능입니다.\n\n## 설치\n\n기존 버전 위에',
      assets: [{ name: 'academy-note.apk', browser_download_url: apkUrl }],
    },
  }
  await card.getByRole('button', { name: '업데이트 확인' }).click()
  await expect(card.getByText('새 버전 9.9.0')).toBeVisible()
  await expect(card.locator('.update-notes')).toHaveText('새 기능\n좋은 기능입니다.')
  await expect(card.getByRole('link', { name: 'APK 내려받기' })).toHaveAttribute('href', apkUrl)
  await page.screenshot({ path: testInfo.outputPath('update.png'), fullPage: true })

  // 실패하면 다시 누르라는 안내
  reply = { status: 500 }
  await card.getByRole('button', { name: '업데이트 확인' }).click()
  await expect(card.getByRole('alert')).toContainText('확인하지 못했습니다.')
})
