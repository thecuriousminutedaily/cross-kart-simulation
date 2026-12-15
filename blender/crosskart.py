# Builds a cross kart (tube frame, roll cage, knobbly tyres, driver) in Blender,
# exports GLB for the trainer and renders a preview.  Blender axes: X = left(+)/right,
# -Y = forward, Z = up.  glTF export turns -Y forward into +Z forward, Z up into +Y up.
import bpy, bmesh, math, sys
from mathutils import Vector, Matrix

OUT = sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else '/tmp/kart'
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
col = bpy.data.collections.new('Kart'); scene.collection.children.link(col)

def mat(name, rgb, metal=0.0, rough=0.5):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*rgb, 1); b.inputs['Metallic'].default_value = metal
    b.inputs['Roughness'].default_value = rough; return m
M = dict(frame=mat('Frame', (0.95, 0.42, 0.04), 0.4, 0.35), cage=mat('Cage', (0.06, 0.06, 0.07), 0.5, 0.4),
         body=mat('Body', (0.05, 0.18, 0.55), 0.1, 0.35), white=mat('White', (0.92, 0.92, 0.9), 0, 0.4),
         tyre=mat('Rubber', (0.025, 0.025, 0.025), 0, 0.9), rim=mat('Rim', (0.75, 0.76, 0.78), 0.9, 0.25),
         seat=mat('Seat', (0.03, 0.03, 0.03), 0, 0.7), engine=mat('Engine', (0.25, 0.26, 0.28), 0.7, 0.45),
         suit=mat('Suit', (0.75, 0.05, 0.05), 0, 0.6), suit2=mat('SuitDark', (0.08, 0.08, 0.1), 0, 0.6),
         helmet=mat('Helmet', (0.96, 0.96, 0.96), 0.1, 0.2), visor=mat('Visor', (0.02, 0.02, 0.03), 0.6, 0.05),
         glove=mat('Glove', (0.05, 0.05, 0.05), 0, 0.7), accent=mat('Accent', (1.0, 0.83, 0.0), 0.1, 0.35))

def link(o, parent=None):
    for c in o.users_collection: c.objects.unlink(o)
    col.objects.link(o)
    if parent: o.parent = parent
    return o

def mesh_from_bm(name, bm, material, parent=None):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    me.materials.append(material)
    o = bpy.data.objects.new(name, me); col.objects.link(o)
    if parent: o.parent = parent
    for p in me.polygons: p.use_smooth = True
    return o

# ---- tubes: all frame tubes merge into one mesh per material
class Tubes:
    def __init__(s): s.bm = bmesh.new()
    def add(s, a, b, r=0.022, seg=10):
        a, b = Vector(a), Vector(b); d = b - a; L = d.length
        m = Matrix.Translation((a + b) / 2) @ d.to_track_quat('Z', 'Y').to_matrix().to_4x4()
        bmesh.ops.create_cone(s.bm, cap_ends=True, segments=seg, radius1=r, radius2=r, depth=L, matrix=m)
    def path(s, pts, r=0.022, closed=False):
        for i in range(len(pts) - (0 if closed else 1)): s.add(pts[i], pts[(i + 1) % len(pts)], r)
        for p in pts: bmesh.ops.create_uvsphere(s.bm, u_segments=10, v_segments=6, radius=r, matrix=Matrix.Translation(p))
def mirror(p): return (-p[0], p[1], p[2])

root = bpy.data.objects.new('cross-kart', None); col.objects.link(root)
fr, cg = Tubes(), Tubes()
# chassis floor (y forward is negative)
for s in (1, -1):
    fr.path([(0.30*s, -1.05, 0.16), (0.42*s, -0.70, 0.14), (0.42*s, 0.55, 0.14), (0.36*s, 1.0, 0.18)], 0.024)
    fr.add((0.42*s, -0.70, 0.14), (0.62*s, -0.88, 0.20), 0.016)   # front suspension arms
    fr.add((0.42*s, -0.40, 0.14), (0.62*s, -0.88, 0.24), 0.016)
    fr.add((0.42*s, 0.55, 0.14), (0.58*s, 0.85, 0.24), 0.018)      # rear arms
    fr.add((0.36*s, 1.0, 0.18), (0.58*s, 0.85, 0.24), 0.018)
    fr.path([(0.42*s, -0.25, 0.14), (0.78*s, -0.25, 0.18), (0.78*s, 0.45, 0.18), (0.42*s, 0.45, 0.14)], 0.02)  # side nerf bar
for y in (-1.05, -0.70, -0.25, 0.25, 0.55, 1.0): fr.add((-0.42 if abs(y) < 0.9 else -0.3, y, 0.15), (0.42 if abs(y) < 0.9 else 0.3, y, 0.15), 0.02)
fr.path([(-0.5, -1.25, 0.22), (-0.3, -1.32, 0.28), (0.3, -1.32, 0.28), (0.5, -1.25, 0.22)], 0.022)   # front bumper
fr.add((-0.3, -1.32, 0.28), (-0.30, -1.05, 0.16)); fr.add((0.3, -1.32, 0.28), (0.30, -1.05, 0.16))
fr.path([(-0.5, 1.18, 0.30), (-0.32, 1.24, 0.34), (0.32, 1.24, 0.34), (0.5, 1.18, 0.30)], 0.022)       # rear bumper
fr.add((-0.32, 1.24, 0.34), (-0.36, 1.0, 0.18)); fr.add((0.32, 1.24, 0.34), (0.36, 1.0, 0.18))
# roll cage
main = [(-0.42, 0.42, 0.15), (-0.40, 0.40, 1.10), (-0.30, 0.38, 1.38), (0.30, 0.38, 1.38), (0.40, 0.40, 1.10), (0.42, 0.42, 0.15)]
front = [(-0.42, -0.62, 0.15), (-0.40, -0.45, 0.80), (-0.30, -0.25, 1.30), (0.30, -0.25, 1.30), (0.40, -0.45, 0.80), (0.42, -0.62, 0.15)]
cg.path(main, 0.026); cg.path(front, 0.026)
for s in (1, -1):
    cg.add((0.30*s, -0.25, 1.30), (0.30*s, 0.38, 1.38), 0.024)       # roof rails
    cg.add((0.40*s, -0.45, 0.80), (0.40*s, 0.40, 1.10), 0.022)       # side bars
    cg.add((0.40*s, 0.40, 1.10), (0.36*s, 1.0, 0.20), 0.022)        # rear stays
    cg.add((0.42*s, -0.62, 0.15), (0.40*s, -0.45, 0.80), 0.022)
cg.add((-0.30, 0.38, 1.38), (0.30, -0.25, 1.30), 0.02)               # roof diagonal
cg.add((-0.40, 0.40, 1.10), (0.40, 0.40, 0.60), 0.02)                # main hoop diagonal
mesh_from_bm('frame', fr.bm, M['frame'], root); mesh_from_bm('cage', cg.bm, M['cage'], root)

def box(name, size, loc, material, parent=root, bevel=0.0, rot=(0, 0, 0)):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=size, verts=bm.verts)
    if bevel: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, segments=2, affect='EDGES')
    o = mesh_from_bm(name, bm, material, parent); o.location = loc; o.rotation_euler = rot; return o

# body: nose, floor pan, side pods, engine, seat, number panel
nb = bmesh.new()
v = [nb.verts.new(p) for p in [(-0.32, -1.18, 0.18), (0.32, -1.18, 0.18), (0.40, -0.55, 0.18), (-0.40, -0.55, 0.18),
                                (-0.22, -1.12, 0.36), (0.22, -1.12, 0.36), (0.34, -0.58, 0.58), (-0.34, -0.58, 0.58)]]
for f in [(0, 1, 2, 3), (4, 7, 6, 5), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)]: nb.faces.new([v[i] for i in f])
bmesh.ops.recalc_face_normals(nb, faces=nb.faces); bmesh.ops.bevel(nb, geom=nb.edges[:], offset=0.03, segments=2, affect='EDGES')
mesh_from_bm('nose', nb, M['body'], root)
box('floor', (0.84, 1.5, 0.02), (0, -0.15, 0.13), M['cage'])
for s in (1, -1):
    box('pod', (0.22, 0.62, 0.22), (0.62*s, 0.10, 0.30), M['body'], bevel=0.04)
    box('pod-stripe', (0.225, 0.62, 0.04), (0.62*s, 0.10, 0.36), M['accent'])
    box('number', (0.01, 0.28, 0.18), (0.735*s, 0.10, 0.32), M['white'])
box('seat-base', (0.44, 0.42, 0.12), (0, 0.18, 0.24), M['seat'], bevel=0.04)
box('seat-back', (0.46, 0.10, 0.62), (0, 0.36, 0.56), M['seat'], bevel=0.04, rot=(math.radians(-12), 0, 0))
box('engine', (0.42, 0.38, 0.36), (0, 0.78, 0.42), M['engine'], bevel=0.03)
box('airbox', (0.26, 0.22, 0.2), (0.12, 0.70, 0.70), M['cage'], bevel=0.03)
ex = Tubes(); ex.path([(-0.15, 0.82, 0.42), (-0.30, 0.95, 0.40), (-0.34, 1.20, 0.46)], 0.035)
mesh_from_bm('exhaust', ex.bm, M['rim'], root)
box('fuel', (0.16, 0.3, 0.2), (0.28, 0.55, 0.32), M['white'], bevel=0.03)
# steering column and wheel
st = Tubes(); st.add((0, -0.75, 0.22), (0, -0.24, 0.70), 0.018)
bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=False, segments=24, radius1=0.15, radius2=0.15, depth=0.01)
mesh_from_bm('steer-col', st.bm, M['rim'], root)
sw = bpy.data.objects.new('steering-wheel', None); col.objects.link(sw); sw.parent = root
sw.location = (0, -0.22, 0.72); sw.rotation_euler = (math.radians(-55), 0, 0)
bpy.ops.mesh.primitive_torus_add(major_radius=0.15, minor_radius=0.018, major_segments=28, minor_segments=8)
t = link(bpy.context.object, sw); t.data.materials.append(M['glove']); t.name = 'wheel-rim'

# knobbly tyres: tyre body + two staggered rows of tread blocks; axle along X, origin at centre
def make_wheel(name, x, y, r=0.28, w=0.22, rear=False):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=32, radius1=r - 0.02, radius2=r - 0.02, depth=w,
                          matrix=Matrix.Rotation(math.radians(90), 4, 'Y'))
    n = 26
    for i in range(n):
        for row, off in ((-1, 0), (1, 0.5)):
            a = 2 * math.pi * (i + off) / n
            m = Matrix.Translation((row * w * 0.24, 0, 0)) @ Matrix.Rotation(a, 4, 'X') @ Matrix.Translation((0, 0, r - 0.015))
            bmesh.ops.create_cube(bm, size=1, matrix=m @ Matrix.Diagonal((w * 0.42, 0.038, 0.035, 1)))
        for sd in (-1, 1):   # shoulder blocks
            a = 2 * math.pi * (i + 0.25) / n
            m = Matrix.Translation((sd * w * 0.5, 0, 0)) @ Matrix.Rotation(a, 4, 'X') @ Matrix.Translation((0, 0, r - 0.04))
            bmesh.ops.create_cube(bm, size=1, matrix=m @ Matrix.Diagonal((0.03, 0.04, 0.05, 1)))
    o = mesh_from_bm(name, bm, M['tyre'], root); o.location = (x, y, r)
    rb = bmesh.new()
    bmesh.ops.create_cone(rb, cap_ends=True, segments=24, radius1=0.15, radius2=0.15, depth=w + 0.01, matrix=Matrix.Rotation(math.radians(90), 4, 'Y'))
    for i in range(5):
        a = 2 * math.pi * i / 5
        bmesh.ops.create_cube(rb, size=1, matrix=Matrix.Translation((math.copysign(w / 2 + 0.01, x), 0, 0)) @ Matrix.Rotation(a, 4, 'X') @ Matrix.Diagonal((0.02, 0.03, 0.22, 1)))
    rim = mesh_from_bm(name + '-rim', rb, M['rim'], o)
    return o
make_wheel('wheel-front-left', 0.70, -0.92); make_wheel('wheel-front-right', -0.70, -0.92)
make_wheel('wheel-back-left', 0.72, 0.85, 0.30, 0.26); make_wheel('wheel-back-right', -0.72, 0.85, 0.30, 0.26)

# driver: seated, arms to the wheel, full-face helmet
drv = bpy.data.objects.new('driver', None); col.objects.link(drv); drv.parent = root
def blob(name, loc, scale, material, seg=20):
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=seg // 2, radius=1)
    bmesh.ops.scale(bm, vec=scale, verts=bm.verts); o = mesh_from_bm(name, bm, material, drv); o.location = loc; return o
blob('torso', (0, 0.26, 0.66), (0.21, 0.14, 0.30), M['suit'])
blob('hips', (0, 0.16, 0.36), (0.19, 0.16, 0.12), M['suit2'])
blob('neck', (0, 0.28, 0.98), (0.06, 0.06, 0.06), M['suit2'])
blob('helmet', (0, 0.26, 1.10), (0.135, 0.15, 0.15), M['helmet'], 28)
blob('visor', (0, 0.155, 1.115), (0.10, 0.05, 0.05), M['visor'])
blob('helmet-stripe', (0, 0.26, 1.18), (0.03, 0.15, 0.08), M['accent'])
limbs = Tubes()
for s in (1, -1):
    limbs.path([(0.22*s, 0.24, 0.84), (0.24*s, 0.02, 0.66), (0.12*s, -0.20, 0.78)], 0.045)   # arms
    limbs.path([(0.11*s, 0.10, 0.34), (0.13*s, -0.30, 0.46), (0.12*s, -0.72, 0.28)], 0.06)    # legs
mesh_from_bm('limbs', limbs.bm, M['suit'], drv)
for s in (1, -1): blob('glove', (0.12*s, -0.21, 0.78), (0.05, 0.05, 0.05), M['glove']); blob('boot', (0.12*s, -0.78, 0.26), (0.06, 0.11, 0.06), M['glove'])

# apply rotation/scale on meshes so wheel nodes carry only translation
bpy.context.view_layer.update()
for o in col.objects:
    if o.type == 'MESH' and o.parent and o.parent.name == 'steering-wheel': continue
    o.select_set(o.type == 'MESH' and any(abs(v) > 1e-6 for v in o.rotation_euler))
bpy.context.view_layer.objects.active = None
sel = [o for o in col.objects if o.select_get()]
if sel:
    bpy.context.view_layer.objects.active = sel[0]; bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)

tris = sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in col.objects if o.type == 'MESH')
print('TRIS', tris)
for o in bpy.data.objects: o.select_set(o.name in col.objects)
bpy.ops.export_scene.gltf(filepath=OUT + '.glb', export_format='GLB', use_selection=True, export_apply=True, export_yup=True)

# preview render
bpy.ops.mesh.primitive_plane_add(size=30); g = bpy.context.object; g.data.materials.append(mat('Ground', (0.35, 0.28, 0.2), 0, 0.95))
sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); scene.collection.objects.link(sun)
sun.data.energy = 4; sun.rotation_euler = (math.radians(50), math.radians(10), math.radians(-35)); sun.data.angle = math.radians(4)
w = bpy.data.worlds.new('w'); scene.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (0.55, 0.65, 0.8, 1); w.node_tree.nodes['Background'].inputs[1].default_value = 0.9
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); scene.collection.objects.link(cam); scene.camera = cam
cam.data.lens = 50
cam.location = (3.6, -4.1, 2.0); d = Vector((0, -0.05, 0.6)) - cam.location; cam.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
scene.render.engine = 'CYCLES'; scene.cycles.device = 'CPU'; scene.cycles.samples = 48; scene.cycles.use_denoising = True
scene.render.resolution_x, scene.render.resolution_y = 1200, 760; scene.render.filepath = OUT + '-preview.png'
scene.view_settings.view_transform = 'AgX'
bpy.ops.render.render(write_still=True)
print('DONE')
