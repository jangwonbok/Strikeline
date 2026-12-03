# STRIKELINE (가제) — 작업 규칙 및 인수인계

## 반드시 지킬 규칙
- 사용자와는 **한국어**로 대화한다.
- **커밋·Push·배포는 사용자 승인 시에만.** 작업 후에는 테스트·빌드까지만 하고 묻는다.
- 기존 게임(서든어택 등)의 맵 구조·캐릭터·UI·사운드를 가져오지 않는다. 장르 관례만 참고 (docs/GDD.md 1.4).
  사용자 디자인 시안을 그대로 따른다: 게임 이름 PROJECT STRIKE, 실존 총기명(AK-47·M4A1·SCAR-L·FAMAS·AUG·K2 등, 사용자 결정 2026-12-01),
  웨어하우스 맵, 코인·다이아·상점. 실존 총기명은 공개 배포 시 상표 위험이 있음을 사용자에게 알렸다.
- 외부 에셋은 public/assets/ 에 두고 출처를 public/assets/CREDITS.md 에 적는다. 파일 다운로드는 사용자 승인 후에만.
- 게임 규칙·수치는 `shared/` 에만 둔다 (클라이언트·서버·봇 공용, Three.js 의존 금지).

## 문서
- 기획: `docs/GDD.md` · 기술 설계 / 로드맵: `docs/TECH.md`

## 실행 / 검증
- `npm run dev` (Vite, 포트 4174 — Windows 예약 포트 회피), `npm run build`
- `npm test` = `tests/sim-test.mjs`(이동·무기·판정) + `tests/match-test.mjs`(헤드리스 봇 대전: 교전·벽 끼임·종료 조건)
- 개발 모드에서 `window.__app` (현재 경기: `__app.match`, 공용 시뮬레이션: `__app.match.match`).
  브라우저 창이 숨겨져 있으면 rAF 가 느려지므로 자동 확인은 `__app.match.tick()` 을 직접 호출한다.
  자동화 브라우저에서는 마우스 잠금이 안 되므로 `__app.input.locked = true; __app.closeOverlay()` 로 우회.

## 구조
- 공용(서버로 옮길 부분): `shared/match/Match.js`(경기: 스폰·사격·피해·킬/도움·점수·종료),
  `shared/bots/Bot.js`(감지·조준·점사·이동, 난이도 3단계), `shared/nav.js`(1m 내비 격자 + A*),
  `shared/maps/yard.js`(컨테이너 야드, 원점 대칭) · `range.js`(훈련장), `shared/weapons.js`(7종 + 나이프)
- 클라이언트: `client/App.js`(화면 흐름·방·프로필), `client/ui/screens.js`(로비/방/보관함/전적/설정/결과/일시정지),
  `client/match/MatchClient.js`(경기 표현: 이벤트 → 이펙트·사운드·HUD), `client/ui/HUD.js`(미니맵·킬피드·점수판),
  `client/render/models.js`(총·병사 모델), `SoldierView.js`, `Viewmodel.js`, `thumbs.js`(UI 이미지 렌더)
- 저장: 설정 `strikeline.settings.v1`, 프로필·전적 `strikeline.profile.v1` (localStorage)

## 에셋
- 로더 `client/render/assets.js` (시작 시 로딩 화면). 없거나 실패하면 절차적 모델·텍스처로 대체.
- **원본은 `assets-src/`, 웹용 압축본은 `public/assets/`** → `npm run pack:assets` (`tools/pack-assets.mjs`, gltf-transform:
  텍스처 1024 WebP·손 2048, dedup 은 재질 제외). 질감은 `.webp`. 자세한 절차 `docs/ASSETS.md`. 압축 후 dev 서버 재시작.
- Poly Haven CC0 질감·HDRI·소품, three.js Soldier.glb(Mixamo, 팔 IK `soldierModel.js`).
- 그래픽 4차: 후처리 `client/render/PostFX.js`(three 기본 패스: GTAO·ACES·색보정·비네트, MSAA 4x, 설정 '고품질 그래픽'),
  풍화 셰이더 `weathering.js`(흙때·빗물 자국·얼룩), 창문 달린 골목 건물·맵 안 건물 꾸미기 `Buildings.js`.
  그림자 맵은 2048 고정 (4096 은 측정상 프레임 10배 느림).
- 캐릭터 5차: 세라(charId 4, 무료. 기본 캐릭터는 레이븐 charId 0, 2026-12-03) = `models/female_specops.glb` (자체 리그, 뼈 이름 매핑 `soldierModel.js` SOURCES),
  1인칭 손 = `models/first_person_arms.glb` → `fpsArms.js` (어깨 고정 + 손목 IK + 손가락·손바닥 방향 기저 회전 + 손가락 말기),
  총별 손 위치는 `Viewmodel.js` anchor(위치, 손가락 방향, 손바닥 방향). 모두 Sketchfab CC BY (DJMaesen) → CREDITS.md.
  public/assets 는 Vite 감시 제외 (큰 파일 복사 중 EBUSY 로 서버가 죽음).
  → **public/assets 에 새 파일을 넣으면 dev 서버를 다시 켜야 한다** (안 그러면 그 파일 대신 index.html 이 응답됨).
- 맵 디테일 6차: Poly Haven 'Hidden Alley'(CC0) 7종 → `AlleyDecor.js`. 셔터·분전함·차는 맵 안(`mapDecor`),
  비상 계단·실외기·배수관은 담장 너머 건물 정면(`alleyFrontDecor`, `Buildings.js` 의 extras).
  차·분전함 충돌 상자는 `shared/maps/warehouse.js` 의 mat 'prop' (MapView 는 'prop' 상자를 그리지 않음).
  롤러 셔터는 원본 앞면이 -z 라 piece(..., flip=true). 금속은 하늘만 비춰 파랗게 떠서 metalness ≤0.55, envMapIntensity 0.45.
- 맵 구조물 7차 (Blender 5.3, 무료): `npm run build:alley` → `tools/blender/build_alley.py` 가 웨어하우스의 bldg·cwall·cwall_low
  상자(레드 쪽 절반)를 실제 모델(파인 창·판넬·윗단·부서진 귀퉁이·철근)로 만들고 AO + 간접광을 4096 으로 구움 (약 5분).
  게임 `BakedBuildings.js` 가 180° 복제로 반대편까지 덮고, 덮은 상자는 MapView 가 안 그림.
  **덮는 상자는 map.boxes 번호(GLB extras.covers)라서 warehouse/yard 맵 상자를 바꾸면 반드시 build:alley 를 다시 돌릴 것.**
- 총 GLB는 사용자가 Sketchfab에서 받아 `public/assets/weapons/` 에 넣음 → `docs/WEAPON_MODELS.md`, 배치값 `client/render/weaponModels.js`.

## 성능 (2026-12-02, GTX 1660 · 1920x1080 측정)
- 프레임 19.7ms(50fps) → 10.3ms(97fps), 드로우 콜 1194 → 426, 삼각형 3.7M → 0.8M, 로딩 4.4s → 2.3s.
- `mergeStatic.js`: 맵·골목 장식의 정적 메시를 재질별로 합침 (작은 물체는 그림자 안 드리움). MapView·Environment 끝에서 호출.
- `tools/pack-assets.mjs` SIMPLIFY: Poly Haven 소품·Meshy 모델 면 줄이기 비율. 새 모델은 여기에 비율 추가.
- 고품질(GTAO)은 기본 끔 (맵 음영은 Blender 로 구움). 설정에서 켤 수 있음.

## 현재 상태 (2026-12-01)
- 시안 3차: 웨어하우스 맵(기본, `shared/maps/warehouse.js`), 실사 하늘·질감, 사실형 병사, PROJECT STRIKE, 코인·다이아·상점(`profile.js` buy).
- 0단계 완료 (GitHub 저장소는 아직 없음, 커밋 없음)
- 1단계 훈련장 + 2단계 봇 대전(팀 데스매치 · 개인전) 구현. 디자인 시안 기반 UI 전면 반영.
- 시안 2차 반영: 하늘 돔·도시 스카이라인·광고판·헬기(`client/render/Environment.js`), 돌출 실루엣 총기 + 캡슐형 병사(`models.js`),
  장갑 낀 1인칭 손(`Viewmodel.js`), 날개 로고, 로비 3/4 구도, 이벤트 카드 그림, 보관함 하단 바, 상자 없는 HUD, 결과 엠블럼.
  맵 벽 스프레이 표식은 `shared/maps/yard.js` 의 `sprays` (그림 전용).
- 아직 없음: 폭파 미션, 온라인(방 목록·초대), Web Worker 분리, 정식 3D 에셋/사운드
- 다음 후보: 사용자 플레이 피드백 반영 → 3단계(Render 서버 + 온라인 방)

## 플레이 개선 (2026-12-03)
- 점프: `JUMP_VELOCITY 7.2`(≈1.2m) + 공중 모서리 잡기(`PLAYER.MANTLE_RISE 0.55`, 도약 바닥 기준 `MANTLE_MAX 1.45`, `movement.js` moveH).
  상자·낮은 벽(0.9~1.4m)은 넘고 1.6m 담장·컨테이너는 못 넘음. 테스트 `sim-test.mjs` 점프 2종.
- 적 식별: `soldierModel.js` opts.rel('enemy'|'ally') → 적은 빨간 윤곽 빛(림) + 뼈대 공유 외곽선(약 1px, 반투명 35%), 아군은 옅은 초록 윤곽 빛.
  완장·가슴 패치도 나 기준 색. `MatchClient.ensureView` 가 rel 결정 (개인전은 모두 적).
- 투척 무기 (2026-12-03): 규칙 `shared/throwables.js`(수치: 신관·반경·피해·연막 반경/짙기/유지시간) + `Match.js`(throwNade·stepGrenades·explode·popSmoke·smokeBlocks).
  모든 병사 슬롯 4 HE · 5 연막 (키 4/5, G = 수류탄). 좌클릭 누름=핀, 뗌=멀리 / 우클릭=짧게. 다 던지면 이전 무기로.
  표현 `client/render/ThrowFX.js`(날아가는 탄 · 폭발 = 섬광·충격파 고리·불덩이(일반+가산 혼합, toneMapped false)·바닥 먼지·튕기는 파편·소용돌이 연기·그을음 · 연막 스프라이트, 카메라 가까운 연기는 투명), 가까운 폭발 화면 섬광 HUD.blast, 연막 속 화면 안개 `#smoke-fog`, 봇·이름표·미니맵은 연막 너머 못 봄.
  테스트 `tests/nade-test.mjs`.
- 부활 무적 3초 (`SPAWN_PROTECT`): 공격해도 유지, 모든 피해 무시. 3인칭 청록 보호막(SoldierView), 내 화면 가장자리 빛 + 남은 시간.
- 저격: M24 기본 지급(profile FREE_WEAPONS), 조준경 숨쉬기 흔들림(MatchClient sway — 실제 조준 방향에도 더해 탄착 일치), 쏜 뒤 노리쇠 동작.
- 조준선: 2px + 검은 테두리, 사격마다 벌어졌다 모임(HUD.kickCross).
- 봇 난이도 5단계 (2026-12-03): 쉬움·보통·어려움·전문가·악몽 (`shared/bots/Bot.js` DIFFICULTY · DIFF_ORDER). 로비 '빠른 게임 시작' 아래 5칸 버튼(App.botDiff) · 방 화면 '봇 난이도'로 전체, 봇별 버튼으로 개별 변경.
  마지막으로 고른 방 난이도는 localStorage `strikeline.botDiff` 에 기억.
