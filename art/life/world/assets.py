"""Authored kit; all origins are at ground center, front faces Blender -Y / glTF +Z."""
import math
from meshkit import Model

def make_assets(mats, iteration):
    models=[]
    def model(name):
        m=Model(name,mats);models.append(m);return m
    def column(m,x,y,height,r=.13,z=0):
        m.box((x,y,z+.07),(r*2.6,r*2.6,.14),'ivory',.015)
        m.cylinder((x,y,z+.14),(x,y,z+height-.16),r,'ivory',12,top=r*.87)
        m.box((x,y,z+height-.08),(r*2.7,r*2.7,.16),'ivory',.015)
    def opening(m,x,y,width=1.05,height=1.45,depth=.24):
        spring=height-width/2
        m.arch(x,y,spring,width/2+.12,.12,depth)
        for side in [-1,1]:m.box((x+side*(width/2+.06),y,spring/2),(.12,depth,spring),'ivory')
    def window(m,x,y,z):
        m.box((x,y,z),(.5,.055,.7),'dark')
        m.box((x,y-.025,z-.38),(.65,.16,.09),'ivory',.015)
        for side in [-1,1]:m.box((x+side*.36,y-.035,z),(.18,.07,.72),'green',.01)
        m.box((x,y-.04,z),(.035,.04,.7),'ivory')
    def garden(m,x,y,z,width=1.0):
        for i in [-1,0,1]:m.blob((x+i*width*.29,y,z),(.27,.2,.18),'leaf',2 if iteration>1 else 1)
        m.flowers(x,y-.18,z+.12,.075,3)
    def seated_statue(m,z=0,scale=1):
        # Deliberately coarse draped figure, not a second character pipeline.
        s=scale
        m.box((0,.04,z+.2*s),(.7*s,.5*s,.4*s),'ivory',.03)
        m.blob((0,-.08*s,z+.53*s),(.38*s,.36*s,.3*s),'ivory',1)
        m.blob((0,.03*s,z+.94*s),(.23*s,.17*s,.43*s),'ivory',1)
        m.blob((0,-.01*s,z+1.36*s),(.19*s,.18*s,.23*s),'ivory',1)
        m.blob((0,.04*s,z+1.52*s),(.22*s,.19*s,.12*s),'stone',1)
        for side in [-1,1]:m.cylinder((side*.19*s,0,z+1.1*s),(side*.25*s,-.35*s,z+.85*s),.07*s,'ivory',6)

    m=model('palazzo-base')
    m.box((0,.16,.87),(3.6,2.48,1.74),'ochre',.025)
    # Real open-front portico and a recessed rear wall; three 1.45-high doors.
    for x in [-1.17,0,1.17]:
        opening(m,x,-1.29,width=.92,height=1.45,depth=.3)
        m.box((x,-1.03,.67),(.73,.035,1.34),'dark')
    m.box((0,-1.3,1.64),(3.6,.32,.26),'stone',.02)
    m.box((0,0,.055),(3.7,2.9,.11),'ivory',.015)

    m=model('palazzo-floor')
    m.box((0,0,.7),(3.6,2.8,1.4),'ochre',.03)
    for x in [-1.18,0,1.18]:window(m,x,-1.425,.72)
    for x in [-1.18,0,1.18]:window(m,x,1.425,.72)
    m.box((0,0,.055),(3.68,2.88,.11),'ivory',.015)
    m.box((0,-1.52,.22),(1.0,.32,.15),'clay',.015);garden(m,0,-1.53,.37,.8)

    m=model('palazzo-cornice')
    m.box((0,0,.07),(3.7,2.9,.14),'stone',.02);m.box((0,0,.18),(3.86,3.06,.1),'ivory',.025)
    m=model('palazzo-roof')
    m.roof(3.92,3.12,.7,0);m.box((0,0,.7),(.14,3.2,.12),'clay',.035)
    m.box((.95,.5,.52),(.25,.28,.65),'stone',.02)

    m=model('arcade')
    for x in [-1.45,0,1.45]:opening(m,x,0,1.18,2.2,.48)
    m.box((0,0,2.34),(4.5,.54,.3),'stone',.025)
    m.box((0,0,2.54),(4.65,.7,.13),'ivory',.025)
    for x in [-2.15,2.15]:m.box((x,0,.8),(.25,.55,1.6),'stone',.015)

    m=model('domed-church')
    m.box((0,.35,1.35),(6,7,2.7),'ivory',.05);m.roof(6.3,7.2,.6,2.7)
    m.box((0,-3.25,1.55),(6.2,.3,3.1),'stone',.03)
    for x in [-2.25,-.9,.9,2.25]:column(m,x,-3.5,2.5,.13)
    m.roof(6.3,.5,.8,2.95,'ivory');opening(m,0,-3.46,1.1,1.65,.2)
    m.cylinder((0,.5,2.8),(0,.5,4.6),1.65,'stone',16)
    for i in range(12):
        a=i*math.tau/12;m.box((1.68*math.cos(a),.5+1.68*math.sin(a),4.05),(.24,.2,.65),'dark')
    # Lathed segmented hemisphere.
    verts=[];faces=[];n=16;rings=6
    for j in range(rings+1):
        a=j*math.pi/2/rings
        for i in range(n):verts.append((1.82*math.cos(a)*math.cos(i*math.tau/n),.5+1.82*math.cos(a)*math.sin(i*math.tau/n),4.55+1.72*math.sin(a)))
    for j in range(rings):
        for i in range(n):faces.append((j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i))
    m.mesh(verts,faces,'clay',smooth=True)
    m.cylinder((0,.5,6.2),(0,.5,6.8),.28,'ivory',10)
    m.blob((0,.5,6.85),(.35,.35,.2),'stone',1)
    m.box((0,.5,7.12),(.06,.06,.4),'ivory');m.box((0,.5,7.2),(.3,.06,.06),'ivory')

    m=model('glass-tower')
    # Transparent shell and opaque mullions; one laurel composed of broad leaves.
    m.mesh([(-1.4,-1.4,0),(1.4,-1.4,0),(1.4,1.4,0),(-1.4,1.4,0),(-1.4,-1.4,13),(1.4,-1.4,13),(1.4,1.4,13),(-1.4,1.4,13)],[(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7),(4,5,6,7)],'glass',1)
    for x in [-1.4,0,1.4]:
        for y in [-1.4,1.4]:m.box((x,y,6.5),(.08,.08,13),'ivory')
    for z in [0,2.6,5.2,7.8,10.4,13]:m.box((0,0,z),(2.95,2.95,.12),'ivory',.02)
    for side in [-1,1]:
        for i in range(6):
            a=.3+i*.24;x=side*(.4+math.sin(a)*.5);z=10.1+i*.24
            # Leaf-shaped emissive quads, mirrored laurel stays under 400 tris.
            m.mesh([(x,-1.47,z),(x+side*.2,-1.47,z+.18),(x+side*.13,-1.47,z+.37),(x-side*.05,-1.47,z+.2)],[(0,1,2,3)],'cyan',3)

    m=model('fountain')
    m.ring(0,1.65,1.35,.36,'stone',16);m.ring(.36,1.73,1.32,.12,'ivory',16)
    m.cylinder((0,0,.12),(0,0,.22),1.33,'water',16)
    m.cylinder((0,.15,.2),(0,.15,.85),.45,'stone',12)
    seated_statue(m,.85,.85)
    for side in [-1,1]:
        verts=[]
        for i in range(7):
            t=i/6;x=side*(.32+t*.95);z=1.38-.95*t*t
            verts.extend([(x,-.14,z),(x,.02,z)])
        m.mesh(verts,[(i*2,i*2+1,i*2+3,i*2+2) for i in range(6)],'water')

    m=model('umbrella-pine')
    m.cylinder((0,0,0),(.12,.04,2.1),.14,'wood',8,top=.09)
    count=6 if iteration==1 else 8
    for i in range(count):
        a=i*math.tau/count;r=.95 if iteration==1 else 1.25;x=r*math.cos(a);y=r*math.sin(a)
        m.cylinder((.1,0,1.6),(x,y,2.75),.065,'wood',6,top=.035)
        m.blob((x,y,2.85+.15*math.sin(i*2.4)),(.98,.85,.36 if iteration==1 else .46),'leaf' if i%3 else 'green',2 if iteration>1 else 1)

    m=model('plane-tree')
    m.cylinder((0,0,0),(0,0,1.65),.12,'stone',8,top=.065)
    for i in range(5):
        a=i*math.tau/5;x=.62*math.cos(a);y=.62*math.sin(a)
        m.cylinder((0,0,1.3),(x,y,2),.04,'wood',6)
        m.blob((x,y,2.2+.25*math.sin(i)),(.75,.65,.75),'leaf',2 if iteration>1 else 1)

    m=model('cypress')
    m.cylinder((0,0,0),(0,0,.55),.07,'wood',8)
    for i in range(4):m.blob((math.sin(i)*.07,0,.9+i*.62),(.3-i*.035,.28-i*.02,.85),'green' if i%2 else 'leaf',1)

    m=model('flower-planter')
    m.box((0,0,.16),(1.1,.44,.32),'stone')
    for i in [-1,0,1]:m.blob((i*.31,0,.4),(.3,.22,.24),'leaf',2 if iteration>1 else 1)
    m.flowers(0,-.23,.54,.085,3)

    m=model('ivy-module')
    for strip in range(3):
        for i in range(3):m.blob(((strip-1)*.28+math.sin(i+strip)*.04,-i*.025,-i*.22),(.21,.1,.2 if iteration==1 else .24),'leaf' if strip%2 else 'green',1)
    m.flowers(0,-.13,.1,.08,3)

    m=model('rita-stall')
    for x in [-1.36,1.36]:
        for y in [-.85,.85]:m.box((x,y,.94),(.055,.055,1.88),'wood')
    m.box((0,-.62,.3),(2.65,.52,.6),'wood',.02)
    m.box((0,-.62,.64),(2.78,.64,.08),'wood',.015)
    for i in range(10):
        x=-1.5+(i+.5)*.3
        m.mesh([(x-.15,-1.03,1.8),(x+.15,-1.03,1.8),(x+.15,1.03,2.02),(x-.15,1.03,2.02)],[(0,1,2,3)],'coral' if i%2 else 'ivory')
        m.mesh([(x-.15,-1.03,1.8),(x-.15,-1.03,1.68),(x+.15,-1.03,1.68),(x+.15,-1.03,1.8)],[(0,1,2,3)],'coral' if i%2 else 'ivory')
    for side in [-1,1]:
        m.box((side*.95,-.62,.72),(.56,.43,.12),'clay')
        for i in range(2):m.blob((side*.95+(i-.5)*.2,-.62,.85),(.12,.12,.12),'fruit' if side<0 else 'leaf',1)

    m=model('monorail-track');m.box((0,0,0),(.9,6,.24),'ivory',.025)
    for x in [-.37,.37]:m.box((x,0,.14),(.045,6,.04),'dark')
    m=model('monorail-pylon');m.cylinder((0,0,0),(0,0,5),.2,'stone',8,top=.13);m.box((0,0,4.95),(.9,.4,.18),'ivory',.04)
    m=model('train-car')
    m.box((0,0,.43),(.85,2.2,.8),'ivory',.16)
    for x in [-.431,.431]:
        m.mesh([(x,-.85,.38),(x,.85,.38),(x,.85,.68),(x,-.85,.68)],[(0,1,2,3)],'dark')
        m.mesh([(x,-.92,.23),(x,.92,.23),(x,.92,.27),(x,-.92,.27)],[(0,1,2,3)],'cyan',3)
    m.box((0,-1.105,.48),(.58,.01,.28),'dark')

    m=model('pod')
    m.blob((0,0,.35),(.48,.8,.3),'ivory',2)
    m.mesh([(-.37,-.5,.38),(.37,-.5,.38),(.3,-.34,.6),(-.3,-.34,.6)],[(0,1,2,3)],'dark')
    m.cylinder((0,0,.06),(0,0,.1),.29,'cyan',10,kind=3)
    m=model('drone')
    m.box((0,0,.13),(.25,.25,.26),'wood',.015)
    for x in [-.23,.23]:
        for y in [-.23,.23]:
            m.cylinder((0,0,.3),(x,y,.3),.023,'dark',5)
            m.cylinder((x,y,.3),(x,y,.32),.15,'dark',8)
    m.mesh([(-.1,-.126,.14),(.1,-.126,.14),(.1,-.126,.2),(-.1,-.126,.2)],[(0,1,2,3)],'cyan',3)
    m=model('holo-sign')
    m.mesh([(-.45,0,0),(.45,0,0),(.45,0,.65),(-.45,0,.65)],[(0,1,2,3)],'cyan',2)
    # Cup: silhouette and handle, no raster label.
    m.mesh([(-.23,-.015,.37),(.18,-.015,.37),(.12,-.015,.14),(-.16,-.015,.14)],[(0,1,2,3)],'cyan',3)
    m.arch(.18,-.015,.25,.12,.025,.02,'cyan',8)
    # Reclassify cup handle as emissive.
    m.kinds[-34:]=[3]*34
    m=model('charging-pole');m.cylinder((0,0,0),(0,0,1),.07,'ivory',10,top=.055);m.cylinder((0,0,.77),(0,0,.82),.072,'cyan',10,kind=3)

    m=model('column-monument')
    for i in range(5):m.box((0,0,.065+i*.13),(4.5-i*.22,2.9-i*.15,.13),'ivory',.015)
    for x in [-1.35,-.45,.45,1.35]:column(m,x,0,2.4,.14,z=.65)
    m.box((0,0,3.12),(3.55,1.6,.22),'stone',.02);m.roof(3.8,1.7,.65,3.23,'ivory')
    m.blob((0,0,4.15),(.1,.1,.3),'ivory',1);m.blob((0,0,4.5),(.12,.1,.14),'ivory',1)
    for side in [-1,1]:m.mesh([(side*.05,0,4.25),(side*.6,0,4.65),(side*.4,0,4.25)],[(0,1,2)],'ivory')

    m=model('bridge')
    for x in [-2.05,0,2.05]:m.arch(x,0,-1.08,1.08,.22,2.3,'stone',12)
    for x in [-3.15,-1.025,1.025,3.15]:m.box((x,0,-1.2),(.25,2.3,2.4),'stone',.025)
    m.box((0,0,.07),(6.6,2.7,.14),'ivory',.025)
    for y in [-1.25,1.25]:m.box((0,y,.35),(6.6,.22,.55),'stone',.03);m.box((0,y,.66),(6.7,.3,.09),'ivory',.025)

    m=model('embankment-wall')
    m.box((0,0,-1.21),(.4,4,2.78),'stone',.025);m.box((0,0,.22),(.58,4.02,.16),'ivory',.025)
    m.box((0,0,.5),(.32,4,.5),'stone',.02);m.box((0,0,.78),(.45,4.04,.1),'ivory',.02)
    for z in [-1.8,-1.05,-.3]:m.box((-.205,0,z),(.015,3.9,.025),'rose')

    m=model('paving-rosette')
    m.ring(.005,2,1.91,.012,'rose',16);m.ring(.005,1.78,1.73,.012,'rose',16)
    for i in range(8):
        a=i*math.tau/8
        def point(r,off):return (r*math.cos(a+off),r*math.sin(a+off),.015)
        m.mesh([point(.12,0),point(.85,-.2),point(1.56,0),point(.85,.2)],[(0,1,2,3)],'rose')

    m=model('forum-ruin')
    m.box((0,0,.17),(5,2.6,.34),'stone',.025)
    for x,h in [(-1.7,2.5),(-.6,2.15),(.6,2.45),(1.7,1.5)]:column(m,x,0,h,.14,z=.34)
    m=model('forum-hologram')
    for x,h in [(-1.7,2.5),(-.6,2.15),(.6,2.45),(1.7,1.5)]:m.cylinder((x,0,.34+h),(x,0,3),.13,'cyan',10,kind=2)
    m.mesh([(-2.2,-.28,3),(2.2,-.28,3),(2.2,.28,3),(-2.2,.28,3),(-2.2,-.28,3.25),(2.2,-.28,3.25),(2.2,.28,3.25),(-2.2,.28,3.25)],[(0,1,5,4),(3,7,6,2),(4,5,6,7)],'cyan',2)
    m.mesh([(-2.4,-.3,3.25),(2.4,-.3,3.25),(0,-.3,4.05)],[(0,1,2)],'cyan',2)

    m=model('bench')
    m.box((0,0,.32),(1.05,.4,.1),'wood',.02);m.box((0,.17,.58),(1.05,.08,.4),'wood',.02)
    for x in [-.4,.4]:m.box((x,0,.14),(.08,.35,.28),'dark')
    m=model('cafe-table')
    m.cylinder((0,0,0),(0,0,.53),.04,'dark',6);m.cylinder((0,0,.53),(0,0,.58),.36,'ivory',10)
    for x in [-.55,.55]:
        m.box((x,0,.29),(.28,.3,.06),'green');m.box((x,.14,.48),(.28,.04,.36),'green')
        for y in [-.1,.1]:m.box((x,y,.14),(.04,.04,.28),'dark')
    m.cylinder((0,0,.58),(0,0,1.6),.018,'wood',6)
    m.cylinder((0,0,1.6),(0,0,1.85),.75,'ivory',10,top=.05)
    m=model('crate');m.box((0,0,.14),(.4,.32,.28),'wood',.015)
    for x in [-.1,.1]:m.blob((x,0,.3),(.08,.08,.08),'fruit',1)
    return models
