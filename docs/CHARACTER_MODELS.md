# 캐릭터 · 1인칭 손 모델 넣는 법 (Sketchfab)

파일이 없으면 게임은 지금 모델(Soldier.glb, 코드로 만든 손)을 그대로 씁니다.

## 1. 내려받기
Sketchfab 에 로그인한 뒤 모델 페이지의 **Download** → **glTF Binary (.glb)** → 텍스처 **1K** 를 고릅니다.

| 용도 | 모델 | 넣을 위치 |
|---|---|---|
| 여성 캐릭터 | [female specops](https://sketchfab.com/3d-models/female-specops-367a37bf5c0b48e688195d915c5496a2) | `public/assets/models/female_specops.glb` |
| 1인칭 손 | [First Person arms](https://sketchfab.com/3d-models/first-person-arms-e3c42c05b22944e5839deb8e003f0987) | `public/assets/models/first_person_arms.glb` |

받은 파일 이름을 위 표처럼 바꿔서 넣습니다. 출처는 `public/assets/CREDITS.md` 에 이미 적어 두었습니다.

## 2. 캐릭터가 움직이지 않을 때 (Mixamo 자동 리깅)
female specops 는 걷기·뛰기 동작이 들어 있지 않습니다. 뼈대가 없거나 동작이 어색하면:
1. https://www.mixamo.com 에 Adobe 계정으로 로그인합니다 (무료).
2. **Upload Character** 로 `female.glb` 대신 Sketchfab 에서 받은 **FBX 또는 OBJ** 를 올립니다.
3. 턱·손목·팔꿈치·무릎·사타구니 표시를 맞추고 자동 리깅합니다.
4. 동작 `Rifle Idle`, `Rifle Walk`, `Rifle Run` 을 각각 **FBX Binary, With Skin** 으로 받습니다.
5. 받은 파일을 알려 주시면 GLB 로 합쳐서 게임에 연결합니다.
