"""Lossless pruning plus normalized 8-bit normals/weights; no decoder dependency."""
import json, struct
from pathlib import Path

def read(path):
    b=Path(path).read_bytes();n=struct.unpack_from('<I',b,12)[0]
    return json.loads(b[20:20+n]),b[28+n:]


def values(j,blob,index):
    a=j['accessors'][index];v=j['bufferViews'][a['bufferView']]
    width={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}[a['type']]
    fmt={5126:'f',5123:'H',5121:'B',5120:'b'}[a['componentType']];size=struct.calcsize(fmt)*width
    return [struct.unpack_from('<'+fmt*width,blob,v.get('byteOffset',0)+a.get('byteOffset',0)+i*v.get('byteStride',size)) for i in range(a['count'])]


def finish(path):
    j,blob=read(path);views=j['bufferViews'];accessors=j['accessors']
    # Remove unused UVs and constant animation channels that equal the bind pose.
    for mesh in j['meshes']:
        for p in mesh['primitives']:p['attributes'].pop('TEXCOORD_0',None)
    for animation in j['animations']:
        keep=[]
        for channel in animation['channels']:
            sampler=animation['samplers'][channel['sampler']];out=values(j,blob,sampler['output'])
            node=j['nodes'][channel['target']['node']];prop=channel['target']['path']
            baseline=node.get(prop,{'rotation':[0,0,0,1],'translation':[0,0,0],'scale':[1,1,1]}.get(prop))
            if baseline and all(max(abs(a-b) for a,b in zip(v,baseline))<1e-6 for v in out):continue
            keep.append(channel)
        animation['channels']=keep
        used=sorted({c['sampler'] for c in keep});remap={old:new for new,old in enumerate(used)}
        animation['samplers']=[animation['samplers'][i] for i in used]
        for c in keep:c['sampler']=remap[c['sampler']]
    # Quantize attributes using KHR_mesh_quantization supported directly by GLTFLoader.
    for mesh in j['meshes']:
        for p in mesh['primitives']:
            for kind in ('NORMAL','WEIGHTS_0'):
                idx=p['attributes'].get(kind)
                if idx is None:continue
                a=accessors[idx];rows=values(j,blob,idx);data=bytearray()
                for row in rows:
                    if kind=='NORMAL':data.extend(struct.pack('<bbb',*(max(-127,min(127,round(v*127))) for v in row)))
                    else:
                        q=[round(v*255) for v in row];q[max(range(4),key=lambda i:row[i])]+=255-sum(q)
                        data.extend(bytes(q))
                # Normals need 4-byte vertex alignment, including trailing pad component.
                stride=4
                if kind=='NORMAL':data=bytearray(b''.join(data[i:i+3]+b'\0' for i in range(0,len(data),3)))
                a['bufferView']=len(views);a['byteOffset']=0;a['componentType']=5120 if kind=='NORMAL' else 5121;a['normalized']=True
                a.pop('min',None);a.pop('max',None)
                views.append({'buffer':0,'byteOffset':0,'byteLength':len(data),'byteStride':stride,'_data':bytes(data),'target':34962})
    # Collect live accessor references, compact accessors and views, then pack/deduplicate data.
    live=set()
    for mesh in j['meshes']:
        for p in mesh['primitives']:
            live.update(p['attributes'].values());live.add(p['indices'])
            for t in p.get('targets',[]):live.update(t.values())
    for skin in j.get('skins',[]):live.add(skin['inverseBindMatrices'])
    for a in j.get('animations',[]):
        for s in a['samplers']:live.update((s['input'],s['output']))
    amap={old:new for new,old in enumerate(sorted(live))}
    for mesh in j['meshes']:
        for p in mesh['primitives']:
            p['attributes']={k:amap[v] for k,v in p['attributes'].items()};p['indices']=amap[p['indices']]
            for t in p.get('targets',[]):
                for k in t:t[k]=amap[t[k]]
    for skin in j.get('skins',[]):skin['inverseBindMatrices']=amap[skin['inverseBindMatrices']]
    for a in j.get('animations',[]):
        for s in a['samplers']:s['input']=amap[s['input']];s['output']=amap[s['output']]
    j['accessors']=[accessors[i] for i in sorted(live)]
    output=bytearray();newviews=[];cache={}
    def remap_view(index):
        v=views[index];raw=v.get('_data',blob[v.get('byteOffset',0):v.get('byteOffset',0)+v['byteLength']]);key=(raw,v.get('byteStride'),v.get('target'))
        if key not in cache:
            output.extend(b'\0'*(-len(output)%4));copy={k:val for k,val in v.items() if k!='_data'};copy['byteOffset']=len(output);newviews.append(copy);output.extend(raw);cache[key]=len(newviews)-1
        return cache[key]
    for a in j['accessors']:
        if 'bufferView' in a:a['bufferView']=remap_view(a['bufferView'])
        if 'sparse' in a:
            for part in ('indices','values'):a['sparse'][part]['bufferView']=remap_view(a['sparse'][part]['bufferView'])
    j['bufferViews']=newviews;j['buffers']=[{'byteLength':len(output)}]
    j.setdefault('extensionsUsed',[]).append('KHR_mesh_quantization');j.setdefault('extensionsRequired',[]).append('KHR_mesh_quantization')
    raw=json.dumps(j,separators=(',',':')).encode();raw+=b' '*(-len(raw)%4);output.extend(b'\0'*(-len(output)%4))
    Path(path).write_bytes(struct.pack('<III',0x46546c67,2,28+len(raw)+len(output))+struct.pack('<II',len(raw),0x4e4f534a)+raw+struct.pack('<II',len(output),0x004e4942)+output)
    return j
