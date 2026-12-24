# Turns the 3D Builds kart design into the light model that the game loads.
#   blender -b -P blender/convert_kart.py -- STL_DIR OUT_DIR [--render]
# STL_DIR has one STL for each body of the design, exported from 3D Builds in mm, each in its own part axes.
# Design axes: X = left(+)/right, -Y = forward, Z = up. The glTF export turns that into +Z forward, Y up.
import bpy, math, os, sys, json, base64, struct
from mathutils import Vector, Matrix

args = sys.argv[sys.argv.index('--') + 1:]
SRC, OUT = args[0], args[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

def srgb(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return [v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in c]
def mat(name, hexcol, metal, rough):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = (*srgb(hexcol), 1)
    b.inputs['Metallic'].default_value = metal; b.inputs['Roughness'].default_value = rough
    return m
M = dict(frame=mat('Frame', '#f26a1b', 0.2, 0.4), cage=mat('Cage', '#2f3b45', 0.4, 0.45), body=mat('Body', '#0e6e78', 0.1, 0.35),
         cream=mat('Cream', '#f4efe2', 0.0, 0.4), rubber=mat('Rubber', '#191a1b', 0.0, 0.92), rim=mat('Rim', '#d5d9db', 0.7, 0.35),
         steel=mat('Steel', '#8b9398', 0.6, 0.45), bare=mat('BareSteel', '#c9ced1', 0.6, 0.4), alu=mat('Aluminium', '#9aa3a8', 0.5, 0.55),
         engine=mat('Engine', '#7d858a', 0.5, 0.5), dark=mat('Dark', '#23272b', 0.0, 0.65), exhaust=mat('Exhaust', '#b9b4aa', 0.7, 0.4),
         spring=mat('Spring', '#ffd400', 0.1, 0.4), suit=mat('Suit', '#c8281e', 0.0, 0.7), visor=mat('Visor', '#20262c', 0.5, 0.12),
         number=mat('Number', '#f26a1b', 0.0, 0.85), light=mat('RainLight', '#e0202a', 0.0, 0.3))

root = bpy.data.objects.new('cross-kart', None); scene.collection.objects.link(root)
driver = bpy.data.objects.new('driver', None); scene.collection.objects.link(driver); driver.parent = root

def add(name, me, material, parent):
    me.materials.clear(); me.materials.append(M[material])
    o = bpy.data.objects.new(name, me); scene.collection.objects.link(o); o.parent = parent
    return o

def smooth(o, angle):
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
    bpy.ops.object.shade_smooth_by_angle(angle=math.radians(angle))
    for m in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=m.name)

def load(stl, name, material, parent=root, tris=None, planar=6, angle=40, place=None):
    """Import one body, drop flat detail, then collapse it to at most `tris` triangles."""
    bpy.ops.object.select_all(action='DESELECT')
    bpy.ops.wm.stl_import(filepath=os.path.join(SRC, stl + '.stl'))
    o = bpy.context.object; me = o.data
    me.transform(place or Matrix()); me.transform(Matrix.Scale(0.001, 4))
    o.matrix_world = Matrix()
    w = o.modifiers.new('weld', 'WELD'); w.merge_threshold = 0.00005
    bpy.ops.object.modifier_apply(modifier='weld')
    if planar:
        d = o.modifiers.new('planar', 'DECIMATE'); d.decimate_type = 'DISSOLVE'; d.angle_limit = math.radians(planar)
        bpy.ops.object.modifier_apply(modifier='planar')
    t = o.modifiers.new('tri', 'TRIANGULATE'); bpy.ops.object.modifier_apply(modifier='tri')
    n = len(o.data.polygons)
    if tris and n > tris:
        d = o.modifiers.new('collapse', 'DECIMATE'); d.ratio = tris / n
        bpy.ops.object.modifier_apply(modifier='collapse')
    me = o.data; bpy.data.objects.remove(o); o = add(name, me, material, parent); smooth(o, angle)
    return o

def mirrored(o, name, parent=root):
    me = o.data.copy(); me.transform(Matrix.Scale(-1, 4, (1, 0, 0))); me.flip_normals()
    c = bpy.data.objects.new(name, me); scene.collection.objects.link(c); c.parent = parent
    return c

# ---- fixed parts: file, material, most triangles
for stl, m, n, planar in [('chassis', 'frame', 2000, 0), ('cage', 'cage', 1500, 0), ('roof', 'body', None, 1), ('skid', 'alu', None, 1), ('nose', 'body', 460, 0),
                  ('plates', 'cream', 150, 4), ('numbers', 'number', None, 1), ('seat', 'dark', 320, 6), ('steering', 'steel', 260, 6), ('dash', 'dark', 60, 8),
                  ('engine', 'engine', 680, 6), ('airbox', 'cream', 160, 0), ('exhaust', 'exhaust', 500, 0), ('axle', 'steel', 320, 8), ('chain_guard', 'dark', 70, 12),
                  ('rain_light', 'light', 50, 10)]:
    load(stl, stl.replace('_', '-'), m, tris=n, planar=planar)
# the steering wheel's own axes: Z points along the column towards the driver
load('wheel', 'steering-wheel', 'dark', tris=480, planar=0, place=Matrix(((1, 0, 0, 0), (0, 0.624, 0.782, -215), (0, -0.782, 0.624, 700), (0, 0, 0, 1))))
for stl, m, n, planar in [('pod_left', 'body', 240, 0), ('radiator_left', 'engine', 90, 6), ('wishbones_left', 'bare', 170, 0), ('mudguard_left', 'body', 110, 0), ('upright_left', 'steel', 200, 8)]:
    base = stl[:-5]; mirrored(load(stl, base + '-left', m, tris=n, planar=planar), base + '-right')

# ---- driver: names that start with helmet, visor or neck are hidden in the cockpit and VR views
for stl, name, m, n in [('driver_suit', 'suit', 'suit', 1250), ('driver_gear', 'gloves-boots', 'dark', 520), ('driver_belts', 'belts', 'spring', 320),
                        ('helmet', 'helmet', 'cream', 640), ('helmet_peak', 'helmet-peak', 'frame', 130), ('helmet_visor', 'helmet-visor', 'visor', 160), ('neck', 'neck', 'dark', 100)]:
    load(stl, name, m, driver, tris=n, planar=0, angle=60)

# ---- dampers from the design, with a light coil in place of the CAD spring
def damper(end, a, b):
    a, b = Vector(a), Vector(b); L = (b - a).length
    P = Matrix.Translation(a) @ (b - a).to_track_quat('Z', 'Y').to_matrix().to_4x4()
    o = load(end + '_left_damper', end + '-damper-left', 'bare', tris=130, planar=8, place=P); mirrored(o, end + '-damper-right')
    z0, z1, turns, seg, side = 43, L * 0.86 - 5, 5.5, 8, 3
    vs, fs, n = [], [], int(turns * seg)
    for i in range(n + 1):
        t = 2 * math.pi * i / seg; c = Vector((math.cos(t), math.sin(t), 0)); p = c * 28 + Vector((0, 0, z0 + (z1 - z0) * i / n))
        for k in range(side):
            u = 2 * math.pi * k / side; vs.append(P @ (p + (c * math.cos(u) + Vector((0, 0, 1)) * math.sin(u)) * 5.5) * 0.001)
        if i:
            for k in range(side):
                q = (k + 1) % side; A, B = (i - 1) * side, i * side; fs += [(A + k, B + k, B + q), (A + k, B + q, A + q)]
    me = bpy.data.meshes.new('coil'); me.from_pydata(vs, [], fs); me.update()
    s = add(end + '-spring-left', me, 'spring', root); smooth(s, 180); mirrored(s, end + '-spring-right')
damper('front', (470, -912, 192), (292, -915, 474)); damper('rear', (490, 846, 350), (385, 775, 618))

# ---- wheels: origin at the wheel's centre, because the game spins and steers these nodes
for end, tag, x, y, z in [('front', 'fl', 0.70, -0.92, 0.28), ('back', 'rl', 0.72, 0.85, 0.30)]:
    tyre = load('tyre_' + tag, f'wheel-{end}-left', 'rubber', tris=820, planar=10, angle=30); tyre.location = (x, y, z)
    rim = load('rim_' + tag, f'wheel-{end}-left-rim', 'rim', tyre, tris=330, planar=8, angle=30)
    ring = load('beadlock_' + tag, f'wheel-{end}-left-ring', 'frame', tyre, tris=190, planar=8, angle=30)
    other = mirrored(tyre, f'wheel-{end}-right'); other.location = (-x, y, z)
    mirrored(rim, f'wheel-{end}-right-rim', other); mirrored(ring, f'wheel-{end}-right-ring', other)

total = 0
for o in bpy.data.objects:
    if o.type == 'MESH': n = len(o.data.loop_triangles) or sum(len(p.vertices) - 2 for p in o.data.polygons); total += n; print('TRIS', o.name, n)
print('TOTAL', total)
glb = os.path.join(OUT, 'crosskart.glb')
bpy.ops.export_scene.gltf(filepath=glb, export_format='GLB', export_yup=True, export_texcoords=False, export_apply=True)

# The game loads the same model as one JSON file with its data inside
raw = open(glb, 'rb').read(); jl = struct.unpack('<I', raw[12:16])[0]; doc = json.loads(raw[20:20 + jl]); bin_ = raw[28 + jl:]
data = bytearray(bin_[:doc['buffers'][0]['byteLength']])
for mesh in doc['meshes']:  # round to about 0.1 mm and 1/256 so the file compresses well for phones
    for prim in mesh['primitives']:
        for key, step in (('POSITION', 8192), ('NORMAL', 256)):
            acc = doc['accessors'][prim['attributes'][key]]; view = doc['bufferViews'][acc['bufferView']]
            off, n = view.get('byteOffset', 0) + acc.get('byteOffset', 0), acc['count'] * 3
            struct.pack_into(f'<{n}f', data, off, *(round(v * step) / step for v in struct.unpack_from(f'<{n}f', data, off)))
            if 'min' in acc: acc['min'], acc['max'] = ([round(v * step) / step for v in acc[k]] for k in ('min', 'max'))
doc['buffers'][0]['uri'] = 'data:application/octet-stream;base64,' + base64.b64encode(data).decode()
json.dump(doc, open(os.path.join(OUT, 'crosskart.gltf.json'), 'w'), separators=(',', ':'))

if '--render' in args:
    bpy.ops.mesh.primitive_plane_add(size=40); bpy.context.object.data.materials.append(mat('Ground', '#9a8468', 0, 0.95))
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); scene.collection.objects.link(sun)
    sun.data.energy = 4; sun.data.angle = 0.05; sun.rotation_euler = (math.radians(50), math.radians(10), math.radians(-35))
    w = bpy.data.worlds.new('w'); scene.world = w; w.use_nodes = True
    bg = next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND'); bg.inputs[0].default_value = (0.55, 0.65, 0.8, 1); bg.inputs[1].default_value = 0.9
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); scene.collection.objects.link(cam); scene.camera = cam; cam.data.lens = 50
    scene.render.engine = 'CYCLES'; scene.cycles.samples = 16; scene.cycles.use_denoising = True
    scene.render.resolution_x, scene.render.resolution_y = 1200, 760
    for tag, at in [('', (3.5, -3.9, 1.9))]:
        cam.location = at; cam.rotation_euler = (Vector((0, 0, 0.62)) - cam.location).to_track_quat('-Z', 'Y').to_euler()
        scene.render.filepath = os.path.join(OUT, f'crosskart-preview{tag}.png'); bpy.ops.render.render(write_still=True)
