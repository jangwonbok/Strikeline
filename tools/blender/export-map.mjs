// 맵 충돌 상자 → Blender 입력 JSON (건물 모델링·조명 굽기용)
// 사용: node tools/blender/export-map.mjs warehouse > assets-src/blender/warehouse.json
import { MAPS } from '../../shared/maps/index.js';
const id = process.argv[2] || 'warehouse';
const map = MAPS[id];
const boxes = map.boxes.map((b, i) => ({ i, min: b.min, max: b.max, mat: b.mat }));
console.log(JSON.stringify({ id, bounds: map.bounds, sun: map.sun, boxes }));
