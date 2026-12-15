"""小物をまとめて1メッシュにするバッチビルダー（オブジェクト数とドローコールを減らす）。"""
import bmesh, math
from mathutils import Matrix, Vector, Euler, noise
from bl_lib import finish


def _m(loc, rot, scale):
    return Matrix.LocRotScale(Vector(loc), Euler(rot).to_quaternion(), Vector(scale))


class Batch:
    def __init__(self, name, mat, parent, smooth=True):
        self.name = name; self.mat = mat; self.parent = parent; self.smooth = smooth
        self.bm = bmesh.new()
        self.count = 0

    def _jit(self, verts, amt, sc, seed):
        if not amt:
            return
        c = Vector((0, 0, 0))
        for v in verts:
            c += v.co
        c /= max(1, len(verts))
        off = Vector((seed * 1.3, seed * 2.1, seed * 0.7))
        for v in verts:
            d = (v.co - c)
            if d.length > 0:
                v.co += d.normalized() * amt * noise.noise(v.co * sc + off)

    def cube(self, loc, size, rot=(0, 0, 0)):
        r = bmesh.ops.create_cube(self.bm, size=1.0, matrix=_m(loc, rot, size), calc_uvs=True)
        self.count += 1
        return r['verts']

    def sphere(self, loc, r, scale=(1, 1, 1), segs=12, rings=8, rot=(0, 0, 0), jitter=0, jscale=20, seed=0):
        res = bmesh.ops.create_uvsphere(self.bm, u_segments=segs, v_segments=rings, radius=r,
                                        matrix=_m(loc, rot, scale), calc_uvs=True)
        self._jit(res['verts'], jitter, jscale, seed)
        self.count += 1
        return res['verts']

    def ico(self, loc, r, sub=1, scale=(1, 1, 1), rot=(0, 0, 0), jitter=0, jscale=10, seed=0):
        res = bmesh.ops.create_icosphere(self.bm, subdivisions=sub, radius=r, matrix=_m(loc, rot, scale), calc_uvs=True)
        self._jit(res['verts'], jitter, jscale, seed)
        self.count += 1
        return res['verts']

    def cyl(self, loc, r, h, segs=10, r2=None, rot=(0, 0, 0), caps=True):
        res = bmesh.ops.create_cone(self.bm, cap_ends=caps, cap_tris=False, segments=segs, radius1=r,
                                    radius2=r if r2 is None else r2, depth=h, matrix=_m(loc, rot, (1, 1, 1)), calc_uvs=True)
        self.count += 1
        return res['verts']

    def done(self):
        if self.count == 0:
            self.bm.free()
            return None
        for f in self.bm.faces:
            f.smooth = self.smooth
        return finish(self.name, self.bm, self.mat, self.parent)


class Batches:
    """マテリアルごとに Batch を自動で分ける。"""
    def __init__(self, name, parent, smooth=True):
        self.name = name; self.parent = parent; self.smooth = smooth; self.b = {}

    def __call__(self, mat, smooth=None):
        k = mat.name
        if k not in self.b:
            self.b[k] = Batch(f'{self.name}_{k}', mat, self.parent, self.smooth if smooth is None else smooth)
        return self.b[k]

    def done(self):
        for b in self.b.values():
            b.done()
