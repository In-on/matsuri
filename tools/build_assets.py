"""お祭り入口通りの 3D アセットを Blender で生成し assets/models/festival.glb に書き出す。

実行:  blender -b --factory-startup -P tools/build_assets.py -- <プロジェクトのルート>

書き出す主なルートノード（Three.js 側で名前で取り出す）:
  Stall_Frame（子に Counter / Shelves / Hook_L / Hook_R / Light / Marker）
  Goods_<type>（屋台ごとの商品・道具） Lantern LanternPole Gate Yagura
  Barrel Crate Bench Bucket Toro Nobori Fence Tree_0..2 Bush Curb Fish Pinwheel
屋台の布・看板など、実行時に色や文字を差し替えるマテリアルは Fabric_* / Sign / Flag などの名前で識別する。
"""
import bpy, os, sys, math
from mathutils import Vector
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bl_lib as L
from bl_lib import box, cyl, sphere, ico, lathe, grid, tubes, root, empty, mat, R
from bl_batch import Batch, Batches

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
ROOT = os.path.abspath(argv[0] if argv else os.path.join(os.path.dirname(__file__), '..'))
L.TEX_DIR = os.path.join(ROOT, 'assets', 'textures')
OUT = os.path.join(ROOT, 'assets', 'models')
os.makedirs(L.TEX_DIR, exist_ok=True); os.makedirs(OUT, exist_ok=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
L.gen_textures()
print('textures done')

PI = math.pi


# ======================================================== materials
class M:
    pass


def materials():
    M.wood = mat('Wood', albedo='wood_albedo', normal='wood_normal', rough_map='wood_rough')
    M.dark = mat('WoodDark', albedo='wooddark_albedo', normal='wood_normal', rough_map='wood_rough')
    M.light = mat('WoodLight', albedo='woodlight_albedo', normal='wood_normal', rough_map='wood_rough')
    M.granite = mat('Granite', albedo='stone_albedo', normal='stone_normal', rough_map='stone_rough')
    M.iron = mat('CastIron', (0.045, 0.045, 0.05), rough=0.5, metal=0.85, rough_map='metal_rough')
    M.steel = mat('Steel', (0.72, 0.73, 0.75), rough=0.3, metal=1.0, rough_map='metal_rough')
    M.teppan = mat('Teppan', (0.16, 0.16, 0.17), rough=0.35, metal=0.9, rough_map='metal_rough')
    M.redpaint = mat('RedPaint', (0.45, 0.03, 0.02), rough=0.4)
    M.black = mat('BlackRubber', (0.02, 0.02, 0.02), rough=0.6)
    M.lacquer = mat('Lacquer', (0.015, 0.012, 0.01), rough=0.25)
    M.bulb = mat('Bulb', (1, 0.92, 0.75), rough=0.2, emission=(1.0, 0.72, 0.4), emission_strength=8)
    M.felt = mat('Felt', (0.32, 0.015, 0.02), rough=1.0, normal='fabric_normal')
    M.mousen = mat('Mousen', (0.55, 0.03, 0.03), rough=1.0, normal='fabric_normal', double=True)
    M.card = mat('Cardboard', (0.55, 0.4, 0.25), rough=0.9)
    M.paper = mat('PaperWhite', (0.9, 0.89, 0.86), rough=0.8)
    M.styro = mat('Styrofoam', (0.93, 0.93, 0.9), rough=0.95)
    M.glass = mat('Glass', (0.75, 0.9, 0.92), rough=0.05, alpha=0.35)
    M.clear = mat('ClearPlastic', (0.9, 0.95, 1.0), rough=0.08, alpha=0.22)
    M.bamboo = mat('Bamboo', (0.58, 0.5, 0.3), rough=0.45)
    M.rope = mat('Rope', (0.55, 0.45, 0.3), rough=1.0)
    M.blackrope = mat('BlackRope', (0.03, 0.03, 0.03), rough=1.0)
    M.leaves = mat('Leaves', albedo='leaf_albedo', normal='leaf_normal', rough=0.8)
    M.bark = mat('Bark', albedo='bark_albedo', normal='bark_normal', rough=0.95)
    M.kawara = mat('Kawara', albedo='kawara_albedo', normal='kawara_normal', rough=0.55)
    M.grey = mat('GreyPaint', (0.35, 0.36, 0.37), rough=0.5)
    # 実行時に色・文字を差し替えるもの
    for n in ('Fabric_Roof', 'Fabric_Valance', 'Fabric_Back', 'Fabric_Side', 'Fabric_Counter', 'Fabric_Kohaku'):
        setattr(M, n, mat(n, (0.9, 0.9, 0.9), rough=0.85, normal='fabric_normal', rough_map='fabric_rough', double=True))
    M.sign = mat('Sign', (1, 1, 1), rough=0.5)
    M.gsign = mat('GateSign', (1, 1, 1), rough=0.5)
    M.flag = mat('Flag', (1, 1, 1), rough=0.8, double=True)
    M.nflag = mat('NoboriFlag', (1, 1, 1), rough=0.8, double=True)
    M.cardface = mat('Card', (1, 1, 1), rough=0.6)
    M.paperlantern = mat('LanternPaper', (1, 0.9, 0.75), rough=0.8, albedo='washi_albedo',
                         emission=(1, 0.55, 0.25), emission_strength=2, double=True)
    M.toro = mat('ToroLight', (1, 0.85, 0.6), rough=0.8, emission=(1, 0.6, 0.3), emission_strength=4)


def plastic(rgb, rough=0.35):
    return mat('Plastic_%02x%02x%02x' % tuple(int(c * 255) for c in rgb), rgb, rough=rough)


def food(name, rgb, rough=0.6, coat=0.0, alpha=1.0):
    return mat(name, rgb, rough=rough, coat=coat, alpha=alpha)


PRIZE_COLORS = [(0.8, 0.08, 0.08), (0.05, 0.3, 0.75), (0.95, 0.75, 0.05), (0.1, 0.55, 0.2),
                (0.9, 0.4, 0.65), (0.45, 0.2, 0.7), (0.95, 0.45, 0.05), (0.9, 0.9, 0.88)]

# ======================================================== stall frame
W, D = 4.0, 2.6
FY, BY = -1.3, 1.3          # 正面 / 背面 の y
HF, HB = 2.6, 3.0           # 屋根の前後の高さ
TOP = 1.13                  # カウンター天板の高さ
SLOPE = (HB - HF) / (D - 0.16)


def roof_z(y):
    return HF + (y - (FY + 0.08)) * SLOPE


def stall_frame():
    P = root('Stall_Frame')
    # 床板と根太
    for x in (-1.8, 0, 1.8):
        box('joist', (0.1, D, 0.1), (x, 0, 0.05), M.dark, P, grain=1)
    for i in range(13):
        y = FY + 0.1 + i * 0.2
        box('plank', (W + 0.1, 0.19, 0.05), (R.uniform(-0.02, 0.02), y, 0.125), M.dark, P, grain=0, bevel=0.008)
    # 柱
    for sx in (-1, 1):
        box('post_f', (0.12, 0.12, 3.55), (sx * 1.94, FY + 0.08, 1.775), M.wood, P, grain=2, bevel=0.01)
        box('post_b', (0.12, 0.12, 3.05), (sx * 1.94, BY - 0.08, 1.525), M.wood, P, grain=2, bevel=0.01)
        Ls = math.hypot(D - 0.16, HB - HF)
        box('beam_side', (0.09, Ls, 0.12), (sx * 1.94, 0, (HF + HB) / 2), M.wood, P, rot=(math.atan2(HB - HF, D - 0.16), 0, 0), grain=1)
        box('brace', (0.06, 0.5, 0.06), (sx * 1.94, FY + 0.32, HF - 0.22), M.wood, P, rot=(-PI / 4, 0, 0), grain=1)
    box('beam_f', (W, 0.12, 0.14), (0, FY + 0.08, HF), M.wood, P, grain=0)
    box('beam_b', (W, 0.12, 0.14), (0, BY - 0.08, HB), M.wood, P, grain=0)
    y0, y1 = FY - 0.6, BY - 0.08
    Lr = math.hypot(y1 - y0, roof_z(y1) - roof_z(y0))
    for x in (-1.075, 0, 1.075):
        box('rafter', (0.06, Lr, 0.06), (x, (y0 + y1) / 2, roof_z((y0 + y1) / 2) + 0.1), M.wood, P,
            rot=(math.atan(SLOPE), 0, 0), grain=1)
    # 屋根の布（垂木の間でたわむ）
    yf = FY - 0.62

    def roof(u, v):
        x = -2.15 + 4.3 * u
        y = yf + v * (BY + 0.05 - yf)
        sag = 0.045 * math.sin(PI * ((u * 4) % 1.0)) ** 1.5
        return (x, y, roof_z(y) + 0.15 - sag)
    grid('roof', 64, 20, roof, M.Fabric_Roof, P)
    ztop = roof_z(yf) + 0.15

    def valance(u, v):
        t = (u * 12) % 1.0
        drop = 0.19 + 0.09 * math.sin(PI * t)
        return (-2.15 + 4.3 * u, yf - 0.005 - v * 0.03, ztop - v * drop)
    grid('valance', 12 * 10, 2, valance, M.Fabric_Valance, P, flip=True)
    for sx in (-1, 1):
        def sval(u, v, sx=sx):
            t = (u * 7) % 1.0
            drop = 0.17 + 0.07 * math.sin(PI * t)
            y = yf + u * (BY - yf)
            return (sx * 2.155 + sx * v * 0.02, y, roof_z(y) + 0.15 - v * drop)
        grid('valance_s', 70, 2, sval, M.Fabric_Valance, P, flip=(sx > 0), uvs=(0.6, 1))
    # 背幕と側幕（ひだ付き）
    grid('back', 80, 8, lambda u, v: (-1.9 + 3.8 * u, BY - 0.13 + 0.03 * math.sin(u * 2 * PI * 10), 0.15 + 2.8 * v),
         M.Fabric_Back, P, uvs=(3, 1))
    for sx in (-1, 1):
        grid('side', 30, 4, lambda u, v, sx=sx: (sx * 1.97 + 0.02 * math.sin(u * 2 * PI * 5), FY + 0.2 + u * (D - 0.35), 0.15 + 1.0 * v),
             M.Fabric_Side, P, flip=(sx < 0), uvs=(1.5, 1))
    # カウンター
    C = empty('Counter', P, (0, 0, 0))
    box('counter', (3.8, 0.5, 0.95), (0, FY + 0.27, 0.15 + 0.475), M.dark, C, grain=0)
    grid('apron', 50, 3, lambda u, v: (-1.84 + 3.68 * u, FY + 0.012 - 0.008 - 0.012 * (0.5 + 0.5 * math.sin(u * 2 * PI * 9)) * (1 - v), 0.2 + 0.84 * v),
         M.Fabric_Counter, C)
    box('counter_top', (4.0, 0.72, 0.06), (0, FY + 0.3, TOP - 0.03), M.wood, C, grain=0, bevel=0.012)
    for sx in (-1, 1):
        box('trim', (0.08, 0.08, 0.98), (sx * 1.9, FY + 0.03, 0.62), M.wood, C, grain=2)
    # 背面の棚と作業台
    S = empty('Shelves', P, (0, 0, 0))
    for z in (1.28, 1.73, 2.18):
        box('shelf', (3.6, 0.42, 0.04), (0, BY - 0.38, z), M.wood, S, grain=0)
        for sx in (-1, 0, 1):
            box('bracket', (0.04, 0.3, 0.06), (sx * 1.2, BY - 0.33, z - 0.05), M.dark, S, grain=1)
    for sx in (-1, 1):
        box('upright', (0.06, 0.42, 2.14), (sx * 1.84, BY - 0.38, 1.23), M.wood, S, grain=2)
    box('bench_top', (3.6, 0.5, 0.05), (0, BY - 0.5, 0.86), M.light, S, grain=0)
    for sx in (-1, 1):
        for sy in (-1, 1):
            box('bench_leg', (0.05, 0.05, 0.7), (sx * 1.7, BY - 0.5 + sy * 0.2, 0.5), M.dark, S)
    # 看板（文字は実行時のテクスチャ）
    box('sign_frame', (3.62, 0.08, 0.88), (0, FY - 0.02, 3.1), M.dark, P, grain=0, bevel=0.012)
    grid('sign', 1, 1, lambda u, v: (-1.74 + 3.48 * u, FY - 0.066, 2.72 + 0.76 * v), M.sign, P, smooth=False)
    box('sign_cap', (3.78, 0.24, 0.05), (0, FY - 0.04, 3.57), M.dark, P, grain=0)
    for sx in (-1, 1):
        for z in (2.85, 3.35):
            box('sign_bracket', (0.18, 0.06, 0.06), (sx * 1.86, FY + 0.02, z), M.dark, P, grain=0)
    # 裸電球と配線
    for x in (-1.0, 1.0):
        yb = FY + 0.55
        zr = roof_z(yb) + 0.1
        tubes('cord', [[(x, yb, zr), (x, yb, (zr + 2.32) / 2), (x, yb, 2.33)]], 0.004, M.black, P)
        cyl('socket', 0.016, 0.05, (x, yb, 2.31), M.black, P, segs=10)
        sphere('bulb', 0.04, (x, yb, 2.255), M.bulb, P, segs=12, rings=8, scale=(1, 1, 1.25))
    tubes('wire', [[(-1.9, FY + 0.14, HF + 0.08), (-0.9, FY + 0.15, HF + 0.02), (0.2, FY + 0.15, HF + 0.07), (1.9, FY + 0.14, HF + 0.08)]],
          0.006, M.black, P)
    empty('Hook_L', P, (-2.1, yf - 0.02, ztop - 0.3))
    empty('Hook_R', P, (2.1, yf - 0.02, ztop - 0.3))
    empty('Light', P, (0, FY + 0.7, 2.2))
    empty('Marker', P, (0, FY - 0.1, 3.95))
    return P


def price_card(P, x, y, z=TOP, rotz=0.0):
    """カウンターに立てる値札（面は Card マテリアル）。"""
    g = empty('CardStand', P, (x, y, z))
    g.rotation_euler = (0, 0, rotz)
    box('card_back', (0.34, 0.012, 0.2), (0, 0.01, 0.1), M.light, g, rot=(0.25, 0, 0), grain=0, bevel=0.003)
    grid('card', 1, 1, lambda u, v: (-0.16 + 0.32 * u, -0.004 + 0.0 * v, 0.01 + 0.18 * v), M.cardface, g,
         rot=(0.25, 0, 0), smooth=False)
    return g


def scatter_prizes(B, xs, y, z, seed, depth=0.22):
    rnd = R
    for x in xs:
        kind = rnd.random()
        col = plastic(rnd.choice(PRIZE_COLORS))
        if kind < 0.45:   # 箱
            w, h, d = rnd.uniform(0.12, 0.22), rnd.uniform(0.12, 0.3), rnd.uniform(0.06, 0.12)
            B(col, smooth=False).cube((x, y + rnd.uniform(-0.03, 0.03), z + h / 2), (w, d, h), rot=(0, 0, rnd.uniform(-0.2, 0.2)))
            B(M.paper, smooth=False).cube((x, y - d / 2 - 0.001, z + h * 0.55), (w * 0.7, 0.002, h * 0.35))
        elif kind < 0.65:  # ぬいぐるみ
            c = food('Plush_%d' % int(rnd.random() * 4), rnd.choice([(0.5, 0.33, 0.2), (0.9, 0.85, 0.8), (0.85, 0.5, 0.6), (0.4, 0.4, 0.42)]), rough=1.0)
            b = B(c)
            b.sphere((x, y, z + 0.07), 0.07, scale=(1, 0.85, 0.95), segs=14, rings=10)
            b.sphere((x, y - 0.01, z + 0.18), 0.06, segs=14, rings=10)
            for s in (-1, 1):
                b.sphere((x + s * 0.045, y, z + 0.235), 0.022, scale=(1, 0.6, 1), segs=10, rings=6)
                b.sphere((x + s * 0.07, y - 0.02, z + 0.09), 0.025, scale=(1, 1, 1.3), segs=10, rings=6)
            B(M.lacquer).sphere((x - 0.02, y - 0.06, z + 0.19), 0.008, segs=8, rings=6)
            B(M.lacquer).sphere((x + 0.02, y - 0.06, z + 0.19), 0.008, segs=8, rings=6)
        elif kind < 0.82:  # ラムネ瓶
            B(M.glass).cyl((x, y, z + 0.1), 0.028, 0.2, segs=14)
            B(M.glass).sphere((x, y, z + 0.215), 0.02, segs=10, rings=6)
            B(plastic((0.1, 0.4, 0.8))).cyl((x, y, z + 0.235), 0.013, 0.02, segs=10)
            B(food('RamuneLiquid', (0.55, 0.85, 0.95), rough=0.1)).cyl((x, y, z + 0.07), 0.025, 0.12, segs=14)
        else:  # 人形・ロボット
            b = B(col)
            b.cube((x, y, z + 0.08), (0.08, 0.06, 0.12))
            b.cube((x, y, z + 0.18), (0.07, 0.06, 0.07))
            b.cube((x - 0.06, y, z + 0.09), (0.03, 0.03, 0.09))
            b.cube((x + 0.06, y, z + 0.09), (0.03, 0.03, 0.09))
            B(M.bulb).sphere((x, y - 0.032, z + 0.185), 0.01, segs=8, rings=6)


# ======================================================== goods
def goods_shateki():
    P = root('Goods_shateki')
    B = Batches('shateki', P)
    # 赤い毛氈のひな壇
    for k in range(4):
        zt = 1.15 + k * 0.32
        y = BY - 0.29 - (3 - k) * 0.3
        box('tier', (3.6, 0.3, zt - 0.15), (0, y, (zt + 0.15) / 2), M.felt, P, bevel=0.01)
        xs = [-1.55 + i * 0.39 + R.uniform(-0.04, 0.04) for i in range(9)]
        scatter_prizes(B, xs, y - 0.02, zt, k)
    # 背面の幕の上部に的
    grid('target', 1, 1, lambda u, v: (1.15 + 0.5 * u, BY - 0.16, 2.45 + 0.5 * v), M.flag, P, smooth=False, flip=True)
    # コルク銃
    for i, x in enumerate((-1.4, -0.5, 0.4, 1.25)):
        g = empty('gun', P, (x, FY + 0.32, TOP + 0.03))
        g.rotation_euler = (0, 0, R.uniform(-0.25, 0.25))
        box('stock', (0.06, 0.34, 0.07), (0, 0.12, 0.012), M.light, g, grain=1, bevel=0.01)
        box('grip', (0.05, 0.1, 0.05), (0, 0.27, -0.005), M.wood, g, grain=1, bevel=0.01, rot=(0.3, 0, 0))
        cyl('barrel', 0.012, 0.36, (0, -0.2, 0.025), M.iron, g, segs=12, rot=(PI / 2, 0, 0))
        cyl('cork', 0.012, 0.02, (0, -0.39, 0.025), food('Cork', (0.62, 0.45, 0.28), rough=0.95), g, segs=10, rot=(PI / 2, 0, 0))
        cyl('trigger', 0.004, 0.04, (0, 0.06, -0.025), M.iron, g, segs=6)
    # コルク玉トレー
    box('tray', (0.3, 0.2, 0.03), (1.7, FY + 0.3, TOP + 0.015), M.light, P, bevel=0.004)
    for i in range(16):
        B(food('Cork', (0.62, 0.45, 0.28), rough=0.95)).cyl((1.6 + (i % 4) * 0.06 + R.uniform(-0.01, 0.01), FY + 0.24 + (i // 4) * 0.04, TOP + 0.04), 0.012, 0.022, segs=8, rot=(R.random(), R.random(), 0))
    price_card(P, -1.75, FY + 0.18)
    B.done()


def goods_kingyo():
    P = root('Goods_kingyo')
    B = Batches('kingyo', P)
    L_, W_, H_ = 3.6, 1.2, 0.46
    cy = FY + 0.72
    tub = plastic((0.08, 0.38, 0.75), 0.3)
    box('tub_f', (L_, 0.07, H_), (0, cy - W_ / 2, 0.15 + H_ / 2), tub, P, bevel=0.02)
    box('tub_b', (L_, 0.07, H_), (0, cy + W_ / 2, 0.15 + H_ / 2), tub, P, bevel=0.02)
    for sx in (-1, 1):
        box('tub_s', (0.07, W_, H_), (sx * L_ / 2, cy, 0.15 + H_ / 2), tub, P, bevel=0.02)
    box('tub_bottom', (L_, W_, 0.04), (0, cy, 0.19), plastic((0.45, 0.72, 0.92), 0.4), P, bevel=0.0)
    grid('water', 40, 14, lambda u, v: (-L_ / 2 + L_ * u, cy - W_ / 2 + W_ * v, 0.53 + 0.003 * math.sin(u * 40) * math.sin(v * 17)),
         mat('Water', (0.25, 0.5, 0.6), rough=0.03, alpha=0.42), P)
    for i in range(6):
        B(M.paper).ico((-1.2 + R.uniform(0, 2.4), cy + R.uniform(-0.4, 0.4), 0.215), 0.015, sub=1, scale=(1, 1, 0.5))
    tubes('airhose', [[(1.75, cy + 0.6, 0.7), (1.7, cy + 0.55, 0.55), (1.5, cy + 0.4, 0.3), (1.3, cy + 0.3, 0.22)]], 0.004, M.clear, P)
    cyl('airstone', 0.02, 0.04, (1.3, cy + 0.3, 0.22), plastic((0.4, 0.4, 0.42)), P, segs=8)
    empty('FishArea', P, (0, cy, 0.42))
    # ポイ
    ring = plastic((0.95, 0.95, 0.95), 0.4)
    for k in range(8):
        g = empty('poi', P, (1.6 + (k % 2) * 0.05, cy - 0.5 + k * 0.04, 0.63 + k * 0.012))
        g.rotation_euler = (0, 0, 0.5 + k * 0.05)
        tubes('poi_ring', [[(math.cos(a) * 0.045, math.sin(a) * 0.045, 0) for a in [i * 2 * PI / 12 for i in range(13)]]], 0.004, ring, g)
        grid('poi_paper', 6, 6, lambda u, v: ((u - 0.5) * 0.085, (v - 0.5) * 0.085, 0), mat('PoiPaper', (0.98, 0.98, 0.98), rough=0.9, alpha=0.6, double=True), g)
        box('poi_handle', (0.02, 0.11, 0.008), (0, -0.1, 0), ring, g)
    # 小さなお椀
    for k in range(5):
        lathe('bowl', [(0.03, 0), (0.06, 0.04), (0.062, 0.042)], M.steel, P, loc=(-1.75 + k * 0.03, cy - 0.5 + k * 0.01, 0.64 + k * 0.008), segs=16)
    # 金魚入りの袋
    bagm = mat('WaterBag', (0.8, 0.9, 1.0), rough=0.05, alpha=0.3)
    fishm = food('FishSkin', (0.95, 0.25, 0.05), rough=0.35)
    for k in range(6):
        x = -1.3 + k * 0.5
        B(bagm).sphere((x, BY - 0.5, 1.0), 0.085, segs=14, rings=10, scale=(1, 1, 1.1))
        B(food('BagKnot', (0.85, 0.1, 0.1), rough=0.5)).cyl((x, BY - 0.5, 1.12), 0.01, 0.05, segs=8, r2=0.004)
        B(fishm).sphere((x + 0.01, BY - 0.5, 0.98), 0.015, segs=8, rings=6, scale=(1, 2.2, 1))
    price_card(P, -1.6, cy - 0.62, z=0.62)
    B.done()


def goods_kujibiki():
    P = root('Goods_kujibiki')
    B = Batches('kuji', P)
    for z in (1.3, 1.75, 2.2):
        xs = [-1.55 + i * 0.39 + R.uniform(-0.03, 0.03) for i in range(9)]
        scatter_prizes(B, xs, BY - 0.38, z, int(z * 10))
    # 最上段の大きな景品
    for k in range(4):
        x = -1.35 + k * 0.9
        col = plastic(PRIZE_COLORS[k * 2])
        box('bigbox', (0.55, 0.18, 0.4), (x, BY - 0.25, 2.62), col, P, bevel=0.01)
        box('bigbox_panel', (0.4, 0.005, 0.26), (x, BY - 0.342, 2.64), M.paper, P, bevel=0.0)
    # 紐の束
    cyl('kuji_bar', 0.015, 3.4, (0, FY + 0.55, 2.4), M.bamboo, P, segs=8, rot=(0, PI / 2, 0))
    paths = []
    for k in range(26):
        x = -1.6 + k * 0.128
        paths.append([(x, FY + 0.55, 2.38), (x * 0.7, FY + 0.45, 1.9), (x * 0.25 + R.uniform(-0.03, 0.03), FY + 0.3, 1.3),
                      (R.uniform(-0.15, 0.15), FY + 0.2, TOP + 0.01)])
        B(food('Ticket', (0.95, 0.88, 0.45), rough=0.8), smooth=False).cube((paths[-1][-1][0], FY + 0.16 + R.uniform(-0.04, 0.03), TOP + 0.004), (0.03, 0.05, 0.003), rot=(0, 0, R.uniform(-1, 1)))
    tubes('strings', paths, 0.0015, food('String', (0.95, 0.93, 0.88), rough=0.9), P)
    # くじ箱
    box('kuji_box', (0.36, 0.36, 0.3), (1.4, FY + 0.35, TOP + 0.15), M.redpaint, P, bevel=0.012)
    cyl('kuji_hole', 0.07, 0.004, (1.4, FY + 0.35, TOP + 0.301), M.lacquer, P, segs=20)
    for k in range(12):
        B(food('Ticket', (0.95, 0.88, 0.45), rough=0.8), smooth=False).cube((1.0 + R.uniform(-0.15, 0.15), FY + 0.3 + R.uniform(-0.1, 0.1), TOP + 0.003), (0.04, 0.06, 0.002), rot=(0, 0, R.uniform(0, PI)))
    price_card(P, -1.65, FY + 0.15)
    B.done()


def circle_pts(cx, cy, cz, r, n=20, axis='z'):
    pts = []
    for i in range(n + 1):
        a = i * 2 * PI / n
        if axis == 'z':
            pts.append((cx + math.cos(a) * r, cy + math.sin(a) * r, cz))
        elif axis == 'y':
            pts.append((cx + math.cos(a) * r, cy, cz + math.sin(a) * r))
        else:
            pts.append((cx, cy + math.cos(a) * r, cz + math.sin(a) * r))
    return pts


RING_COLS = [(0.9, 0.1, 0.08), (0.98, 0.78, 0.05), (0.1, 0.4, 0.9), (0.95, 0.45, 0.7), (0.15, 0.7, 0.3)]
BALLOON_COLS = [(0.95, 0.15, 0.2), (1.0, 0.6, 0.05), (1.0, 0.85, 0.1), (0.2, 0.7, 0.3), (0.15, 0.45, 0.95), (0.55, 0.3, 0.95), (1.0, 0.45, 0.75)]


def goods_wanage():
    """輪投げ：奥へ上がっていく台に棒と景品、手前に輪の束。"""
    P = root('Goods_wanage')
    B = Batches('wanage', P)
    # 段々の台（奥ほど高い）
    for k in range(4):
        y = -0.55 + k * 0.42
        z = 0.55 + k * 0.16
        box('step', (3.7, 0.42, z - 0.15), (0, y, (z + 0.15) / 2), M.light if k % 2 else M.wood, P, grain=0, bevel=0.01)
        for i in range(5 if k % 2 == 0 else 4):
            x = -1.5 + i * 0.75 + (0.375 if k % 2 else 0)
            B(M.wood).cyl((x, y - 0.06, z + 0.17), 0.018, 0.34, segs=8)
            B(M.redpaint).sphere((x, y - 0.06, z + 0.35), 0.026, segs=10, rings=6)
            B(M.dark).cyl((x, y - 0.06, z + 0.01), 0.07, 0.03, segs=12)
            scatter_prizes(B, [x + 0.2], y + 0.08, z, k * 10 + i)
    # 手前の輪の束（カウンターの上）
    for i in range(9):
        col = plastic(RING_COLS[i % len(RING_COLS)], 0.3)
        tubes('ring', [circle_pts(-1.3 + (i % 3) * 0.05, FY + 0.32, TOP + 0.02 + i * 0.016, 0.12)], 0.012, col, P)
    for i in range(6):
        col = plastic(RING_COLS[(i + 2) % len(RING_COLS)], 0.3)
        tubes('ring_h', [circle_pts(1.5 + i * 0.03, FY + 0.12, TOP + 0.55, 0.12, axis='x')], 0.012, col, P)
    cyl('ring_peg', 0.012, 0.3, (1.55, FY + 0.12, TOP + 0.68), M.wood, P, segs=8, rot=(0, PI / 2, 0))
    price_card(P, 0.0, FY + 0.18)
    B.done()


def goods_yoyo():
    """ヨーヨー釣り：水を張った浅い水槽に、色とりどりの水風船。"""
    P = root('Goods_yoyo')
    B = Batches('yoyo', P)
    L_, W_, H_ = 3.6, 1.2, 0.4
    cy = FY + 0.72
    tub = plastic((0.85, 0.25, 0.5), 0.3)
    box('tub_f', (L_, 0.07, H_), (0, cy - W_ / 2, 0.15 + H_ / 2), tub, P, bevel=0.02)
    box('tub_b', (L_, 0.07, H_), (0, cy + W_ / 2, 0.15 + H_ / 2), tub, P, bevel=0.02)
    for sx in (-1, 1):
        box('tub_s', (0.07, W_, H_), (sx * L_ / 2, cy, 0.15 + H_ / 2), tub, P, bevel=0.02)
    box('tub_bottom', (L_, W_, 0.04), (0, cy, 0.19), plastic((0.55, 0.8, 0.95), 0.4), P, bevel=0.0)
    grid('water', 40, 14, lambda u, v: (-L_ / 2 + L_ * u, cy - W_ / 2 + W_ * v, 0.47 + 0.003 * math.sin(u * 40) * math.sin(v * 17)),
         mat('Water', (0.25, 0.5, 0.6), rough=0.03, alpha=0.42), P)
    rubber = food('Rubber', (0.95, 0.92, 0.85), rough=0.5)
    loops = []
    for i in range(22):
        x = R.uniform(-1.65, 1.65); y = cy + R.uniform(-0.45, 0.45)
        col = plastic(BALLOON_COLS[i % len(BALLOON_COLS)], 0.25)
        B(col).sphere((x, y, 0.5), 0.085, segs=14, rings=10, scale=(1, 1, 0.85))
        B(M.paper).cyl((x, y, 0.57), 0.012, 0.03, segs=6)
        a = R.uniform(0, 2 * PI)
        loops.append([(x, y, 0.58), (x + math.cos(a) * 0.08, y + math.sin(a) * 0.08, 0.6), (x + math.cos(a) * 0.14, y + math.sin(a) * 0.14, 0.55)])
    tubes('rubbers', loops, 0.004, rubber, P)
    # 吊るしたヨーヨー
    tubes('line', [[(-1.8, BY - 0.3, 2.3), (0, BY - 0.3, 2.25), (1.8, BY - 0.3, 2.3)]], 0.004, M.black, P)
    for i in range(9):
        x = -1.6 + i * 0.4
        col = plastic(BALLOON_COLS[(i + 3) % len(BALLOON_COLS)], 0.25)
        B(col).sphere((x, BY - 0.3, 1.9), 0.09, segs=14, rings=10)
        tubes('hang', [[(x, BY - 0.3, 2.25), (x, BY - 0.3, 2.1), (x, BY - 0.3, 1.99)]], 0.003, rubber, P)
    # こよりの束
    for i in range(10):
        B(M.paper).cyl((1.62 + R.uniform(-0.03, 0.03), FY + 0.16 + R.uniform(-0.03, 0.03), 0.7), 0.004, 0.28, segs=4, rot=(R.uniform(-0.2, 0.2), R.uniform(-0.2, 0.2), 0))
    price_card(P, -1.6, cy - 0.62, z=0.62)
    B.done()


def goods_katanuki():
    """型抜き：カウンターに型抜きの板と針、奥に見本の板。"""
    P = root('Goods_katanuki')
    B = Batches('kata', P)
    candy = food('KataCandy', (0.96, 0.82, 0.86), rough=0.7)
    candyw = food('KataCandyW', (0.97, 0.95, 0.9), rough=0.7)
    for i in range(8):
        x = -1.5 + (i % 4) * 0.36; y = FY + 0.2 + (i // 4) * 0.2
        B(candy if i % 2 else candyw, smooth=False).cube((x, y, TOP + 0.006), (0.14, 0.14, 0.012), rot=(0, 0, R.uniform(-0.2, 0.2)))
    # 針の入ったコップ
    lathe('needle_cup', [(0.0, 0), (0.04, 0), (0.045, 0.08)], M.glass, P, loc=(0.2, FY + 0.3, TOP), segs=16, cap_bottom=True)
    for i in range(8):
        a = i * 0.8
        B(M.steel).cyl((0.2 + math.cos(a) * 0.015, FY + 0.3 + math.sin(a) * 0.015, TOP + 0.09), 0.002, 0.14, segs=4, rot=(math.cos(a) * 0.2, math.sin(a) * 0.2, 0))
        B(M.redpaint).sphere((0.2 + math.cos(a) * 0.03, FY + 0.3 + math.sin(a) * 0.03, TOP + 0.16), 0.008, segs=6, rings=4)
    # 見本の板（背面の棚）
    for z in (1.28, 1.73, 2.18):
        for i in range(7):
            x = -1.5 + i * 0.5
            B(candy if (i + int(z * 10)) % 2 else candyw, smooth=False).cube((x, BY - 0.42, z + 0.09), (0.16, 0.02, 0.16), rot=(0.15, 0, 0))
    # 練習用の作業台と箱
    for i in range(3):
        box('kata_box', (0.4, 0.3, 0.12), (0.9 + i * 0.32, FY + 0.33, TOP + 0.06 + i * 0.0), M.card, P, bevel=0.005)
    price_card(P, -0.5, FY + 0.15)
    B.done()


def goods_kantaoshi():
    """缶倒し：奥の台に積んだ缶、手前のかごにボール。"""
    P = root('Goods_kantaoshi')
    B = Batches('kan', P)
    box('kan_table', (1.6, 0.5, 0.9), (0, BY - 0.6, 0.6), M.dark, P, grain=0, bevel=0.01)
    grid('kan_cloth', 20, 4, lambda u, v: (-0.82 + 1.64 * u, BY - 0.86, 0.16 + 0.9 * v), mat('KanCloth', (0.6, 0.05, 0.05), rough=0.9, normal='fabric_normal', double=True), P)
    cols = [(0.8, 0.1, 0.08), (0.1, 0.35, 0.8), (0.1, 0.6, 0.25), (0.95, 0.6, 0.1)]
    zt = 1.05
    for row, n in enumerate((4, 3, 2, 1)):
        for i in range(n):
            x = (i - (n - 1) / 2) * 0.15
            z = zt + row * 0.2
            B(M.steel).cyl((x, BY - 0.6, z + 0.1), 0.065, 0.2, segs=16)
            B(plastic(cols[(i + row) % 4], 0.4)).cyl((x, BY - 0.6, z + 0.1), 0.067, 0.12, segs=16)
    # ボールのかご
    lathe('kan_basket', [(0.0, 0), (0.16, 0), (0.2, 0.16), (0.21, 0.17)], M.bamboo, P, loc=(1.3, FY + 0.33, TOP), segs=20, cap_bottom=True)
    for i in range(6):
        B(M.paper).sphere((1.3 + R.uniform(-0.09, 0.09), FY + 0.33 + R.uniform(-0.09, 0.09), TOP + 0.14 + i * 0.01), 0.045, segs=12, rings=8)
    # 横の棚に景品
    for z in (1.28, 1.73, 2.18):
        xs = [-1.65 + i * 0.3 for i in range(3)] + [1.0 + i * 0.3 for i in range(3)]
        scatter_prizes(B, xs, BY - 0.38, z, int(z * 7))
    price_card(P, -1.4, FY + 0.15)
    B.done()


def goods_taiko():
    """祭り太鼓：台にのせた大きな太鼓とばち、棚に小さな太鼓。"""
    P = root('Goods_taiko')
    B = Batches('taiko', P)
    body = food('TaikoBody', (0.42, 0.16, 0.06), rough=0.35, coat=0.5)
    skin = food('TaikoSkin', (0.92, 0.86, 0.72), rough=0.7)
    # 台
    for sx in (-1, 1):
        box('taiko_leg', (0.08, 0.5, 0.9), (sx * 0.35, 0.1, 0.6), M.wood, P, grain=2)
    box('taiko_base', (0.9, 0.6, 0.08), (0, 0.1, 0.19), M.dark, P)
    # 胴（前を向く）
    lathe('taiko_body', [(0.42, -0.32), (0.5, -0.16), (0.53, 0), (0.5, 0.16), (0.42, 0.32)], body, P, loc=(0, 0.1, 1.55), rot=(PI / 2, 0, 0), segs=32)
    for sy in (-1, 1):
        cyl('taiko_skin', 0.42, 0.01, (0, 0.1 + sy * 0.325, 1.55), skin, P, segs=32, rot=(PI / 2, 0, 0))
        for i in range(24):
            a = i * 2 * PI / 24
            B(food('Tack', (0.75, 0.6, 0.3), rough=0.3)).sphere((math.cos(a) * 0.4, 0.1 + sy * 0.33, 1.55 + math.sin(a) * 0.4), 0.012, segs=6, rings=4)
    # 巴（前の皮）
    for k in range(3):
        a = k * 2 * PI / 3
        B(M.redpaint).cyl((math.cos(a) * 0.12, 0.1 - 0.335, 1.55 + math.sin(a) * 0.12), 0.07, 0.006, segs=16, rot=(PI / 2, 0, 0))
    # ばち
    for sx in (-1, 1):
        B(M.light).cyl((sx * 0.25 + 1.2, FY + 0.3, TOP + 0.02), 0.015, 0.4, segs=8, rot=(0, PI / 2, sx * 0.3))
    # 棚の小さな太鼓
    for z in (1.28, 1.73):
        for i in range(5):
            x = -1.5 + i * 0.75
            lathe('small_taiko', [(0.08, -0.06), (0.1, 0), (0.08, 0.06)], body, P, loc=(x, BY - 0.38, z + 0.1), rot=(PI / 2, 0, 0), segs=16)
            B(skin).cyl((x, BY - 0.38 - 0.062, z + 0.1), 0.08, 0.004, segs=16, rot=(PI / 2, 0, 0))
    price_card(P, -1.3, FY + 0.15)
    B.done()


def goods_smartball():
    """スマートボール：カウンターに傾いた台が3台。ガラスの下に白い玉とくぎ、まわりに電球。"""
    P = root('Goods_smartball')
    B = Batches('smart', P)
    board = food('SmartBoard', (0.15, 0.4, 0.75), rough=0.4)
    for k, x in enumerate((-1.25, 0, 1.25)):
        g = empty('smart_machine', P, (x, FY + 0.45, TOP + 0.02))
        g.rotation_euler = (0.35, 0, 0)
        box('frame', (0.9, 0.62, 0.06), (0, 0, 0.03), M.wood, g, bevel=0.01)
        box('field', (0.8, 0.52, 0.01), (0, 0, 0.065), board, g, bevel=0.0)
        box('glass', (0.82, 0.54, 0.005), (0, 0, 0.1), M.glass, g, bevel=0.0)
        for sx in (-1, 1):
            box('rail', (0.04, 0.62, 0.06), (sx * 0.43, 0, 0.09), M.wood, g, bevel=0.005)
        box('rail_t', (0.9, 0.04, 0.06), (0, 0.29, 0.09), M.wood, g, bevel=0.005)
        for i in range(36):
            px = -0.34 + (i % 9) * 0.085 + (0.04 if (i // 9) % 2 else 0)
            py = -0.18 + (i // 9) * 0.11
            cyl('pin', 0.004, 0.03, (px, py, 0.08), M.steel, g, segs=4)
        for i in range(5):
            cyl('hole', 0.03, 0.004, (-0.3 + i * 0.15, 0.02 + (i % 2) * 0.12, 0.072), plastic((0.95, 0.8, 0.1), 0.3), g, segs=12)
        for i in range(8):
            sphere('ball', 0.016, (R.uniform(-0.3, 0.3), R.uniform(-0.2, 0.2), 0.087), M.paper, g, segs=8, rings=6)
        for i in range(10):
            sphere('bulb', 0.014, (-0.42 + i * 0.093, 0.31, 0.13), M.bulb, g, segs=8, rings=6)
    # 背面の景品
    for z in (1.28, 1.73, 2.18):
        xs = [-1.55 + i * 0.39 + R.uniform(-0.04, 0.04) for i in range(9)]
        scatter_prizes(B, xs, BY - 0.38, z, int(z * 13))
    price_card(P, 1.75, FY + 0.15, rotz=0.3)
    B.done()


def goods_fusen():
    """風船割り：奥の板に風船がずらり、カウンターにダーツ。"""
    P = root('Goods_fusen')
    B = Batches('fusen', P)
    box('fusen_board', (3.4, 0.05, 1.5), (0, BY - 0.25, 1.75), M.light, P, grain=0, bevel=0.01)
    box('fusen_frame', (3.55, 0.04, 1.62), (0, BY - 0.2, 1.75), M.dark, P, grain=0, bevel=0.0)
    for r_ in range(5):
        for c in range(11):
            x = -1.5 + c * 0.3 + (0.15 if r_ % 2 else 0)
            if x > 1.6:
                continue
            z = 1.15 + r_ * 0.29
            col = plastic(BALLOON_COLS[(r_ * 3 + c) % len(BALLOON_COLS)], 0.2)
            B(col).sphere((x, BY - 0.36, z), 0.11, segs=14, rings=10, scale=(0.9, 0.85, 1.05))
            B(col).cyl((x, BY - 0.36, z - 0.12), 0.012, 0.025, segs=6, r2=0.004)
    # ダーツ
    for i in range(6):
        g = empty('dart', P, (-1.4 + i * 0.12, FY + 0.32, TOP + 0.015))
        g.rotation_euler = (0, 0, R.uniform(-0.3, 0.3))
        cyl('dart_body', 0.008, 0.16, (0, 0, 0), M.redpaint, g, segs=8, rot=(PI / 2, 0, 0))
        cyl('dart_tip', 0.002, 0.05, (0, -0.1, 0), M.steel, g, segs=4, rot=(PI / 2, 0, 0))
        grid('dart_fin', 1, 1, lambda u, v: ((u - 0.5) * 0.05, 0.08 + v * 0.05, 0), plastic((1.0, 0.85, 0.1), 0.4), g, smooth=False)
    price_card(P, 1.4, FY + 0.15)
    B.done()

# ======================================================== props
def lantern():
    P = root('Lantern')
    n = 26
    prof = []
    for j in range(n):
        t = j / (n - 1)
        r = 0.21 * math.sin(PI * (0.1 + 0.8 * t)) ** 0.7
        r *= 1 + (0.018 if j % 2 else -0.012)
        prof.append((max(r, 0.09), -0.62 + 0.5 * t))
    lathe('paper', prof, M.paperlantern, P, segs=28)
    lathe('rim_t', [(0.085, -0.12), (0.11, -0.12), (0.112, -0.07), (0.09, -0.06), (0.06, -0.06)], M.lacquer, P, segs=24, cap_top=True)
    lathe('rim_b', [(0.06, -0.69), (0.1, -0.69), (0.112, -0.64), (0.11, -0.6), (0.085, -0.6)], M.lacquer, P, segs=24, cap_bottom=True)
    tubes('hook', [[(0, 0, -0.06), (0, 0, -0.02), (0.012, 0, 0.0), (0, 0, 0.012)]], 0.003, M.lacquer, P)


def lantern_pole():
    P = root('LanternPole')
    box('footing', (0.38, 0.38, 0.26), (0, 0, 0.13), M.granite, P, bevel=0.02)
    box('post', (0.14, 0.14, 4.6), (0, 0, 2.55), M.dark, P, grain=2, bevel=0.01)
    box('cap', (0.2, 0.2, 0.05), (0, 0, 4.87), M.dark, P)
    box('arm', (0.72, 0.08, 0.08), (0.35, 0, 3.5), M.dark, P, grain=0)
    box('brace', (0.5, 0.06, 0.06), (0.22, 0, 3.32), M.dark, P, rot=(0, math.radians(42), 0), grain=0)
    box('jbox', (0.12, 0.08, 0.16), (0, -0.11, 2.2), M.grey, P, bevel=0.01)
    tubes('conduit', [[(0, -0.1, 0.3), (0, -0.09, 1.2), (0, -0.1, 2.12)]], 0.012, M.grey, P)
    empty('Hook', P, (0.62, 0, 3.45))
    empty('StringTop', P, (0, 0, 4.75))
    empty('StringMid', P, (0, 0, 4.1))


def gate():
    P = root('Gate')
    hw = 4.75
    for sx in (-1, 1):
        box('g_base', (0.65, 0.65, 0.4), (sx * hw, 0, 0.2), M.granite, P, bevel=0.03)
        cyl('g_post', 0.2, 5.4, (sx * hw, 0, 3.05), M.dark, P, segs=20)
        box('g_strut', (0.12, 0.6, 0.12), (sx * hw, 0.35, 1.0), M.dark, P, rot=(-0.6, 0, 0))
    box('kasagi', (11.4, 0.5, 0.3), (0, 0, 5.62), M.dark, P, grain=0, bevel=0.02)
    box('nuki', (10.6, 0.22, 0.28), (0, 0, 4.55), M.dark, P, grain=0, bevel=0.015)
    for sy in (-1, 1):
        grid('g_roof', 40, 6, lambda u, v, sy=sy: (-5.9 + 11.8 * u, sy * (0.72 - 0.72 * v), 5.78 + 0.32 * v), M.kawara, P,
             flip=(sy > 0), uvs=(16, 1.5))
    box('ridge', (11.9, 0.16, 0.14), (0, 0, 6.12), M.kawara, P, grain=0)
    box('gsign_frame', (3.0, 0.14, 0.78), (0, 0, 5.08), M.dark, P, grain=0, bevel=0.02)
    grid('gsign', 1, 1, lambda u, v: (-1.38 + 2.76 * u, -0.075, 4.76 + 0.64 * v), M.gsign, P, smooth=False)
    grid('gsign_b', 1, 1, lambda u, v: (1.38 - 2.76 * u, 0.075, 4.76 + 0.64 * v), M.gsign, P, smooth=False)
    for i in range(9):
        empty('Hook_%d' % i, P, (-3.8 + i * 0.95, -0.14, 4.38))
    empty('Light', P, (0, -1.4, 4.0))


def yagura():
    P = root('Yagura')
    h = 1.65
    for sx in (-1, 1):
        for sy in (-1, 1):
            cyl('leg', 0.12, 5.0, (sx * h, sy * h, 2.5), M.wood, P, segs=16)
    for side in range(4):
        a = side * PI / 2
        for z0 in (0.4, 1.3):
            Lb = math.hypot(2 * h, 0.9)
            ang = math.atan2(0.9, 2 * h)
            for s in (-1, 1):
                if side % 2 == 0:
                    box('xbrace', (Lb, 0.06, 0.1), (0, (1 if side == 0 else -1) * h, z0 + 0.45), M.wood, P, rot=(0, s * ang, 0), grain=0)
                else:
                    box('xbrace', (0.06, Lb, 0.1), ((1 if side == 1 else -1) * h, 0, z0 + 0.45), M.wood, P, rot=(s * ang, 0, 0), grain=1)
    box('platform', (3.9, 3.9, 0.16), (0, 0, 2.4), M.wood, P, grain=0, bevel=0.015)
    for side in range(4):
        def skirt(u, v, side=side):
            s = -h - 0.02 - 0.03 * math.sin(u * 2 * PI * 14)
            t = -h + 2 * h * u
            z = 0.12 + 2.15 * v
            return [(t, s, z), (-s, t, z), (-t, -s, z), (s, -t, z)][side]
        grid('kohaku', 90, 6, skirt, M.Fabric_Kohaku, P, flip=True)
        r = h + 0.12
        if side % 2 == 0:
            box('rail', (3.9, 0.06, 0.08), (0, (1 if side == 0 else -1) * r, 3.1), M.wood, P, grain=0)
            box('rail2', (3.9, 0.05, 0.05), (0, (1 if side == 0 else -1) * r, 2.75), M.wood, P, grain=0)
        else:
            box('rail', (0.06, 3.9, 0.08), ((1 if side == 1 else -1) * r, 0, 3.1), M.wood, P, grain=1)
            box('rail2', (0.05, 3.9, 0.05), ((1 if side == 1 else -1) * r, 0, 2.75), M.wood, P, grain=1)
    # 屋根
    eave, zt, apex = 2.35, 5.0, 6.0
    corners = [(-eave, -eave), (eave, -eave), (eave, eave), (-eave, eave)]
    for i in range(4):
        A = corners[i]; Bc = corners[(i + 1) % 4]

        def tri(u, v, A=A, Bc=Bc):
            x = (A[0] + (Bc[0] - A[0]) * u) * (1 - v); y = (A[1] + (Bc[1] - A[1]) * u) * (1 - v)
            return (x, y, zt + (apex - zt) * v)
        grid('y_roof', 24, 6, tri, M.kawara, P, uvs=(8, 2))
        d = Vector((-A[0], -A[1], apex - zt))
        hip_rot = Vector((0, 1, 0)).rotation_difference(d).to_euler()
        box('hip', (0.12, d.length, 0.1), (A[0] / 2, A[1] / 2, (zt + apex) / 2 + 0.05), M.kawara, P, rot=hip_rot, grain=1)
    sphere('finial', 0.12, (0, 0, apex + 0.08), M.lacquer, P, segs=12, rings=8)
    box('eave_board', (4.8, 4.8, 0.08), (0, 0, zt - 0.04), M.dark, P, bevel=0.01)
    # 太鼓
    st = empty('drum', P, (0, 0, 2.48))
    for sx in (-1, 1):
        box('drum_leg', (0.08, 0.5, 0.6), (sx * 0.32, 0, 0.3), M.dark, st, bevel=0.01)
    lathe('drum_body', [(0.32, -0.3), (0.36, -0.15), (0.37, 0), (0.36, 0.15), (0.32, 0.3)], mat('DrumBody', (0.28, 0.06, 0.03), rough=0.3), st,
          loc=(0, 0, 0.75), rot=(0, PI / 2, 0), segs=28)
    for sx in (-1, 1):
        cyl('drum_head', 0.33, 0.01, (sx * 0.305, 0, 0.75), mat('DrumHead', (0.82, 0.74, 0.58), rough=0.7), st, segs=28, rot=(0, PI / 2, 0))
    # 階段
    for sx in (-1, 1):
        Ls = math.hypot(2.5, 2.4)
        box('stringer', (0.06, Ls, 0.2), (sx * 0.5, -h - 1.25, 1.2), M.wood, P, rot=(-math.atan2(2.4, 2.5), 0, 0), grain=1)
    for k in range(10):
        t = (k + 0.5) / 10
        box('tread', (1.0, 0.22, 0.04), (0, -h - 2.5 + 2.5 * t, 2.4 * t), M.wood, P, grain=0)
    for i in range(8):
        a = i * PI / 4
        empty('Eave_%d' % i, P, (math.cos(a) * eave * (1.41 if i % 2 else 1.0) * 0.98, math.sin(a) * eave * (1.41 if i % 2 else 1.0) * 0.98, zt - 0.1))


def barrel():
    P = root('Barrel')
    prof = [(0.27, 0.0), (0.31, 0.2), (0.325, 0.42), (0.31, 0.64), (0.27, 0.84)]
    lathe('staves', prof, M.wood, P, segs=32, radial=lambda i, j, r: r * (1 - 0.01 * (i % 2)), cap_bottom=True)
    cyl('lid', 0.265, 0.02, (0, 0, 0.82), M.dark, P, segs=24)
    for z in (0.12, 0.72):
        rr = 0.29 + (0.02 if z > 0.3 else 0.0)
        lathe('hoop', [(rr + 0.012, z - 0.025), (rr + 0.016, z), (rr + 0.012, z + 0.025)], M.bamboo, P, segs=32)
    lathe('hoop_m', [(0.33, 0.4), (0.335, 0.42), (0.33, 0.44)], M.bamboo, P, segs=32)


def crate():
    P = root('Crate')
    w, d, hgt = 0.6, 0.42, 0.32
    for sx in (-1, 1):
        for sy in (-1, 1):
            box('c_corner', (0.04, 0.04, hgt), (sx * (w / 2 - 0.02), sy * (d / 2 - 0.02), hgt / 2), M.light, P)
    for z in (0.05, 0.16, 0.27):
        for sy in (-1, 1):
            box('c_slat', (w, 0.015, 0.07), (0, sy * d / 2, z), M.light, P, grain=0, bevel=0.003)
        for sx in (-1, 1):
            box('c_slat', (0.015, d, 0.07), (sx * w / 2, 0, z), M.light, P, grain=1, bevel=0.003)
    box('c_bottom', (w, d, 0.015), (0, 0, 0.01), M.light, P, grain=0)


def bench():
    P = root('Bench')
    box('b_top', (1.8, 0.62, 0.05), (0, 0, 0.42), M.wood, P, grain=0, bevel=0.01)
    for sx in (-1, 1):
        for sy in (-1, 1):
            box('b_leg', (0.06, 0.06, 0.4), (sx * 0.8, sy * 0.26, 0.2), M.wood, P)
        box('b_rail', (0.05, 0.5, 0.05), (sx * 0.8, 0, 0.12), M.wood, P, grain=1)

    def cloth(u, v):
        x = -0.95 + 1.9 * u; y = -0.42 + 0.84 * v
        z = 0.452
        ey = abs(y) - 0.31
        if ey > 0:
            z -= ey * 1.4
            y = math.copysign(0.315 + ey * 0.15, y)
        return (x, y, z)
    grid('mousen', 30, 24, cloth, M.mousen, P, uvs=(4, 2))


def bucket():
    P = root('Bucket')
    lathe('tub', [(0.0, 0.0), (0.2, 0.0), (0.24, 0.32), (0.235, 0.33), (0.21, 0.02)], M.light, P, segs=24,
          radial=lambda i, j, r: r * (1 - 0.01 * (i % 2)))
    for z in (0.06, 0.26):
        lathe('b_hoop', [(0.205 + z * 0.12 + 0.01, z - 0.015), (0.205 + z * 0.12 + 0.014, z), (0.205 + z * 0.12 + 0.01, z + 0.015)], M.bamboo, P, segs=24)
    grid('b_water', 1, 1, lambda u, v: ((u - 0.5) * 0.4, (v - 0.5) * 0.4, 0.27), mat('Water', (0.25, 0.5, 0.6), rough=0.03, alpha=0.42), P)


def toro():
    P = root('Toro')
    lathe('t_base', [(0.0, 0), (0.32, 0), (0.32, 0.12), (0.22, 0.2), (0.0, 0.2)], M.granite, P, segs=8, smooth=False)
    cyl('t_pillar', 0.1, 0.65, (0, 0, 0.52), M.granite, P, segs=12)
    box('t_deck', (0.42, 0.42, 0.1), (0, 0, 0.9), M.granite, P, bevel=0.02)
    box('t_chamber', (0.3, 0.3, 0.26), (0, 0, 1.08), M.granite, P, bevel=0.01)
    for a in range(4):
        rot = a * PI / 2
        x, y = math.sin(rot) * 0.152, -math.cos(rot) * 0.152
        box('t_window', (0.14 if a % 2 == 0 else 0.004, 0.004 if a % 2 == 0 else 0.14, 0.14), (x, y, 1.08), M.toro, P, bevel=0)
    lathe('t_roof', [(0.0, 1.21), (0.36, 1.21), (0.37, 1.24), (0.12, 1.38), (0.0, 1.42)], M.granite, P, segs=4, smooth=False, rot=(0, 0, PI / 4))
    sphere('t_jewel', 0.06, (0, 0, 1.47), M.granite, P, segs=10, rings=8, scale=(1, 1, 1.3))


def nobori():
    P = root('Nobori')
    box('n_base', (0.34, 0.34, 0.28), (0, 0, 0.14), plastic((0.15, 0.15, 0.16), 0.6), P, bevel=0.03)
    cyl('n_pole', 0.022, 3.7, (0, 0, 2.05), M.bamboo, P, segs=10)
    for k in range(9):
        cyl('n_node', 0.026, 0.02, (0, 0, 0.5 + k * 0.4), M.bamboo, P, segs=10)
    cyl('n_bar', 0.012, 0.6, (0.3, 0, 3.75), M.bamboo, P, segs=8, rot=(0, PI / 2, 0))
    grid('n_flag', 6, 24, lambda u, v: (0.03 + 0.56 * u, -0.035 * math.sin(v * 4 + u * 1.5), 1.0 + 2.72 * v), M.nflag, P, flip=True)
    for k in range(6):
        cyl('n_ring', 0.026, 0.02, (0, 0, 1.1 + k * 0.5), M.blackrope, P, segs=8)


def fence():
    P = root('Fence')
    B = Batches('fence', P)
    for k in range(4):
        x = k * 0.5
        hgt = 1.15 if k == 0 else 1.0
        B(M.bamboo).cyl((x, 0, hgt / 2), 0.028 if k == 0 else 0.02, hgt, segs=8)
    for z in (0.35, 0.65, 0.95):
        B(M.bamboo).cyl((1.0, 0.03, z), 0.016, 2.02, segs=8, rot=(0, PI / 2, 0))
        for k in range(4):
            B(M.blackrope).sphere((k * 0.5, 0.025, z), 0.025, segs=8, rings=6, scale=(1, 0.6, 0.7))
    B.done()


def tree(name, seed, height=6.0):
    P = root(name)
    rnd = random.Random(seed)
    lathe('trunk', [(0.28, 0), (0.2, 0.4), (0.16, height * 0.5), (0.1, height * 0.8)], M.bark, P, segs=12,
          radial=lambda i, j, r: r * (1 + 0.12 * math.sin(i * 1.7 + j)), )
    for k in range(5):
        a = rnd.uniform(0, 2 * PI); z = height * rnd.uniform(0.45, 0.75)
        L = rnd.uniform(1.0, 1.8)
        tubes('branch', [[(0, 0, z), (math.cos(a) * L * 0.5, math.sin(a) * L * 0.5, z + 0.5), (math.cos(a) * L, math.sin(a) * L, z + 1.0)]], 0.07, M.bark, P)
    B = Batches(name + '_leaf', P)
    for k in range(9):
        a = rnd.uniform(0, 2 * PI); rr = rnd.uniform(0.3, 1.6)
        z = height * rnd.uniform(0.65, 1.0)
        B(M.leaves).ico((math.cos(a) * rr, math.sin(a) * rr, z), rnd.uniform(0.9, 1.4), sub=3, scale=(1, 1, 0.8),
                        jitter=0.35, jscale=1.6, seed=seed * 10 + k)
    B.done()


import random  # noqa: E402  (tree で使用)


def bush():
    P = root('Bush')
    B = Batches('bush', P)
    for k in range(5):
        a = k * 1.3
        B(M.leaves).ico((math.cos(a) * 0.35, math.sin(a) * 0.3, 0.35), R.uniform(0.35, 0.5), sub=2, scale=(1, 1, 0.8), jitter=0.12, jscale=3, seed=k)
    B.done()


def curb():
    P = root('Curb')
    box('curb', (1.0, 0.22, 0.16), (0, 0, 0.06), M.granite, P, grain=0, bevel=0.02, uvs=0.42)


def fish():
    P = root('Fish')
    B = Batch('fish', mat('FishInst', (1, 1, 1), rough=0.35), P)
    B.sphere((0, 0, 0), 0.02, scale=(0.75, 2.2, 0.9), segs=12, rings=8)
    tail = B.sphere((0, 0.06, 0.003), 0.02, scale=(0.12, 0.8, 1.5), segs=8, rings=6)
    B.sphere((0, 0.01, 0.022), 0.01, scale=(0.1, 1.6, 0.8), segs=6, rings=4)
    B.done()


def pinwheel():
    P = root('Pinwheel')
    cyl('pw_stick', 0.004, 0.4, (0, 0, 0.2), M.bamboo, P, segs=6)
    H = empty('Head', P, (0, -0.01, 0.4))
    cols = [(0.9, 0.1, 0.1), (0.98, 0.8, 0.1), (0.1, 0.4, 0.9), (0.15, 0.7, 0.3)]
    for k in range(4):
        a = k * PI / 2
        m = mat('PW_%d' % k, cols[k], rough=0.4, double=True)

        def blade(u, v, a=a):
            r = 0.012 + 0.07 * u
            th = a + v * 0.9 * (1 - u * 0.5)
            return (math.cos(th) * r, -0.015 * u * (1 - v), math.sin(th) * r)
        grid('pw_blade', 4, 3, blade, m, H)
    sphere('pw_hub', 0.008, (0, -0.012, 0), M.lacquer, H, segs=8, rings=6)


# ======================================================== build & export
materials()
stall_frame()
for fn in (goods_shateki, goods_wanage, goods_yoyo, goods_katanuki, goods_kantaoshi, goods_taiko,
           goods_kingyo, goods_kujibiki, goods_smartball, goods_fusen):
    fn(); print('built', fn.__name__)
lantern(); lantern_pole(); gate(); yagura(); barrel(); crate(); bench(); bucket(); toro(); nobori(); fence()
tree('Tree_0', 1, 6.5); tree('Tree_1', 2, 5.5); tree('Tree_2', 3, 7.5)
bush(); curb(); fish(); pinwheel()

nverts = sum(len(o.data.vertices) for o in bpy.data.objects if o.type == 'MESH')
print('objects', len(bpy.data.objects), 'verts', nverts)

kw = dict(filepath=os.path.join(OUT, 'festival.glb'), export_format='GLB', export_apply=True, export_yup=True,
          export_image_format='JPEG', export_jpeg_quality=85, export_cameras=False, export_lights=False,
          export_extras=False, export_animations=False)
props = bpy.ops.export_scene.gltf.get_rna_type().properties.keys()
kw = {k: v for k, v in kw.items() if k in props}
bpy.ops.export_scene.gltf(**kw)
print('exported', os.path.getsize(kw['filepath']) // 1024, 'KB')
