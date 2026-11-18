"""Small Blender mesh recipes; dimensions are in the cast's 1.15-unit scale."""
import math
import bmesh
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

PALETTE = {
    'ivory': '#F1E5CF', 'stone': '#DCC5A3', 'ochre': '#D3A16D',
    'clay': '#B9654A', 'rose': '#C88E7F', 'green': '#355C45',
    'leaf': '#75904F', 'pink': '#D95D8C', 'pinklight': '#EDA1B4',
    'wood': '#936B49', 'coral': '#DB816A', 'glass': '#6CAEB9',
    'dark': '#244F56', 'cyan': '#59D5EE', 'water': '#76B5BD',
    'fruit': '#C84B38', 'soil': '#6B4F36',
}

def linear(hex_color):
    c = [int(hex_color[i:i+2], 16) / 255 for i in (1, 3, 5)]
    return tuple(v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4 for v in c)

def materials():
    result = []
    for name, alpha, emission in [('paint', 1, 0), ('glass', .26, 0), ('hologram', .18, 1.1), ('light', 1, 1.5)]:
        mat = bpy.data.materials.new('world-' + name)
        mat.use_nodes = True
        nodes = mat.node_tree.nodes
        bsdf = nodes.get('Principled BSDF')
        color = nodes.new('ShaderNodeVertexColor'); color.layer_name = 'Color'
        mat.node_tree.links.new(color.outputs['Color'], bsdf.inputs['Base Color'])
        bsdf.inputs['Roughness'].default_value = .86 if name == 'paint' else .4
        bsdf.inputs['Alpha'].default_value = alpha
        if emission:
            mat.node_tree.links.new(color.outputs['Color'], bsdf.inputs['Emission Color'])
            bsdf.inputs['Emission Strength'].default_value = emission
        if alpha < 1:
            mat.surface_render_method = 'DITHERED'
        result.append(mat)
    return result

class Model:
    def __init__(self, name, mats):
        self.name, self.mats = name, mats
        self.v, self.f, self.paint, self.kinds, self.smooth = [], [], [], [], []

    def mesh(self, verts, faces, color='stone', kind=0, smooth=False):
        start = len(self.v)
        self.v.extend(tuple(v) for v in verts)
        self.f.extend(tuple(start + i for i in face) for face in faces)
        self.paint.extend([linear(PALETTE.get(color, color))] * len(faces))
        self.kinds.extend([kind] * len(faces)); self.smooth.extend([smooth] * len(faces))

    def box(self, p, s, color='stone', bevel=0):
        bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
        for v in bm.verts: v.co = Vector((v.co.x*s[0], v.co.y*s[1], v.co.z*s[2]))
        if bevel:
            bmesh.ops.bevel(bm, geom=list(bm.edges), offset=min(bevel, min(s)*.18), segments=1, affect='EDGES')
        bm.verts.ensure_lookup_table(); bm.verts.index_update()
        self.mesh([v.co + Vector(p) for v in bm.verts], [[v.index for v in f.verts] for f in bm.faces], color)
        bm.free()

    def cylinder(self, a, b, r, color='stone', segments=10, top=None, kind=0):
        a, b = Vector(a), Vector(b); axis = (b-a).normalized()
        u = axis.cross(Vector((0, 1, 0)))
        if u.length < .01: u = axis.cross(Vector((1, 0, 0)))
        u.normalize(); v = axis.cross(u)
        verts = [p + (u*math.cos(i*math.tau/segments)+v*math.sin(i*math.tau/segments))*radius
                 for p, radius in [(a,r),(b,r if top is None else top)] for i in range(segments)]
        faces = [tuple(reversed(range(segments))), tuple(range(segments,segments*2))]
        faces += [(i,(i+1)%segments,(i+1)%segments+segments,i+segments) for i in range(segments)]
        self.mesh(verts, faces, color, kind, smooth=True)

    def blob(self, p, s, color='leaf', detail=1):
        bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=detail, radius=1)
        bm.verts.ensure_lookup_table(); bm.verts.index_update()
        self.mesh([(p[0]+v.co.x*s[0],p[1]+v.co.y*s[1],p[2]+v.co.z*s[2]) for v in bm.verts],
                  [[v.index for v in f.verts] for f in bm.faces], color)
        bm.free()

    def ring(self, z, outer, inner, height, color='ivory', segments=12):
        verts = [(r*math.cos(i*math.tau/segments),r*math.sin(i*math.tau/segments), zz)
                 for zz,r in [(z,outer),(z,inner),(z+height,outer),(z+height,inner)] for i in range(segments)]
        faces=[]
        for i in range(segments):
            j=(i+1)%segments
            faces.extend([(i,j,j+2*segments,i+2*segments), (i+segments,i+3*segments,j+3*segments,j+segments),
                          (i+2*segments,j+2*segments,j+3*segments,i+3*segments), (i,i+segments,j+segments,j)])
        self.mesh(verts,faces,color)

    def arch(self, x, y, z, radius, width, depth, color='ivory', segments=12):
        verts=[(x+math.cos(i*math.pi/segments)*r, y+dy, z+math.sin(i*math.pi/segments)*r)
               for dy,r in [(-depth/2,radius),(-depth/2,radius-width),(depth/2,radius),(depth/2,radius-width)] for i in range(segments+1)]
        n=segments+1; faces=[]
        for i in range(segments):
            j=i+1
            faces.extend([(i,j,j+n,i+n),(i+2*n,i+3*n,j+3*n,j+2*n),
                          (i,i+2*n,j+2*n,j),(i+n,j+n,j+3*n,i+3*n)])
        faces.extend([(0,n,3*n,2*n),(segments,segments+2*n,segments+3*n,segments+n)])
        self.mesh(verts,faces,color)

    def roof(self, width, depth, rise, z, color='clay'):
        self.mesh([(-width/2,-depth/2,z),(width/2,-depth/2,z),(0,-depth/2,z+rise),
                   (-width/2,depth/2,z),(width/2,depth/2,z),(0,depth/2,z+rise)],
                  [(0,2,1),(3,4,5),(0,3,5,2),(2,5,4,1),(0,1,4,3)],color)

    def flowers(self, x, y, z, radius=.09, count=3):
        # One 10-triangle, five-lobed silhouette per flower, facing the street.
        for k in range(count):
            cx=x+(k-(count-1)/2)*radius*1.45; cz=z+math.sin(k*2.1)*radius*.3
            segments=20
            verts=[(cx,y,cz)]+[(cx+radius*(.76+.24*math.cos(i*math.tau/segments*5))*math.cos(i*math.tau/segments),
                    y,cz+radius*(.76+.24*math.cos(i*math.tau/segments*5))*math.sin(i*math.tau/segments)) for i in range(segments)]
            # Both sides are explicit: the shared opaque paint stays FrontSide at runtime.
            front=[(0,1+i,1+(i+1)%segments) for i in range(segments)]
            self.mesh(verts,front+[tuple(reversed(f)) for f in front],'pinklight' if k%2 else 'pink')

    def finish(self, ao_strength=.26, rays=12):
        mesh=bpy.data.meshes.new(self.name);mesh.from_pydata(self.v,[],self.f);mesh.update()
        obj=bpy.data.objects.new(self.name,mesh);bpy.context.collection.objects.link(obj)
        for mat in self.mats: mesh.materials.append(mat)
        for i,p in enumerate(mesh.polygons): p.material_index=self.kinds[i];p.use_smooth=self.smooth[i]
        mesh.update()
        # Bake geometric ambient occlusion directly to COLOR_0, no Cycles/SSAO/textures.
        verts=[v.co.copy() for v in mesh.vertices]
        faces=[list(p.vertices) for p in mesh.polygons]
        g=len(verts);verts += [Vector((-100,-100,-.015)),Vector((100,-100,-.015)),Vector((100,100,-.015)),Vector((-100,100,-.015))]
        faces += [[g,g+1,g+2],[g,g+2,g+3]]
        tree=BVHTree.FromPolygons(verts,faces,all_triangles=False)
        attr=mesh.color_attributes.new(name='Color',type='BYTE_COLOR',domain='CORNER')
        cached={}
        for i,p in enumerate(mesh.polygons):
            for li in p.loop_indices:
                v=mesh.vertices[mesh.loops[li].vertex_index]
                normal=v.normal.copy() if p.use_smooth else p.normal.copy()
                key=(v.index,tuple(round(n,3) for n in normal))
                if key not in cached:
                    tangent=normal.cross(Vector((0,0,1)))
                    if tangent.length<.01:tangent=normal.cross(Vector((0,1,0)))
                    tangent.normalize();bitangent=normal.cross(tangent);hits=0
                    for j in range(rays):
                        radial=math.sqrt((j+.5)/rays);angle=j*2.3999632297
                        direction=tangent*(radial*math.cos(angle))+bitangent*(radial*math.sin(angle))+normal*math.sqrt(1-radial*radial)
                        hit=tree.ray_cast(v.co+normal*.004,direction,.8)[0]
                        if hit is not None:hits+=1
                    cached[key]=(1-ao_strength*hits/rays)*(.96+.04*max(0,normal.z))
                shade=cached[key] if self.kinds[i]==0 else 1
                attr.data[li].color=(*[c*shade for c in self.paint[i]],1)
        mesh.color_attributes.active_color=attr
        return obj
