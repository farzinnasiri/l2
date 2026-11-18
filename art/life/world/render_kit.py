"""Small Eevee evidence renders, using the same baked meshes as kit.glb."""
import math
import bpy
from mathutils import Vector
from meshkit import Model

def render_evidence(objects,mats,output,iteration):
    scene=bpy.context.scene;scene.render.engine='BLENDER_EEVEE'
    scene.eevee.taa_render_samples=16
    scene.render.resolution_percentage=100
    scene.render.image_settings.file_format='PNG'
    if scene.world is None:scene.world=bpy.data.worlds.new('Roma daylight')
    scene.world.color=(.55,.7,.85)
    scene.world.use_nodes=True
    scene.world.node_tree.nodes['Background'].inputs[0].default_value=(.12,.47,.95,1)
    scene.world.node_tree.nodes['Background'].inputs[1].default_value=.8
    scene.view_settings.view_transform='Standard' if iteration>=4 else 'AgX'
    scene.view_settings.exposure=-.5 if iteration>=4 else 0
    bpy.ops.object.light_add(type='SUN',location=(0,-5,12));sun=bpy.context.object
    sun.data.energy=2 if iteration>=4 else 3;sun.data.color=(1,.91,.77);sun.data.angle=math.radians(12);sun.rotation_euler=(math.radians(55),math.radians(-15),math.radians(-25))
    bpy.ops.object.light_add(type='AREA',location=(0,0,12));fill=bpy.context.object
    fill.data.energy=900;fill.data.shape='DISK';fill.data.size=20
    bpy.ops.object.camera_add();camera=bpy.context.object;scene.camera=camera
    def aim(p,target,orthographic=None):
        camera.location=p;camera.rotation_euler=(Vector(target)-camera.location).to_track_quat('-Z','Y').to_euler()
        camera.data.type='ORTHO' if orthographic else 'PERSP'
        if orthographic:camera.data.ortho_scale=orthographic
        else:camera.data.sensor_fit='VERTICAL';camera.data.sensor_height=32;camera.data.lens=24
        camera.data.clip_end=250
    def render(name,width=1024,height=1024):
        scene.render.resolution_x=width;scene.render.resolution_y=height
        scene.render.filepath=str(output/name);bpy.ops.render.render(write_still=True)
    for o in objects:o.hide_render=True
    display=[]
    for i,obj in enumerate(objects):
        c=obj.copy();c.data=obj.data;bpy.context.collection.objects.link(c);c.hide_render=False
        extent=max(obj.dimensions);s=2.7/max(extent,.1);c.scale=(s,)*3
        c.location=((i%6-2.5)*3.9,(i//6)*4.4,0);display.append(c)
        bpy.ops.object.text_add(location=(c.location.x,c.location.y-1.85,.02),rotation=(0,0,0))
        label=bpy.context.object;label.data.body=obj.name;label.data.align_x='CENTER';label.data.size=.27;display.append(label)
        ink=bpy.data.materials.get('catalog-ink')
        if ink is None:ink=bpy.data.materials.new('catalog-ink');ink.diffuse_color=(.025,.035,.045,1)
        label.data.materials.append(ink)
    ground=Model('catalog-floor',mats);ground.box((0,9,-.12),(27,28,.15),'ivory');floor=ground.finish(0,1)
    for angle,name in [(0,'front'),(math.pi/2,'right'),(math.pi,'back'),(3*math.pi/2,'left')]:
        for c in display:
            if c.type=='MESH':c.rotation_euler.z=angle
        aim((17,-20,27),(0,9,.3),31)
        render('turnaround-'+name+'.png')
    for o in display+[floor]:bpy.data.objects.remove(o,do_unlink=True)
    prototypes={o.name:o for o in objects};placed=[]
    def asset(name,p,scale=1,turn=0):
        o=prototypes[name].copy();o.data=prototypes[name].data;bpy.context.collection.objects.link(o)
        o.location=p;o.scale=(scale,)*3 if isinstance(scale,(int,float)) else scale;o.rotation_euler.z=turn;o.hide_render=False;placed.append(o);return o
    def house(x,y,floors=2,turn=0,scale=1):
        asset('palazzo-base',(x,y,0),scale,turn)
        for n in range(floors):asset('palazzo-floor',(x,y,scale*(1.8+n*1.4)),scale,turn)
        z=scale*(1.8+floors*1.4);asset('palazzo-cornice',(x,y,z),scale,turn);asset('palazzo-roof',(x,y,z+.26*scale),scale,turn)
    ground=Model('vignette-ground',mats)
    for x in range(-20,21,2):
        for y in range(-12,29,2):
            ground.box((x,y,-.065),(1.995,1.995,.1),'stone')
    ground_obj=ground.finish(.05,2);placed.append(ground_obj)
    asset('fountain',(-4,1,0));asset('paving-rosette',(.7,2,0));asset('rita-stall',(4,3,0))
    for y in [3,7.6,12.2]:asset('arcade',(-7,y,0),1,math.pi/2)
    for x,y in [(-9,7),(-9,12),(8,8),(8,13)]:house(x,y,2)
    asset('domed-church',(-1,18,0),1.2);asset('column-monument',(5,14,0),1.25);asset('glass-tower',(11,23,0),1)
    for x in [-18,-12,-6,0,6,12,18]:
        asset('monorail-track',(x,16,5),1,math.pi/2);asset('monorail-pylon',(x,16,0))
    for x in [-2.3,0,2.3]:asset('train-car',(x,16,5.18),1,math.pi/2)
    for p in [(-8,-1,0),(-7,10,0),(4,10,0),(12,18,0)]:asset('umbrella-pine',p,1.2 if iteration>1 else 1)
    for x,y in [(-5,14),(3,19),(7,17)]:asset('cypress',(x,y,0),1.3)
    for x,y in [(-7,-3),(-5,6),(6,-1),(6,5),(-6,9),(3,13)]:asset('flower-planter',(x,y,0),1.25)
    for y in [3,7.6,12.2]:asset('ivy-module',(-6.7,y,2.6),1,math.pi/2)
    for x,y in [(-5,4),(-5,8)]:asset('cafe-table',(x,y,0))
    asset('holo-sign',(-6.65,5,1.4),1,math.pi/2);asset('pod',(2,18,8))
    # Unrigged scale proxies live only in evidence renders, never in the game GLB.
    for name,p,shirt in [('player-proxy',(3,-4,0),'ivory'),('seller-proxy',(4,3.2,0),'coral')]:
        m=Model(name,mats);m.blob((p[0],p[1],.65),(.2,.12,.28),shirt,1);m.blob((p[0],p[1],1),(.18,.17,.15),'ochre',2)
        for dx in [-.09,.09]:m.cylinder((p[0]+dx,p[1],.05),(p[0]+dx,p[1],.5),.06,'dark',6)
        placed.append(m.finish(.18,8))
    aim((4.5,-7,2.8),(3,-3,1.55));render('piazza.png',1024,576)
    for o in placed:bpy.data.objects.remove(o,do_unlink=True)
    placed.clear()
    # River proof: street at z=0, water -2.1, bridge deck exactly at street level.
    m=Model('river-floor',mats);m.box((-3,-1,-.1),(7,36,.2),'stone');m.box((9,0,-.1),(4,36,.2),'stone')
    m.mesh([(0,-22,-2.1),(6.6,-22,-2.1),(6.6,30,-2.1),(0,30,-2.1)],[(0,1,2,3)],'water');placed.append(m.finish(.12,8))
    for y in range(-16,25,4):
        for x in [0,6.6]:asset('embankment-wall',(x,y,0))
    asset('bridge',(3.3,10,-.07))
    for y in [-8,0,8,16]:
        asset('umbrella-pine',(-4.5,y,0),1.3);asset('plane-tree',(-2.5,y+4,0),1.1)
        asset('flower-planter',(-.65,y+1,0),.9)
        house(10,y+3,2)
    for y in [0,7,14,21]:house(-7,y,2,turn=math.pi/2)
    for x in [-6,0,6,12]:asset('monorail-track',(x,15,5),1,math.pi/2);asset('monorail-pylon',(x,15,0))
    for x in [1,3.3,5.6]:asset('train-car',(x,15,5.18),1,math.pi/2)
    asset('domed-church',(10,25,0));asset('glass-tower',(13,32,0))
    aim((-1.7,-9,2.8),(-.9,-5,1.5));render('river.png',1024,576)
