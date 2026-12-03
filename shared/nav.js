// 봇 길찾기용 내비게이션 격자 — 충돌 상자 목록에서 자동 생성 (1m 칸)
// 각 칸: 바닥 높이(턱 0.45m 이하 상자 위 포함), 서 있을 수 있는지. A* 로 경로 탐색.

import { PLAYER } from './constants.js';

const CELL = 1;
const DIAG = Math.SQRT2;

export class NavGrid {
  constructor(world, bounds) {
    this.world = world;
    this.minX = bounds.minX;
    this.minZ = bounds.minZ;
    this.w = Math.ceil((bounds.maxX - bounds.minX) / CELL);
    this.h = Math.ceil((bounds.maxZ - bounds.minZ) / CELL);
    const n = this.w * this.h;
    this.walk = new Uint8Array(n);
    this.height = new Float32Array(n);
    this.cost = new Float32Array(n);
    const tmp = [];
    const R = PLAYER.RADIUS + 0.05;
    for (let j = 0; j < this.h; j++) {
      for (let i = 0; i < this.w; i++) {
        const x = this.minX + (i + 0.5) * CELL;
        const z = this.minZ + (j + 0.5) * CELL;
        // 이 지점의 가장 높은 '낮은' 바닥
        let top = -Infinity;
        for (const b of world.boxes) {
          if (x < b.min[0] || x > b.max[0] || z < b.min[2] || z > b.max[2]) continue;
          if (b.max[1] <= PLAYER.STEP_HEIGHT + 1e-3 && b.max[1] > top) top = b.max[1];
        }
        if (top === -Infinity) continue;
        const k = j * this.w + i;
        // 서 있는 캐릭터가 들어갈 공간이 있는지
        if (world.query(x - R, top + 0.01, z - R, x + R, top + PLAYER.HEIGHT_STAND, z + R, tmp).length) continue;
        this.walk[k] = 1;
        this.height[k] = top;
      }
    }
    // 벽 바로 옆 칸은 비용을 높여서 봇이 벽에 붙어 다니지 않게
    for (let j = 0; j < this.h; j++) {
      for (let i = 0; i < this.w; i++) {
        const k = j * this.w + i;
        if (!this.walk[k]) continue;
        let near = 0;
        for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) if (!this.isWalk(i + di, j + dj)) near++;
        this.cost[k] = near ? 1.6 : 1;
      }
    }
    this.walkable = [];
    for (let k = 0; k < n; k++) if (this.walk[k]) this.walkable.push(k);
  }

  isWalk(i, j) {
    return i >= 0 && j >= 0 && i < this.w && j < this.h && this.walk[j * this.w + i] === 1;
  }

  cellOf(x, z) {
    return [Math.floor((x - this.minX) / CELL), Math.floor((z - this.minZ) / CELL)];
  }

  center(k) {
    const i = k % this.w, j = (k / this.w) | 0;
    return { x: this.minX + (i + 0.5) * CELL, y: this.height[k], z: this.minZ + (j + 0.5) * CELL };
  }

  /** 가장 가까운 걸을 수 있는 칸. reachable 이면 벽을 사이에 둔 칸은 제외 (벽 모서리에 붙어 있을 때) */
  nearest(x, z, reachable = false) {
    const [ci, cj] = this.cellOf(x, z);
    for (let r = 0; r < 8; r++) {
      let best = -1, bd = Infinity;
      for (let dj = -r; dj <= r; dj++) {
        for (let di = -r; di <= r; di++) {
          if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue;
          const i = ci + di, j = cj + dj;
          if (!this.isWalk(i, j)) continue;
          const k = j * this.w + i;
          const c = this.center(k);
          const d = (c.x - x) ** 2 + (c.z - z) ** 2;
          if (d >= bd) continue;
          if (reachable && !this.clearLine(x, z, c.x, c.z)) continue;
          bd = d; best = k;
        }
      }
      if (best >= 0) return best;
    }
    return reachable ? this.nearest(x, z, false) : -1;
  }

  /** 두 지점 사이에 허리 높이 장애물이 없는지 (캐릭터 폭 고려) */
  clearLine(x0, z0, x1, z1) {
    const dx = x1 - x0, dz = z1 - z0;
    const d = Math.hypot(dx, dz);
    if (d < 1e-3) return true;
    const nx = -dz / d * 0.3, nz = dx / d * 0.3;
    for (const [ox, oz] of [[0, 0], [nx, nz], [-nx, -nz]]) {
      const hit = this.world.raycast({ x: x0 + ox, y: 0.9, z: z0 + oz }, { x: dx / d, y: 0, z: dz / d }, d);
      if (hit) return false;
    }
    return true;
  }

  randomCell(rng, filter) {
    for (let tries = 0; tries < 40; tries++) {
      const k = this.walkable[(rng() * this.walkable.length) | 0];
      if (!filter || filter(this.center(k))) return k;
    }
    return this.walkable[(rng() * this.walkable.length) | 0];
  }

  /** A* 경로 → [{x,y,z}, ...] (출발 칸 제외). 못 찾으면 null */
  findPath(sx, sz, tx, tz, maxIter = 6000) {
    const s = this.nearest(sx, sz, true);
    const t = this.nearest(tx, tz);
    if (s < 0 || t < 0) return null;
    if (s === t) return [this.center(t)];
    const W = this.w;
    const n = this.walk.length;
    if (!this._g || this._g.length !== n) {
      this._g = new Float32Array(n);
      this._from = new Int32Array(n);
      this._stamp = new Uint32Array(n);
      this._closed = new Uint32Array(n);
      this._run = 0;
    }
    const g = this._g, from = this._from, stamp = this._stamp, closed = this._closed;
    const run = ++this._run;
    const ti = t % W, tj = (t / W) | 0;
    const hfn = (k) => {
      const dx = Math.abs((k % W) - ti), dz = Math.abs(((k / W) | 0) - tj);
      return Math.max(dx, dz) + (DIAG - 1) * Math.min(dx, dz);
    };
    const heap = new MinHeap();
    stamp[s] = run; g[s] = 0; from[s] = -1;
    heap.push(s, hfn(s));
    let iter = 0;
    while (heap.size && iter++ < maxIter) {
      const k = heap.pop();
      if (closed[k] === run) continue;
      closed[k] = run;
      if (k === t) break;
      const i = k % W, j = (k / W) | 0;
      for (let dj = -1; dj <= 1; dj++) {
        for (let di = -1; di <= 1; di++) {
          if (!di && !dj) continue;
          const ni = i + di, nj = j + dj;
          if (!this.isWalk(ni, nj)) continue;
          if (di && dj && (!this.isWalk(i + di, j) || !this.isWalk(i, j + dj))) continue; // 모서리 자르기 금지
          const nk = nj * W + ni;
          if (Math.abs(this.height[nk] - this.height[k]) > PLAYER.STEP_HEIGHT) continue;
          if (closed[nk] === run) continue;
          const ng = g[k] + (di && dj ? DIAG : 1) * this.cost[nk];
          if (stamp[nk] !== run || ng < g[nk]) {
            stamp[nk] = run; g[nk] = ng; from[nk] = k;
            heap.push(nk, ng + hfn(nk));
          }
        }
      }
    }
    if (closed[t] !== run) return null;
    const path = [];
    for (let k = t; k !== s && k >= 0; k = from[k]) path.push(this.center(k));
    path.reverse();
    return this.smooth(sx, sz, path);
  }

  /** 직선으로 갈 수 있는 중간 지점은 건너뛴다 */
  smooth(sx, sz, path) {
    if (path.length < 3) return path;
    const out = [];
    let ax = sx, az = sz;
    let i = 0;
    while (i < path.length) {
      let j = path.length - 1;
      while (j > i && !this.lineWalkable(ax, az, path[j].x, path[j].z)) j--;
      out.push(path[j]);
      ax = path[j].x; az = path[j].z;
      i = j + 1;
    }
    return out;
  }

  lineWalkable(x0, z0, x1, z1) {
    const d = Math.hypot(x1 - x0, z1 - z0);
    const steps = Math.ceil(d / 0.35);
    let prevH = null;
    for (let s = 0; s <= steps; s++) {
      const t = s / Math.max(1, steps);
      const x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t;
      // 캐릭터 폭만큼 양옆도 확인
      for (const [ox, oz] of [[0, 0], [0.3, 0], [-0.3, 0], [0, 0.3], [0, -0.3]]) {
        const [i, j] = this.cellOf(x + ox, z + oz);
        if (!this.isWalk(i, j)) return false;
        const h = this.height[j * this.w + i];
        if (prevH !== null && Math.abs(h - prevH) > PLAYER.STEP_HEIGHT) return false;
        if (ox === 0 && oz === 0) prevH = h;
      }
    }
    return true;
  }
}

class MinHeap {
  constructor() { this.k = []; this.p = []; }
  get size() { return this.k.length; }
  push(key, pri) {
    const k = this.k, p = this.p;
    let i = k.length;
    k.push(key); p.push(pri);
    while (i > 0) {
      const par = (i - 1) >> 1;
      if (p[par] <= pri) break;
      k[i] = k[par]; p[i] = p[par];
      i = par;
    }
    k[i] = key; p[i] = pri;
  }
  pop() {
    const k = this.k, p = this.p;
    const top = k[0];
    const lk = k.pop(), lp = p.pop();
    if (k.length) {
      let i = 0;
      const n = k.length;
      for (;;) {
        let c = 2 * i + 1;
        if (c >= n) break;
        if (c + 1 < n && p[c + 1] < p[c]) c++;
        if (p[c] >= lp) break;
        k[i] = k[c]; p[i] = p[c];
        i = c;
      }
      k[i] = lk; p[i] = lp;
    }
    return top;
  }
}
