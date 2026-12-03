# 3D 에셋 제작 프롬프트 모음 (Gemini 그림 → Meshy 3D)

작업 순서: **Gemini 로 그림** → **Meshy 로 3D(GLB)** → `assets-src/` 에 넣기 → `npm run pack:assets` → 게임 연결.
프롬프트는 영어가 결과가 안정적입니다. 코드 블록을 그대로 복사해 쓰세요.

---

## 0. 공통 원칙
- 흰 배경 · 그림자 없음 · 고른 조명 (3D AI 가 윤곽을 정확히 읽음)
- 대상은 하나만 (손에 총 X, 배경 소품 X)
- 캐릭터는 정면·측면·후면 3방향 → Meshy Multi-view
- 총은 정확한 옆모습 1장 (좌우가 거의 대칭)
- 글자 · 로고 · 실존 브랜드 · 기존 게임 캐릭터 흉내 금지

모든 프롬프트 끝에 붙는 공통 꼬리말 (이미 각 프롬프트에 포함됨):
```
plain white background, even studio lighting, no shadows, no text or logos, realistic game asset style.
```

---

## 1. 캐릭터 (턴어라운드 시트: 정면 · 측면 · 후면)

### 1-1. 세라 — 시안 여성 요원 (시안 이미지 첨부) ✅ 제작함
```
Using the woman in the attached image as reference, create a character turnaround sheet:
front, side, and back views of the same character, full body, standing in a T-pose (arms straight out),
neutral expression, black tactical outfit with gloves and holsters, ponytail,
no weapon in hands, plain white background, even studio lighting, no shadows, realistic game character style.
```

### 1-2. 측면 다시 뽑기 (팔이 몸통을 가릴 때, 만든 시트 첨부)
```
Redraw only the side view of this exact character, full body,
arms held slightly away from the body so the torso and hips are fully visible,
same outfit, hair, and proportions, plain white background, even lighting, no shadows.
```

### 1-3. 레이븐 — 경장갑 돌격병
```
A male assault soldier character turnaround sheet: front, side, and back views, full body,
A-pose with arms slightly away from the body, light armor, reflective red goggles and a black face mask,
dark gray tactical uniform with knee pads, gloves, combat boots, no weapon in hands,
plain white background, even studio lighting, no shadows, no text or logos, realistic game character style.
```

### 1-4. 브루저 — 중장갑 돌파병
```
A heavily armored male breacher soldier character turnaround sheet: front, side, and back views, full body,
A-pose with arms slightly away from the body, thick shoulder pads, armored face guard with yellow visor,
bulky plate carrier, dark olive uniform, gloves, heavy boots, no weapon in hands,
plain white background, even studio lighting, no shadows, no text or logos, realistic game character style.
```

### 1-5. 노바 — 정찰병
```
A male scout soldier character turnaround sheet: front, side, and back views, full body,
A-pose with arms slightly away from the body, baseball cap with headset, translucent teal goggles,
light chest rig, sand-colored tactical uniform, fingerless gloves, sneakers-style boots, no weapon in hands,
plain white background, even studio lighting, no shadows, no text or logos, realistic game character style.
```

### 1-6. 타이드 — 전술 헬멧 사수
```
A male special forces soldier character turnaround sheet: front, side, and back views, full body,
A-pose with arms slightly away from the body, tactical helmet with night-vision mount and blue lens,
shoulder-mounted flashlight, plate carrier with pouches, dark navy uniform, gloves, combat boots,
no weapon in hands, plain white background, even studio lighting, no shadows, no text or logos,
realistic game character style.
```

---

## 2. 총기 (정확한 왼쪽 옆모습 1장)

공통 형식 — `[총 설명]` 만 바꿔 씁니다:
```
A single [총 설명], realistic game asset, shown in exact side view (left side),
whole weapon visible, no hands, no attachments unless described, plain white background,
even lighting, no shadows, no text or logos.
```

| 게임 이름 | 파일 이름 | `[총 설명]` |
|---|---|---|
| AK-47 | ak47.glb | assault rifle in the style of an AK-47, worn wood furniture and dark metal, curved magazine |
| M4A1 | m4a1.glb | assault rifle in the style of an M4 carbine, black metal, collapsible stock, carry rail on top |
| SCAR-L | scar-l.glb | modern assault rifle in the style of a SCAR-L, tan polymer and black metal, folding stock |
| FAMAS | famas.glb | bullpup assault rifle in the style of a FAMAS, black, long carry handle on top |
| AUG | aug.glb | bullpup assault rifle in the style of a Steyr AUG, olive green polymer, built-in scope on top |
| K2 | k2.glb | assault rifle in the style of a Daewoo K2, black metal, folding skeleton stock |
| MP5 | mp5.glb | submachine gun in the style of an MP5, black, slim curved magazine, retractable stock |
| M24 | m24.glb | bolt-action sniper rifle in the style of an M24, dark green stock, long scope on top |
| M870 | m870.glb | pump-action shotgun in the style of a Remington 870, black, wood pump grip |
| M9 | m9.glb | semi-automatic pistol in the style of a Beretta M9, black, slim slide |
| 93R | 93r.glb | machine pistol in the style of a Beretta 93R, black, folding front grip, long magazine |
| 전술 나이프 | knife.glb | tactical combat knife, black blade with serrated spine, rubber grip |

> 실존 총기명은 공개 배포 시 상표 위험이 있습니다 (CLAUDE.md 참고).

---

## 3. 탈것

### 3-1. 헬기 (로비 배경)
```
A military utility helicopter, realistic game asset style, olive gray paint with light wear,
shown in three views: front, side, and top. Rotor blades straight, no motion blur,
plain white background, even lighting, no shadows, no text or logos.
```

---

## 4. 소품 (3/4 각도 1장)

공통 형식:
```
A single [소품 설명], realistic game asset, three-quarter view,
plain white background, even lighting, no shadows, no text or logos.
```

| 소품 | `[소품 설명]` |
|---|---|
| 탄약 상자 | military ammunition crate, worn olive green metal with stenciled markings |
| 모래주머니 | short stack of sandbags, dusty beige fabric, slightly sagging |
| 화물 컨테이너 | 20-foot shipping container, faded blue paint with rust streaks and dents, doors closed |
| 나무 팔레트 더미 | stack of three worn wooden pallets |
| 철제 드럼통 | rusty steel oil drum, dented, faded red paint |
| 철망 펜스 조각 | section of chain-link fence with metal posts, slightly bent |

---

## 5. Meshy 설정 (그림 → 3D)

| 항목 | 캐릭터 | 총 · 헬기 · 소품 |
|---|---|---|
| 메뉴 | Image to 3D → **Multi-view** (정면·측면·후면 따로) | Image to 3D (1장) |
| 텍스처 | 켜기 (PBR) | 켜기 (PBR) |
| 폴리곤 | 3만 ~ 5만 | 총 1만 ~ 2만 · 헬기 2만 ~ 3만 · 소품 5천 ~ 1만 |
| 추가 | **Rig** → 동작 Idle · Walk · Run | 없음 |
| 내보내기 | **GLB** | **GLB** |

라이선스: Meshy 무료 플랜 결과물은 CC BY 4.0 → `public/assets/CREDITS.md` 에 "Meshy" 표기 필요.
유료 플랜이면 표기 없이 내 것.

---

## 6. 파일 넣는 곳
| 무엇 | 위치 |
|---|---|
| Gemini 원본 그림 | `assets-src/concept/` (3방향 시트는 Claude 가 세 장으로 잘라 줌) |
| 캐릭터 · 헬기 · 소품 GLB | `assets-src/models/` |
| 총 GLB | `assets-src/weapons/` (파일 이름은 2장 표) |

넣은 뒤: `npm run pack:assets` → 개발 서버 재시작. (또는 Claude 에게 "넣었어" 라고 알려 주기)

**추천 순서:** 1-1 세라 → 3-1 헬기 → 2장 총 (AK-47 · M4A1 부터) → 1-3~1-6 병사 → 4장 소품

---

## 7. Meshy 실제 진행 기록 (2026-12-02, 무료 플랜)
1. 빠른 생성 → 이미지 1장(정면) 업로드 → 모델 **Meshy 6 Lite**, 높은 디테일 → 생성 (10크레딧)
2. **텍스처** (10크레딧)
3. **리깅**: 이족 동물 → 마커 (사타구니는 다리 갈라지는 곳까지 내림, 대칭 켬) → 생성 (무료)
4. 동작: 대기 · 걷기 · 달리기 · 사망 추가 (무료)
5. 다운로드: glb · 스켈레톤 **Mixamo** · 애니메이션 **모두 추가됨** · **단일 파일** (10크레딧)
6. 받은 파일 이름 → `raven.glb` / `tide.glb` / `bruiser.glb` / `nova.glb` → `assets-src/models/`
7. `npm run pack:assets -- <이름>` (면 1/4 로 줄임) → 개발 서버 재시작 → 게임이 자동으로 그 캐릭터에 씀
→ 캐릭터 1명 약 30크레딧 (무료 월 100 + 가입 보너스)
