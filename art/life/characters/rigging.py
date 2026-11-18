"""Shared humanoid, analytic grounded walk, and authored social actions (Z up)."""
import math
import bpy
from mathutils import Vector, Quaternion
from modeling import shorten_z

STRIDE = 1.25
WALK_SPEED = 3.0
WALK_DURATION = STRIDE / WALK_SPEED
FPS = 120


def rig(mesh, height, leg_scale=.91):
    bpy.ops.object.armature_add()
    arm = bpy.context.object
    arm.name = 'LifeRig'
    bpy.ops.object.mode_set(mode='EDIT')
    arm.data.edit_bones.remove(arm.data.edit_bones[0])
    def bone(name, head, tail, parent=None):
        b = arm.data.edit_bones.new(name); b.head=head; b.tail=tail
        if parent: b.parent=arm.data.edit_bones[parent]
        return b
    bone('root',(0,0,0),(0,0,.1))
    bone('hips',(0,0,.52),(0,0,.62),'root')
    bone('chest',(0,0,.62),(0,0,.86),'hips')
    bone('neck',(0,0,.86),(0,0,.93),'chest')
    bone('head',(0,0,.93),(0,0,1.13),'neck')
    for side,s in [('R',-1),('L',1)]:
        bone('upper_arm_'+side,(s*.145,0,.845),(s*.22,0,.68),'chest')
        bone('forearm_'+side,(s*.22,0,.68),(s*.25,0,.51),'upper_arm_'+side)
        bone('hand_'+side,(s*.25,0,.51),(s*.25,0,.44),'forearm_'+side)
        bone('thigh_'+side,(s*.085,0,.52),(s*.085,0,.29),'hips')
        bone('shin_'+side,(s*.085,0,.29),(s*.085,0,.065),'thigh_'+side)
        bone('foot_'+side,(s*.085,0,.065),(s*.085,-.12,.065),'shin_'+side)
    bone('wrist_socket',(-.25,-.045,.531),(-.25,-.085,.531),'hand_R').use_deform=False
    for b in arm.data.edit_bones:
        b.head.z=shorten_z(b.head.z,leg_scale);b.tail.z=shorten_z(b.tail.z,leg_scale)
    bpy.ops.object.mode_set(mode='OBJECT')
    mod=mesh.modifiers.new('Humanoid skin','ARMATURE'); mod.object=arm
    mesh.parent=arm
    # Cast-specific height includes hair/hat/bun; player is exactly 1.15.
    top=max(v.co.z for v in mesh.data.vertices); bottom=min(v.co.z for v in mesh.data.vertices)
    factor=height/(top-bottom)
    points = [p for key in mesh.data.shape_keys.key_blocks for p in key.data] if mesh.data.shape_keys else mesh.data.vertices
    for v in points: v.co.z-=bottom; v.co*=factor
    bpy.context.view_layer.objects.active=arm
    bpy.ops.object.mode_set(mode='EDIT')
    for b in arm.data.edit_bones:
        b.head.z-=bottom;b.tail.z-=bottom;b.head*=factor;b.tail*=factor
    bpy.ops.object.mode_set(mode='OBJECT')
    return arm, factor


def actions(arm, mesh, factor):
    scene=bpy.context.scene;scene.render.fps=FPS
    L1=arm.data.bones['thigh_L'].length
    L2=arm.data.bones['shin_L'].length
    stride=min(STRIDE,2.6*(L1+L2))
    duration_walk=stride/WALK_SPEED
    arm['walk_stride']=stride
    def reset():
        for b in arm.pose.bones:
            b.rotation_mode='QUATERNION';b.rotation_quaternion=Quaternion();b.location=(0,0,0);b.scale=(1,1,1)
    def rotate(name,x=0,y=0,z=0):
        b=arm.pose.bones[name];q=b.bone.matrix_local.to_quaternion()
        b.rotation_quaternion=q.inverted() @ (Quaternion((0,0,1),z) @ Quaternion((0,1,0),y) @ Quaternion((1,0,0),x)) @ q
    definitions=[('idle',7.6,32),('walk',duration_walk,50),('talk',1.4,14),('listen',3.8,16),('wave',1.25,15),('wrist_check',.45,9)]
    for name,duration,steps in definitions:
        arm.animation_data_create();action=bpy.data.actions.new(name);arm.animation_data.action=action
        for i in range(steps+1):
            t=i/steps;seconds=t*duration;reset()
            for side,sign in [('R',-1),('L',1)]:
                rotate('upper_arm_'+side,y=sign*.12)
                rotate('forearm_'+side,x=-.15)
            if name in ('idle','listen'):
                breath=math.sin(seconds*math.tau/3.8)
                arm.pose.bones['chest'].scale.y=1+.008*breath
                if name=='idle':
                    shift=.009*math.sin(t*math.tau)
                    arm.pose.bones['hips'].location.x=shift*factor
                    rotate('hips',z=.018*math.sin(t*math.tau))
                    rotate('chest',z=-.018*math.sin(t*math.tau))
            elif name=='walk':
                # Solve in final world units; cap stride by this body's leg reach.
                # Shorter bodies retain the authored speed through a shorter loop.
                ankle=arm.data.bones['foot_L'].head_local.z
                # The short stylized legs lower their center of mass at long contacts.
                contact_height=ankle+math.sqrt((L1+L2-.004)**2-(stride/4)**2)
                hip=contact_height+.065*math.sin(t*math.tau)**2
                rest_hip=arm.data.bones['hips'].head_local.z
                arm.pose.bones['hips'].location.y=hip-rest_hip
                for side,offset in [('L',0),('R',.5)]:
                    p=(t+offset)%1
                    if p<.5:
                        fy=-stride/4+stride*p;fz=ankle
                    else:
                        u=(p-.5)*2;fy=stride/4-stride/2*(u*u*(3-2*u));fz=ankle+.080*math.sin(math.pi*u)
                    dz=hip-fz;d=math.hypot(fy,dz)
                    knee=math.pi-math.acos(max(-1,min(1,(L1*L1+L2*L2-d*d)/(2*L1*L2))))
                    a=math.atan2(fy,dz)-math.acos(max(-1,min(1,(L1*L1+d*d-L2*L2)/(2*L1*d))))
                    rotate('thigh_'+side,x=a)
                    rotate('shin_'+side,x=knee)
                    rotate('foot_'+side,x=-a-knee)
                    rotate('upper_arm_'+side,x=-.26*math.cos(p*math.tau),y=(-1 if side=='R' else 1)*.08)
                    rotate('forearm_'+side,x=-.20)
            elif name=='talk':
                # One complete utterance beat, never an endlessly alternating arm gesture.
                def ease(a,b):
                    v=max(0,min(1,(seconds-a)/(b-a)));return v*v*(3-2*v)
                rise=ease(0,.5)*(1-ease(1,1.4))
                rotate('upper_arm_R',x=-.42*rise,y=.16*rise)
                rotate('forearm_R',x=-.9*rise,z=-.35*rise)
                rotate('hand_R',y=-.6*rise)
                rotate('head',x=.10*math.exp(-((seconds-1)/.14)**2))
            elif name=='wave':
                envelope=min(1,seconds/.25)*max(0,min(1,(1.25-seconds)/.3))
                envelope=envelope*envelope*(3-2*envelope)
                rotate('upper_arm_R',x=-.5*envelope,y=.35*envelope)
                rotate('forearm_R',x=-1.8*envelope)
                rotate('hand_R',y=.21*math.sin((seconds-.25)*math.tau/.5)*envelope)
            elif name=='wrist_check':
                u=min(1,seconds/.30);u=u*u*(3-2*u)
                rotate('upper_arm_R',x=-.57*u,y=.13*u)
                rotate('forearm_R',x=-1.38*u,z=-.30*u)
                rotate('hand_R',y=-.78*max(0,(seconds-.3)/.15))
                rotate('head',x=.17*u)
            frame=1+seconds*FPS
            for b in arm.pose.bones:
                if b.name in ('root','wrist_socket'):continue
                b.keyframe_insert(data_path='rotation_quaternion',frame=frame,group=b.name)
                if b.name in ('hips','chest'):
                    b.keyframe_insert(data_path='location',frame=frame,group=b.name)
                    b.keyframe_insert(data_path='scale',frame=frame,group=b.name)
        # Keep named NLA strips: glTF exporter exports one action per strip.
        track=arm.animation_data.nla_tracks.new();track.name=name
        strip=track.strips.new(name,1,action);strip.name=name;track.mute=True
    arm.animation_data.action=bpy.data.actions['idle'];reset();scene.frame_set(1);bpy.context.view_layer.update()
