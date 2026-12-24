"""blender -b -t 2 -P tools/editable.py -- [species ...]
Write packed Blender projects and matching skin buffers for two lower detail levels."""
import bpy, numpy as np, struct, gzip, json, sys
from pathlib import Path
root=Path(__file__).resolve().parents[1]
out=root/'public/creatures'
out.mkdir(exist_ok=True)
def build(p):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene=bpy.context.scene
    bpy.context.preferences.filepaths.save_version=0
    scene.render.fps=30
    bpy.ops.import_scene.gltf(filepath=str(p),merge_vertices=True,import_pack_images=True)
    arm=next(a for a in scene.objects if a.type=='ARMATURE')
    actor=next(a for a in scene.objects if a.type=='MESH' and a.name==p.stem)
    arm.show_in_front=True
    arm.data.display_type='STICK'
    assert len(actor.data.polygons)>10000
    bpy.ops.file.pack_all()
    scene.frame_start=0
    scene.frame_end=120
    scene.frame_set(0)
    bpy.ops.wm.save_as_mainfile(filepath=str(root/'rigs'/(p.stem+'.blend')),compress=True)
    # unicorn_rig.py writes the unicorn's own distance meshes.
    if p.stem=='unicorn':return
    raw=p.read_bytes()
    doc=json.loads(raw[20:20+struct.unpack_from('<I',raw,12)[0]])
    names=[doc['nodes'][i]['name'] for i in doc['skins'][0]['joints']]
    assert len(bpy.data.actions)==len(doc['animations'])
    # Inspect deformed bounds in the native editor, including intermediate frames.
    graph=bpy.context.evaluated_depsgraph_get()
    for tr in arm.animation_data.nla_tracks:tr.mute=True
    for action in bpy.data.actions:
        arm.animation_data.action=action
        for t in np.linspace(*action.frame_range,9):
            scene.frame_set(int(t))
            bounds=np.asarray(actor.evaluated_get(graph).bound_box)
            assert np.isfinite(bounds).all() and np.abs(bounds).max()<12
    arm.data.pose_position='REST'
    mod=actor.modifiers.new('Reduce','DECIMATE')
    mod.use_collapse_triangulate=True
    bins=[]
    counts=[]
    for ratio in [.34,.084]:
        mod.ratio=ratio
        graph.update()
        mesh=actor.evaluated_get(graph).data
        mesh.calc_loop_triangles()
        def array(collection,prop,n,dtype='f'):
            buf=np.empty(len(collection)*n,dtype=dtype)
            collection.foreach_get(prop,buf)
            return buf.reshape(-1,n)
        def y_up(v):return v[:,[0,2,1]]*[1,1,-1]
        xyz=y_up(array(mesh.vertices,'co',3))
        normals=y_up(array(mesh.vertices,'normal',3))
        idx=array(mesh.loops,'vertex_index',1,'i')[:,0]
        uv=array(mesh.uv_layers.active.data,'uv',2)
        uv[:,1]=1-uv[:,1]
        influence=np.zeros((len(xyz),4),dtype='B')
        weight=np.zeros((len(xyz),4),dtype='f')
        lut={g.index:names.index(g.name) for g in actor.vertex_groups}
        for v in mesh.vertices:
            group=sorted(v.groups,key=lambda g:-g.weight)[:4]
            for j,g in enumerate(group):
                influence[v.index,j]=lut[g.group]
                weight[v.index,j]=g.weight
        assert weight.sum(1).min()>0
        weight/=weight.sum(1,keepdims=True)
        _,keep,rev=np.unique(np.column_stack([idx,uv]),axis=0,return_index=True,return_inverse=True)
        verts=idx[keep]
        faces=rev[array(mesh.loop_triangles,'loops',3,'i')].astype('u4')
        counts.append(len(faces))
        bins.extend([struct.pack('<II',len(verts),faces.size),xyz[verts].astype('f').tobytes(),normals[verts].astype('f').tobytes(),uv[keep].tobytes(),influence[verts].tobytes(),weight[verts].tobytes(),faces.tobytes()])
    for ext,data in [('glb',raw),('lod',b''.join(bins))]:
        (out/(p.stem+'.'+ext+'.gz')).write_bytes(gzip.compress(data,compresslevel=5,mtime=0))
    print('Validated',p.stem,len(names),'bones',len(doc['animations']),'actions',len(actor.data.polygons),counts,flush=True)
args=sys.argv[sys.argv.index('--')+1:]
for p in ([root/'rigs'/(n+'.glb') for n in args] if args else sorted((root/'rigs').glob('*.glb'))):
    build(p)
