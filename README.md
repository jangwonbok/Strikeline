# PROJECT STRIKE

브라우저에서 바로 즐기는 팀 대전 FPS — Three.js + Node.js WebSocket + Render.

- 게임 기획: [docs/GDD.md](docs/GDD.md)
- 기술 설계 / 로드맵: [docs/TECH.md](docs/TECH.md)

## 실행

```bash
npm install
npm run dev      # http://localhost:4174
npm test         # 이동·충돌·무기·판정 테스트
npm run build    # dist/ (GitHub Pages 배포용)
```

## 폴더

```
shared/   게임 규칙 (클라이언트·서버 공용, Three.js 없음)
client/   렌더링 · 입력 · UI · 사운드
tests/    공용 로직 테스트
docs/     기획서 · 기술 설계서
```

## 진행 상황
- [x] 0단계: 프로젝트 뼈대, CI
- [x] 1단계: 훈련장 (이동 · 사격 · 반동 · 재장전 · 표적)
- [x] 2단계: 봇 대전 (팀 데스매치 · 개인전, 컨테이너 야드) + 로비 · 방 · 보관함 · 전적 · 결과 화면
- [x] 디자인 시안 반영: 웨어하우스 맵 · 사실형 병사 · 실사 하늘/질감 · 상점 · 코인/다이아
- [ ] 총기 실사 모델 (Sketchfab, docs/WEAPON_MODELS.md)
- [ ] 3단계: 온라인 로비 · 방 (Render 서버)
- [ ] 폭파 미션

## 에셋 출처
public/assets/CREDITS.md 참고 (Poly Haven CC0, three.js 예제 Soldier.glb).
