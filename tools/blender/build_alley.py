# Blender 스크립트: 맵 충돌 상자 자리에 '진짜 건물' 모델을 만들고 구석 음영(AO)을 구워 GLB 로 내보낸다.
# 실행: blender --background --python tools/blender/build_alley.py -- <map.json> <out.glb> <out_ao.png> [samples]
#   (<out_ao.png> 옆에 간접광 <..._gi.png> 도 굽는다)
#
# 좌표: 게임 (x, 위 y, z)  →  Blender (x, -z, 위 y). glTF 내보내기가 다시 Y-up 으로 되돌린다.
# 재질 이름(wall, trim, void, metal, wood)만 내보내고, 게임이 이름으로 실사 PBR 재질을 붙인다.
# UV0 = 실제 크기(m) / 타일, UV1 = 굽기(AO)용 겹치지 않는 UV.
import bpy, bmesh, json, math, random, sys
from mathutils import Vector

args = sys.argv[sys.argv.index('--') + 1:]
SPEC, OUT_GLB, OUT_AO = args[0], args[1], args[2]
SAMPLES = int(args[3]) if len(args) > 3 else 64
spec = json.load(open(SPEC, encoding='utf-8-sig'))
random.seed(7)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
TILE = {'wall': 4.0, 'trim': 2.5, 'void': 1.0, 'metal': 1.0, 'wood': 1.0, 'concrete': 4.0}
MATS = ['wall', 'trim', 'void', 'metal', 'wood', 'concrete']
COLOR = {'wall': (0.78, 0.70, 0.58, 1), 'trim': (0.72, 0.68, 0.60, 1), 'void': (0.03, 0.03, 0.03, 1),
         'metal': (0.25, 0.2, 0.17, 1), 'wood': (0.4, 0.3, 0.2, 1), 'concrete': (0.72, 0.68, 0.6, 1)}


def V(x, y, z):
    """게임 좌표 → Blender 좌표"""
    return Vector((x, -z, y))


# ───────────────────────── 기하 도우미 (재질별 bmesh 에 쌓는다) ─────────────────────────
class Builder:
    def __init__(self):
        self.bm = bmesh.new()
        self.mat_layer = None

    def box(self, x0, y0, z0, x1, y1, z1, mat, bevel=0.0):
        """게임 좌표 축 정렬 상자"""
        bm = bmesh.new()
        c = [V(x, y, z) for x in (x0, x1) for y in (y0, y1) for z in (z0, z1)]
        vs = [bm.verts.new(p) for p in c]
        idx = lambda xi, yi, zi: xi * 4 + yi * 2 + zi
        faces = [
            (idx(0, 0, 0), idx(0, 0, 1), idx(0, 1, 1), idx(0, 1, 0)), (idx(1, 0, 0), idx(1, 1, 0), idx(1, 1, 1), idx(1, 0, 1)),
            (idx(0, 0, 0), idx(1, 0, 0), idx(1, 0, 1), idx(0, 0, 1)), (idx(0, 1, 0), idx(0, 1, 1), idx(1, 1, 1), idx(1, 1, 0)),
            (idx(0, 0, 0), idx(0, 1, 0), idx(1, 1, 0), idx(1, 0, 0)), (idx(0, 0, 1), idx(1, 0, 1), idx(1, 1, 1), idx(0, 1, 1)),
        ]
        for f in faces:
            bm.faces.new([vs[i] for i in f])
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        if bevel > 0:
            bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bevel, segments=1, affect='EDGES', profile=0.5)
        self.merge(bm, mat)
        return bm

    def cylinder(self, p0, p1, r, mat, seg=6):
        """게임 좌표 p0→p1 원기둥 (철근·배수관)"""
        bm = bmesh.new()
        a, b = V(*p0), V(*p1)
        d = (b - a)
        bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r, radius2=r, depth=d.length)
        rot = Vector((0, 0, 1)).rotation_difference(d.normalized()).to_matrix().to_4x4()
        bmesh.ops.transform(bm, matrix=rot, verts=bm.verts)
        bmesh.ops.translate(bm, vec=(a + b) / 2, verts=bm.verts)
        self.merge(bm, mat)

    def merge(self, bm, mat, keep=False):
        mi = MATS.index(mat)
        for f in bm.faces:
            f.material_index = mi
        me = bpy.data.meshes.new('tmp')
        bm.to_mesh(me)
        if not keep:
            bm.free()
        self.bm.from_mesh(me)
        bpy.data.meshes.remove(me)


def building(B, x0, z0, x1, z1, h, windows_from=2.6, floors=((3.35, 4.65), (6.0, 7.35)), broken=None, ground_windows=()):
    """
    충돌 상자 (x0..x1, z0..z1) 자리의 건물. 몸체 높이 h (충돌 높이 위로는 그림 전용 층).
    창문은 벽 안으로 0.18m 파고 들어간다 (충돌 면보다 안쪽이라 판정과 무관).
    """
    body = bmesh.new()
    c = [V(x, y, z) for x in (x0, x1) for y in (0, h) for z in (z0, z1)]
    vs = [body.verts.new(p) for p in c]
    idx = lambda xi, yi, zi: xi * 4 + yi * 2 + zi
    for f in [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]:
        body.faces.new([vs[i] for i in f])
    bmesh.ops.recalc_face_normals(body, faces=body.faces)
    bmesh.ops.bevel(body, geom=[e for e in body.edges], offset=0.035, segments=2, affect='EDGES', profile=0.5)

    # 부서진 모서리: 꼭대기 한 귀퉁이를 비스듬히 잘라낸다
    if broken:
        cx, cz, size = broken
        p = V(cx, h - size, cz)
        n = (V(cx, h, cz) - V((x0 + x1) / 2, h - size * 2.2, (z0 + z1) / 2)).normalized()
        res = bmesh.ops.bisect_plane(body, geom=list(body.verts) + list(body.edges) + list(body.faces), plane_co=p, plane_no=n, clear_outer=True)
        edges = [e for e in res['geom_cut'] if isinstance(e, bmesh.types.BMEdge)]
        if edges:
            bmesh.ops.holes_fill(body, edges=edges, sides=0)

    # 창문: 각 벽면의 창 자리 둘레로 잘라서 그 면을 안으로 밀어 넣는다
    W, GAP = 1.1, 2.4
    rects = []  # (축, 면 좌표, 법선 부호, 가로 중심, 아래 y, 위 y)
    for axis, fixed, sign, a0, a1 in (('z', z0, -1, x0, x1), ('z', z1, 1, x0, x1), ('x', x0, -1, z0, z1), ('x', x1, 1, z0, z1)):
        L = a1 - a0
        cols = max(1, int((L - 0.9) // GAP))
        span = (cols - 1) * GAP
        rows = [r for r in floors if r[1] < h - 0.3]
        rows += [r for (ax, fx, r) in ground_windows if ax == axis and abs(fx - fixed) < 0.01]
        for (yb, yt) in rows:
            for k in range(cols):
                m = (a0 + a1) / 2 - span / 2 + k * GAP
                if broken and abs((x0 if axis == 'x' else m) - broken[0]) < 1.6 and abs((m if axis == 'x' else z0) - broken[1]) < 1.6 and yt > h - broken[2] - 0.5:
                    continue  # 부서진 귀퉁이 근처는 창 없음
                rects.append((axis, fixed, sign, m, yb, yt))
    # 잘라내기 평면들
    geom = lambda: list(body.verts) + list(body.edges) + list(body.faces)
    for (axis, fixed, sign, m, yb, yt) in rects:
        for y in (yb, yt):
            bmesh.ops.bisect_plane(body, geom=geom(), plane_co=V(0, y, 0), plane_no=Vector((0, 0, 1)))
        for a in (m - W / 2, m + W / 2):
            if axis == 'z':
                bmesh.ops.bisect_plane(body, geom=geom(), plane_co=V(a, 0, 0), plane_no=Vector((1, 0, 0)))
            else:
                bmesh.ops.bisect_plane(body, geom=geom(), plane_co=V(0, 0, a), plane_no=Vector((0, 1, 0)))
    # 창 자리 면 찾기 → 안으로 밀기
    body.faces.ensure_lookup_table()
    win_faces = []
    for f in body.faces:
        c = f.calc_center_median()
        gx, gy, gz = c.x, c.z, -c.y
        for (axis, fixed, sign, m, yb, yt) in rects:
            if not (yb + 0.01 < gy < yt - 0.01):
                continue
            if axis == 'z' and abs(gz - fixed) < 0.02 and abs(gx - m) < W / 2 - 0.01:
                win_faces.append((f, axis, sign)); break
            if axis == 'x' and abs(gx - fixed) < 0.02 and abs(gz - m) < W / 2 - 0.01:
                win_faces.append((f, axis, sign)); break
    DEPTH = 0.18
    for f, axis, sign in win_faces:
        r = bmesh.ops.extrude_discrete_faces(body, faces=[f])
        nf = r['faces'][0]
        off = V(0, 0, -sign * DEPTH) if axis == 'z' else V(-sign * DEPTH, 0, 0)
        bmesh.ops.translate(body, vec=off, verts=nf.verts)
        nf.material_index = MATS.index('void')
        for e in nf.edges:
            for lf in e.link_faces:
                if lf is not nf:
                    lf.material_index = MATS.index('trim')  # 창 옆 두께면
    # 나머지 면은 벽 재질 (창 안쪽은 위에서 지정)
    void_i, trim_i = MATS.index('void'), MATS.index('trim')
    for f in body.faces:
        if f.material_index not in (void_i, trim_i):
            f.material_index = MATS.index('wall')
    me = bpy.data.meshes.new('b')
    body.to_mesh(me)
    body.free()
    B.bm.from_mesh(me)
    bpy.data.meshes.remove(me)

    # 창턱·인방·판자
    for (axis, fixed, sign, m, yb, yt) in rects:
        o = 0.07 * sign
        if axis == 'z':
            B.box(m - 0.7, yb - 0.12, min(fixed, fixed + o), m + 0.7, yb, max(fixed, fixed + o), 'trim', 0.01)
            B.box(m - 0.62, yt, min(fixed, fixed + o * 0.4), m + 0.62, yt + 0.14, max(fixed, fixed + o * 0.4), 'trim', 0.01)
        else:
            B.box(min(fixed, fixed + o), yb - 0.12, m - 0.7, max(fixed, fixed + o), yb, m + 0.7, 'trim', 0.01)
            B.box(min(fixed, fixed + o * 0.4), yt, m - 0.62, max(fixed, fixed + o * 0.4), yt + 0.14, m + 0.62, 'trim', 0.01)
        if random.random() < 0.22:  # 판자로 막은 창
            for k in range(3):
                y = yb + 0.25 + k * 0.42
                d = -0.06 * sign
                if axis == 'z':
                    B.box(m - 0.62, y, min(fixed + d, fixed), m + 0.62, y + 0.17, max(fixed + d, fixed), 'wood', 0.008)
                else:
                    B.box(min(fixed + d, fixed), y, m - 0.62, max(fixed + d, fixed), y + 0.17, m + 0.62, 'wood', 0.008)

    # 층 띠 · 바닥 띠 · 옥상 난간
    t = 0.06
    for y0, y1 in ((2.52, 2.7), (5.12, 5.3)):
        if y1 < h:
            B.box(x0 - t, y0, z0 - t, x1 + t, y1, z1 + t, 'trim', 0.015)
    B.box(x0 - 0.03, 0, z0 - 0.03, x1 + 0.03, 0.32, z1 + 0.03, 'trim', 0.01)
    # 옥상 난간: 네 변을 잇는 고리. 부서진 귀퉁이 쪽 두 변은 그 귀퉁이에서 (크기+0.4)m 떨어진 곳에서 끊는다
    P = 0.22
    cut = (broken[2] + 0.4) if broken else 0
    bx = broken[0] if broken else None
    bz = broken[1] if broken else None
    # z 방향 변 (x0 쪽, x1 쪽) 과 x 방향 변 (z0 쪽, z1 쪽): (고정 좌표, 시작, 끝)
    for side_x in (x0, x1):
        s, e = z0, z1
        if broken and abs(side_x - bx) < 0.01:
            s, e = (s, e - cut) if abs(bz - z1) < 0.01 else (s + cut, e)
        if e - s > 0.3:
            xa, xb = (side_x, side_x + P) if side_x == x0 else (side_x - P, side_x)
            B.box(xa - 0.03, h, s - 0.03, xb + 0.03, h + 0.55, e + 0.03, 'trim', 0.02)
    for side_z in (z0, z1):
        s, e = x0, x1
        if broken and abs(side_z - bz) < 0.01:
            s, e = (s, e - cut) if abs(bx - x1) < 0.01 else (s + cut, e)
        if e - s > 0.3:
            za, zb = (side_z, side_z + P) if side_z == z0 else (side_z - P, side_z)
            B.box(s - 0.03, h, za - 0.03, e + 0.03, h + 0.55, zb + 0.03, 'trim', 0.02)

    # 부서진 귀퉁이: 철근이 잘린 면 위로 삐죽 솟고, 잔해 덩어리가 지붕에 걸쳐 있다
    if broken:
        cx, cz, size = broken
        ix = 1 if cx < (x0 + x1) / 2 else -1   # 건물 안쪽 방향
        iz = 1 if cz < (z0 + z1) / 2 else -1
        for k in range(9):
            dx = random.random() * size * 0.9 + 0.08
            dz = random.random() * size * 0.9 + 0.08
            px, pz = cx + ix * dx, cz + iz * dz
            # 잘린 면 높이: 귀퉁이에서 멀수록 높다 (1:1 경사)
            base = h - size + min(dx, dz) * 0.9
            B.cylinder((px, base - 0.3, pz), (px + (random.random() - 0.5) * 0.35, base + 0.4 + random.random() * 0.8, pz + (random.random() - 0.5) * 0.35), 0.011, 'metal', 5)
        for k in range(4):
            dx = size * (0.55 + random.random() * 0.5)
            dz = size * (0.55 + random.random() * 0.5)
            s = 0.18 + random.random() * 0.22
            px, pz = cx + ix * dx, cz + iz * dz
            B.box(px - s, h, pz - s * 0.8, px + s, h + s * 0.9, pz + s * 0.8, 'trim', 0.03)

    # 배수관 (모서리)
    px, pz = x1 + 0.12, z0 + 0.15
    B.cylinder((px, 0.05, pz), (px, h + 0.3, pz), 0.055, 'metal', 8)


def carve(body, rects, depth, back_mat, side_mat):
    """벽면에 직사각형 홈 파기. rects: (축, 면 좌표, 법선 부호, 가로 중심, 반폭, 아래 y, 위 y)"""
    geom = lambda: list(body.verts) + list(body.edges) + list(body.faces)
    for (axis, fixed, sign, m, hw, yb, yt) in rects:
        for y in (yb, yt):
            bmesh.ops.bisect_plane(body, geom=geom(), plane_co=V(0, y, 0), plane_no=Vector((0, 0, 1)))
        for a in (m - hw, m + hw):
            if axis == 'z':
                bmesh.ops.bisect_plane(body, geom=geom(), plane_co=V(a, 0, 0), plane_no=Vector((1, 0, 0)))
            else:
                bmesh.ops.bisect_plane(body, geom=geom(), plane_co=V(0, 0, a), plane_no=Vector((0, 1, 0)))
    hits = []
    for f in body.faces:
        c = f.calc_center_median()
        gx, gy, gz = c.x, c.z, -c.y
        for (axis, fixed, sign, m, hw, yb, yt) in rects:
            if not (yb + 0.01 < gy < yt - 0.01):
                continue
            if axis == 'z' and abs(gz - fixed) < 0.02 and abs(gx - m) < hw - 0.01:
                hits.append((f, axis, sign)); break
            if axis == 'x' and abs(gx - fixed) < 0.02 and abs(gz - m) < hw - 0.01:
                hits.append((f, axis, sign)); break
    for f, axis, sign in hits:
        nf = bmesh.ops.extrude_discrete_faces(body, faces=[f])['faces'][0]
        off = V(0, 0, -sign * depth) if axis == 'z' else V(-sign * depth, 0, 0)
        bmesh.ops.translate(body, vec=off, verts=nf.verts)
        nf.material_index = MATS.index(back_mat)
        for e in nf.edges:
            for lf in e.link_faces:
                if lf is not nf:
                    lf.material_index = MATS.index(side_mat)


def body_box(x0, y0, z0, x1, y1, z1, bevel):
    bm = bmesh.new()
    c = [V(x, y, z) for x in (x0, x1) for y in (y0, y1) for z in (z0, z1)]
    vs = [bm.verts.new(p) for p in c]
    for f in [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]:
        bm.faces.new([vs[i] for i in f])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if bevel > 0:
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bevel, segments=2, affect='EDGES', profile=0.5)
    return bm


def wall(B, mn, mx, bounds):
    """담장·벽·기둥·낮은 벽: 모서리 깎기 + (높은 벽) 얕은 판넬 홈·윗단·바닥 띠, (낮은 벽) 윗단"""
    x0, y0, z0 = mn
    x1, y1, z1 = mx
    h, lx, lz = y1 - y0, x1 - x0, z1 - z0
    body = body_box(x0, y0, z0, x1, y1, z1, min(0.035, 0.25 * min(h, lx, lz)))
    tall = h >= 3.5
    if tall:
        rects = []
        for axis, fixed, sign, a0, a1 in (('z', z0, -1, x0, x1), ('z', z1, 1, x0, x1), ('x', x0, -1, z0, z1), ('x', x1, 1, z0, z1)):
            # 맵 바깥쪽을 보는 담장 뒷면은 안 보이므로 생략
            if (axis == 'z' and ((sign > 0 and fixed >= bounds['maxZ'] - 0.01) or (sign < 0 and fixed <= bounds['minZ'] + 0.01))) or \
               (axis == 'x' and ((sign > 0 and fixed >= bounds['maxX'] - 0.01) or (sign < 0 and fixed <= bounds['minX'] + 0.01))):
                continue
            L = a1 - a0
            if L < 3:
                continue
            n = max(1, round((L - 0.5) / 3.2))
            pw = (L - 0.5) / n
            for k in range(n):
                m = a0 + 0.25 + pw * (k + 0.5)
                rects.append((axis, fixed, sign, m, pw / 2 - 0.22, y0 + 0.55, y1 - 0.5))
        if rects:
            carve(body, rects, 0.045, 'concrete', 'concrete')
    for f in body.faces:
        if f.material_index == 0:
            f.material_index = MATS.index('concrete')
    me_ = bpy.data.meshes.new('w')
    body.to_mesh(me_)
    body.free()
    B.bm.from_mesh(me_)
    bpy.data.meshes.remove(me_)
    if tall:
        B.box(x0 - 0.06, y1, z0 - 0.06, x1 + 0.06, y1 + 0.14, z1 + 0.06, 'trim', 0.02)   # 윗단
        if y0 < 0.01:
            B.box(x0 - 0.03, 0, z0 - 0.03, x1 + 0.03, 0.3, z1 + 0.03, 'trim', 0.01)    # 바닥 띠
    elif y0 < 0.01 and h <= 1.8:
        B.box(x0 - 0.03, y1, z0 - 0.03, x1 + 0.03, y1 + 0.07, z1 + 0.03, 'trim', 0.015)  # 낮은 벽 윗단


# ───────────────────────── 만들 대상 (레드 쪽 절반, 블루 쪽은 게임에서 원점 대칭 복제) ─────────────────────────
B = Builder()
red = lambda b: ((b['min'][0] + b['max'][0]) / 2 < -0.01) or (abs((b['min'][0] + b['max'][0]) / 2) < 0.01 and (b['min'][2] + b['max'][2]) / 2 > 0)
covered = []
# 건물: 같은 바닥 면적의 상자(위로 쌓인 것)를 하나로
BROKEN = {(-34.725, 18.05): 1.9, (-21.95, 12.425): 2.0, (-6.05, 9.975): 1.6}
GROUND = {(-34.725, 11.95): [('x', -34.725, (0.95, 2.05))]}
foot = {}
for b in spec['boxes']:
    if b['mat'] == 'bldg' and ((b['min'][0] + b['max'][0]) / 2 < 0):
        k = (round(b['min'][0], 2), round(b['min'][2], 2), round(b['max'][0], 2), round(b['max'][2], 2))
        foot.setdefault(k, []).append(b)
TARGETS = []
for (x0, z0, x1, z1), bs in foot.items():
    top = max(b['max'][1] for b in bs)
    covered += [b['i'] for b in bs]
    br = next(((cx, cz, s) for (cx, cz), s in BROKEN.items() if abs(cx - x0) + abs(cz - z0) < 0.05 or abs(cx - x1) + abs(cz - z1) < 0.05
               or abs(cx - x0) + abs(cz - z1) < 0.05 or abs(cx - x1) + abs(cz - z0) < 0.05), None)
    h = 8.4 if top >= 5 else 3.3
    TARGETS.append(dict(x0=x0, z0=z0, x1=x1, z1=z1))
    building(B, x0, z0, x1, z1, h, broken=br, ground_windows=GROUND.get((x0, z0), []),
             floors=((3.35, 4.65), (6.0, 7.35)) if top >= 5 else ())
# 담장·벽·기둥·낮은 벽
for b in spec['boxes']:
    if b['mat'] in ('cwall', 'cwall_low') and red(b):
        covered.append(b['i'])
        wall(B, b['min'], b['max'], spec['bounds'])

bmesh.ops.remove_doubles(B.bm, verts=B.bm.verts, dist=0.0005)
me = bpy.data.meshes.new('alley_blocks')
B.bm.to_mesh(me)
B.bm.free()
ob = bpy.data.objects.new('alley_blocks', me)
scene.collection.objects.link(ob)
for name in MATS:
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = COLOR[name]
    m.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = 0.9
    me.materials.append(m)
for p in me.polygons:
    p.use_smooth = False

# UV0: 면 방향별 실제 크기 투영 (게임의 상자와 같은 규칙: m / 타일)
uv0 = me.uv_layers.new(name='UVMap')
for poly in me.polygons:
    n = poly.normal
    tile = TILE[MATS[poly.material_index]]
    for li in poly.loop_indices:
        co = me.vertices[me.loops[li].vertex_index].co
        if abs(n.z) >= max(abs(n.x), abs(n.y)):
            u, v = co.x, co.y
        elif abs(n.x) >= abs(n.y):
            u, v = co.y, co.z
        else:
            u, v = co.x, co.z
        uv0.data[li].uv = (u / tile, v / tile)

# UV1: 굽기용 (겹치지 않게 자동 펼치기)
uv1 = me.uv_layers.new(name='Lightmap')
me.uv_layers.active = uv1
bpy.context.view_layer.objects.active = ob
ob.select_set(True)
bpy.ops.object.mode_set(mode='EDIT')
bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0.004, area_weight=0.0, correct_aspect=True, scale_to_bounds=False)
bpy.ops.object.mode_set(mode='OBJECT')

# ───────────────────────── 가림막 (맵의 다른 상자·바닥) — 굽기에만 쓰고 내보내지 않음 ─────────────────────────
occ = []
cov = set(covered)
# 대칭 짝(블루 쪽)도 모델로 덮이므로 가림막에서 빼고, 대신 그 자리에 같은 모델을 180° 돌린 복제를 가림막으로 넣는다
twin_of = lambda b: [o for o in spec['boxes'] if abs(o['min'][0] + b['max'][0]) < 0.02 and abs(o['max'][0] + b['min'][0]) < 0.02
                     and abs(o['min'][2] + b['max'][2]) < 0.02 and abs(o['max'][2] + b['min'][2]) < 0.02 and abs(o['min'][1] - b['min'][1]) < 0.02]
for i in list(cov):
    for t in twin_of(spec['boxes'][i]):
        cov.add(t['i'])
twin_ob = ob.copy()
twin_ob.data = ob.data  # 같은 메시 (굽기 대상 아님, 가림막 역할)
twin_ob.rotation_euler = (0, 0, math.pi)  # 게임 (x,z)→(-x,-z) = Blender Z 축 180°
scene.collection.objects.link(twin_ob)
occ.append(twin_ob)
for b in spec['boxes']:
    mn, mx = b['min'], b['max']
    if b['i'] in cov or b['mat'] in ('prop',):
        continue
    bm = bmesh.new()
    c = [V(x, y, z) for x in (mn[0], mx[0]) for y in (mn[1], mx[1]) for z in (mn[2], mx[2])]
    vs = [bm.verts.new(p) for p in c]
    for f in [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]:
        bm.faces.new([vs[i] for i in f])
    m2 = bpy.data.meshes.new('occ')
    bm.to_mesh(m2)
    bm.free()
    o = bpy.data.objects.new('occ', m2)
    scene.collection.objects.link(o)
    occ.append(o)

# ───────────────────────── 굽기: 구석 음영(AO) + 간접광(햇빛이 벽·바닥에 튕긴 빛) ─────────────────────────
import time
scene.render.engine = 'CYCLES'
scene.cycles.samples = SAMPLES
scene.cycles.device = 'CPU'
world = bpy.data.worlds.new('w')
scene.world = world
world.use_nodes = True
bg = world.node_tree.nodes['Background']
bg.inputs['Color'].default_value = (0.55, 0.66, 0.85, 1)   # 하늘빛
bg.inputs['Strength'].default_value = 0.9
world.light_settings.distance = 2.0
# 게임과 같은 방향의 해
sun = bpy.data.lights.new('sun', 'SUN')
sun.energy = 4.0
sun.angle = math.radians(1.5)
sun_ob = bpy.data.objects.new('sun', sun)
scene.collection.objects.link(sun_ob)
sx, sy, sz = spec.get('sun') or (18, 40, 12)
sun_ob.rotation_euler = Vector((0, 0, 1)).rotation_difference(V(sx, sy, sz).normalized()).to_euler()
# 바닥 (가림막에는 바닥 상자가 있지만 넓게 한 장 더)
RES = 4096
images = {}
for key in ('ao', 'gi'):
    im = bpy.data.images.new('alley_' + key, RES, RES, alpha=False)
    im.colorspace_settings.name = 'Non-Color'
    images[key] = im
nodes = []
for m in me.materials:
    n = m.node_tree.nodes.new('ShaderNodeTexImage')
    m.node_tree.nodes.active = n
    nodes.append(n)
for o in bpy.context.view_layer.objects:
    o.select_set(o is ob)
bpy.context.view_layer.objects.active = ob
scene.render.bake.margin = 8
for key, out in (('ao', OUT_AO), ('gi', OUT_AO.replace('_ao.png', '_gi.png'))):
    for n in nodes:
        n.image = images[key]
    t0 = time.time()
    if key == 'ao':
        bpy.ops.object.bake(type='AO', uv_layer='Lightmap')
    else:
        bpy.ops.object.bake(type='DIFFUSE', pass_filter={'INDIRECT'}, uv_layer='Lightmap')
    print('BAKE', key, int(time.time() - t0), 's')
    images[key].filepath_raw = out
    images[key].file_format = 'PNG'
    images[key].save()
bpy.data.objects.remove(sun_ob, do_unlink=True)

# 가림막 지우고 내보내기
for o in occ:
    bpy.data.objects.remove(o, do_unlink=True)
for m in me.materials:  # 굽기용 이미지 노드는 내보내지 않는다
    for n in list(m.node_tree.nodes):
        if n.type == 'TEX_IMAGE':
            m.node_tree.nodes.remove(n)
scene['covers'] = json.dumps(covered)
bpy.ops.export_scene.gltf(filepath=OUT_GLB, export_format='GLB', export_extras=True, export_materials='EXPORT', use_selection=False)
print('DONE covers', covered, 'faces', len(me.polygons))
