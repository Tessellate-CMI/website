"""Build the exhibit models in Blender and export them as .glb.

Run headless (Blender 5.3, installed as a Flatpak here):

    flatpak run --command=blender org.blender.Blender --background --factory-startup \
        --python tools/models/build.py -- src/lib/assets/models [preview-dir]

To build only some scenes: flatpak run --env=SCENES=contests,gaming ...

Units are the scene's (one grid cube is 6), Z is up, and models are exported
Z-up so they drop straight into the world. Each exhibit sits on a 40 x 40
footprint centred on the origin with its base at z = 0; on screen +x runs down
to the right and +y up to the right, so the back of the footprint is -x, +y.
Materials are named after the scene's palette (pink, aqua, white, blush, ink,
text-front, text-outer, pipe, shirt); the scene swaps in its own toon materials
by name. Parts that move are separate objects with names the scene looks for.
"""

import math
import os
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector

OUT = sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else '.'
MATH_FONT = next(p for p in ('/run/host/usr/share/fonts/stix-fonts/STIXTwoMath-Regular.otf', '/usr/share/fonts/stix-fonts/STIXTwoMath-Regular.otf') if os.path.exists(p))

PREVIEW = {
    'pink': (1.0, 0.525, 0.58, 1),
    'aqua': (0.757, 0.937, 0.929, 1),
    'white': (1, 1, 1, 1),
    'blush': (1.0, 0.878, 0.886, 1),
    'ink': (0.1, 0.1, 0.1, 1),
    'text-front': (1, 1, 1, 1),
    'text-outer': (0.85, 0.85, 0.85, 1),
    'pipe': (0.85, 0.97, 0.97, 1),
    'shirt': (0.9, 0.9, 0.9, 1),
}


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def mat(name):
    m = bpy.data.materials.get(name)
    if m is None:
        m = bpy.data.materials.new(name)
        m.diffuse_color = PREVIEW.get(name, (0.8, 0.8, 0.8, 1))
    return m


def active(o):
    for other in bpy.context.view_layer.objects:
        other.select_set(False)
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    return o


def finish(o, name, material, smooth_deg=None):
    o.name = name
    o.data.name = name
    o.data.materials.clear()
    o.data.materials.append(mat(material))
    if smooth_deg is not None:
        smooth(o, smooth_deg)
    return o


def smooth(o, deg):
    """Smooth faces, with hard edges wherever faces meet at more than deg degrees."""
    bm = bmesh.new()
    bm.from_mesh(o.data)
    limit = math.radians(deg)
    for f in bm.faces:
        f.smooth = True
    for e in bm.edges:
        if not e.is_manifold or e.calc_face_angle(0) > limit:
            e.smooth = False
    bm.to_mesh(o.data)
    bm.free()


def apply_all(o):
    active(o)
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    for mod in list(o.modifiers):
        bpy.ops.object.modifier_apply(modifier=mod.name)


def box(name, size, loc, material, bevel=0.0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    o = bpy.context.active_object
    o.scale = size
    if bevel:
        b = o.modifiers.new('bevel', 'BEVEL')
        b.width = bevel
        b.segments = 2
    apply_all(o)
    return finish(o, name, material, 35)


def cylinder(name, r, h, loc, material, axis='z', verts=40, r2=None):
    rot = {'z': (0, 0, 0), 'x': (0, math.pi / 2, 0), 'y': (math.pi / 2, 0, 0)}[axis]
    if r2 is None:
        bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=h, location=loc, rotation=rot)
    else:
        bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r, radius2=r2, depth=h, location=loc, rotation=rot)
    o = bpy.context.active_object
    apply_all(o)
    return finish(o, name, material, 40)


def sphere(name, r, loc, material):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=16, radius=r, location=loc)
    o = bpy.context.active_object
    apply_all(o)
    return finish(o, name, material, 80)


def join(name, objs):
    active(objs[0])
    for o in objs[1:]:
        o.select_set(True)
    bpy.ops.object.join()
    o = bpy.context.active_object
    o.name = name
    o.data.name = name
    return o


def cut(o, cutters):
    """Boolean-subtract each cutter from o, then delete the cutters."""
    for c in cutters:
        mod = o.modifiers.new('cut', 'BOOLEAN')
        mod.operation = 'DIFFERENCE'
        mod.object = c
        mod.solver = 'EXACT'
        active(o)
        bpy.ops.object.modifier_apply(modifier=mod.name)
    for c in cutters:
        bpy.data.objects.remove(c, do_unlink=True)
    return o


def glyph(name, char, height, depth, at, font=MATH_FONT):
    """A character standing upright, read along +x, facing -y (towards the viewer),
    as the title lettering stands: an ink body with a hatched face plate."""
    f = bpy.data.fonts.load(font, check_existing=True)
    made = []
    for part, extrude, material in (('body', depth / 2, 'text-outer'), ('face', 0.35, 'text-front')):
        cu = bpy.data.curves.new(f'{name}-{part}', 'FONT')
        cu.body = char
        cu.font = f
        cu.size = 1
        cu.extrude = extrude
        cu.resolution_u = 10
        ob = bpy.data.objects.new(f'{name}-{part}', cu)
        bpy.context.scene.collection.objects.link(ob)
        active(ob)
        bpy.ops.object.convert(target='MESH')
        ob = bpy.context.active_object
        made.append((ob, part, material))
    # Scale both to the wanted height using the body's bounds.
    body = made[0][0]
    zs = [v.co.y for v in body.data.vertices]
    xs = [v.co.x for v in body.data.vertices]
    k = height / (max(zs) - min(zs))
    cx = (max(xs) + min(xs)) / 2
    y0 = min(zs)
    out = []
    for ob, part, material in made:
        # Glyph space: x along, y up, z out of the face. World: x along, z up, -y out.
        # Scale the outline only: the extrusion (z) is already in scene units.
        m = Matrix.Diagonal((k, k, 1, 1)) @ Matrix.Translation((-cx, -y0, 0))
        ob.data.transform(m)
        ob.data.transform(Matrix.Rotation(math.pi / 2, 4, 'X'))
        if part == 'face':
            # The face plate stands proud of the body, nudged down and to the left.
            ob.data.transform(Matrix.Translation((-0.025 * height, -(depth / 2 + 0.1), -0.02 * height)))
        ob.location = at
        apply_all(ob)
        out.append(finish(ob, f'{name}-{part}', material, 30))
    return out


def tube(name, pts, r, material):
    cu = bpy.data.curves.new(name, 'CURVE')
    cu.dimensions = '3D'
    cu.bevel_depth = r
    cu.bevel_resolution = 4
    cu.use_fill_caps = True
    sp = cu.splines.new('POLY')
    sp.points.add(len(pts) - 1)
    for p, c in zip(sp.points, pts):
        p.co = (*c, 1)
    ob = bpy.data.objects.new(name, cu)
    bpy.context.scene.collection.objects.link(ob)
    active(ob)
    bpy.ops.object.convert(target='MESH')
    ob = bpy.context.active_object
    return finish(ob, name, material, 60)


def lathe(name, profile, material, steps=40):
    """Spin a profile [(r, z), ...] round the z axis."""
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    vs = [bm.verts.new((r, 0, z)) for r, z in profile]
    es = [bm.edges.new((vs[i], vs[i + 1])) for i in range(len(vs) - 1)]
    bmesh.ops.spin(bm, geom=vs + es, cent=(0, 0, 0), axis=(0, 0, 1), angle=math.tau, steps=steps, use_duplicate=False)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
    # Spun the way the profile runs, the faces can point inwards; the scene's
    # outline (an inverted hull) would then cover the whole thing in ink.
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    return finish(ob, name, material, 40)


PREVIEW_DIR = sys.argv[sys.argv.index('--') + 2] if '--' in sys.argv and len(sys.argv) > sys.argv.index('--') + 2 else None


def preview(name):
    """Render the scene as built, from the site's isometric angle, flat-shaded."""
    cam = bpy.data.cameras.new('preview')
    cam.type = 'ORTHO'
    cam.ortho_scale = 56
    ob = bpy.data.objects.new('preview', cam)
    bpy.context.scene.collection.objects.link(ob)
    # The site's camera (iso.ts): turned 45 degrees and tilted 0.8552 rad from
    # straight down, so the ground is seen from 41 degrees above it.
    tilt = 0.8552113771438599
    ob.location = (100 * math.sin(tilt) / math.sqrt(2), -100 * math.sin(tilt) / math.sqrt(2), 100 * math.cos(tilt))
    ob.rotation_euler = (tilt, 0, math.radians(45))
    sc = bpy.context.scene
    sc.camera = ob
    sc.render.engine = 'BLENDER_WORKBENCH'
    sc.display.shading.light = 'STUDIO'
    sc.display.shading.color_type = 'MATERIAL'
    sc.display.shading.show_object_outline = True
    sc.render.resolution_x = 800
    sc.render.resolution_y = 800
    sc.world = bpy.data.worlds.new('w')
    sc.world.color = (0.757, 0.937, 0.929)
    sc.render.filepath = os.path.join(PREVIEW_DIR, f'{name}.png')
    bpy.ops.render.render(write_still=True)
    bpy.data.objects.remove(ob, do_unlink=True)


def export(name):
    if PREVIEW_DIR:
        preview(name)
    path = os.path.join(OUT, f'{name}.glb')
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format='GLB',
        export_yup=False,
        export_apply=True,
        export_materials='EXPORT',
        # The site's materials draw no textures and read no UVs: left out,
        # the models are a fifth smaller.
        export_texcoords=False,
        export_animations=False,
        export_cameras=False,
        export_lights=False,
    )
    print('EXPORTED', path)


# --------------------------------------------------------------------- parts
def riemann(at, width=14, bars=8):
    """The Integration Bee: a curve over an axis, with bars under it that the
    scene raises one after another (bar-0 .. bar-n), filling the area."""
    x0, y, z0 = at
    f = lambda x: 3.2 + 3.0 * math.sin(x * 0.42 + 0.6) + 0.12 * x
    box('axis', (width + 2, 2.0, 0.6), (x0 + width / 2, y, z0 + 0.3), 'white')
    w = width / bars
    for n in range(bars):
        xm = n * w + w / 2
        h = f(xm)
        box(f'bar-{n}', (w * 0.9, 1.6, h), (x0 + xm, y, z0 + 0.6 + h / 2), 'pink' if n % 2 else 'aqua', 0.08)
    pts = [(x0 + i * width / 60, y - 1.0, z0 + 0.6 + f(i * width / 60) + 0.25) for i in range(61)]
    tube('curve', pts, 0.26, 'ink')


def rolling_pi(at, r=2.6, scale=1.0):
    """STEMS: a wheel that rolls one turn along its track, unrolling a strip
    exactly pi diameters long."""
    x0, y, z0 = at
    run = math.pi * 2 * r
    box('track', (run + 4, 3.2, 0.8), (x0 + run / 2, y, z0 + 0.4), 'white')
    box('strip', (run, 1.6, 0.25), (x0 + run / 2, y - 0.2, z0 + 0.92), 'pink')
    # The strip is scaled along x from its start by the scene: put its origin there.
    strip = bpy.data.objects['strip']
    strip.data.transform(Matrix.Translation((run / 2, 0, 0)))
    strip.location.x -= run / 2
    rim = cylinder('wheel', r, 1.4, (x0, y, z0 + 0.8 + r), 'aqua', axis='y', verts=48)
    hub = cylinder('wheel-hub', r * 0.22, 1.7, (x0, y, z0 + 0.8 + r), 'white', axis='y', verts=24)
    spoke = box('wheel-spoke', (0.5, 1.6, r * 0.95), (x0, y - 0.05, z0 + 0.8 + r + r * 0.47), 'pink')
    join('wheel', [rim, hub, spoke])


def rubik(at, size=11.0):
    """The Cube Open: 27 cubies, coloured on their outer faces, named
    cubie-a-b-c (0..2 along x, y, z), so the scene can turn layers."""
    x0, y0, z0 = at
    s = size / 3
    # The palette's three colours, one on each face the viewer sees, the
    # opposite faces in another order, so turns mix them.
    colours = {(1, 0, 0): 'pink', (0, -1, 0): 'aqua', (0, 0, 1): 'white', (-1, 0, 0): 'aqua', (0, 1, 0): 'white', (0, 0, -1): 'pink'}
    for a in range(3):
        for b in range(3):
            for c in range(3):
                centre = (x0 + (a - 1) * s, y0 + (b - 1) * s, z0 + s / 2 + c * s)
                o = box(f'cubie-{a}-{b}-{c}', (s * 0.97, s * 0.97, s * 0.97), centre, 'ink', 0.08)
                o.data.materials.clear()
                names = ['ink'] + sorted(set(colours.values()))
                for nm in names:
                    o.data.materials.append(mat(nm))
                for p in o.data.polygons:
                    n = p.normal
                    key = (round(n.x), round(n.y), round(n.z))
                    if key in colours and abs(n.length - 1) < 1e-3:
                        out = (a == 2 and key[0] == 1) or (a == 0 and key[0] == -1) or (b == 2 and key[1] == 1) or (b == 0 and key[1] == -1) or (c == 2 and key[2] == 1) or (c == 0 and key[2] == -1)
                        p.material_index = names.index(colours[key]) if out else 0
                    else:
                        p.material_index = 0
                # Rotate about the cube's centre later: keep each cubie's origin there.
                o.data.transform(Matrix.Translation(Vector(centre) - Vector((x0, y0, z0 + size / 2))))
                o.location = (x0, y0, z0 + size / 2)


def rook_and_board(at, square=3.4):
    """Chess: a four-by-four board and a rook that the scene slides along
    ranks and files."""
    x0, y0, z0 = at
    for a in range(4):
        for b in range(4):
            box(f'square-{a}-{b}', (square, square, 0.8), (x0 + (a - 1.5) * square, y0 + (b - 1.5) * square, z0 + 0.4), 'white' if (a + b) % 2 else 'pink')
    prof = [(0, 0), (1.9, 0), (1.9, 0.7), (1.55, 1.0), (1.25, 1.3), (1.0, 4.2), (1.3, 4.5), (1.55, 4.8), (1.55, 6.2), (0, 6.2)]
    rook = lathe('rook', prof, 'white')
    cutters = []
    for k in range(4):
        ang = k * math.pi / 2 + math.pi / 4
        bpy.ops.mesh.primitive_cube_add(size=1, location=(math.cos(ang) * 1.4, math.sin(ang) * 1.4, 6.1))
        c = bpy.context.active_object
        c.scale = (0.9, 0.9, 1.4)
        c.rotation_euler = (0, 0, ang)
        apply_all(c)
        cutters.append(c)
    cut(rook, cutters)
    smooth(rook, 40)
    rook.location = (x0 - 1.5 * square, y0 - 1.5 * square, z0 + 0.8)


def die(at, size=5.0):
    """Board games: a die with pips, which the scene tumbles."""
    x0, y0, z0 = at
    body = box('die', (size, size, size), (0, 0, 0), 'white', 0.55)
    pips = []
    h = size / 2
    q = size * 0.27
    faces = {
        (0, 0, 1): [(0, 0)],
        (0, 0, -1): [(-q, -q), (-q, 0), (-q, q), (q, -q), (q, 0), (q, q)],
        (1, 0, 0): [(-q, -q), (q, q)],
        (-1, 0, 0): [(-q, -q), (0, 0), (q, q)],
        (0, -1, 0): [(-q, -q), (-q, q), (q, -q), (q, q)],
        (0, 1, 0): [(-q, -q), (-q, q), (q, -q), (q, q), (0, 0)],
    }
    for n, spots in faces.items():
        for u, v in spots:
            if n[2]:
                p = (u, v, n[2] * h)
            elif n[0]:
                p = (n[0] * h, u, v)
            else:
                p = (u, n[1] * h, v)
            bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=8, radius=size * 0.09, location=p)
            pips.append(bpy.context.active_object)
    cut(body, pips)
    body.data.materials.append(mat('ink'))
    # The dimples left by the pips are inked.
    for p in body.data.polygons:
        if max(abs(p.center.x), abs(p.center.y), abs(p.center.z)) < h - 0.12 and p.area < 0.2:
            p.material_index = 1
    body.location = (x0, y0, z0 + h)


def speakers(at, k=1.0):
    """The DJ night: two cabinets, their cones (cone-0 .. cone-3) pulse."""
    x0, y0, z0 = at
    for n, dx in enumerate((-3.6 * k, 3.6 * k)):
        h = 9.0 * k
        box(f'cabinet-{n}', (6.4 * k, 5.2 * k, h), (x0 + dx, y0, z0 + h / 2), 'pink', 0.25)
        for m, (cz, r) in enumerate(((z0 + h * 0.34, 2.1 * k), (z0 + h * 0.76, 1.2 * k))):
            cylinder(f'ring-{n}-{m}', r * 1.15, 0.5, (x0 + dx, y0 - 2.65 * k, cz), 'white', axis='y')
            cylinder(f'cone-{n * 2 + m}', r, 1.2, (x0 + dx, y0 - 2.6 * k, cz), 'aqua', axis='y', r2=r * 0.35)


def reel(at, r=5.5):
    """Short films: a reel that the scene spins, on a stand, with film trailing."""
    x0, y0, z0 = at
    disc = cylinder('reel', r, 1.2, (x0, y0, z0 + r + 1.6), 'white', axis='y', verts=56)
    holes = []
    for k in range(5):
        ang = k * math.tau / 5
        bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=r * 0.27, depth=3, location=(x0 + math.cos(ang) * r * 0.55, y0, z0 + r + 1.6 + math.sin(ang) * r * 0.55), rotation=(math.pi / 2, 0, 0))
        holes.append(bpy.context.active_object)
    cut(disc, holes)
    smooth(disc, 40)
    cylinder('reel-hub', r * 0.16, 1.8, (x0, y0, z0 + r + 1.6), 'pink', axis='y')
    box('reel-stand', (1.0, 1.6, r + 1.6), (x0, y0 + 1.2, z0 + (r + 1.6) / 2), 'pink')
    box('film', (r * 1.8, 0.3, 1.4), (x0 + r * 1.1, y0 - 0.2, z0 + 0.7), 'text-outer')


def goal_and_ball(at, k=1.0):
    """Sport: a goal, and a ball the scene bounces into it."""
    x0, y0, z0 = at
    w, h, d = 6 * k, 6 * k, 4 * k
    pts = [(x0 - w, y0 + 3, z0), (x0 - w, y0 + 3, z0 + h), (x0 + w, y0 + 3, z0 + h), (x0 + w, y0 + 3, z0)]
    tube('goal', pts, 0.45 * k, 'white')
    tube('goal-back', [(x0 - w, y0 + 3, z0 + h), (x0 - w, y0 + 3 + d, z0), (x0 + w, y0 + 3 + d, z0), (x0 + w, y0 + 3, z0 + h)], 0.25 * k, 'white')
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=1.8 * k, location=(0, 0, 0))
    ball = bpy.context.active_object
    ball = finish(ball, 'ball', 'white', 25)
    ball.data.materials.append(mat('pink'))
    for i, p in enumerate(ball.data.polygons):
        if i % 5 == 0:
            p.material_index = 1
    ball.location = (x0 - 2, y0 - 8, z0 + 1.8 * k)


def bulb(at, k=1.0):
    """Think: a light bulb."""
    x0, y0, z0 = at
    cylinder('bulb-base', 1.3 * k, 2.4 * k, (x0, y0, z0 + 1.2 * k), 'pipe')
    sphere('bulb', 2.6 * k, (x0, y0, z0 + 4.8 * k), 'white')


def tee():
    """A T-shirt on a hanger, front facing -y. The scene tints the shirt and
    lays the print over its front."""
    half = [
        (0.0, 10.15), (0.8, 10.35), (1.45, 10.8), (1.7, 11.25), (3.7, 11.0), (6.1, 9.5), (5.2, 7.4),
        (3.75, 8.05), (3.85, 0.0),
    ]
    # Full loop: right side down, across the hem, left side up.
    right = half
    left = [(-x, z) for x, z in reversed(half)]
    loop = right + left[:-1]
    me = bpy.data.meshes.new('tee')
    bm = bmesh.new()
    vs = [bm.verts.new((x, 0, z)) for x, z in loop]
    face = bm.faces.new(vs)
    ext = bmesh.ops.extrude_face_region(bm, geom=[face])
    moved = [e for e in ext['geom'] if isinstance(e, bmesh.types.BMVert)]
    bmesh.ops.translate(bm, vec=(0, 0.9, 0), verts=moved)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new('tee', me)
    bpy.context.scene.collection.objects.link(ob)
    bev = ob.modifiers.new('bevel', 'BEVEL')
    bev.width = 0.25
    bev.segments = 3
    bev.limit_method = 'ANGLE'
    apply_all(ob)
    finish(ob, 'tee', 'shirt', 35)
    # Collar rib.
    collar = [(x, -0.08, z + 0.05) for x, z in [(-1.7, 11.25), (-1.45, 10.8), (-0.8, 10.35), (0.0, 10.15), (0.8, 10.35), (1.45, 10.8), (1.7, 11.25)]]
    tube('tee-collar', collar, 0.22, 'shirt')
    # Hanger: a wire triangle along the shoulders, and a swivel hook turned
    # to ride on a rail that runs along the shirt (x), front to back over it.
    tube('hanger', [(-3.4, 0.45, 10.9), (0, 0.45, 12.6), (3.4, 0.45, 10.9), (-3.4, 0.45, 10.9)], 0.22, 'pipe')
    hook_c = (0.45, 14.5)
    arc = [(0, hook_c[0] - 0.9 * math.sin(a), hook_c[1] + 0.9 * math.cos(a)) for a in [math.pi - i * math.pi / 8 for i in range(13)]]
    tube('hook', [(0, 0.45, 12.6)] + arc, 0.18, 'pipe')
    # Where the print goes: the middle of the hem, on the front.
    mark = bpy.data.objects.new('print', None)
    mark.location = (0, -0.04, 0)
    bpy.context.scene.collection.objects.link(mark)


def rack(height=22.0, half=12.0, post=7.0, back=3.2):
    """A garment rail: the rail ('rack') on two posts that stand behind it and
    reach it on brackets from below at the back, so a hanger's hook can run
    the rail's whole length past them. Returns the rail's height."""
    tube('rack', [(-half, 0, height), (half, 0, height)], 0.5, 'pipe')
    for n, x in enumerate((-half, half)):
        sphere(f'rack-cap-{n}', 0.75, (x, 0, height), 'pipe')
    for n, x in enumerate((-post, post)):
        tube(f'rack-post-{n}', [(x, back, 0), (x, back, height - back), (x, 0, height)], 0.5, 'pipe')
        tube(f'rack-foot-{n}', [(x, back - 3.4, 0.5), (x, back + 3.4, 0.5)], 0.5, 'pipe')
    return height


def mesh(name, verts, faces, material, thick=0.0, smooth_deg=30):
    """A mesh from vertices and faces, made solid by `thick` if it is flat."""
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    me.update()
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    if thick:
        s = ob.modifiers.new('solidify', 'SOLIDIFY')
        s.thickness = thick
        s.offset = 0
        apply_all(ob)
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(ob.data)
    bm.free()
    return finish(ob, name, material, smooth_deg)


def outline(name, pts, depth, material, bevel=0.2):
    """A flat outline [(x, z), ...] standing in the x-z plane, `depth` thick
    along y and centred on y = 0, as the meeple is cut."""
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    vs = [bm.verts.new((x, -depth / 2, z)) for x, z in pts]
    face = bm.faces.new(vs)
    ext = bmesh.ops.extrude_face_region(bm, geom=[face])
    moved = [e for e in ext['geom'] if isinstance(e, bmesh.types.BMVert)]
    bmesh.ops.translate(bm, vec=(0, depth, 0), verts=moved)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    if bevel:
        b = ob.modifiers.new('bevel', 'BEVEL')
        b.width = bevel
        b.segments = 2
        b.limit_method = 'ANGLE'
        apply_all(ob)
    return finish(ob, name, material, 35)


def recolour(o, materials, pick):
    """Give o several materials and choose one per face: pick(face) -> index."""
    o.data.materials.clear()
    for m in materials:
        o.data.materials.append(mat(m))
    for p in o.data.polygons:
        p.material_index = pick(p)
    return o


def ring(name, centre, r, material, axis='z', tube_r=0.12, steps=48):
    """A circle of tube: round the z axis (level) or the x or y axis (upright)."""
    cx, cy, cz = centre
    pts = []
    for i in range(steps + 1):
        a = i * math.tau / steps
        c, s = math.cos(a) * r, math.sin(a) * r
        pts.append({'z': (cx + c, cy + s, cz), 'x': (cx, cy + c, cz + s), 'y': (cx + c, cy, cz + s)}[axis])
    return tube(name, pts, tube_r, material)


# ------------------------------------------------- the events, by category
# Contests: the Fermithon, the Quiz, Antithesis and the Art Jam.
def bean_jar(at, k=1.0):
    """The Fermithon: a jar heaped with beans (how many?). One bean ('bean')
    hops out to be counted."""
    x0, y0, z0 = at
    prof = [(0, 0), (3.8 * k, 0), (4.1 * k, 0.5 * k), (4.1 * k, 7.0 * k), (3.7 * k, 7.7 * k),
            (3.3 * k, 7.7 * k), (3.3 * k, 6.9 * k), (0, 6.9 * k)]
    j = lathe('jar', prof, 'white', steps=48)
    j.location = (x0, y0, z0)
    band = cylinder('jar-label', 4.18 * k, 2.2 * k, (x0, y0, z0 + 3.4 * k), 'pink', verts=48)
    join('jar', [j, band])
    beans = []
    heap = [(2.1, a * math.tau / 7, 7.3) for a in range(7)] + [(0.9, a * math.tau / 3 + 0.5, 7.9) for a in range(3)] + [(0, 0, 8.5)]
    for n, (r, a, z) in enumerate(heap):
        b = sphere(f'heap-{n}', 0.75 * k, (x0 + math.cos(a) * r * k, y0 + math.sin(a) * r * k, z0 + z * k), ('pink', 'aqua', 'white')[n % 3])
        beans.append(b)
    join('heap', beans)
    sphere('bean', 0.78 * k, (x0 + 1.2 * k, y0 - 1.6 * k, z0 + 8.2 * k), 'pink')


def buzzer(at, k=1.0):
    """The Quiz: a buzzer. Its cap ('buzzer-cap') is slammed now and then and
    its collar ('buzzer-ring') flashes."""
    x0, y0, z0 = at
    b = lathe('buzzer-base', [(0, 0), (4.8 * k, 0), (4.8 * k, 1.7 * k), (4.3 * k, 2.3 * k), (0, 2.3 * k)], 'white')
    b.location = (x0, y0, z0)
    cylinder('buzzer-ring', 3.5 * k, 0.6 * k, (x0, y0, z0 + 2.6 * k), 'aqua', verts=48)
    cap = lathe('buzzer-cap', [(0, 0), (3.0 * k, 0), (2.95 * k, 0.8 * k), (2.55 * k, 1.7 * k), (1.6 * k, 2.35 * k), (0, 2.6 * k)], 'pink')
    cap.location = (x0, y0, z0 + 2.9 * k)


def slide_screen(at, k=1.0):
    """Antithesis: a presentation on an easel, a pie chart on its slide that
    turns ('pie')."""
    x0, y0, z0 = at
    w, h, bottom = 12 * k, 8.5 * k, 4.0 * k
    box('screen', (w, 0.5, h), (x0, y0, z0 + bottom + h / 2), 'white', 0.1)
    box('screen-title', (w * 0.7, 0.3, 0.9 * k), (x0 - w * 0.08, y0 - 0.35, z0 + bottom + h - 1.2 * k), 'pink')
    for dx in (-w * 0.4, w * 0.4):
        tube(f'easel-leg-{int(dx > 0)}', [(x0 + dx, y0 + 0.6, z0), (x0 + dx * 0.9, y0 + 0.6, z0 + bottom + h + 0.6 * k)], 0.35 * k, 'white')
    tube('easel-back', [(x0, y0 + 5 * k, z0), (x0, y0 + 0.7, z0 + bottom + h * 0.8)], 0.35 * k, 'white')
    tube('easel-shelf', [(x0 - w / 2, y0 - 0.2, z0 + bottom - 0.2), (x0 + w / 2, y0 - 0.2, z0 + bottom - 0.2)], 0.35 * k, 'pink')
    r = 2.7 * k
    c = (x0 + w * 0.18, y0 - 0.45, z0 + bottom + h * 0.42)
    disc = cylinder('pie', r, 0.4, c, 'aqua', axis='y', verts=48)
    # A third of it pink: a wedge just proud of the disc.
    pts = [(0, 0)] + [(math.cos(a) * r, math.sin(a) * r) for a in [i * (math.tau / 3) / 16 for i in range(17)]]
    verts = [(x, -0.25, z) for x, z in pts] + [(x, 0.25, z) for x, z in pts]
    n = len(pts)
    faces = [list(range(n - 1, -1, -1)), list(range(n, 2 * n))]
    faces += [[i, i + 1, n + i + 1, n + i] for i in range(n - 1)] + [[n - 1, 0, n, 2 * n - 1]]
    wedge = mesh('pie-wedge', verts, faces, 'pink', smooth_deg=40)
    wedge.location = (c[0], c[1] - 0.12, c[2])
    join('pie', [disc, wedge])
    # Bullet lines beside it.
    for m in range(3):
        box(f'screen-line-{m}', (w * 0.28, 0.3, 0.45 * k), (x0 - w * 0.25, y0 - 0.35, z0 + bottom + h * (0.62 - m * 0.18)), 'ink')


def crane(at, k=1.0):
    """The Art Jam: an origami crane ('crane') that bobs, flapping its wings
    ('crane-wing-0', -y, and 'crane-wing-1', +y)."""
    x0, y0, z0 = at
    s = lambda p: (p[0] * k, p[1] * k, p[2] * k)
    body = mesh('crane-body', [s(p) for p in [(2.6, 0, 2.2), (-2.6, 0, 2.2), (0, 0, 4.1), (0, 0, 0.3), (0, -1.5, 2.2), (0, 1.5, 2.2)]],
                [[2, 4, 0], [2, 0, 5], [2, 5, 1], [2, 1, 4], [3, 0, 4], [3, 5, 0], [3, 1, 5], [3, 4, 1]], 'pink', smooth_deg=5)
    neck = mesh('crane-neck', [s(p) for p in [(1.6, 0, 2.7), (2.6, 0, 2.1), (6.8, 0, 7.8)]], [[0, 1, 2]], 'pink', thick=0.45 * k, smooth_deg=5)
    head = mesh('crane-head', [s(p) for p in [(6.8, 0, 7.8), (6.2, 0, 7.1), (8.6, 0, 6.6)]], [[0, 1, 2]], 'pink', thick=0.45 * k, smooth_deg=5)
    tail = mesh('crane-tail', [s(p) for p in [(-1.6, 0, 2.7), (-2.6, 0, 2.1), (-7.2, 0, 7.2)]], [[0, 1, 2]], 'pink', thick=0.45 * k, smooth_deg=5)
    c = join('crane', [body, neck, head, tail])
    c.location = (x0, y0, z0)
    ridge = 3.9 * k
    for n, side in enumerate((-1, 1)):
        w = mesh(f'crane-wing-{n}', [s(p) for p in [(-1.9, 0, 0), (1.9, 0, 0), (-0.4, side * 8.0, 1.8)]], [[0, 1, 2]], 'white', thick=0.3 * k, smooth_deg=5)
        # Hinged on the body's ridge, and carried with the body.
        w.parent = c
        w.location = (0, 0, ridge)


# Gaming: board games, poker, GeoGuessr and video games.
def meeple_on_tiles(at, k=1.0):
    """Board games: a meeple ('meeple') that hops along three tiles
    ('tile-0' .. 'tile-2')."""
    x0, y0, z0 = at
    step = 6.0 * k
    for n in range(3):
        box(f'tile-{n}', (5.4 * k, 5.4 * k, 0.8), (x0 + (n - 1) * step, y0, z0 + 0.4), ('white', 'aqua', 'white')[n], 0.08)
    half = [(0, 2.0), (0.7, 0), (2.9, 0), (2.4, 2.4), (2.0, 3.6), (3.9, 4.5), (3.9, 5.6), (1.6, 6.0), (1.3, 6.4),
            (1.6, 7.0), (1.4, 7.8), (0.8, 8.3), (0, 8.45)]
    left = [(-x, z) for x, z in reversed(half[1:-1])]
    pts = [(x * k * 1.15, z * k * 1.15) for x, z in half + left]
    m = outline('meeple', pts, 2.6 * k, 'pink', bevel=0.35 * k)
    m.location = (x0 - step, y0, z0 + 0.8)


def chips_and_cards(at, k=1.0):
    """Poker: a stack of chips ('chip-0' up) that is dealt onto the table,
    and two cards leaning on it."""
    x0, y0, z0 = at
    h = 0.75 * k
    for n in range(7):
        cylinder(f'chip-{n}', 2.4 * k, h * 0.92, (x0, y0, z0 + h / 2 + n * h), ('pink', 'white', 'aqua')[n % 3], verts=40)
    # Dealt face up on the table in front of the stack, fanned.
    for n, (dx, dy, turn) in enumerate(((-1.6, -5.2, 0.35), (2.6, -4.6, -0.3))):
        card = box(f'card-{n}', (4.0 * k, 5.6 * k, 0.22), (0, 0, 0), 'white', 0.05)
        pip = box(f'card-pip-{n}', (1.3 * k, 1.3 * k, 0.3), (0, 0, 0.05), 'pink')
        pip.rotation_euler = (0, 0, math.pi / 4)
        apply_all(pip)
        c = join(f'card-{n}', [card, pip])
        c.rotation_euler = (0, 0, turn)
        c.location = (x0 + dx * k, y0 + dy * k, z0 + 0.11 + n * 0.25)


def globe_and_pin(at, k=1.0):
    """GeoGuessr: a globe on its stand that turns ('globe'), and a map pin
    ('pin', its point at its origin) dropped on top."""
    x0, y0, z0 = at
    r = 4.4 * k
    cz = z0 + 2.2 * k + r + 0.7 * k
    stand = lathe('globe-stand', [(0, 0), (3.2 * k, 0), (3.2 * k, 0.8 * k), (0.9 * k, 1.3 * k), (0.7 * k, 2.2 * k), (0, 2.2 * k)], 'white')
    stand.location = (x0, y0, z0)
    arc = [(x0 + math.cos(a) * (r + 0.7 * k), y0 + 0.0, cz + math.sin(a) * (r + 0.7 * k)) for a in [math.pi / 2 + i * math.pi / 24 for i in range(25)]]
    tube('globe-arc', [(x0, y0, z0 + 2.0 * k)] + arc[::-1], 0.3 * k, 'pink')
    parts = [sphere('globe', r, (x0, y0, cz), 'aqua')]
    for z in (-0.55, 0, 0.55):
        parts.append(ring(f'lat-{z}', (x0, y0, cz + z * r), r * math.sqrt(1 - z * z) + 0.05, 'white', 'z', 0.13 * k))
    for a in (0, math.pi / 3, 2 * math.pi / 3):
        lon = ring(f'lon-{a:.2f}', (0, 0, 0), r + 0.05, 'white', 'y', 0.13 * k)
        lon.rotation_euler = (0, 0, a)
        apply_all(lon)
        lon.location = (x0, y0, cz)
        parts.append(lon)
    # Joined onto the sphere, so its origin stays at the centre, to turn about.
    join('globe', parts)
    head = sphere('pin', 1.0 * k, (0, 0, 2.6 * k), 'pink')
    point = cylinder('pin-point', 0.5 * k, 2.0 * k, (0, 0, 1.0 * k), 'pink', r2=0.02, verts=24)
    point.rotation_euler = (math.pi, 0, 0)
    apply_all(point)
    pin = join('pin', [head, point])
    pin.location = (x0, y0, cz + r)


def gamepad(at, k=1.0):
    """Video games: a controller lying on the floor; its buttons ('button-0'
    .. 'button-3') are pressed in turn."""
    x0, y0, z0 = at
    h = 1.8 * k
    body = box('pad-body', (8.5 * k, 4.2 * k, h), (x0, y0, z0 + h / 2), 'white', 0.6 * k)
    grips = [cylinder(f'pad-grip-{n}', 2.3 * k, h, (x0 + side * 3.9 * k, y0 - 1.1 * k, z0 + h / 2), 'white', verts=40) for n, side in enumerate((-1, 1))]
    pad = join('controller', [body] + grips)
    top = z0 + h
    arm1 = box('dpad-a', (2.4 * k, 0.75 * k, 0.5), (x0 - 3.2 * k, y0 - 0.3 * k, top + 0.15), 'ink')
    arm2 = box('dpad-b', (0.75 * k, 2.4 * k, 0.5), (x0 - 3.2 * k, y0 - 0.3 * k, top + 0.15), 'ink')
    join('dpad', [arm1, arm2])
    for n, (dx, dy) in enumerate(((0, 0.85), (0.85, 0), (0, -0.85), (-0.85, 0))):
        cylinder(f'button-{n}', 0.5 * k, 0.6, (x0 + 3.2 * k + dx * k, y0 - 0.3 * k + dy * k, top + 0.2), ('pink', 'aqua')[n % 2], verts=24)
    for n, dx in enumerate((-1.1, 1.1)):
        cylinder(f'stick-{n}', 0.75 * k, 0.8, (x0 + dx * k, y0 - 1.3 * k, top + 0.3), 'aqua', verts=24)


# Sports: CMI vs IMSc (tug of war), volleyball, badminton, football.
def tug_rope(at, k=1.0):
    """CMI vs IMSc: a tug-of-war rope ('rope', its ribbon with it) that is
    pulled to and fro over a centre line."""
    x0, y0, z0 = at
    L = 9.5 * k
    hz = 1.4 * k
    pts = [(x0 - L - 2.5 * k, y0, z0 + 0.4 * k), (x0 - L, y0, z0 + hz)] + [(x0 + i * L / 6, y0, z0 + hz) for i in range(-5, 6)] + [(x0 + L, y0, z0 + hz), (x0 + L + 2.5 * k, y0, z0 + 0.4 * k)]
    rope = tube('rope', pts, 0.62 * k, 'white')
    ribbon = box('ribbon', (0.8 * k, 0.35, 2.6 * k), (x0, y0, z0 + hz - 1.0 * k), 'pink')
    join('rope', [rope, ribbon])
    box('centre-line', (0.5 * k, 7 * k, 0.12), (x0, y0, z0 + 0.06), 'pink')


def volleyball_net(at, k=1.0):
    """Volleyball: a net across y, and a ball ('vball') that is played over it."""
    x0, y0, z0 = at
    half = 7 * k
    top, low = 10 * k, 6.2 * k
    for n, dy in enumerate((-half, half)):
        tube(f'net-post-{n}', [(x0, y0 + dy, z0), (x0, y0 + dy, z0 + top + 0.6 * k)], 0.4 * k, 'white')
    tube('net-tape', [(x0, y0 - half, z0 + top), (x0, y0 + half, z0 + top)], 0.3 * k, 'white')
    tube('net-cord', [(x0, y0 - half, z0 + low), (x0, y0 + half, z0 + low)], 0.12 * k, 'white')
    mesh_parts = []
    n = 12
    for i in range(1, n):
        y = y0 - half + i * 2 * half / n
        mesh_parts.append(tube(f'net-v-{i}', [(x0, y, z0 + low), (x0, y, z0 + top)], 0.06 * k, 'white'))
    for z in (low + (top - low) / 3, low + 2 * (top - low) / 3):
        mesh_parts.append(tube(f'net-h-{z:.1f}', [(x0, y0 - half, z0 + z), (x0, y0 + half, z0 + z)], 0.06 * k, 'white'))
    join('net', mesh_parts)
    b = sphere('vball', 1.7 * k, (x0 - 5 * k, y0 - 2 * k, z0 + 1.7 * k), 'white')
    recolour(b, ['white', 'aqua', 'pink'], lambda p: int((p.center.z + 1.7 * k) / (3.4 * k) * 6) % 3)


def shuttle_and_racket(at, k=1.0):
    """Badminton: a racket on the floor and a shuttlecock ('shuttle', cork
    down, origin at the cork) hit up off it."""
    x0, y0, z0 = at
    cx, cy = x0 + 1.5 * k, y0
    loop = [(cx + math.cos(a) * 2.6 * k, cy + math.sin(a) * 3.3 * k, z0 + 0.35) for a in [i * math.tau / 40 for i in range(41)]]
    parts = [tube('racket-head', loop, 0.3 * k, 'pink')]
    parts.append(tube('racket-shaft', [(cx, cy - 3.3 * k, z0 + 0.35), (cx, cy - 9.5 * k, z0 + 0.35)], 0.22 * k, 'white'))
    parts.append(tube('racket-grip', [(cx, cy - 6.8 * k, z0 + 0.45), (cx, cy - 10 * k, z0 + 0.45)], 0.5 * k, 'pink'))
    # The strings: across and along, inside the head's ellipse.
    for i in range(-3, 4):
        x = i * 0.6 * k
        hy = 3.3 * k * math.sqrt(max(0.0, 1 - (x / (2.6 * k)) ** 2))
        parts.append(tube(f'string-a{i}', [(cx + x, cy - hy, z0 + 0.3), (cx + x, cy + hy, z0 + 0.3)], 0.05 * k, 'white'))
    for i in range(-4, 5):
        y = i * 0.7 * k
        hx = 2.6 * k * math.sqrt(max(0.0, 1 - (y / (3.3 * k)) ** 2))
        parts.append(tube(f'string-b{i}', [(cx - hx, cy + y, z0 + 0.3), (cx + hx, cy + y, z0 + 0.3)], 0.05 * k, 'white'))
    join('racket', parts)
    cork = sphere('shuttle', 0.85 * k, (0, 0, 0), 'white')
    skirt = cylinder('shuttle-skirt', 0.55 * k, 2.8 * k, (0, 0, 1.5 * k), 'white', r2=1.8 * k, verts=16)
    band = cylinder('shuttle-band', 0.62 * k, 0.35 * k, (0, 0, 0.55 * k), 'pink', verts=24)
    s = join('shuttle', [cork, skirt, band])
    s.location = (cx, cy, z0 + 0.6 + 0.85 * k)


# Stage: talks, concerts, short films, the DJ night.
def lectern_and_mic(at, k=1.0):
    """Talks: a lectern with a microphone on a gooseneck."""
    x0, y0, z0 = at
    h = 9.5 * k
    box('lectern', (6 * k, 4.2 * k, h), (x0, y0, z0 + h / 2), 'white', 0.2)
    box('lectern-panel', (4.4 * k, 0.3, h * 0.62), (x0, y0 - 2.15 * k, z0 + h * 0.45), 'pink')
    top = box('lectern-top', (7 * k, 5.2 * k, 0.6 * k), (0, 0, 0), 'white', 0.1)
    top.rotation_euler = (-0.32, 0, 0)
    apply_all(top)
    top.location = (x0, y0 - 0.3 * k, z0 + h + 0.5 * k)
    tube('gooseneck', [(x0 + 2.2 * k, y0 + 1.6 * k, z0 + h + 0.8 * k), (x0 + 2.2 * k, y0 + 0.6 * k, z0 + h + 3.4 * k), (x0 + 1.6 * k, y0 - 1.0 * k, z0 + h + 4.4 * k)], 0.18 * k, 'ink')
    sphere('mic', 0.65 * k, (x0 + 1.5 * k, y0 - 1.3 * k, z0 + h + 4.5 * k), 'pink')


def turntable(at, k=1.0):
    """The DJ night: a deck whose record ('platter') spins."""
    x0, y0, z0 = at
    h = 1.8 * k
    box('deck', (11 * k, 8.4 * k, h), (x0, y0, z0 + h / 2), 'white', 0.25)
    r = 3.4 * k
    rec = cylinder('platter', r, 0.5 * k, (0, 0, 0), 'aqua', verts=56)
    label = cylinder('platter-label', 1.1 * k, 0.6 * k, (0, 0, 0.05), 'pink', verts=32)
    sticker = box('platter-mark', (0.9 * k, 0.5 * k, 0.6 * k), (2.3 * k, 0, 0.05), 'white')
    grooves = [ring(f'groove-{n}', (0, 0, 0.27 * k), g * k, 'ink', 'z', 0.04 * k) for n, g in enumerate((1.7, 2.3, 2.9))]
    p = join('platter', [rec, label, sticker] + grooves)
    p.location = (x0 - 1.4 * k, y0 + 0.2 * k, z0 + h + 0.25 * k)
    cylinder('tonearm-base', 0.9 * k, 0.8 * k, (x0 + 3.6 * k, y0 + 2.8 * k, z0 + h + 0.4 * k), 'pink', verts=24)
    tube('tonearm', [(x0 + 3.6 * k, y0 + 2.8 * k, z0 + h + 0.9 * k), (x0 + 3.2 * k, y0 - 0.6 * k, z0 + h + 0.9 * k), (x0 + 1.4 * k, y0 - 1.6 * k, z0 + h + 0.75 * k)], 0.16 * k, 'ink')
    for n, dx in enumerate((2.6, 4.2)):
        cylinder(f'deck-knob-{n}', 0.45 * k, 0.5 * k, (x0 + dx * k, y0 - 2.8 * k, z0 + h + 0.2 * k), 'pink', verts=20)


# About, the team: a tower crane building a stack of the world's cubes.
CRANE = {'mast': (-8, 7), 'jib': 22.0, 'reach': 14.0, 'cube': 4.0, 'stack': 3, 'hook': 1.2, 'hang': 0.7}


def tower_crane(pile_turn=math.radians(-112), stack_turn=math.radians(-28)):
    """A tower crane: a lattice mast and a slewing jib ('tower-jib', its origin
    on the mast's axis at the jib's height, its arm along its +x), with its
    cable ('tower-cable', one unit long down from its origin, which the scene
    stretches) and hook block ('tower-hook', its origin at its top) hanging
    from the trolley at `reach`. Under the trolley's two stops: a stack of
    cubes ('stack') and the cube it is to carry ('cargo', its origin at its
    middle), sitting on the floor where the next one comes up."""
    c = CRANE
    mx, my = c['mast']
    J, R, S, w = c['jib'], c['reach'], c['cube'], 1.1
    box('tower-footing', (4.6, 4.6, 1.2), (mx, my, 0.6), 'white', 0.1)
    bars = []
    corners = [(-w, -w), (w, -w), (w, w), (-w, w)]
    for n, (dx, dy) in enumerate(corners):
        bars.append(tube(f'mast-leg-{n}', [(mx + dx, my + dy, 1.2), (mx + dx, my + dy, J - 0.8)], 0.22, 'white'))
    step = 2.4
    levels = int((J - 2) // step)
    for f in range(4):
        (ax, ay), (bx, by) = corners[f], corners[(f + 1) % 4]
        pts = []
        for i in range(levels + 1):
            z = 1.2 + i * step
            x, y = (ax, ay) if i % 2 == 0 else (bx, by)
            pts.append((mx + x, my + y, min(z, J - 0.8)))
        bars.append(tube(f'mast-brace-{f}', pts, 0.12, 'white'))
    join('tower-mast', bars)
    cylinder('tower-ring', 1.8, 0.6, (mx, my, J - 0.5), 'ink', verts=32)
    # The jib, built round its own origin.
    back = 7.5
    parts = [box('jib-beam', (R + 2.5 + back, 1.5, 1.3), ((R + 2.5 - back) / 2, 0, 0.65), 'pink', 0.1)]
    parts.append(tube('jib-peak', [(0, 0, 1.3), (0, 0, 5.6)], 0.3, 'white'))
    parts.append(tube('jib-tie', [(R + 2.3, 0, 1.3), (0, 0, 5.6), (-back + 0.4, 0, 1.3)], 0.13, 'white'))
    parts.append(box('jib-cab', (2.4, 2.2, 2.4), (0.6, -1.9, -0.4), 'white', 0.15))
    parts.append(box('jib-cab-window', (1.6, 0.3, 1.0), (0.8, -3.0, 0.0), 'aqua'))
    parts.append(box('jib-weight', (2.6, 2.4, 2.8), (-back + 1.6, 0, -0.9), 'aqua', 0.15))
    parts.append(box('jib-trolley', (1.8, 1.9, 0.6), (R, 0, -0.2), 'white', 0.08))
    jib = origin_to_zero(join('tower-jib', parts))
    jib.rotation_euler = (0, 0, pile_turn)
    jib.location = (mx, my, J)
    cable = tube('tower-cable', [(-0.35, 0, 0), (-0.35, 0, -1)], 0.07, 'ink')
    cable2 = tube('tower-cable-b', [(0.35, 0, 0), (0.35, 0, -1)], 0.07, 'ink')
    cable = join('tower-cable', [cable, cable2])
    cable.parent = jib
    cable.location = (R, 0, -c['hang'])
    hb = c['hook']
    block = box('tower-hook-block', (1.6, 1.0, hb * 0.7), (0, 0, -hb * 0.35), 'pink', 0.1)
    hook = tube('tower-hook-hook', [(0, 0, -hb * 0.7), (0, 0, -hb)], 0.16, 'ink')
    hook = origin_to_zero(join('tower-hook', [block, hook]))
    hook.parent = jib
    hook.location = (R, 0, -c['hang'] - 2.5)
    at = lambda turn: (mx + R * math.cos(turn), my + R * math.sin(turn))
    sx, sy = at(stack_turn)
    stack = [box(f'stack-{n}', (S * 0.98, S * 0.98, S * 0.98), (sx, sy, S / 2 + n * S), 'pink', 0.06) for n in range(c['stack'])]
    origin_to_zero(join('stack', stack))
    px, py = at(pile_turn)
    box('cargo', (S * 0.98, S * 0.98, S * 0.98), (px, py, S / 2), 'pink', 0.06)


# Gallery, watch and follow: the live streams and the Instagram.
def monitor(at, k=1.0):
    """A screen on a stand playing a video: a play button, and a progress bar
    ('progress', its origin at its start) that the scene fills."""
    x0, y0, z0 = at
    w, h, bottom = 15 * k, 9.5 * k, 4.6 * k
    box('monitor-foot', (7 * k, 4.4 * k, 0.7 * k), (x0, y0 + 0.6 * k, z0 + 0.35 * k), 'white', 0.15)
    box('monitor-neck', (1.6 * k, 1.0 * k, bottom), (x0, y0 + 0.9 * k, z0 + bottom / 2), 'white')
    box('monitor', (w, 1.2 * k, h), (x0, y0, z0 + bottom + h / 2), 'white', 0.25)
    box('monitor-screen', (w - 1.4 * k, 0.3, h - 1.4 * k), (x0, y0 - 0.6 * k, z0 + bottom + h / 2), 'aqua')
    # The play button, a triangle pointing along +x.
    s = 1.9 * k
    tri = [(-s * 0.75, -s), (s, 0), (-s * 0.75, s)]
    cz = z0 + bottom + h * 0.56
    verts = [(x0 + x, y0 - 0.75 * k, cz + z) for x, z in tri] + [(x0 + x, y0 - 1.05 * k, cz + z) for x, z in tri]
    mesh('play', verts, [[0, 1, 2], [5, 4, 3], [0, 3, 4, 1], [1, 4, 5, 2], [2, 5, 3, 0]], 'pink', smooth_deg=5)
    # The progress bar along the bottom of the picture.
    track_w = w - 3.4 * k
    bz = z0 + bottom + 1.6 * k
    box('monitor-track', (track_w, 0.3, 0.45 * k), (x0, y0 - 0.8 * k, bz), 'white')
    bar = box('progress', (track_w, 0.3, 0.6 * k), (0, 0, 0), 'pink')
    bar.data.transform(Matrix.Translation((track_w / 2, 0, 0)))
    bar.location = (x0 - track_w / 2, y0 - 0.95 * k, bz)


def camcorder(at, k=1.0, turn=0.0):
    """A camcorder on a tripod. 'camcorder' (its origin on the tripod's head, its
    lens along its +x) is turned `turn` (0 points it down the screen); its
    'rec-light' blinks."""
    x0, y0, z0 = at
    head = 9.5 * k
    for n in range(3):
        a = math.pi / 6 + n * math.tau / 3 + turn
        tube(f'tripod-leg-{n}', [(x0, y0, z0 + head - 0.6 * k), (x0 + math.cos(a) * 4.6 * k, y0 + math.sin(a) * 4.6 * k, z0)], 0.4 * k, 'white')
    cylinder('tripod-head', 1.0 * k, 0.9 * k, (x0, y0, z0 + head - 0.3 * k), 'ink', verts=24)
    body = box('camcorder-body', (6.4 * k, 3.0 * k, 3.6 * k), (0, 0, 1.9 * k), 'pink', 0.3)
    lens = cylinder('camcorder-lens', 1.35 * k, 2.6 * k, (4.3 * k, 0, 2.0 * k), 'white', axis='x', verts=32)
    glass = cylinder('camcorder-glass', 1.0 * k, 0.4, (5.65 * k, 0, 2.0 * k), 'ink', axis='x', verts=32)
    grip = box('camcorder-handle', (4.2 * k, 0.8 * k, 0.6 * k), (-0.3 * k, 0, 4.4 * k), 'white')
    posts = [box(f'camcorder-post-{n}', (0.6 * k, 0.8 * k, 0.9 * k), (dx * k, 0, 3.95 * k), 'white') for n, dx in enumerate((-2.1, 1.5))]
    screen = box('camcorder-screen', (3.0 * k, 0.35, 2.2 * k), (-0.6 * k, -1.75 * k, 2.0 * k), 'aqua')
    cam = origin_to_zero(join('camcorder', [body, lens, glass, grip, screen] + posts))
    cam.rotation_euler = (0, 0, turn)
    cam.location = (x0, y0, z0 + head)
    light = sphere('rec-light', 0.45 * k, (0, 0, 0), 'pink')
    light.parent = cam
    light.location = (2.0 * k, 0, 3.75 * k)


def origin_to_zero(o):
    """Move o's origin to the scene's origin, its mesh staying put (a joined
    object keeps the first part's origin)."""
    o.data.transform(Matrix.Translation(o.location))
    o.location = (0, 0, 0)
    return o


def heart_outline(s, steps=40):
    """A heart in the x-z plane, `s` across, its point at the origin."""
    pts = []
    for i in range(steps):
        t = math.pi + i * math.tau / steps
        x = 16 * math.sin(t) ** 3
        z = 13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t)
        pts.append((x * s / 34, (z + 17) * s / 34))
    return pts


def phone_and_hearts(at, k=1.0, hearts=3):
    """A phone propped up on a stand, a heart on its screen; hearts ('heart-0'
    up, their origin at their point) float up off it."""
    x0, y0, z0 = at
    w, h, lift = 5.6 * k, 10.4 * k, 1.0 * k
    tilt = -0.28
    # The stand: a plate, a lip the phone's foot rests against, and a prop behind.
    box('phone-stand', (6.6 * k, 5.6 * k, lift), (x0, y0 + 0.6 * k, z0 + lift / 2), 'white', 0.2)
    box('phone-lip', (6.6 * k, 0.7 * k, 1.0 * k), (x0, y0 - 1.0 * k, z0 + lift + 0.5 * k), 'white', 0.1)
    top = (0.45 * k + h * 0.55 * math.sin(-tilt), h * 0.55 * math.cos(-tilt))
    for n, dx in enumerate((-1.8, 1.8)):
        tube(f'phone-prop-{n}', [(x0 + dx * k, y0 + 3.0 * k, z0 + lift), (x0 + dx * k, y0 - 0.4 * k + top[0] + 0.5 * k, z0 + lift + top[1])], 0.3 * k, 'white')
    phone = box('phone', (w, 0.9 * k, h), (0, 0, h / 2), 'white', 0.35)
    screen = box('phone-screen', (w - 0.9 * k, 0.3, h - 1.8 * k), (0, -0.45 * k, h / 2), 'aqua')
    heart = outline('phone-heart', heart_outline(2.8 * k), 0.35, 'pink', bevel=0)
    heart.location = (0, -0.65 * k, h * 0.38)
    apply_all(heart)
    held = origin_to_zero(join('phone', [phone, screen, heart]))
    held.rotation_euler = (tilt, 0, 0)
    held.location = (x0, y0 - 0.2 * k, z0 + lift)
    for n in range(hearts):
        hrt = outline(f'heart-{n}', heart_outline(2.2 * k), 0.7 * k, ('pink', 'white', 'pink')[n % 3], bevel=0.12 * k)
        hrt.location = (x0, y0 - 0.6 * k, z0 + h + 1.5 * k)


# --------------------------------------------------------------------- scenes
def scene_bigfour():
    reset()
    glyph('integral', '∫', 22, 4.0, (-15, 12, 0))
    riemann((-11, 13, 0))
    glyph('pi', 'π', 12, 4.0, (12, 15, 0))
    rolling_pi((4, 7, 0))
    # The Cube Open's cube stood at (-10, -9) until it stopped being a main
    # event (December 2026); the chess board moved over into the gap.
    rook_and_board((2, -12, 0))
    export('bigfour')


def scene_stems():
    reset()
    glyph('pi', 'π', 18, 5.0, (-8, 10, 0))
    rolling_pi((-12, 0, 0), r=3.0)
    export('stems')


def scene_whatson():
    reset()
    speakers((-10, 10, 0), k=1.3)
    reel((11, 11, 0), r=7.0)
    die((-11, -10, 0), size=6.5)
    goal_and_ball((9, -9, 0), k=1.3)
    export('whatson')


def scene_strands():
    """About: a thing for each strand, in the list's order, zig-zagging down
    the footprint: contest, play, compete, perform, think."""
    reset()
    glyph('integral', '∫', 22, 4.5, (-15, 10, 0))
    die((-8, -8, 0), size=7.5)
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=3.8, location=(1, 9, 3.8))
    ball = finish(bpy.context.active_object, 'ball', 'white', 25)
    ball.data.materials.append(mat('pink'))
    for i, p in enumerate(ball.data.polygons):
        if i % 5 == 0:
            p.material_index = 1
    box('cabinet-0', (7.2, 6.0, 12.5), (8, -8, 6.25), 'pink', 0.3)
    cylinder('ring-0', 2.9, 0.5, (8, -11.05, 4.2), 'white', axis='y')
    cylinder('cone-0', 2.5, 1.2, (8, -11.0, 4.2), 'aqua', axis='y', r2=0.8)
    cylinder('ring-1', 1.7, 0.5, (8, -11.05, 9.5), 'white', axis='y')
    cylinder('cone-1', 1.45, 1.2, (8, -11.0, 9.5), 'aqua', axis='y', r2=0.5)
    bulb((16, 9, 0), k=2.0)
    export('strands')


def scene_tee():
    """The merch: a tee on a rack. The tee and its hanger hang from 'carrier',
    which sits on the rail's axis; 'print' marks where the scene lays the print."""
    reset()
    tee()
    height = rack()
    carrier = bpy.data.objects.new('carrier', None)
    carrier.location = (0, 0.45, 14.5)
    bpy.context.scene.collection.objects.link(carrier)
    for name in ('tee', 'tee-collar', 'hanger', 'hook', 'print'):
        o = bpy.data.objects[name]
        o.location = Vector(o.location) - Vector((0, 0.45, 14.5))
        o.parent = carrier
    # The shirt is drawn a size up on its rack.
    carrier.scale = (1.35, 1.35, 1.35)
    carrier.location = (0, 0, height)
    export('tee')


def scene_contests():
    """Events, Contests: the Antithesis slide and the Art Jam's crane at the
    back, the Fermithon's bean jar and the Quiz buzzer in front."""
    reset()
    crane((-9, 9, 0), k=1.25)
    slide_screen((10, 11, 0), k=1.15)
    bean_jar((-11, -9, 0), k=1.25)
    buzzer((9, -9, 0), k=1.3)
    export('contests')


def scene_gaming():
    """Events, Gaming: GeoGuessr's globe and the board game's meeple at the
    back, the poker chips and the controller in front."""
    reset()
    globe_and_pin((-10, 10, 0), k=1.15)
    meeple_on_tiles((9, 11, 0), k=1.1)
    chips_and_cards((-11, -9, 0), k=1.25)
    gamepad((9, -9, 0), k=1.35)
    export('gaming')


def scene_sports():
    """Events, Sports: the volleyball net and the goal at the back, the
    tug-of-war rope and badminton in front."""
    reset()
    volleyball_net((-10, 8, 0), k=1.3)
    goal_and_ball((11, 10, 0), k=1.35)
    tug_rope((-5, -11, 0), k=1.25)
    shuttle_and_racket((11, -5, 0), k=1.35)
    export('sports')


def scene_stage():
    """Events, Stage: the concert's speakers and the talk's lectern at the
    back, the films' reel and the DJ's deck in front."""
    reset()
    speakers((-10, 10, 0), k=1.2)
    lectern_and_mic((10, 11, 0), k=1.1)
    reel((-11, -9, 0), r=6.0)
    turntable((10, -9, 0), k=1.2)
    export('stage')


def scene_team():
    """About, the team: a tower crane lifting a cube from the floor onto a
    stack of them, the stack sinking a step to make room for the next."""
    reset()
    tower_crane()
    export('team')


def scene_stream():
    """Gallery, watch and follow: the streams' camcorder looking out from the
    left, a screen playing at the back, and a phone in front sending up hearts."""
    reset()
    monitor((-5, 9, 0), k=1.1)
    phone_and_hearts((10, -7, 0), k=1.1)
    camcorder((-11, -5, 0), k=1.1)
    export('stream')


# ------------------------------------------------------------- the trigger
# The owner's gears: the "Spur Gear" geometry nodes in Tessy.blend (the clock's
# design), involute teeth with a helix, built here rather than redrawn.
TESSY = os.environ.get('TESSY') or os.path.expanduser('~/Downloads/Tessy.blend')
# Their tooth size, as the clock's gears have it (Pitch 0.01 at scale 128):
# the circular pitch, so the module is GEAR_PITCH / pi.
GEAR_PITCH = 1.28


def spur_gear(name, teeth, thickness, helix, hole, material, **more):
    """One of the owner's gears in the XY plane, centred on the origin, from z = 0
    up; a tooth's middle lies along +x on the z = 0 face. helix: radians, and two
    gears that mesh take opposite signs. more: any other of the node group's
    inputs, by name (e.g. chamfer)."""
    ng = bpy.data.node_groups.get('Spur Gear')
    if ng is None:
        with bpy.data.libraries.load(TESSY, link=False) as (src, dst):
            dst.node_groups = ['Spur Gear']
        ng = bpy.data.node_groups['Spur Gear']
    me = bpy.data.meshes.new(name)
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    mod = o.modifiers.new('gear', 'NODES')
    mod.node_group = ng
    inputs = mod.properties.inputs
    by_name = {it.name: it.identifier for it in ng.interface.items_tree if it.item_type == 'SOCKET'}
    for key, value in (('N', teeth), ('Pitch', GEAR_PITCH), ('thickness', thickness),
                       ('helix angle', helix), ('Hole Radius', hole), ('Center Hole', hole > 0),
                       ('Material', mat(material)), *more.items()):
        getattr(inputs, by_name[key]).value = value
    # Flat faces stay flat; the teeth's flanks stay smooth, as the file's EdgeSplit does.
    split = o.modifiers.new('split', 'EDGE_SPLIT')
    split.split_angle = math.radians(30)
    apply_all(o)
    o.data.materials.clear()
    o.data.materials.append(mat(material))
    for p in o.data.polygons:
        p.material_index = 0
    return o


def outline_plate(name, pts, depth, material, z0=0.0):
    """A flat plate from a convex outline in the XY plane, from z0 up by depth."""
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    lo = [bm.verts.new((x, y, z0)) for x, y in pts]
    bm.faces.new(lo)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    face = bm.faces[0]
    ext = bmesh.ops.extrude_face_region(bm, geom=[face])
    top = [g for g in ext['geom'] if isinstance(g, bmesh.types.BMVert)]
    bmesh.ops.translate(bm, verts=top, vec=(0, 0, depth))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    return finish(ob, name, material, 35)


def stadium(r0, r1, length, steps=24):
    """The outline round a circle of r0 at the origin and one of r1 at (length, 0)."""
    # The tangent line between the two circles, then each end's arc.
    a = math.acos((r0 - r1) / length)
    pts = []
    for i in range(steps + 1):
        t = a + (math.tau - 2 * a) * i / steps
        pts.append((r0 * math.cos(t), r0 * math.sin(t)))
    for i in range(steps + 1):
        t = -a + 2 * a * i / steps
        pts.append((length + r1 * math.cos(t), r1 * math.sin(t)))
    return pts


# The crank's measures, shared with src/lib/world/trigger.ts (CRANK there).
CRANK = {'arm': 4.4, 'hub': 1.05, 'end': 0.72, 'thick': 0.6, 'grip': 2.9}


def scene_trigger():
    """The menu trigger's moving parts, each about its own axle (its local z,
    towards the viewer once placed): the owner's two gears, a large one the crank
    turns and a small one it drives, and the crank. trigger.ts stands them on
    their wall and base of grid cubes and turns them."""
    reset()
    spur_gear('gear-big', 24, 2.0, 0.2618, 0.62, 'white')
    spur_gear('gear-small', 12, 2.0, -0.2618, 0.62, 'white')
    # The crank, from the machine-handle cranks it copies: a boss on the axle,
    # a flat arm narrowing to its end, and a revolving grip, turned, sticking
    # out towards the viewer, with a collar where it meets the arm.
    c = CRANK
    boss = lathe('crank-boss', [(0, 0), (c['hub'], 0), (c['hub'], 1.0), (c['hub'] - 0.18, 1.18),
                                (0, 1.18)], 'white')
    arm = outline_plate('crank-arm', stadium(c['hub'] * 0.95, c['end'], c['arm']), c['thick'], 'pink',
                        z0=1.18 - c['thick'] - 0.05)
    g = c['grip']
    grip = lathe('crank-grip', [
        (0, 1.13), (0.5, 1.13), (0.5, 1.45),            # the collar
        (0.36, 1.5), (0.5, 1.75), (0.62, 2.3),         # the grip swelling out
        (0.64, 1.13 + g * 0.62), (0.58, 1.13 + g * 0.86),
        (0.46, 1.13 + g * 0.96), (0.26, 1.13 + g), (0, 1.13 + g),  # and its rounded end
    ], 'white', steps=32)
    grip.location = (c['arm'], 0, 0)
    apply_all(grip)
    join('crank', [boss, arm, grip])
    export('trigger')


# ------------------------------------------------------------- the clock
def scene_clock():
    """The clock's gears as Tessy.blend has them: that file builds them with the
    same node group at scale 128, so these are its inputs times 128 (thickness
    0.02, hole 0.005, tolerance gap 0.0002, no chamfer). One of each size, as
    clockwork.ts places them: 12 teeth (the two pinions), 32 (the end gear and
    the flat one the pinion drives), 48 (on the shaft) and 64 (under the
    housing), each with the file's helix."""
    reset()
    for teeth, helix in ((12, -0.2609267), (32, 0.2617994), (48, 0.7853982), (64, -1.0471976)):
        spur_gear(f'gear-{teeth}', teeth, 2.56, helix, 0.64, 'aqua', **{
            'chamfer': 0.0, 'Tooth tolerance gap': 0.0256, 'thickness Cuts': 3, 'Tooth Cuts': 5})
    export('clock')


# ------------------------------------------------------------- the campus
def prism(name, pts, z0, h, material):
    """A solid from any simple outline [(x, y), ...] in the XY plane, z0 up to z0 + h."""
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    lo = [bm.verts.new((x, y, z0)) for x, y in pts]
    bm.faces.new(lo)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    ext = bmesh.ops.extrude_face_region(bm, geom=[bm.faces[0]])
    top = [g for g in ext['geom'] if isinstance(g, bmesh.types.BMVert)]
    bmesh.ops.translate(bm, verts=top, vec=(0, 0, h))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    return finish(ob, name, material, 35)


def ring_sector(r0, r1, a0, a1, deg_step=4):
    """Outline of a ring sector round the origin, angles in degrees from east."""
    n = max(2, math.ceil(abs(a1 - a0) / deg_step))
    at = lambda r, a: (r * math.cos(math.radians(a)), r * math.sin(math.radians(a)))
    return [at(r1, a0 + (a1 - a0) * i / n) for i in range(n + 1)] + \
           [at(r0, a1 - (a1 - a0) * i / n) for i in range(n + 1)]


def scene_campus():
    """The Chennai Mathematical Institute in Siruseri, roughly, traced from the
    satellite view: its three buildings round one centre. West, the Main
    Building, a crescent with blocks at its tips and two straight wings into
    its courtyard; north-east, the New Building (the auditorium), a quarter
    ring stepping down to the courtyard; east, the Hostel, a long spine with
    three arms out to the east. North is +y and east +x, so it reads like the
    map from the site's camera. Each building is white walls under a roof in
    the colour it has from above: terracotta pink, solar panels aqua. Heights
    are about 1.7 times true so a two-storey block still reads from above."""
    reset()
    M = 0.25                  # metres per traced map pixel
    K = 40 / 145              # model units per metre: east-west it spans ~145 m
    U = M * K                 # model units per traced pixel
    CX = 100                  # the traced centre lies 100 px west of the middle
    STOREY = 3.5 * K * 1.7
    ROOF = 0.45

    def px(pts):
        return [((x - CX) * U, y * U) for x, y in pts]

    def rect(x0, x1, y0, y1):
        return [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]

    def building(name, pts, storeys, roof, z0=0.0):
        h = storeys * STOREY
        prism(f'{name}-walls', px(pts), z0, h - ROOF, 'white')
        prism(f'{name}-roof', px(pts), z0 + h - ROOF, ROOF, roof)

    # The Main Building, two storeys: the crescent's back to the west, its
    # north block running up to the auditorium, its south block curving round.
    building('main-spine', ring_sector(146, 170, 124, 234), 2, 'pink')
    building('main-north', ring_sector(100, 190, 92, 124), 2, 'pink')
    building('main-south', ring_sector(112, 176, 234, 270), 2, 'pink')
    # (The wings, a little lower, run into the crescent's back under its roof.)
    building('main-wing-n', rect(-152, -24, 22, 46), 1.75, 'aqua')
    building('main-wing-s', rect(-150, -30, -48, -22), 1.75, 'aqua')
    # The New Building: a quarter ring, tall on its outer rim, its inner side
    # stepping down to the courtyard (the auditorium's raked roof).
    building('auditorium', ring_sector(132, 200, 6, 90), 3.4, 'pink')
    for n, (r0, r1, s) in enumerate(((84, 100, 1.4), (100, 116, 2.0), (116, 132, 2.7))):
        building(f'auditorium-step-{n}', ring_sector(r0, r1, 10, 88), s, 'white')
    # The Hostel, four storeys: a spine running north-south with solar panels
    # on it, and three arms to the east, the middle one under red tiles.
    building('hostel-spine', rect(262, 298, -186, 186), 4, 'aqua')
    building('hostel-arm-n', rect(298, 386, 150, 186), 4, 'aqua')
    building('hostel-arm-m', rect(298, 392, -34, 30), 3, 'pink')
    building('hostel-arm-s', rect(298, 380, -186, -154), 4, 'aqua')
    export('campus')


SCENES = {
    'bigfour': scene_bigfour, 'stems': scene_stems, 'whatson': scene_whatson, 'strands': scene_strands,
    'tee': scene_tee, 'contests': scene_contests, 'gaming': scene_gaming, 'sports': scene_sports, 'stage': scene_stage,
    'trigger': scene_trigger, 'clock': scene_clock, 'campus': scene_campus,
    'team': scene_team, 'stream': scene_stream,
}
os.makedirs(OUT, exist_ok=True)
# SCENES=contests,gaming builds only those; by default, all of them.
for key in (os.environ.get('SCENES') or ','.join(SCENES)).split(','):
    SCENES[key.strip()]()
