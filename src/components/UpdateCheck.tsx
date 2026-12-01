import { useState } from 'react'
import {
  APP_VERSION,
  canInstallUpdate,
  compareVersions,
  downloadAndInstall,
  fetchLatestRelease,
  NEED_PERMISSION,
  type LatestRelease,
} from '../native/update'

type UpdateState =
  | { status: 'idle' }
  | { status: 'checking' }
  | { status: 'latest' }
  | { status: 'available'; release: LatestRelease }
  | { status: 'downloading'; release: LatestRelease; percent: number }
  | { status: 'installing'; release: LatestRelease }
  | { status: 'error'; message: string; release?: LatestRelease }

/**
 * 설정의 앱 버전과 업데이트 확인. 누를 때만 GitHub에서 최신 버전을 확인합니다. (자동 확인 없음)
 * APK에서는 [업데이트]로 새 APK를 내려받아 설치 화면을 엽니다. 웹은 열 때마다 최신이라 버전만 알려줍니다.
 */
export default function UpdateCheck() {
  const [state, setState] = useState<UpdateState>({ status: 'idle' })

  async function check() {
    setState({ status: 'checking' })
    try {
      const release = await fetchLatestRelease()
      setState(compareVersions(release.version, APP_VERSION) > 0 ? { status: 'available', release } : { status: 'latest' })
    } catch {
      setState({ status: 'error', message: '확인하지 못했습니다. 인터넷 연결을 확인하고 다시 눌러 주세요.' })
    }
  }

  async function install(release: LatestRelease) {
    setState({ status: 'downloading', release, percent: 0 })
    try {
      await downloadAndInstall(release.apkUrl, (percent) => setState({ status: 'downloading', release, percent }))
      setState({ status: 'installing', release })
    } catch (error) {
      const code = (error as { code?: string } | undefined)?.code
      setState({
        status: 'error',
        release,
        message:
          code === NEED_PERMISSION
            ? "열린 설정 화면에서 '이 출처 허용'을 켠 뒤, 돌아와서 업데이트를 다시 눌러 주세요."
            : '내려받지 못했습니다. 인터넷 연결을 확인하고 다시 눌러 주세요.',
      })
    }
  }

  const busy = state.status === 'checking' || state.status === 'downloading'
  const release = 'release' in state ? state.release : undefined

  return (
    <div className="card update-card">
      <div className="update-head">
        <div>
          <h2 className="card-title">앱 버전 {APP_VERSION}</h2>
          {state.status === 'latest' && <p className="muted">최신 버전입니다.</p>}
          {state.status === 'checking' && <p className="muted">확인하는 중…</p>}
        </div>
        <button type="button" className="btn btn-secondary btn-small" onClick={check} disabled={busy}>
          업데이트 확인
        </button>
      </div>

      {release && (
        <div className="update-new">
          <p>
            <strong>새 버전 {release.version}</strong>이 있습니다.
          </p>
          {release.notes && <p className="update-notes">{release.notes}</p>}
          {canInstallUpdate() ? (
            <>
              {state.status === 'downloading' ? (
                <div role="status">
                  <p className="muted">내려받는 중… {state.percent}%</p>
                  <span className="progress">
                    <span style={{ transform: `scaleX(${state.percent / 100})` }} />
                  </span>
                </div>
              ) : state.status === 'installing' ? (
                <p className="muted">설치 화면에서 "설치"를 누르세요. 기록은 그대로 남습니다.</p>
              ) : (
                <button type="button" className="btn btn-primary btn-block" onClick={() => install(release)}>
                  업데이트
                </button>
              )}
            </>
          ) : (
            <a className="btn btn-primary btn-block" href={release.apkUrl}>
              APK 내려받기
            </a>
          )}
        </div>
      )}

      {state.status === 'error' && (
        <p className="field-error" role="alert">
          {state.message}
        </p>
      )}
    </div>
  )
}
