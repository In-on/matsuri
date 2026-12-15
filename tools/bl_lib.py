"""Blender 用の共通ヘルパー：PBR テクスチャ生成・マテリアル・メッシュ作成。
座標系は Blender（Z上、屋台の正面は -Y）。glTF 書き出しで Y上・正面 +Z になる。"""
import bpy, bmesh, math, os, random
import numpy as np
from mathutils import Vector, noise

R = random.Random(42)
TEX_DIR = None
IMAGES = {}
MATS = {}


# ---------------------------------------------------------------- textures
def vnoise(n, cells, seed):
    """タイル可能な値ノイズ (n×n)。"""
    rng = np.random.default_rng(seed)
    g = rng.random((cells, cells))
    t = np.arange(n) * cells / n
    i0 = t.astype(np.int64)
    f = t - i0
    f = f * f * (3 - 2 * f)
    i0 %= cells
    i1 = (i0 + 1) % cells
    a = g[i0][:, i0]; b = g[i0][:, i1]; c = g[i1][:, i0]; d = g[i1][:, i1]
    fx = f[None, :]; fy = f[:, None]
    return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy


def fbm(n, base, octaves, seed, gain=0.5):
    s = np.zeros((n, n)); amp = 1.0; tot = 0.0
    for o in range(octaves):
        cells = min(n, base * 2 ** o)
        s += amp * vnoise(n, cells, seed + o * 17); tot += amp; amp *= gain
    return s / tot


def blur_axis(a, k, axis):
    """軸方向の箱ぼかし（繊維・木目の筋を作る）。"""
    out = np.zeros_like(a)
    for i in range(-k, k + 1):
        out += np.roll(a, i, axis)
    return out / (2 * k + 1)


def normal_from_height(h, strength):
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * 0.5 * strength
    dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * 0.5 * strength
    n = np.dstack([-dx, -dy, np.ones_like(h)])
    n /= np.linalg.norm(n, axis=2, keepdims=True)
    return n * 0.5 + 0.5


def lerp3(c0, c1, t):
    c0 = np.array(c0); c1 = np.array(c1)
    return c0[None, None, :] * (1 - t[..., None]) + c1[None, None, :] * t[..., None]


def save_img(name, arr, color=True):
    if arr.ndim == 2:
        arr = np.dstack([arr, arr, arr])
    h, w, _ = arr.shape
    img = bpy.data.images.new(name, w, h, alpha=False)
    # 色空間を先に設定する（後から変えるとピクセルが初期化されて真っ黒になる）
    img.colorspace_settings.name = 'sRGB' if color else 'Non-Color'
    px = np.ones((h, w, 4), np.float32)
    px[..., :3] = np.clip(arr, 0, 1)
    img.pixels.foreach_set(px.ravel())
    img.update()
    path = os.path.join(TEX_DIR, name + '.jpg')
    img.filepath_raw = path
    img.file_format = 'JPEG'
    try:
        img.save(filepath=path, quality=88)
    except TypeError:
        img.save()
    IMAGES[name] = img
    return img


def gen_textures():
    # --- 石畳（花崗岩の敷石、1枚で 2.4m 四方） ---
    N = 1024
    fine = fbm(N, 64, 4, 1)
    coarse = fbm(N, 4, 4, 2)
    grain = vnoise(N, 512, 3)
    grain2 = vnoise(N, 256, 4)
    height = np.zeros((N, N)); alb = np.zeros((N, N, 3)); rough = np.zeros((N, N))
    rows = 8; rh = N // rows; gap = 5
    rng = random.Random(5)
    for r in range(rows):
        y0 = r * rh
        x = rng.randint(0, 200)
        start = x
        while x < start + N:
            w = rng.randint(190, 330)
            if x + w > start + N:
                w = start + N - x
            cols = np.arange(x, x + w) % N
            yy = np.arange(y0, y0 + rh)
            lx = np.arange(w)[None, :].astype(float)
            ly = np.arange(rh)[:, None].astype(float)
            d = np.minimum(np.minimum(lx, w - 1 - lx), np.minimum(ly, rh - 1 - ly))
            bevel = np.clip((d - gap * 0.5) / 9.0, 0, 1)
            bevel = bevel * bevel * (3 - 2 * bevel)
            tone = rng.uniform(0.38, 0.56)
            warm = rng.uniform(-0.03, 0.05)
            tilt = rng.uniform(-0.15, 0.15)
            sub = np.ix_(yy, cols)
            f = fine[sub]
            hh = bevel * (0.75 + 0.25 * f + tilt * (ly / rh - 0.5))
            hh += (grain[sub] - 0.5) * 0.04 * bevel
            height[sub] = hh
            base = tone * (0.82 + 0.36 * f)
            g = grain[sub]; g2 = grain2[sub]
            speck = np.where(g > 0.78, -0.12, 0) + np.where(g2 > 0.82, 0.1, 0)
            v = np.clip(base + speck, 0, 1)
            col = np.dstack([v + warm, v + warm * 0.4, v - warm * 0.2])
            col *= (0.85 + 0.15 * bevel)[..., None]
            mortar = bevel <= 0.001
            col[mortar] = (0.16, 0.14, 0.12)
            alb[sub] = col
            rr = 0.62 + 0.2 * (1 - f)
            rr[mortar] = 0.95
            rough[sub] = rr
            x += w
    dirt = np.clip((coarse - 0.45) * 2.5, 0, 1)
    alb *= (1 - 0.35 * dirt)[..., None]
    wet = np.clip((0.42 - coarse) * 6, 0, 1)   # 打ち水の濡れたムラ
    rough = rough * (1 - 0.55 * wet)
    alb *= (1 - 0.18 * wet)[..., None]
    save_img('stone_albedo', alb)
    save_img('stone_normal', normal_from_height(height, 10.0), color=False)
    save_img('stone_rough', rough, color=False)

    # --- 地面（土と砂利） ---
    N = 512
    f = fbm(N, 8, 5, 21)
    peb = vnoise(N, 128, 22); peb2 = vnoise(N, 64, 23)
    pebbles = np.clip((peb - 0.6) * 5, 0, 1) + np.clip((peb2 - 0.7) * 4, 0, 1) * 0.6
    alb = lerp3((0.16, 0.12, 0.09), (0.28, 0.23, 0.18), f)
    alb = alb * (1 - pebbles[..., None] * 0.2) + pebbles[..., None] * np.array([0.32, 0.3, 0.28]) * 0.6
    grass = np.clip((fbm(N, 4, 4, 24) - 0.55) * 4, 0, 1)
    alb = alb * (1 - grass[..., None]) + grass[..., None] * lerp3((0.07, 0.12, 0.04), (0.14, 0.2, 0.07), f)
    save_img('ground_albedo', alb)
    save_img('ground_normal', normal_from_height(f * 0.6 + pebbles * 0.5, 6.0), color=False)
    save_img('ground_rough', 0.9 - pebbles * 0.15, color=False)

    # --- 木材（木目は V 方向） ---
    N = 512
    n1 = blur_axis(fbm(N, 16, 4, 31), 24, 0)
    n2 = blur_axis(vnoise(N, 256, 32), 40, 0)
    u = np.arange(N)[None, :] / N
    rings = np.sin((u * 26 + n1 * 5.0) * 2 * np.pi) * 0.5 + 0.5
    rings = rings ** 3
    knot = np.clip((fbm(N, 6, 3, 33) - 0.72) * 6, 0, 1)
    h = rings * 0.5 + n2 * 0.5 - knot * 0.4
    for name, c0, c1 in (('wood', (0.42, 0.25, 0.12), (0.62, 0.42, 0.24)),
                         ('wooddark', (0.16, 0.1, 0.06), (0.3, 0.2, 0.12)),
                         ('woodlight', (0.6, 0.46, 0.3), (0.8, 0.66, 0.48))):
        t = np.clip(0.55 * (1 - rings) + 0.45 * n2 - knot * 0.5, 0, 1)
        save_img(name + '_albedo', lerp3(c0, c1, t))
    save_img('wood_normal', normal_from_height(h, 3.0), color=False)
    save_img('wood_rough', 0.55 + 0.3 * n2 + 0.1 * rings, color=False)

    # --- 布（綿の平織り）法線と粗さ ---
    N = 256
    uu = np.arange(N)[None, :] / N; vv = np.arange(N)[:, None] / N
    weave = (np.sin(uu * 2 * np.pi * 48) * np.sin(vv * 2 * np.pi * 48))
    fib = fbm(N, 32, 3, 41)
    save_img('fabric_normal', normal_from_height(weave * 0.5 + fib * 0.6, 2.5), color=False)
    save_img('fabric_rough', 0.82 + 0.1 * fib, color=False)

    # --- 和紙（提灯）---
    N = 512
    fib = blur_axis(vnoise(N, 256, 51), 6, 1) * 0.5 + blur_axis(vnoise(N, 256, 52), 6, 0) * 0.5
    blot = fbm(N, 8, 4, 53)
    save_img('washi_albedo', lerp3((0.86, 0.8, 0.68), (1.0, 0.97, 0.9), np.clip(fib * 0.6 + blot * 0.5, 0, 1)))

    # --- 樹皮 ---
    N = 512
    s = blur_axis(fbm(N, 16, 5, 61), 30, 0)
    cracks = np.clip((0.42 - s) * 5, 0, 1)
    save_img('bark_albedo', lerp3((0.09, 0.07, 0.05), (0.27, 0.22, 0.17), np.clip(s * 1.3 - cracks * 0.6, 0, 1)))
    save_img('bark_normal', normal_from_height(s - cracks * 0.4, 10.0), color=False)

    # --- 葉っぱ ---
    N = 512
    a = fbm(N, 32, 4, 71); b = vnoise(N, 128, 72)
    leaf = np.clip((b - 0.35) * 3, 0, 1)
    alb = lerp3((0.03, 0.07, 0.03), (0.13, 0.24, 0.08), np.clip(a * 0.7 + leaf * 0.5, 0, 1))
    save_img('leaf_albedo', alb)
    save_img('leaf_normal', normal_from_height(a * 0.5 + leaf * 0.6, 8.0), color=False)

    # --- 瓦（いぶし瓦） ---
    N = 512
    uu = np.arange(N)[None, :] / N; vv = np.arange(N)[:, None] / N
    tile = np.abs(np.sin(uu * np.pi * 8)) ** 0.6
    row = (vv * 6) % 1.0
    lap = np.clip(row * 4, 0, 1) * 0.3 + row * 0.7
    h = tile * 0.7 + lap * 0.3
    f = fbm(N, 16, 4, 81)
    save_img('kawara_albedo', lerp3((0.12, 0.13, 0.15), (0.32, 0.33, 0.36), np.clip(h * 0.6 + f * 0.4, 0, 1)))
    save_img('kawara_normal', normal_from_height(h, 8.0), color=False)

    # --- 金属のヘアライン粗さ ---
    N = 256
    br = blur_axis(vnoise(N, 256, 91), 20, 1)
    save_img('metal_rough', 0.25 + 0.35 * br, color=False)


# ---------------------------------------------------------------- materials
def _img_node(nt, name, x):
    t = nt.nodes.new('ShaderNodeTexImage')
    t.image = IMAGES[name]
    t.location = (x, 0)
    return t


def mat(name, color=(0.8, 0.8, 0.8), rough=0.6, metal=0.0, albedo=None, normal=None, rough_map=None,
        emission=None, emission_strength=0.0, transmission=0.0, coat=0.0, alpha=1.0, double=False, nstrength=1.0):
    if name in MATS:
        return MATS[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes.get('Principled BSDF')
    b.inputs['Base Color'].default_value = (*color, 1)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    if albedo:
        t = _img_node(nt, albedo, -600)
        nt.links.new(t.outputs['Color'], b.inputs['Base Color'])
    if rough_map:
        t = _img_node(nt, rough_map, -800)
        sep = nt.nodes.new('ShaderNodeSeparateColor')
        nt.links.new(t.outputs['Color'], sep.inputs['Color'])
        nt.links.new(sep.outputs['Green'], b.inputs['Roughness'])
    if normal:
        t = _img_node(nt, normal, -1000)
        nm = nt.nodes.new('ShaderNodeNormalMap')
        nm.inputs['Strength'].default_value = nstrength
        nt.links.new(t.outputs['Color'], nm.inputs['Color'])
        nt.links.new(nm.outputs['Normal'], b.inputs['Normal'])
    if emission:
        b.inputs['Emission Color'].default_value = (*emission, 1)
        b.inputs['Emission Strength'].default_value = emission_strength
    if transmission:
        b.inputs['Transmission Weight'].default_value = transmission
    if coat:
        b.inputs['Coat Weight'].default_value = coat
        b.inputs['Coat Roughness'].default_value = 0.05
    if alpha < 1:
        b.inputs['Alpha'].default_value = alpha
        try:
            m.surface_render_method = 'BLENDED'
        except Exception:
            m.blend_method = 'BLEND'
    m.use_backface_culling = not double
    MATS[name] = m
    return m


# ---------------------------------------------------------------- meshes
def root(name):
    o = bpy.data.objects.new(name, None)
    bpy.context.scene.collection.objects.link(o)
    return o


def empty(name, parent, loc):
    o = bpy.data.objects.new(name, None)
    bpy.context.scene.collection.objects.link(o)
    o.parent = parent
    o.location = loc
    o.empty_display_size = 0.1
    return o


def finish(name, bm, m, parent, loc=(0, 0, 0), rot=(0, 0, 0)):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    if m:
        me.materials.append(m)
    o.parent = parent
    o.location = loc
    o.rotation_euler = rot
    return o


def uv_box(bm, s=1.0, grain=2, ofs=None):
    ofs = ofs or (R.random() * 7, R.random() * 7)
    uvl = bm.loops.layers.uv.verify()
    bm.normal_update()
    for f in bm.faces:
        n = f.normal
        ax = max(range(3), key=lambda i: abs(n[i]))
        a, b = [i for i in range(3) if i != ax]
        if grain in (a, b):
            vax = grain; uax = b if grain == a else a
        else:
            uax, vax = a, b
        for l in f.loops:
            l[uvl].uv = (l.vert.co[uax] * s + ofs[0], l.vert.co[vax] * s + ofs[1])


def box(name, size, loc, m, parent, rot=(0, 0, 0), bevel=0.006, grain=2, uvs=1.0):
    sx, sy, sz = size
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co.x *= sx; v.co.y *= sy; v.co.z *= sz
    if bevel > 0:
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=min(bevel, min(size) * 0.4), segments=2,
                        profile=0.5, affect='EDGES', clamp_overlap=True)
    uv_box(bm, uvs, grain)
    return finish(name, bm, m, parent, loc, rot)


def cyl(name, r, h, loc, m, parent, segs=16, r2=None, rot=(0, 0, 0), smooth=True, caps=True):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=caps, cap_tris=False, segments=segs, radius1=r,
                          radius2=r if r2 is None else r2, depth=h, calc_uvs=True)
    if smooth:
        for f in bm.faces:
            if len(f.verts) == 4:
                f.smooth = True
    return finish(name, bm, m, parent, loc, rot)


def sphere(name, r, loc, m, parent, segs=16, rings=10, scale=(1, 1, 1), rot=(0, 0, 0), jitter=0.0, jscale=6.0, seed=0):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=rings, radius=r, calc_uvs=True)
    for v in bm.verts:
        v.co.x *= scale[0]; v.co.y *= scale[1]; v.co.z *= scale[2]
    if jitter:
        displace(bm, jitter, jscale, seed)
    for f in bm.faces:
        f.smooth = True
    return finish(name, bm, m, parent, loc, rot)


def ico(name, r, loc, m, parent, sub=2, scale=(1, 1, 1), jitter=0.0, jscale=4.0, seed=0, smooth=True, rot=(0, 0, 0)):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=r, calc_uvs=True)
    for v in bm.verts:
        v.co.x *= scale[0]; v.co.y *= scale[1]; v.co.z *= scale[2]
    if jitter:
        displace(bm, jitter, jscale, seed)
    for f in bm.faces:
        f.smooth = smooth
    return finish(name, bm, m, parent, loc, rot)


def displace(bm, amt, sc, seed):
    bm.normal_update()
    off = Vector((seed * 3.1, seed * 1.7, seed * 2.3))
    for v in bm.verts:
        n = noise.noise(v.co * sc + off)
        v.co += v.normal * amt * n


def lathe(name, prof, m, parent, loc=(0, 0, 0), segs=24, rot=(0, 0, 0), smooth=True, cap_top=False, cap_bottom=False, radial=None):
    """prof: [(r, z), ...] 下から上。radial(i, j, r) で半径を角度ごとに変えられる。"""
    bm = bmesh.new()
    uvl = bm.loops.layers.uv.verify()
    rows = []
    for j, (r, z) in enumerate(prof):
        row = []
        for i in range(segs):
            a = 2 * math.pi * i / segs
            rr = radial(i, j, r) if radial else r
            row.append(bm.verts.new((math.cos(a) * rr, math.sin(a) * rr, z)))
        rows.append(row)
    n = len(prof)
    for j in range(n - 1):
        for i in range(segs):
            i2 = (i + 1) % segs
            f = bm.faces.new((rows[j][i], rows[j][i2], rows[j + 1][i2], rows[j + 1][i]))
            f.smooth = smooth
            u0 = i / segs; u1 = (i + 1) / segs; v0 = j / (n - 1); v1 = (j + 1) / (n - 1)
            for l, uv in zip(f.loops, ((u0, v0), (u1, v0), (u1, v1), (u0, v1))):
                l[uvl].uv = uv
    if cap_bottom:
        f = bm.faces.new(list(reversed(rows[0])))
    if cap_top:
        bm.faces.new(rows[-1])
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-5)
    bm.normal_update()
    return finish(name, bm, m, parent, loc, rot)


def grid(name, nx, ny, fn, m, parent, loc=(0, 0, 0), rot=(0, 0, 0), smooth=True, uvs=(1, 1), flip=False):
    """fn(u, v) -> (x, y, z)。UV は (u*uvs[0], v*uvs[1])。flip で面の向きを反転。"""
    bm = bmesh.new()
    uvl = bm.loops.layers.uv.verify()
    su, sv = uvs
    vs = [[bm.verts.new(fn(i / nx, j / ny)) for i in range(nx + 1)] for j in range(ny + 1)]
    for j in range(ny):
        for i in range(nx):
            q = [(vs[j][i], (i / nx, j / ny)), (vs[j][i + 1], ((i + 1) / nx, j / ny)),
                 (vs[j + 1][i + 1], ((i + 1) / nx, (j + 1) / ny)), (vs[j + 1][i], (i / nx, (j + 1) / ny))]
            if flip:
                q.reverse()
            f = bm.faces.new([a for a, _ in q])
            f.smooth = smooth
            for l, (_, uv) in zip(f.loops, q):
                l[uvl].uv = (uv[0] * su, uv[1] * sv)
    return finish(name, bm, m, parent, loc, rot)


def tubes(name, paths, r, m, parent, loc=(0, 0, 0), bevel_res=1):
    """複数のパスを1つのチューブメッシュにする（麺・紐・ケーブル）。"""
    cu = bpy.data.curves.new(name, 'CURVE')
    cu.dimensions = '3D'
    cu.bevel_depth = r
    cu.bevel_resolution = bevel_res
    cu.resolution_u = 3
    for pts in paths:
        sp = cu.splines.new('NURBS')
        sp.points.add(len(pts) - 1)
        for p, co in zip(sp.points, pts):
            p.co = (co[0], co[1], co[2], 1)
        sp.use_endpoint_u = True
        sp.order_u = 3
    co = bpy.data.objects.new(name + '_c', cu)
    bpy.context.scene.collection.objects.link(co)
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(co.evaluated_get(dg))
    bpy.data.objects.remove(co)
    bpy.data.curves.remove(cu)
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    me.materials.clear()
    me.materials.append(m)
    for p in me.polygons:
        p.use_smooth = True
    o.parent = parent
    o.location = loc
    return o


def pick(seq):
    return seq[R.randrange(len(seq))]
