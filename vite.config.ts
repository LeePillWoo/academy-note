import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// 앱 버전은 package.json 하나에서 가져옵니다. (설정 화면 표시, 업데이트 확인에서 씀)
const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf-8')) as { version: string }

export default defineConfig({
  plugins: [react()],
  // 상대 경로로 빌드해야 GitHub Pages와 Capacitor(APK)에서 모두 열립니다.
  base: './',
  define: { __APP_VERSION__: JSON.stringify(version) },
})
