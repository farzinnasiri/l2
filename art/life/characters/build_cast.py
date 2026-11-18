"""Blender 5.2.2 CLI entrypoint: build, rig, export, and Eevee proof sheets."""
import sys, math, json, argparse
from pathlib import Path
import bpy
assert bpy.app.version == (5, 2, 2), f"Use pinned Blender 5.2.2, got {bpy.app.version_string}"
from mathutils import Vector
sys.dont_write_bytecode = True
sys.path.insert(0,str(Path(__file__).resolve().parent))
from modeling import build_model, CAST
from rigging import rig, actions, WALK_DURATION, WALK_SPEED, STRIDE
from glb_tools import finish

ROOT=Path(__file__).resolve().parents[3]
OUT=ROOT/'public/life/characters'
RENDERS=ROOT/'design-explorations/life-episode/art-2/characters/renders'
p=argparse.ArgumentParser();p.add_argument('--revision',type=int,default=6);p.add_argument('--cast',nargs='+',default=list(CAST));p.add_argument('--render',action='store_true');args=p.parse_args(sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else [])
OUT.mkdir(parents=True,exist_ok=True);RENDERS.mkdir(parents=True,exist_ok=True)

def stage():
    scene=bpy.context.scene
    scene.render.engine='BLENDER_EEVEE';scene.eevee.taa_render_samples=12
    scene.render.resolution_x=1024;scene.render.resolution_y=1024;scene.render.resolution_percentage=100
    scene.render.image_settings.file_format='PNG'
    scene.world=bpy.data.worlds.new('Studio ambient');scene.world.use_nodes=True
    scene.world.node_tree.nodes['Background'].inputs[0].default_value=(.64,.72,.85,1)
    scene.world.node_tree.nodes['Background'].inputs[1].default_value=.65
    scene.view_settings.view_transform='AgX'
    bpy.ops.mesh.primitive_plane_add(size=200)
    plane=bpy.context.object;plane.name='Studio floor'
    mat=bpy.data.materials.new('Studio ivory');mat.diffuse_color=(.73,.69,.61,1);plane.data.materials.append(mat)
    bpy.ops.object.light_add(type='SUN',location=(-3,-4,6));sun=bpy.context.object;sun.rotation_euler=(.35,-.45,-.5);sun.data.energy=2.5;sun.data.angle=.16
    # Ambient fill is the world, not a character spotlight.
    bpy.ops.object.camera_add(location=(2,-4,1.9));camera=bpy.context.object;scene.camera=camera;camera.data.type='ORTHO';camera.data.ortho_scale=1.48
    return camera

def aim(camera,at,target):
    camera.location=at;camera.rotation_euler=(Vector(target)-camera.location).to_track_quat('-Z','Y').to_euler()

stats=[]
for cid in args.cast:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    mesh,c=build_model(cid,args.revision);arm,factor=rig(mesh,c['height'],c.get('leg_scale',.91) if args.revision >= 6 else .91);actions(arm,mesh,factor)
    arm['walk_speed'] = WALK_SPEED
    arm['cast_id'] = cid
    bpy.context.view_layer.objects.active=mesh
    mesh.data.calc_loop_triangles();tris=len(mesh.data.loop_triangles)
    bpy.ops.object.select_all(action='DESELECT');mesh.select_set(True);arm.select_set(True)
    target=OUT/(cid+'.glb')
    bpy.ops.export_scene.gltf(filepath=str(target),export_format='GLB',use_selection=True,export_animations=True,export_animation_mode='NLA_TRACKS',export_force_sampling=False,export_morph_normal=False,export_morph_tangent=False,export_anim_slide_to_zero=True,export_optimize_animation_size=True,export_yup=True,export_extras=True)
    finish(target)
    stats.append(dict(id=cid,triangles=tris,bytes=target.stat().st_size,height=c['height'],drawCalls=len(mesh.data.materials)))
    if args.render:
        arm.animation_data.action=bpy.data.actions['idle'];bpy.context.scene.frame_set(1);bpy.context.view_layer.update()
        camera=stage()
        for view,at in [('front',(0,-4,1.0)),('back',(0,4,1.0)),('three-quarter',(2.7,-4,1.45))]:
            aim(camera,at,(0,0,c['height']*.51))
            bpy.context.scene.render.filepath=str(RENDERS/f'round-{args.revision}-{cid}-{view}.png');bpy.ops.render.render(write_still=True)
        if cid=='player':
            action=bpy.data.actions['walk'];arm.animation_data.action=action
            aim(camera,(3,-4,1.25),(0,0,.58))
            for i in range(8):
                frame=action.frame_range[0]+i/8*(action.frame_range[1]-action.frame_range[0])
                bpy.context.scene.frame_set(int(frame),subframe=frame%1)
                bpy.context.scene.render.filepath=str(RENDERS/f'round-{args.revision}-walk-{i+1}.png');bpy.ops.render.render(write_still=True)
        if cid in ('rita','chiara','player'):
            social={'rita':'talk','chiara':'wave','player':'wrist_check'}[cid]
            action=bpy.data.actions[social];arm.animation_data.action=action
            aim(camera,(1.5,-4,1.15),(0,0,c['height']*.51))
            for i in range(5):
                frame=action.frame_range[0]+(action.frame_range[1]-action.frame_range[0])*i/4
                bpy.context.scene.frame_set(int(frame),subframe=frame%1)
                bpy.context.scene.render.filepath=str(RENDERS/f'round-{args.revision}-{social}-{i+1}.png');bpy.ops.render.render(write_still=True)
        # Actual alpha silhouette, not a studio rectangle pasted onto a dark card.
        arm.animation_data.action=bpy.data.actions['idle'];bpy.context.scene.frame_set(1)
        scene=bpy.context.scene;scene.render.film_transparent=True
        bpy.data.objects['Studio floor'].hide_render=True
        scene.render.resolution_x=96;scene.render.resolution_y=96
        aim(camera,(2.7,-4,1.45),(0,0,c['height']*.51))
        scene.render.filepath=str(RENDERS/f'round-{args.revision}-{cid}-96px.png');bpy.ops.render.render(write_still=True)
    print('CAST_METRIC',json.dumps(stats[-1]),flush=True)
(RENDERS/f'round-{args.revision}-metrics.json').write_text(json.dumps(stats,indent=2)+'\n')
