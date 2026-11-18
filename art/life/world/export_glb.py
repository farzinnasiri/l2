"""Dependency-free KHR_mesh_quantization GLB writer for Blender's evaluated meshes.

POSITION = normalized uint16, NORMAL = normalized int16, COLOR_0 = normalized
uint8. Each material part has a decode transform; the named asset root stays at
the ground-centered placement origin. No UV or image data is exported.
"""
import json
import math
import struct
from collections import defaultdict

def write_glb(path, objects):
    doc={'asset':{'version':'2.0','generator':'L2 world kit / Blender 5.2.2'},
         'extensionsUsed':['KHR_mesh_quantization'],'extensionsRequired':['KHR_mesh_quantization'],
         'scene':0,'scenes':[{'nodes':[]}],'nodes':[],'meshes':[],'materials':[],
         'accessors':[],'bufferViews':[],'buffers':[]}
    for name,alpha,emission in [('paint',1,0),('glass',.26,0),('hologram',.18,1.1),('light',1,1.5)]:
        mat={'name':'world-'+name,'pbrMetallicRoughness':{'baseColorFactor':[1,1,1,alpha],'metallicFactor':0,'roughnessFactor':.86 if name=='paint' else .4},'doubleSided':name!='paint'}
        if alpha<1:mat.update(alphaMode='BLEND')
        if emission:
            # Emission doesn't multiply vertex color in glTF: cyan is authored here.
            from meshkit import linear,PALETTE
            mat['emissiveFactor']=list(linear(PALETTE['cyan']))
            mat['extensions']={'KHR_materials_emissive_strength':{'emissiveStrength':emission}}
            if 'KHR_materials_emissive_strength' not in doc['extensionsUsed']:doc['extensionsUsed'].append('KHR_materials_emissive_strength')
        doc['materials'].append(mat)
    binary=bytearray()
    def access(data,component,count,kind,normalized=False,minimum=None,maximum=None):
        while len(binary)%4:binary.append(0)
        view=len(doc['bufferViews']);buffer_view={'buffer':0,'byteOffset':len(binary),'byteLength':len(data),'target':34962}
        if component in (5122,5123) and kind=='VEC3':buffer_view['byteStride']=8
        doc['bufferViews'].append(buffer_view);binary.extend(data)
        a={'bufferView':view,'componentType':component,'count':count,'type':kind}
        if normalized:a['normalized']=True
        if minimum is not None:a.update(min=minimum,max=maximum)
        idx=len(doc['accessors']);doc['accessors'].append(a);return idx
    for obj in objects:
        mesh=obj.data;mesh.calc_loop_triangles();colors=mesh.color_attributes['Color']
        root=len(doc['nodes']);doc['scenes'][0]['nodes'].append(root);doc['nodes'].append({'name':obj.name,'children':[]})
        groups=defaultdict(list)
        for tri in mesh.loop_triangles:groups[tri.material_index].append(tri)
        for material,tris in groups.items():
            positions=[];normals=[];paint=[]
            for tri in tris:
                polygon=mesh.polygons[tri.polygon_index]
                for li in tri.loops:
                    v=mesh.vertices[mesh.loops[li].vertex_index]
                    p=v.co;positions.append((p.x,p.z,-p.y))
                    n=v.normal if polygon.use_smooth else polygon.normal;normals.append((n.x,n.z,-n.y))
                    paint.append(colors.data[li].color)
            lo=[min(p[a] for p in positions) for a in range(3)];hi=[max(p[a] for p in positions) for a in range(3)]
            extent=[max(hi[a]-lo[a],.0001) for a in range(3)]
            pbytes=bytearray();nbytes=bytearray();cbytes=bytearray()
            for p,n,c in zip(positions,normals,paint):
                pbytes.extend(struct.pack('<3H2x',*[round((p[a]-lo[a])/extent[a]*65535) for a in range(3)]))
                nn=[n[a]*extent[a] for a in range(3)];length=math.sqrt(sum(v*v for v in nn)) or 1
                nbytes.extend(struct.pack('<3h2x',*[round(v/length*32767) for v in nn]))
                cbytes.extend(bytes(round(max(0,min(1,v))*255) for v in c))
            count=len(positions)
            attrs={'POSITION':access(pbytes,5123,count,'VEC3',True,[0,0,0],[65535,65535,65535]),
                   'NORMAL':access(nbytes,5122,count,'VEC3',True),'COLOR_0':access(cbytes,5121,count,'VEC4',True)}
            mid=len(doc['meshes']);doc['meshes'].append({'primitives':[{'attributes':attrs,'material':material}]})
            node=len(doc['nodes']);doc['nodes'][root]['children'].append(node)
            doc['nodes'].append({'name':obj.name+'__'+str(material),'mesh':mid,'translation':lo,'scale':extent})
    while len(binary)%4:binary.append(0)
    doc['buffers']=[{'byteLength':len(binary)}]
    header=json.dumps(doc,separators=(',',':')).encode();header+=b' '*((-len(header))%4)
    content=struct.pack('<II',len(header),0x4e4f534a)+header+struct.pack('<II',len(binary),0x004e4942)+binary
    path.write_bytes(struct.pack('<III',0x46546c67,2,12+len(content))+content)
    return doc
