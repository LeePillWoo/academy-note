import { describe, expect, it } from 'vitest'
import { compareVersions, parseLatestRelease } from './update'

const apkUrl = 'https://github.com/LeePillWoo/academy-note/releases/download/v1.5.0/academy-note.apk'

describe('업데이트 확인', () => {
  it('버전 비교는 숫자로 (1.10.0 > 1.9.2)', () => {
    expect(compareVersions('1.10.0', '1.9.2')).toBeGreaterThan(0)
    expect(compareVersions('1.4.0', '1.4.0')).toBe(0)
    expect(compareVersions('1.4', '1.4.1')).toBeLessThan(0)
  })

  it('GitHub 릴리스에서 버전, 바뀐 점(기호 없이), APK 주소를 읽음', () => {
    const release = parseLatestRelease({
      tag_name: 'v1.5.0',
      name: '학원노트 v1.5.0',
      body: '## 바뀐 점\n\n### 업데이트 버튼\n**설정**에서 누르면 됩니다.\n\n## 설치\n\n기존 버전 위에 설치',
      assets: [{ name: 'academy-note.apk', browser_download_url: apkUrl }],
    })
    expect(release).toEqual({ version: '1.5.0', title: '학원노트 v1.5.0', notes: '업데이트 버튼\n설정에서 누르면 됩니다.', apkUrl })
  })

  it('APK가 없거나 다른 주소면 받지 않음', () => {
    expect(parseLatestRelease({ tag_name: 'v1.5.0', assets: [] })).toBeNull()
    expect(parseLatestRelease({ tag_name: 'v1.5.0', assets: [{ name: 'academy-note.apk', browser_download_url: 'https://evil.example/academy-note.apk' }] })).toBeNull()
    expect(parseLatestRelease({ tag_name: 'nightly', assets: [{ name: 'academy-note.apk', browser_download_url: apkUrl }] })).toBeNull()
    expect(parseLatestRelease(null)).toBeNull()
  })
})
