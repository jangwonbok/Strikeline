import { defineConfig } from 'vite';

// GitHub Pages(하위 경로)에서도 동작하도록 상대 경로로 빌드
export default defineConfig({
  base: './',
  // Windows 예약 포트(8724–8823 등)를 피해서 4174 사용 (Bubble Arena 는 4173)
  // 큰 모델 파일(public/assets)을 복사하는 중에 감시가 파일 잠금(EBUSY)으로 서버를 죽이지 않게 감시에서 뺀다.
  // 에셋을 바꾼 뒤에는 브라우저만 새로 고치면 된다.
  // host: true = localhost 뿐 아니라 이 컴퓨터의 네트워크 주소(예: 192.168.0.21)로도 열림
  server: { host: true, port: 4174, strictPort: true, watch: { ignored: ['**/public/assets/**', '**/assets-src/**'] } },
  preview: { host: true, port: 4174, strictPort: true },
  build: { target: 'es2022', chunkSizeWarningLimit: 1200 },
});
