# 에셋 넣기 · 압축

웹 게임은 첫 접속 때 모든 에셋을 내려받으므로, 원본을 그대로 쓰지 않고 압축본을 씁니다.

| 폴더 | 내용 | 배포 |
|---|---|---|
| `assets-src/` | 원본 (Sketchfab·Poly Haven 에서 받은 그대로) | 배포 안 됨 |
| `public/assets/` | 압축본 (텍스처 최대 1024px WebP, 손은 2048px) | 배포됨 |

## 새 모델을 넣을 때
1. 원본을 `assets-src/` 에 넣습니다.
   - 총: `assets-src/weapons/ak47.glb` (이름은 docs/WEAPON_MODELS.md)
   - 캐릭터·소품: `assets-src/models/이름.glb` 또는 `assets-src/models/이름/이름.gltf`
   - 바닥·벽 질감: `assets-src/textures/이름_diff.jpg` (nor, rough 도)
2. 압축합니다.
   ```
   npm run pack:assets            # 전부
   npm run pack:assets -- ak47    # 이름에 ak47 이 들어간 것만
   ```
3. **개발 서버를 다시 켭니다** (`public/assets` 는 감시하지 않으므로 새 파일을 모름).

압축은 텍스처만 줄이고 모양·뼈대·애니메이션·부품 이름은 그대로 둡니다.
재질은 합치지 않습니다 (병사 Visor 처럼 이름으로 구분하는 재질이 있음).

## 2026-12-02 압축 결과
모델 55MB → 13MB, 질감 7.7MB → 1.5MB, 전체 68MB → 약 19MB (하늘 HDRI 5.2MB 포함).

## Blender 로 만든 건물 (무료, 스크립트)
`npm run build:alley` = 맵 상자 내보내기 → Blender(배경 실행)로 건물 모델링·구석 음영(AO) 굽기 → 압축.
- 스크립트: `tools/blender/build_alley.py` (창문 파기·모서리 깎기·층 띠·난간·부서진 귀퉁이·철근·배수관, UV0 = m/타일, UV1 = 굽기용)
- 결과: `public/assets/models/alley_blocks.glb` + `alley_ao.webp` → 게임 `client/render/BakedBuildings.js`
- 어느 상자를 대신하는지는 GLB 의 scene extras `covers` (맵이 원점 대칭이라 반대편은 게임이 180° 복제)
- 1차(2026-12-02): 서쪽 스폰 앞 건물 2동(+대칭 2동). Blender 5.3, 굽기 64샘플 약 40초.
- 2차(2026-12-02): 맵 전체 — 건물 블록 4종(+대칭), 담장(얕은 판넬 홈·윗단·바닥 띠), 안쪽 벽·기둥·낮은 벽 (상자 24개 + 대칭 짝).
  굽기: 구석 음영(AO) + 간접광(햇빛이 튕긴 빛, 게임 해 방향과 같음) 4096px, 64샘플 약 5분.
  게임: aoMap + lightMap(세기 GI_INTENSITY) 를 두 번째 UV 로. 맵을 바꾸면 npm run build:alley 다시 실행.
