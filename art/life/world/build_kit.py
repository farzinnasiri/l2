"""Run with Blender 5.2.2 --background --python ... -- --iteration 3."""
import argparse
import json
import math
from pathlib import Path
import sys
import bpy

HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE))
from meshkit import materials
from assets import make_assets
from export_glb import write_glb
from render_kit import render_evidence

def textures(root):
    root.mkdir(parents=True,exist_ok=True)
    for name in ['travertine-paving','river-water']:
        image=bpy.data.images.new(name,width=512,height=512,alpha=False)
        values=[]
        for y in range(512):
            for x in range(512):
                u=x/511;v=y/511
                if name=='travertine-paving':
                    # Periodic broad slab joints plus fine low-contrast pores.
                    joint=min(abs(math.sin(math.tau*u)),abs(math.sin(math.tau*v)))
                    grain=math.sin(math.tau*(u*23+v*17))*math.sin(math.tau*(u*11-v*29))
                    delta=(-.035 if joint<.017 else 0)+grain*.009
                    color=(.73+delta,.635+delta,.49+delta)
                else:
                    wave=math.sin(math.tau*(u*2+v*3)+.45*math.sin(math.tau*u))
                    ribbon=max(0,wave)**16*.07
                    color=(.18+ribbon,.43+ribbon,.47+ribbon)
                values.extend((*color,1))
        image.pixels.foreach_set(values);image.filepath_raw=str(root/(name+'.png'));image.file_format='PNG';image.save()

def main():
    if bpy.app.version[:3]!=(5,2,2):raise RuntimeError('Pinned Blender version is 5.2.2')
    args=argparse.ArgumentParser();args.add_argument('--iteration',type=int,choices=[1,2,3,4],default=4);args.add_argument('--no-renders',action='store_true')
    options=args.parse_args(sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else [])
    root=HERE.parents[2];out=root/'public/life/world';out.mkdir(parents=True,exist_ok=True)
    renders=root/'design-explorations/life-episode/art-2/world/renders'/('iteration-'+str(options.iteration));renders.mkdir(parents=True,exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.render.threads_mode='FIXED';bpy.context.scene.render.threads=4
    mats=materials();models=make_assets(mats,options.iteration)
    strength={1:.14,2:.36,3:.26,4:.26}[options.iteration]
    objects=[m.finish(strength,12) for m in models]
    report=[]
    for o in objects:
        o.data.calc_loop_triangles();count=len(o.data.loop_triangles)
        budget=900 if o.name in ['umbrella-pine','plane-tree','cypress'] else 1500 if o.name.startswith('palazzo') else 6000 if o.name in ['arcade','domed-church','glass-tower','fountain','column-monument','bridge','forum-ruin','forum-hologram'] else 400
        if count>budget:raise RuntimeError(f'{o.name}: {count} triangles exceeds {budget}')
        report.append({'id':o.name,'triangles':count,'budget':budget,'dimensions':[round(v,4) for v in o.dimensions]})
    write_glb(out/'kit.glb',objects)
    size=(out/'kit.glb').stat().st_size
    if size>2_500_000:raise RuntimeError(f'Kit exceeds 2.5 MB: {size}')
    manifest={'blender':'5.2.2','iteration':options.iteration,'playerHeight':1.15,'bytes':size,'ao':{'method':'asset-local BVH hemisphere ray bake plus ground plane','rays':12,'radius':.8,'strength':strength},'assets':report}
    (out/'manifest.json').write_text(json.dumps(manifest,indent=2)+'\n')
    (renders/'manifest.json').write_text(json.dumps(manifest,indent=2)+'\n')
    textures(root/'public/life/textures')
    print('WORLD_KIT',json.dumps({'assets':len(report),'triangles':sum(r['triangles'] for r in report),'bytes':size}),flush=True)
    if not options.no_renders:render_evidence(objects,mats,renders,options.iteration)

main()
