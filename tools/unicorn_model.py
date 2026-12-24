"""Turn ikkiz's "Unicorn (of Jill Janus)" Blender file into game meshes and bakes.
Blend Swap 72281, CC BY 3.0. Needs the bpy module (Blender 5.3).
  python tools/unicorn_model.py source.blend workdir [mesh|normal|masks]
"mesh" writes the three detail levels with weights and hair cards. "normal" and
"masks" bake the sculpted detail and the painted regions. Then run unicorn_rig.py.
"""
import sys
from math import pi
from pathlib import Path
import bpy, numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

source, work, stage = sys.argv[-3], Path(sys.argv[-2]), sys.argv[-1]
work.mkdir(exist_ok=True)
SIZE = 2048
BODY = .8  # The original layout keeps this share of the atlas.
rng = np.random.default_rng(72281)
bpy.ops.wm.open_mainfile(filepath=source, use_scripts=False)
horse, eyes, arm = (bpy.data.objects[n] for n in ('kon', 'kon_oczy', 'horse_Armature'))
arm.data.pose_position = 'REST'
scene = bpy.context.scene
for k in horse.data.shape_keys.key_blocks[1:]:
    k.driver_remove('value')
    k.value = 0

def smooth(x, a, b):
    u = np.clip((x - a) / (b - a), 0, 1)
    return u * u * (3 - 2 * u)

def select(*objs):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[-1]

def surface(level, name):
    """The sculpt at one multires level, without its armature or hair."""
    o = horse.copy()
    o.data = horse.data.copy()
    o.name = name
    o.parent = None
    scene.collection.objects.link(o)
    for m in list(o.modifiers):
        if m.type == 'MULTIRES':
            m.show_viewport = True
            m.levels = m.render_levels = level
        else: o.modifiers.remove(m)
    e = o.evaluated_get(bpy.context.evaluated_depsgraph_get())
    mesh = bpy.data.meshes.new_from_object(e, preserve_all_data_layers=True, depsgraph=bpy.context.evaluated_depsgraph_get())
    out = bpy.data.objects.new(name, mesh)
    scene.collection.objects.link(out)
    for g in horse.vertex_groups:
        if g.name not in out.vertex_groups: out.vertex_groups.new(name=g.name)
    bpy.data.objects.remove(o)
    return out

def keep(o, index):
    """Leave only the faces of one material: 0 the horse, 3 its horn."""
    import bmesh
    b = bmesh.new()
    b.from_mesh(o.data)
    bmesh.ops.delete(b, geom=[f for f in b.faces if f.material_index != index], context='FACES')
    b.to_mesh(o.data)
    b.free()
    return o

def simplify(o, triangles, symmetry=True):
    count = sum(len(p.vertices) - 2 for p in o.data.polygons)
    m = o.modifiers.new('less', 'DECIMATE')
    m.ratio = min(1, triangles / count)
    m.use_collapse_triangulate = True
    m.use_symmetry = symmetry
    m.symmetry_axis = 'X'
    e = o.evaluated_get(bpy.context.evaluated_depsgraph_get())
    mesh = bpy.data.meshes.new_from_object(e, preserve_all_data_layers=True, depsgraph=bpy.context.evaluated_depsgraph_get())
    out = bpy.data.objects.new(o.name + str(triangles), mesh)
    scene.collection.objects.link(out)
    o.modifiers.remove(m)
    for g in horse.vertex_groups:
        if g.name not in out.vertex_groups: out.vertex_groups.new(name=g.name)
    return out

groups = [g.name for g in horse.vertex_groups]
def arrays(o):
    """Corner attributes with weights over the original vertex groups."""
    m = o.data
    m.calc_loop_triangles()
    tri = np.zeros(len(m.loop_triangles) * 3, 'i')
    m.loop_triangles.foreach_get('loops', tri)
    vert = np.zeros(len(m.loops), 'i')
    m.loops.foreach_get('vertex_index', vert)
    co = np.zeros(len(m.vertices) * 3)
    m.vertices.foreach_get('co', co)
    no = np.zeros(len(m.vertices) * 3)
    m.vertices.foreach_get('normal', no)
    uv = np.zeros(len(m.loops) * 2)
    if m.uv_layers: m.uv_layers[0].uv.foreach_get('vector', uv)
    w = np.zeros((len(m.vertices), len(groups)))
    for v in m.vertices:
        for g in v.groups: w[v.index, g.group] = g.weight
    return dict(p=co.reshape(-1, 3)[vert], n=no.reshape(-1, 3)[vert], uv=uv.reshape(-1, 2), w=w[vert], f=tri.reshape(-1, 3))

def horn_uv(d):
    d['uv'] = np.clip(d['uv'] / .0746, 0, 1)
    return d

if stage == 'mesh':
    # Hair guides and their children, as paths over the horse at rest.
    hair = {}
    children = dict(grzywa=9, ogon=16, peciny=2, rzesy=0)
    for s in horse.particle_systems:
        s.settings.child_percent = children.get(s.name, 0)
        s.settings.child_type = 'SIMPLE' if children.get(s.name) else 'NONE'
    for m in horse.modifiers:
        if m.type == 'PARTICLE_SYSTEM': m.show_viewport = True
    bpy.context.view_layer.update()
    e = horse.evaluated_get(bpy.context.evaluated_depsgraph_get())
    inverse = np.array(horse.matrix_world.inverted())
    for s in e.particle_systems:
        if s.name not in children: continue
        n = len(s.particles)
        total = n + len(s.child_particles)
        steps = 2 ** s.settings.display_step + 1
        paths = np.array([[s.co_hair(e, particle_no=i, step=k) for k in range(steps)] for i in range(total)])
        paths = paths @ inverse[:3, :3].T + inverse[:3, 3]
        size = np.linalg.norm(np.diff(paths, axis=1), axis=2).sum(1)
        limit = dict(grzywa=(4, 12), ogon=(4, 13), peciny=(.3, 1.7), rzesy=(.03, .3))[s.name]
        good = (size > limit[0]) & (size < limit[1])
        print(s.name, n, total, 'kept', good.sum(), 'length', np.percentile(size, [0, 50, 100]).round(2), 'roots', paths[good, 0].min(0).round(2), paths[good, 0].max(0).round(2))
        hair[s.name] = paths[good]
        hair[s.name + '_guides'] = np.flatnonzero(good) < n
    smoothest = surface(1, 'one')
    horn = keep(surface(1, 'horn'), 3)
    body = keep(smoothest, 0)
    out = {}
    for level, (a, b) in enumerate([(23000, 1100), (7600, 340), (2300, 110)]):
        for k, v in arrays(simplify(body, a)).items(): out[f'body{level}_{k}'] = v
        for k, v in horn_uv(arrays(simplify(horn, b, False))).items(): out[f'horn{level}_{k}'] = v
        print(level, len(out[f'body{level}_f']), len(out[f'horn{level}_f']))
    # Normal, closest surface point and weights for every point along the hair.
    ref = arrays(body)
    m = body.data
    tree = BVHTree.FromObject(body, bpy.context.evaluated_depsgraph_get())
    weights = np.zeros((len(m.vertices), len(groups)))
    for v in m.vertices:
        for g in v.groups: weights[v.index, g.group] = g.weight
    for name in children:
        P = hair[name]
        near = np.zeros(P.shape)
        normal = np.zeros(P.shape)
        W = np.zeros((len(P), len(groups)))
        for i, path in enumerate(P):
            for k, p in enumerate(path):
                q, n, f, d = tree.find_nearest(Vector(p))
                near[i, k], normal[i, k] = q, n
                if k == 0:
                    vs = list(m.polygons[f].vertices)
                    W[i] = weights[vs].mean(0)
        for k, v in dict(p=P, near=near, normal=normal, w=W, guide=hair[name + '_guides']).items(): out[f'{name}_{k}'] = v
    # The eyeballs, without the cornea shell.
    lens = eyes.data
    M = np.array(horse.matrix_world.inverted() @ eyes.matrix_world)
    co = np.array([v.co for v in lens.vertices]) @ M[:3, :3].T + M[:3, 3]
    for i, s in enumerate((-1, 1)):
        ids = sorted({v for p in lens.polygons if p.material_index == 0 for v in p.vertices if co[v, 0] * s > 0})
        c = co[ids]
        out[f'eye{i}'] = np.array([(c.min(0) + c.max(0)) / 2, (c.max(0) - c.min(0)) / 2])
        print('eye', out[f'eye{i}'].round(3).tolist())
    out['groups'] = groups
    out['bones'] = [b.name for b in arm.data.bones]
    turn = np.array(horse.matrix_world.inverted() @ arm.matrix_world)
    for k in ('head_local', 'tail_local'):
        out['bone_' + k[:4]] = np.array([getattr(b, k) for b in arm.data.bones]) @ turn[:3, :3].T + turn[:3, 3]
    np.savez_compressed(work / 'unicorn.npz', **out)
else:
    # Bake into the original layout. Mirrored faces sit outside the tile.
    low = simplify(keep(surface(1, 'low'), 0), 23000)
    m = low.data
    layer = m.uv_layers[0].uv
    # The two flanks and the hooves share one side of the layout. The head, the
    # belly and the dock are unwrapped whole, so islands that cross over stay.
    root = {}
    def find(a):
        while root.setdefault(a, a) != a: a = root[a]
        return a
    corner = lambda l: (m.loops[l].vertex_index, round(layer[l].vector.x, 4), round(layer[l].vector.y, 4))
    for p in m.polygons:
        first = find(corner(p.loop_indices[0]))
        for l in p.loop_indices[1:]: root[find(corner(l))] = first
    crossing = {}
    for p in m.polygons:
        r = find(corner(p.loop_indices[0]))
        crossing[r] = max(crossing.get(r, -9), p.center.x)
    for p in m.polygons:
        if crossing[find(corner(p.loop_indices[0]))] < .12:
            for l in p.loop_indices: layer[l].vector = (layer[l].vector.x + 1, layer[l].vector.y)
    m.materials.clear()
    mat = bpy.data.materials.new('bake')
    m.materials.append(mat)
    for p in m.polygons: p.material_index = 0
    tree = mat.node_tree
    target = tree.nodes.new('ShaderNodeTexImage')
    for o in scene.objects: o.hide_render = True
    low.hide_render = False
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.render.threads_mode = 'FIXED'
    scene.render.threads = 2
    size = int(SIZE * BODY)
    def bake(kind, name, samples=1, colour=False, **options):
        img = bpy.data.images.new(name, size, size, float_buffer=not colour, is_data=not colour)
        target.image = img
        tree.nodes.active = target
        scene.cycles.samples = samples
        bpy.ops.object.bake(type=kind, margin=12, **options)
        a = np.zeros(size * size * 4, 'f')
        img.pixels.foreach_get(a)
        np.save(work / (name + '.npy'), a.reshape(size, size, 4)[::-1, :, :3].astype('f2'))
        print('baked', name, flush=True)
    if stage == 'normal':
        high = keep(surface(3, 'high'), 0)
        high.hide_render = False
        for p in high.data.polygons: p.use_smooth = True
        select(high, low)
        bake('NORMAL', 'normal', 2, use_selected_to_active=True, cage_extrusion=.12, max_ray_distance=.3)
    else:
        fur = bpy.data.images['_bump.png.000']
        fur.filepath_raw = str(work / 'fur.png')
        fur.file_format = 'PNG'
        fur.save()
        select(low)
        scene.world = bpy.data.worlds.new('w')
        scene.world.light_settings.distance = 3
        bake('AO', 'ao', 20)
        bake('POSITION', 'position')
        n = tree.nodes.new('ShaderNodeVertexColor')
        n.layer_name = 'mats'
        e = tree.nodes.new('ShaderNodeEmission')
        o = next(x for x in tree.nodes if x.type == 'OUTPUT_MATERIAL')
        tree.links.new(n.outputs[0], e.inputs[0])
        tree.links.new(e.outputs[0], o.inputs[0])
        bake('EMIT', 'regions')
