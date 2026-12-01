import { defineConfig } from 'vitest/config'

// 계산 기능 테스트 (날짜, 금액 등). 실행: npm test
export default defineConfig({
  // 앱 버전은 vite.config.ts가 package.json에서 넣습니다. 테스트에서는 고정값을 씁니다.
  define: { __APP_VERSION__: JSON.stringify('0.0.0-test') },
  test: {
    include: ['src/**/*.test.ts'],
  },
})
