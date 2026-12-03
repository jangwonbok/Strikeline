// 움직이지 않는 물체를 재질별로 하나의 메시로 합친다 (드로우 콜 줄이기).
// 화면·그림자·(고품질) 주변광 차폐 패스마다 메시 수만큼 그리기 명령이 나가므로, 수백 개 → 수십 개로 줄이면 CPU 부담이 크게 준다.
// 작은 물체(반지름 smallShadow m 미만)는 그림자를 드리우지 않게 한다 (실외기·배수관 등: 그림자 패스 부담만 크고 티가 안 남).
// 투명 재질(바닥 글자·스프레이), 뼈대 메시, 여러 재질 메시, userData.noMerge 는 그대로 둔다.
import * as THREE from 'three';
import { mergeGeometries, deinterleaveGeometry } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export function mergeStatic(root, { smallShadow = 0.6 } = {}) {
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const buckets = new Map();
  const taken = [];
  root.traverse((o) => {
    if (!o.isMesh || o.isSkinnedMesh || o.isInstancedMesh || o.userData.noMerge) return;
    const mat = o.material;
    if (!mat || Array.isArray(mat) || mat.transparent) return;
    let geo = o.geometry.clone();
    if (Object.values(geo.attributes).some((a) => a.isInterleavedBufferAttribute)) deinterleaveGeometry(geo);
    for (const k of Object.keys(geo.morphAttributes)) delete geo.morphAttributes[k];
    geo.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
    geo.computeBoundingSphere();
    const cast = o.castShadow && geo.boundingSphere.radius >= smallShadow;
    const key = `${mat.uuid}|${Object.keys(geo.attributes).sort().join(',')}|${geo.index ? 'i' : 'n'}|${cast}`;
    if (!buckets.has(key)) buckets.set(key, { mat, cast, receive: false, geos: [], srcs: [] });
    const b = buckets.get(key);
    b.geos.push(geo);
    b.srcs.push(o);
    b.receive ||= o.receiveShadow;
    taken.push(o);
  });
  let before = taken.length, after = 0;
  for (const b of buckets.values()) {
    const merged = b.geos.length > 1 ? mergeGeometries(b.geos, false) : b.geos[0];
    if (!merged) { // 속성이 맞지 않아 못 합치면 원래대로 둔다
      b.geos.forEach((g) => g.dispose());
      after += b.srcs.length;
      b.srcs.forEach((s) => taken.splice(taken.indexOf(s), 1));
      continue;
    }
    if (merged !== b.geos[0]) b.geos.forEach((g) => g.dispose());
    const mesh = new THREE.Mesh(merged, b.mat);
    mesh.castShadow = b.cast;
    mesh.receiveShadow = b.receive;
    mesh.name = `merged:${b.mat.name || 'mat'}`;
    root.add(mesh);
    after++;
  }
  for (const o of taken) o.removeFromParent();
  return { before, after };
}
