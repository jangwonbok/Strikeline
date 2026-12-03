// 사격 판정: 맵 벽과 히트박스 중 가장 가까운 것을 찾는다.

import { rayEntity } from './hitbox.js';

export const MAX_SHOT_DIST = 250;

/**
 * @param world CollisionWorld
 * @param ents  [{ id, x, y, z, yaw, crouch, alive }]
 * @param o     레이 시작점 (눈 위치)
 * @param d     단위 방향
 * @returns { kind:'entity', t, entity, part } | { kind:'world', t, normal, box } | null
 */
export function traceShot(world, ents, o, d, maxDist = MAX_SHOT_DIST, ignore = null) {
  const wh = world.raycast(o, d, maxDist);
  let best = wh ? wh.t : maxDist;
  let ent = null;
  let part = null;
  for (const e of ents) {
    if (!e.alive || e === ignore) continue;
    const r = rayEntity(o, d, e, best);
    if (r) { best = r.t; ent = e; part = r.part; }
  }
  if (ent) return { kind: 'entity', t: best, entity: ent, part };
  if (wh) return { kind: 'world', t: wh.t, normal: wh.normal, box: wh.box };
  return null;
}
