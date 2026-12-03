// 사용자가 내려받아 넣는 총 모델(GLB) 자리. 파일이 있으면 자동으로 쓰고, 없으면 절차적 모델을 쓴다.
// 넣는 곳: public/assets/weapons/<파일 이름>
// - length: 총 전체 길이(m)로 맞춤
// - rotY: 원본 총구 방향을 -Z(앞)로 돌리는 각도. 원본 총구가 +X 면 Math.PI/2, -X 면 -Math.PI/2, +Z 면 Math.PI
// - grip: 뒤끝에서 손잡이까지 거리 비율(0~1), drop: 손잡이 기준 몸통 높이 보정(m)
export const WEAPON_MODELS = {
  // Meshy (Gemini 그림 → Image to 3D). 원본 총구가 -X
  vk9: { file: 'weapons/ak47.glb', length: 0.92, rotY: -Math.PI / 2, grip: 0.42, drop: 0.035 },
  ark: { file: 'weapons/m4a1.glb', length: 0.84, rotY: Math.PI / 2, grip: 0.42, drop: 0.0 },
  scar: { file: 'weapons/scar-l.glb', length: 0.86, rotY: Math.PI / 2, grip: 0.42, drop: 0.0 },
  famas: { file: 'weapons/famas.glb', length: 0.76, rotY: Math.PI / 2, grip: 0.55, drop: 0.0 },
  aug: { file: 'weapons/aug.glb', length: 0.79, rotY: Math.PI / 2, grip: 0.55, drop: 0.0 },
  k2: { file: 'weapons/k2.glb', length: 0.86, rotY: Math.PI / 2, grip: 0.42, drop: 0.0 },
  hornet: { file: 'weapons/mp5.glb', length: 0.68, rotY: Math.PI / 2, grip: 0.45, drop: 0.0 },
  lr50: { file: 'weapons/m24.glb', length: 1.09, rotY: Math.PI / 2, grip: 0.35, drop: 0.0 },
  sg12: { file: 'weapons/m870.glb', length: 1.0, rotY: Math.PI / 2, grip: 0.35, drop: 0.0 },
  p7: { file: 'weapons/m9.glb', length: 0.22, rotY: Math.PI / 2, grip: 0.3, drop: 0.0 },
  m9r: { file: 'weapons/93r.glb', length: 0.24, rotY: Math.PI / 2, grip: 0.3, drop: 0.0 },
  knife: { file: 'weapons/knife.glb', length: 0.3, rotY: Math.PI / 2, grip: 0.2, drop: 0.0 },
};
