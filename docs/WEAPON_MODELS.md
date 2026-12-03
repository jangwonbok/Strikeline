# 총기 3D 모델 넣는 법 (Sketchfab)

모델 파일이 없으면 게임은 코드로 만든 총을 씁니다. 파일을 넣으면 다음 실행부터 자동으로 그 모델을 씁니다.

## 1. 내려받기
1. https://sketchfab.com 에 로그인합니다.
2. 아래 검색 링크에서 마음에 드는 모델을 고릅니다. 링크마다 **내려받기 가능 + CC BY 라이선스** 필터가 걸려 있습니다.
   - AK-47: https://sketchfab.com/search?features=downloadable&licenses=322a749bcfa841b29dff1e8a1bb74b0b&q=ak-47&type=models
   - M4A1: https://sketchfab.com/search?features=downloadable&licenses=322a749bcfa841b29dff1e8a1bb74b0b&q=m4a1&type=models
   - SCAR-L: https://sketchfab.com/search?features=downloadable&licenses=322a749bcfa841b29dff1e8a1bb74b0b&q=scar-l&type=models
   - FAMAS: https://sketchfab.com/search?features=downloadable&licenses=322a749bcfa841b29dff1e8a1bb74b0b&q=famas&type=models
   - AUG: https://sketchfab.com/search?features=downloadable&licenses=322a749bcfa841b29dff1e8a1bb74b0b&q=steyr+aug&type=models
   - K2: https://sketchfab.com/search?features=downloadable&licenses=322a749bcfa841b29dff1e8a1bb74b0b&q=k2+rifle&type=models
3. 고르는 기준
   - **삼각형 수**는 모델 페이지에 나옵니다. 5만 개 이하가 좋습니다. 많을수록 게임이 느려집니다.
   - **텍스처**가 있는 모델("PBR")을 고르세요.
   - 총 하나만 있는 모델을 고르세요. 손이나 사람이 붙어 있으면 안 됩니다.
4. 모델 페이지의 Download 버튼을 누르고 **glTF Binary (.glb)** 형식을 고릅니다. 텍스처 해상도는 1K 또는 2K로 받습니다.

## 2. 넣기
받은 파일 이름을 아래처럼 바꿔 `assets-src/weapons/` 폴더에 넣고 `npm run pack:assets` 를 실행한 뒤 개발 서버를 다시 켭니다 (docs/ASSETS.md).

| 총 | 파일 이름 |
|---|---|
| AK-47 | ak47.glb |
| M4A1 | m4a1.glb |
| SCAR-L | scar-l.glb |
| FAMAS | famas.glb |
| AUG | aug.glb |
| K2 | k2.glb |
| MP5 · M24 · M870 · M9 · 93R · 나이프 (선택) | mp5.glb · m24.glb · m870.glb · m9.glb · 93r.glb · knife.glb |

## 3. 출처 적기 (CC BY 필수)
`public/assets/CREDITS.md` 의 표에 모델 제목, 제작자, 링크, 라이선스를 적습니다.

## 4. 방향이 틀어졌을 때
모델마다 원래 바라보는 방향과 크기가 다릅니다. 총이 옆이나 뒤를 보면 `client/render/weaponModels.js` 에서 그 총의 값을 고칩니다.
- `rotY`: 총구 방향. `Math.PI / 2`, `-Math.PI / 2`, `Math.PI`, `0` 중 하나로 바꿔 봅니다.
- `length`: 총 전체 길이(m).
- `grip`: 뒤끝에서 손잡이까지의 비율.

파일을 넣은 뒤 알려 주시면 각도와 손 위치를 맞춰 드립니다.
