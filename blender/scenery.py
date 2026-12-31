# Builds the trackside models in models/scenery.glb: two trees, a grandstand and a marshal tower.
#   python blender/scenery.py [--render preview.png]      with the bpy package, or:  blender -b -P blender/scenery.py
# Metres, Z up here; the glTF export turns that into Y up. Leaves are cards cut out by textures/foliage.webp
# (left half pine, right half broadleaf); index.html puts that texture on. Vertex colour R holds baked-in shade: 0 dark, 1 open.
import bpy, bmesh, math, os, random, sys
from mathutils import Vector, Matrix, Quaternion

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', 'models', 'scenery.glb')
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
rnd = random.Random(4)

def srgb(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return [v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4 for v in c]
def mat(name, col, metal=0, rough=.8):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = (*srgb(col), 1); b.inputs['Metallic'].default_value = metal; b.inputs['Roughness'].default_value = rough
    return m
BARK, LEAF = mat('bark', '#5a4636', 0, .95), mat('leaf', '#ffffff', 0, .8)

class Mesh:
    """Collects quads and tubes with UVs, shade and normals, then makes one object of them."""
    def __init__(s): s.v, s.f, s.uv, s.sh, s.n, s.m = [], [], [], [], [], []
    def quad(s, pts, uvs, shades, normals, m=0):
        i = len(s.v); s.v += pts; s.uv += uvs; s.sh += shades; s.n += normals; s.f.append(tuple(range(i, i + len(pts)))); s.m.append(m)
    def tube(s, path, radii, sides, shade=.7, m=0):
        rings = []
        for k, (p, r) in enumerate(zip(path, radii)):
            d = (path[min(k + 1, len(path) - 1)] - path[max(k - 1, 0)]).normalized(); q = d.to_track_quat('Z', 'Y'); ring = []
            for j in range(sides + 1):
                a = j / sides * math.tau; n = q @ Vector((math.cos(a), math.sin(a), 0)); ring.append(len(s.v)); s.v.append(p + n * r); s.n.append(n); s.uv.append((j / sides, k)); s.sh.append(shade)
            rings.append(ring)
        for a, b in zip(rings, rings[1:]):
            for j in range(sides): s.f.append((a[j], a[j + 1], b[j + 1], b[j])); s.m.append(m)
    def make(s, name, mats):
        me = bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in s.v], [], s.f)
        uv = me.uv_layers.new(name='UVMap'); col = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
        for l in me.loops: uv.data[l.index].uv = s.uv[l.vertex_index]
        for i, c in enumerate(s.sh): col.data[i].color = (c, c, c, 1)
        for p, m in zip(me.polygons, s.m): p.material_index = m; p.use_smooth = True
        for m in mats: me.materials.append(m)
        me.normals_split_custom_set_from_vertices([tuple(n) for n in s.n])
        o = bpy.data.objects.new(name, me); scene.collection.objects.link(o); return o

def pine():
    w, l = Mesh(), Mesh(); H = 11.0
    w.tube([Vector((0, 0, -.4)), Vector((.03, 0, 2.5)), Vector((-.04, .05, 6)), Vector((0, 0, H * .97))], [.24, .17, .11, .02], 7, .55)
    z, k = 1.5, 0
    while z < H - .5:
        f = (z - 1.5) / (H - 2.0); L = 2.75 * (1 - f) ** .82 + .45; n = 6 if f < .55 else 5
        for j in range(n):
            a = j / n * math.tau + k * .77 + rnd.uniform(-.25, .25); le = L * rnd.uniform(.82, 1.12); out = Vector((math.cos(a), math.sin(a), 0)); side = Vector((-out.y, out.x, 0))
            z0 = z + rnd.uniform(-.12, .12); droop = -.5 + .8 * f; w2 = le * .40 + .12; prev = None
            tw = rnd.uniform(-.25, .25)
            for t in (0, .5, 1):                        # each bough is a bent strip, sagging at the middle and lifting at the tip
                c = Vector((0, 0, z0)) + out * le * t + Vector((0, 0, le * (droop * t + .22 * t * t))); sg = side + Vector((0, 0, tw)); up = Vector((0, 0, .62))
                row = [(c - sg * w2 - Vector((0, 0, .27 * le)) , 0), (c, .25), (c + sg * w2 - Vector((0, 0, .27 * le)), .5)]
                if prev:
                    for q in (0, 1):
                        ps = [prev[1][q], prev[1][q + 1], row[q + 1], row[q]]; vs = [prev[0], prev[0], t, t]
                        l.quad([p[0] for p in ps], [(p[1], .02 + .96 * v) for p, v in zip(ps, vs)], [.32 + .68 * v * (.7 + .3 * f) for v in vs],
                               [(out * (.35 + .5 * v) + up + side * (p[1] - .25) * 2.4).normalized() for p, v in zip(ps, vs)])
                prev = (t, row)
        z += .5 - .16 * f; k += 1
    for a in (0, math.pi / 2):                           # leader at the top
        s = Vector((math.cos(a), math.sin(a), 0)) * .42; b, t = Vector((0, 0, H - 1.3)), Vector((0, 0, H + .25))
        l.quad([b - s, b + s, t + s, t - s], [(0, .02), (.5, .02), (.5, .98), (0, .98)], [.8, .8, 1, 1], [Vector((-s.x, -s.y, .8)).normalized(), Vector((s.x, s.y, .8)).normalized()] * 2)
    return w.make('pine_wood', [BARK]), l.make('pine_leaf', [LEAF])

def oak():
    w, l = Mesh(), Mesh(); top = Vector((.1, 0, 3.0)); w.tube([Vector((0, 0, -.4)), Vector((.05, .03, 1.4)), top], [.34, .23, .19], 8, .55); tips = []
    for j in range(7):
        a = j / 7 * math.tau + rnd.uniform(-.3, .3); up = rnd.uniform(.55, 1.5); d = Vector((math.cos(a), math.sin(a), up)).normalized(); le = rnd.uniform(2.3, 3.3)
        m = top + d * le * .5 + Vector((0, 0, -.1)); e = top + d * le + Vector((0, 0, .35)); w.tube([top - Vector((0, 0, .5)), m, e], [.12, .08, .03], 5, .4); tips += [m, e]
    c0 = Vector((0, 0, 5.5)); R = Vector((3.1, 3.0, 2.75)); n = 96; g = math.pi * (3 - 5 ** .5)
    for i in range(n):                                   # leaf sprays over a lumpy crown, most of them near its skin
        z = 1 - 1.78 * (i + .5) / n; r = math.sqrt(max(0, 1 - z * z)); a = i * g; d = Vector((math.cos(a) * r, math.sin(a) * r, z)); q = rnd.uniform(.62, .98) * (1 + .13 * math.sin(a * 3 + z * 4))
        c = c0 + Vector((d.x * R.x, d.y * R.y, d.z * R.z)) * q; s = rnd.uniform(1.05, 1.5); nrm = (d + Vector((rnd.uniform(-1.1, 1.1), rnd.uniform(-1.1, 1.1), rnd.uniform(-.9, .6)))).normalized()
        u = nrm.orthogonal().normalized(); u.rotate(Quaternion(nrm, rnd.uniform(0, 6.28))); v = nrm.cross(u); ps = [c - u * s - v * s, c + u * s - v * s, c + u * s + v * s, c - u * s + v * s]
        sh = lambda p: max(.25, min(1, .30 + .75 * (((p - c0).length / 3.1) - .35) + .16 * (p.z - c0.z) / 2.7))
        l.quad(ps, [(.5, 0), (1, 0), (1, 1), (.5, 1)], [sh(p) for p in ps], [((p - c0).normalized() + Vector((0, 0, .25))).normalized() for p in ps])
    return w.make('oak_wood', [BARK]), l.make('oak_leaf', [LEAF])

def boxes(name, parts):
    """parts: (material, size, centre, rotation about X). One object, bevelled so edges catch the light."""
    bm = bmesh.new(); mats = []
    for m, sz, c, rx in parts:
        if m not in mats: mats.append(m)
        r = bmesh.ops.create_cube(bm, size=1); mx = Matrix.Translation(c) @ Matrix.Rotation(rx, 4, 'X') @ Matrix.Diagonal((*sz, 1)); bmesh.ops.transform(bm, matrix=mx, verts=r['verts'])
        for f in {f for v in r['verts'] for f in v.link_faces}: f.material_index = mats.index(m)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    for m in mats: me.materials.append(m)
    o = bpy.data.objects.new(name, me); scene.collection.objects.link(o); return o

STEEL, ALU, CONC, RED, WHITE, WOOD, DARK = mat('steel', '#8d949a', .7, .45), mat('alu', '#b4babf', .6, .4), mat('concrete', '#9a968e', 0, .9), mat('seat_red', '#b3261e', 0, .5), mat('white', '#e8e6df', 0, .5), mat('wood', '#7d6248', 0, .8), mat('darkpanel', '#23282c', 0, .6)
def grandstand():
    W, rows, p = 18.0, 7, []
    for r in range(rows):
        y, z = r * .85, .55 + r * .42; p.append((CONC, (W, .9, .14), (0, y, z), 0))
        n = 30
        for i in range(n):
            if i in (9, 10, 20, 21): continue            # aisles
            x = -W / 2 + .4 + i * (W - .8) / (n - 1); c = RED if (i // 5 + r) % 4 else WHITE; p += [(c, (.44, .4, .06), (x, y + .05, z + .42), 0), (c, (.44, .05, .36), (x, y + .27, z + .62), -.15)]
    for x in (-W / 2, -W / 6, W / 6, W / 2):
        p += [(STEEL, (.16, .16, 7.0), (x, 6.0, 3.5), 0), (STEEL, (.12, 6.9, .2), (x, 2.7, 6.35), .1), (STEEL, (.1, 5.6, .16), (x, 2.7, 1.55), .458)]
        p += [(STEEL, (.1, .1, z), (x, y, z / 2), 0) for y, z in ((-.35, .5), (1.8, 1.4), (3.8, 2.4))]
    p += [(WHITE, (W + .8, 7.4, .1), (0, 2.6, 6.5), .1), (RED, (W + .8, .08, .6), (0, -1.1, 6.05), 0), (DARK, (W, .08, 3.6), (0, 6.1, 1.9), 0)]
    p += [(STEEL, (W, .05, .05), (0, -.45, h), 0) for h in (1.05, 1.45)] + [(DARK, (W, .06, .95), (0, -.48, .5), 0)]
    return boxes('grandstand', p)
def tower():
    p = [(STEEL, (.12, .12, 3.2), (x, y, 1.6), 0) for x in (-.9, .9) for y in (-.9, .9)] + [(WOOD, (2.3, 2.3, .12), (0, 0, 3.2), 0), (WHITE, (2.5, 2.5, .1), (0, 0, 5.55), .06)]
    p += [(STEEL, (.07, .07, 2.3), (x, y, 4.35), 0) for x in (-1.05, 1.05) for y in (-1.05, 1.05)]
    p += [(RED, s, c, 0) for s, c in (((2.2, .05, .9), (0, -1.1, 3.75)), ((2.2, .05, .9), (0, 1.1, 3.75)), ((.05, 2.2, .9), (-1.1, 0, 3.75)))] + [(STEEL, (.5, .05, .05), (1.2, 0, .35 + .32 * i), 0) for i in range(9)]
    return boxes('tower', p)
objs = [*pine(), *oak(), grandstand(), tower()]
for o in objs: print(o.name, sum(len(p.vertices) - 2 for p in o.data.polygons), 'triangles')
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_yup=True, export_normals=True, export_vertex_color='ACTIVE', export_all_vertex_colors=True, export_animations=False)
print(os.path.getsize(OUT), 'bytes')

if '--render' in sys.argv:                               # preview of the models with the leaf texture on
    im = bpy.data.images.load(os.path.abspath(os.path.join(HERE, '..', 'textures', 'foliage.webp'))); nt = LEAF.node_tree; b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'); t = nt.nodes.new('ShaderNodeTexImage'); t.image = im
    nt.links.new(t.outputs['Color'], b.inputs['Base Color']); nt.links.new(t.outputs['Alpha'], b.inputs['Alpha'])
    for o, x in zip(objs, (-9, -9, -2, -2, 13, 24)): o.location.x = x
    cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); cam.location = (7, -34, 6); cam.rotation_euler = (math.radians(88), 0, 0); cam.data.lens = 30; scene.collection.objects.link(cam); scene.camera = cam
    s = bpy.data.objects.new('s', bpy.data.lights.new('s', 'SUN')); s.data.energy = 4; s.rotation_euler = (.9, .3, .6); scene.collection.objects.link(s)
    scene.world = bpy.data.worlds.new('w'); scene.world.use_nodes = True; bg = next((n for n in scene.world.node_tree.nodes if n.type == 'BACKGROUND'), None)
    if bg: bg.inputs[0].default_value = (.5, .65, .9, 1); bg.inputs[1].default_value = .7
    scene.render.engine = 'CYCLES'; scene.cycles.samples = 16; scene.render.resolution_x, scene.render.resolution_y = 1100, 520; scene.render.filepath = os.path.abspath(sys.argv[sys.argv.index('--render') + 1]); bpy.ops.render.render(write_still=True)
