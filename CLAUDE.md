# 학원노트 (academy-note) 작업 규칙

Claude는 이 폴더에서 작업을 시작할 때 이 파일을 읽고 아래 규칙을 따릅니다.

## 1. 앱 소개

학부모가 자녀의 학원별 납부, 출석, 보강 일정과 자녀별 주간 자기주도학습 체크를 관리하는 안드로이드 앱입니다.
주인이 본격적으로 키우는 앱입니다. 시험작처럼 다루지 않습니다.

- 기술: React + TypeScript + Vite 웹 앱을 Capacitor 8로 감싼 APK. 저장은 IndexedDB, 가족 공유는 Firebase(선택).
- 저장소: https://github.com/LeePillWoo/academy-note (`main`, 공개)
- 최신 APK: https://github.com/LeePillWoo/academy-note/releases/latest/download/academy-note.apk
- 현재 버전과 기능 목록은 `README.md`에 있습니다.
- 2026-12-02에 `C:\Work\AI_Agent\10_Apps\academy-note`에서 지금 위치(`C:\Work\Project\academy-note`)로 옮겼습니다.

## 2. 폴더 구조

| 경로 | 내용 |
|---|---|
| `src/data/` | 저장소 계층과 데이터 기능. 화면은 이곳만 통해 저장합니다. (`cloud/` 가족 공유, `study/` 학습 체크) |
| `src/pages/`, `src/components/`, `src/layout/` | 화면, 공용 부품, 화면 뼈대 |
| `src/hooks/`, `src/utils/` | 작은 도우미. 단위 테스트(`*.test.ts`)가 옆에 있습니다. |
| `src/index.css` | 색상 토큰과 공용 부품 스타일 |
| `tests/e2e/` | 화면 테스트(Playwright, PC의 Edge). 기능별 `*.spec.ts` |
| `android/` | Capacitor 안드로이드 프로젝트 |
| `scripts/build-apk.ps1` | APK 빌드 스크립트 |
| `docs/` | 계획서와 설계 문서 (아래 6절) |
| `apk/` | 빌드한 APK (Git에 안 올림) |

## 3. 빌드, APK, 릴리스

| 명령 | 용도 |
|---|---|
| `npm run dev` / `npm run dev:phone` | 개발 서버 (폰은 같은 와이파이에서 `Network:` 주소) |
| `npm run build` | 타입 검사 + 웹 빌드 (`dist/`) |
| `npm test` | 단위 테스트 (vitest, 몇 초) |
| `npm run test:e2e` | 화면 테스트 전체 (약 8분, 아래 4절 규칙을 따름) |
| `npm run apk` | 디버그 APK → `apk/academy-note-debug.apk` |

- **APK 빌드, 버전 올리기, 릴리스는 주인이 말할 때만** 합니다. 평소 수정은 테스트 → 커밋 → 푸시까지만.
- 새 버전을 낼 때는 `android/app/build.gradle`의 `versionCode`를 1 올리고 `versionName`과 `package.json`의 `version`을 맞춘 뒤, `apk/academy-note.apk` 이름으로 `gh release create`를 합니다. (자세한 순서는 `README.md`)
- 디버그 서명을 계속 씁니다(decisions 71). 서명 키가 바뀌면 모두가 앱을 지우고 다시 깔아야 하므로 키를 바꾸지 않습니다.

## 4. 테스트 규칙

- 작은 수정은 단위 테스트(`npm test`)와 **바뀐 기능에 관련된 e2e만** 돌립니다.
  예: `npx playwright test tests/e2e/payments.spec.ts`
- 전체 e2e(약 8분)는 **공용 데이터 구조가 크게 바뀌었거나 주인이 요청했을 때만** 돌립니다.
- 이미 통과한 테스트를 이유 없이 다시 돌리지 않습니다.

## 5. 공용 도구 위치

개발 도구는 이 폴더 밖, AI_Agent 작업 공간의 영문 경로에 있습니다. (사용자 폴더 `C:\Users\한은진`에 한글이 있어서)

| 도구 | 경로 |
|---|---|
| JDK 21 | `C:\Work\AI_Agent\90_Tools\jdk-21` |
| Android SDK (adb 포함) | `C:\Work\AI_Agent\90_Tools\android-sdk` |
| Gradle 캐시 | `C:\Work\AI_Agent\90_Tools\gradle-home` |
| 디버그 서명 키 백업 | `C:\Work\AI_Agent\90_Tools\signing-backup\debug.keystore` |

- `scripts/build-apk.ps1`이 위 경로를 절대경로로 지정하고, `android/local.properties`(Git에 안 올림)의 `sdk.dir`도 같은 SDK를 가리킵니다. 사용자 범위 환경 변수(`JAVA_HOME`, `ANDROID_HOME`, `GRADLE_USER_HOME`)도 같은 곳입니다.
- 도구를 옮기면 이 세 곳을 함께 고칩니다.

## 6. 문서

| 문서 | 내용 |
|---|---|
| `README.md` | 목적, 현재 상태, 실행 방법, 다음 할 일 |
| `docs/decisions.md` | 개발 중 정한 것들 (번호 매긴 결정 목록). 새 결정은 여기에 이어 적습니다. |
| `docs/plan.md` | 처음 계획서 |
| `docs/security-review.md` | 보안 점검 |
| `docs/study-decisions.md`, `docs/study-merge-plan.md` | 학습체크 시절 결정과 합치기 계획 (완료) |
| `docs/ui-polish-plan.md` | 화면 손질 계획 |

## 7. 작업 방식

- 대화, 문서, 커밋 메시지는 한국어로 씁니다.
- 기능 요청은 정리하고 질문해서 이해를 맞춘 뒤 만듭니다.
- 조각마다 테스트하고 커밋합니다. 커밋 작성자 이메일은 GitHub noreply(`264301995+LeePillWoo@users.noreply.github.com`)입니다.
- 같은 작업 트리를 여러 세션이 쓸 수 있습니다. 내가 만들지 않은 변경이 섞여 있으면 스테이징·커밋하지 않고 먼저 알립니다.
- 유료 기능(이미지 생성 등)은 쓰지도 제안하지도 않습니다.
- 파일과 폴더 이름은 영문 소문자와 하이픈(-)으로 짓습니다. 날짜는 `YYYY-MM-DD`.
- 디자인 토큰과 부품(`src/index.css`)은 다른 앱(마녀의 출석부 `C:\Work\Project\class-note`)에도 복사해 쓰고 있습니다. 한쪽을 고쳐도 다른 쪽은 자동으로 바뀌지 않습니다.
