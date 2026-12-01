import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core'

/** 앱 버전 (package.json) */
export const APP_VERSION = __APP_VERSION__

const LATEST_RELEASE_API = 'https://api.github.com/repos/LeePillWoo/academy-note/releases/latest'
/** 업데이트 APK는 이 저장소의 릴리스에서만 받습니다. (네이티브 플러그인도 같은 검사를 함) */
export const RELEASE_DOWNLOAD_PREFIX = 'https://github.com/LeePillWoo/academy-note/releases/download/'
const APK_NAME = 'academy-note.apk'

/** GitHub의 최신 릴리스 */
export interface LatestRelease {
  /** 예: '1.5.0' */
  version: string
  title: string
  /** 바뀐 점 (릴리스 설명을 마크다운 기호 없이) */
  notes: string
  apkUrl: string
}

/** '1.10.0'이 '1.9.2'보다 크다고 보는 버전 비교. a가 크면 양수 */
export function compareVersions(a: string, b: string): number {
  const pa = a.split('.').map((part) => Number.parseInt(part, 10) || 0)
  const pb = b.split('.').map((part) => Number.parseInt(part, 10) || 0)
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const diff = (pa[i] ?? 0) - (pb[i] ?? 0)
    if (diff !== 0) return diff
  }
  return 0
}

/** 릴리스 설명의 마크다운 기호를 빼고, '## 설치' 안내 앞까지만 */
function plainNotes(body: string): string {
  return body
    .split(/\r?\n## 설치/)[0]
    .split(/\r?\n/)
    .filter((line) => !/^##\s*바뀐 점\s*$/.test(line.trim()))
    .map((line) => line.replace(/^#+\s*/, '').replace(/\*\*/g, '').trimEnd())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

/** GitHub API 응답(밖에서 오는 값)을 확인해 최신 릴리스로 바꿉니다. 맞지 않으면 null */
export function parseLatestRelease(raw: unknown): LatestRelease | null {
  if (typeof raw !== 'object' || raw === null) return null
  const data = raw as { tag_name?: unknown; name?: unknown; body?: unknown; assets?: unknown }
  if (typeof data.tag_name !== 'string' || !/^v?\d+(\.\d+)*$/.test(data.tag_name)) return null
  const assets = Array.isArray(data.assets) ? (data.assets as { name?: unknown; browser_download_url?: unknown }[]) : []
  const apk = assets.find((asset) => asset.name === APK_NAME)
  const apkUrl = typeof apk?.browser_download_url === 'string' ? apk.browser_download_url : ''
  if (!apkUrl.startsWith(RELEASE_DOWNLOAD_PREFIX)) return null
  return {
    version: data.tag_name.replace(/^v/, ''),
    title: typeof data.name === 'string' ? data.name : data.tag_name,
    notes: typeof data.body === 'string' ? plainNotes(data.body) : '',
    apkUrl,
  }
}

/** GitHub에서 최신 릴리스를 가져옵니다. */
export async function fetchLatestRelease(): Promise<LatestRelease> {
  const response = await fetch(LATEST_RELEASE_API, { headers: { Accept: 'application/vnd.github+json' }, cache: 'no-store' })
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  const release = parseLatestRelease(await response.json())
  if (!release) throw new Error('릴리스 정보를 읽지 못했습니다.')
  return release
}

interface AppUpdatePlugin {
  downloadAndInstall(options: { url: string }): Promise<void>
  addListener(event: 'progress', listener: (progress: { percent: number }) => void): Promise<PluginListenerHandle>
}

// APK 쪽 구현: android/app/src/main/java/.../AppUpdatePlugin.java (내려받고 안드로이드 설치 화면 열기)
const AppUpdate = registerPlugin<AppUpdatePlugin>('AppUpdate')

/** APK에서만 앱 안에서 내려받아 설치할 수 있습니다. (웹은 열 때마다 최신) */
export function canInstallUpdate(): boolean {
  return Capacitor.isNativePlatform()
}

/** 설치 권한(출처를 알 수 없는 앱)이 없어서 설정 화면을 열었을 때의 오류 코드 */
export const NEED_PERMISSION = 'NEED_PERMISSION'

/** 새 APK를 내려받고 안드로이드 설치 화면을 엽니다. 설치는 사용자가 "설치"를 눌러야 합니다. */
export async function downloadAndInstall(url: string, onProgress: (percent: number) => void): Promise<void> {
  const handle = await AppUpdate.addListener('progress', ({ percent }) => onProgress(percent))
  try {
    await AppUpdate.downloadAndInstall({ url })
  } finally {
    await handle.remove()
  }
}
