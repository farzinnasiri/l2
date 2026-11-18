"""Small subdivision cages and connected garment surfaces, baked before skinning."""
import math
import bpy
from mathutils import Vector
from palette import paint


class Model:
    def __init__(self, revision):
        self.parts = []
        self.revision = revision

    def finish(self, obj, name, color, bone):
        obj.name = name
        for poly in obj.data.polygons:
            poly.use_smooth = True
        paint(obj, color)
        obj.vertex_groups.new(name=bone).add(list(range(len(obj.data.vertices))), 1.0, 'REPLACE')
        if name == 'projector_inset' and self.revision >= 3:
            mat=bpy.data.materials.get('Wrist cyan emission')
            if not mat:
                mat=bpy.data.materials.new('Wrist cyan emission');mat.use_nodes=True
                bsdf=mat.node_tree.nodes.get('Principled BSDF')
                from palette import rgba
                bsdf.inputs['Base Color'].default_value=rgba('cyan')
                bsdf.inputs['Emission Color'].default_value=rgba('cyan')
                bsdf.inputs['Emission Strength'].default_value=1.4
                bsdf.inputs['Roughness'].default_value=.85
            obj.data.materials.clear();obj.data.materials.append(mat)
        self.parts.append(obj)
        return obj

    def box(self, name, at, size, color, bone, level=1, rotation=(0, 0, 0)):
        if self.revision >= 5 and name in ('eye_white', 'pupil', 'eye_glint'):
            # Shallow convex eye patches save the hidden halves of six spheres.
            # Spend those triangles on curved hair and continuous trouser geometry.
            verts = [(0, -size[1] / 2, 0)]
            verts += [(math.cos(i * math.tau / 12) * size[0] / 2, 0,
                       math.sin(i * math.tau / 12) * size[2] / 2) for i in range(12)]
            faces = [(0, 1 + i, 1 + (i + 1) % 12) for i in range(12)]
            data = bpy.data.meshes.new(name)
            data.from_pydata(verts, [], faces)
            obj = bpy.data.objects.new(name, data)
            bpy.context.collection.objects.link(obj)
            obj.location = at
            obj.rotation_euler = rotation
            return self.finish(obj, name, color, bone)
        bpy.ops.mesh.primitive_cube_add(size=1, location=at)
        obj = bpy.context.object
        if name in ('eye_white', 'pupil', 'eye_glint'):
            bpy.data.objects.remove(obj, do_unlink=True)
            bpy.ops.mesh.primitive_uv_sphere_add(segments=8, ring_count=6, radius=.5, location=at)
            obj=bpy.context.object
        # Subdivision shapes the cage, then normalize its bounds to authored dimensions.
        if name not in ('eye_white','pupil','eye_glint'):
            sub = obj.modifiers.new('Subdivision surface cage', 'SUBSURF')
            sub.levels = 3 if name == 'face_head' else level
            bpy.ops.object.modifier_apply(modifier=sub.name)
            if name == 'face_head':
                dec=obj.modifiers.new('Head budget','DECIMATE');dec.ratio=.55
                bpy.ops.object.modifier_apply(modifier=dec.name)
        bounds = [max(v.co[i] for v in obj.data.vertices) - min(v.co[i] for v in obj.data.vertices) for i in range(3)]
        for v in obj.data.vertices:
            for i in range(3):
                v.co[i] *= size[i] / bounds[i]
        obj.rotation_euler = rotation
        return self.finish(obj, name, color, bone)

    def surface(self, name, rings, color, bone, sides=8, caps=True):
        """Elliptical cross sections make one continuous, deformable limb/garment."""
        verts = []
        for center, rx, ry in rings:
            for i in range(sides):
                a = i * math.tau / sides
                verts.append((center[0] + rx * math.cos(a), center[1] + ry * math.sin(a), center[2]))
        faces = []
        for j in range(len(rings) - 1):
            for i in range(sides):
                n = (i + 1) % sides
                faces.append((j * sides + i, j * sides + n, (j + 1) * sides + n, (j + 1) * sides + i))
        if caps:
            faces.extend([tuple(reversed(range(sides))), tuple((len(rings) - 1) * sides + i for i in range(sides))])
        if rings[-1][0][2] < rings[0][0][2]:
            faces=[tuple(reversed(f)) for f in faces]
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(verts, [], faces)
        mesh.update()
        obj = bpy.data.objects.new(name, mesh)
        bpy.context.collection.objects.link(obj)
        return self.finish(obj, name, color, bone)

    def stroke(self, name, points, radius, color, bone):
        curve = bpy.data.curves.new(name, 'CURVE')
        curve.dimensions = '3D'
        curve.resolution_u = 2
        curve.bevel_depth = radius
        curve.bevel_resolution = 0
        spline = curve.splines.new('POLY')
        spline.points.add(len(points) - 1)
        for p, point in zip(spline.points, points):
            p.co = (*point, 1)
        obj = bpy.data.objects.new(name, curve)
        bpy.context.collection.objects.link(obj)
        bpy.context.view_layer.objects.active = obj
        obj.select_set(True)
        bpy.ops.object.convert(target='MESH')
        return self.finish(bpy.context.object, name, color, bone)

    def ribbon(self, name, points, width, color, bone):
        verts = []
        for x, y, z in points:
            verts.extend([(x - width / 2, y, z), (x + width / 2, y, z)])
        faces = [(i * 2, i * 2 + 1, i * 2 + 3, i * 2 + 2) for i in range(len(points) - 1)]
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(verts, [], faces)
        obj = bpy.data.objects.new(name, mesh)
        bpy.context.collection.objects.link(obj)
        bevel = obj.modifiers.new('Cloth thickness', 'SOLIDIFY')
        bevel.thickness = 0.007
        bpy.context.view_layer.objects.active = obj
        obj.select_set(True)
        bpy.ops.object.modifier_apply(modifier=bevel.name)
        return self.finish(obj, name, color, bone)

    def join(self, name):
        bpy.ops.object.select_all(action='DESELECT')
        for obj in self.parts:
            obj.select_set(True)
        bpy.context.view_layer.objects.active = self.parts[0]
        bpy.ops.object.join()
        obj = bpy.context.object
        obj.name = name
        # One palette primitive, plus the player's small emissive inset.
        old=list(obj.data.materials);unique=list(dict.fromkeys(old))
        indices=[unique.index(old[p.material_index]) for p in obj.data.polygons]
        obj.data.materials.clear()
        for mat in unique:obj.data.materials.append(mat)
        for poly,index in zip(obj.data.polygons,indices):poly.material_index=index
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
        for vertex in obj.data.vertices:
            for influence in list(vertex.groups):
                if influence.weight > 1 or influence.weight < 0:
                    obj.vertex_groups[influence.group].add([vertex.index], max(0, min(1, influence.weight)), 'REPLACE')
        # Validate the baked topology before shape keys and armature export.
        obj.data.validate(verbose=True)
        obj.data.update()
        return obj

    def soften_pants(self, color):
        """Unify the crotch and legs before skinning; remove the separate hip lid."""
        parts = [p for p in self.parts if p.name == 'hips' or p.name.startswith('trouser_')]
        bpy.ops.object.select_all(action='DESELECT')
        for part in parts:
            part.select_set(True)
        bpy.context.view_layer.objects.active = parts[0]
        bpy.ops.object.join()
        pants = bpy.context.object
        self.parts = [p for p in self.parts if p not in parts]
        remesh = pants.modifiers.new('Continuous trouser crotch', 'REMESH')
        remesh.mode = 'VOXEL'
        remesh.voxel_size = .012
        remesh.use_smooth_shade = True
        bpy.ops.object.modifier_apply(modifier=remesh.name)
        smooth = pants.modifiers.new('Relax garment silhouette', 'SMOOTH')
        smooth.factor = .8
        smooth.iterations = 3
        bpy.ops.object.modifier_apply(modifier=smooth.name)
        pants.data.calc_loop_triangles()
        decimate = pants.modifiers.new('Trouser triangle budget', 'DECIMATE')
        decimate.ratio = min(1, 400 / len(pants.data.loop_triangles))
        bpy.ops.object.modifier_apply(modifier=decimate.name)
        pants.vertex_groups.clear()
        for name in ('hips', 'thigh_L', 'thigh_R', 'shin_L', 'shin_R'):
            pants.vertex_groups.new(name=name)
        for v in pants.data.vertices:
            side = 'R' if v.co.x < 0 else 'L'
            pelvis = max(0, min(1, (v.co.z - .43) / .10))
            shin = max(0, min(1, (.36 - v.co.z) / .14))
            for name, weight in [('hips', pelvis), ('thigh_' + side, (1 - pelvis) * (1 - shin)), ('shin_' + side, (1 - pelvis) * shin)]:
                if weight:
                    pants.vertex_groups[name].add([v.index], weight, 'REPLACE')
        for attr in list(pants.data.color_attributes):
            pants.data.color_attributes.remove(attr)
        paint(pants, color)
        self.parts.append(pants)

    def soften_hair(self):
        for obj in self.parts:
            if not obj.name.startswith(('parted_sweep', 'short_sweep', 'side_lock')):
                continue
            bpy.context.view_layer.objects.active = obj
            obj.data.calc_loop_triangles()
            budget = len(obj.data.loop_triangles) * 1.5
            sub = obj.modifiers.new('Swept hair subdivision', 'SUBSURF')
            sub.levels = 1
            bpy.ops.object.modifier_apply(modifier=sub.name)
            obj.data.calc_loop_triangles()
            decimate = obj.modifiers.new('Hair silhouette budget', 'DECIMATE')
            decimate.ratio = min(1, budget / len(obj.data.loop_triangles))
            bpy.ops.object.modifier_apply(modifier=decimate.name)


CAST = {
    'player': dict(height=1.15, skin='skin', shirt='cream', pants='cream', hair='dark', shoes='coral', style='bob'),
    'rita': dict(height=1.08, skin='rita_skin', shirt='coral', pants='slate', hair='silver', shoes='leather', style='braid', broad=1.28, leg_scale=.65),
    'davide': dict(height=1.21, skin='davide_skin', shirt='ochre', pants='slate', hair='dark', shoes='white', style='cap'),
    'chiara': dict(height=1.17, skin='chiara_skin', shirt='violet', pants='slate', hair='chestnut', shoes='leather', style='waves'),
    'bruno': dict(height=1.24, skin='bruno_skin', shirt='leather', pants='olive', hair='silver', shoes='leather', style='cap', broad=.92),
    'giulia': dict(height=1.19, skin='giulia_skin', shirt='rose', pants='slate', hair='dark', shoes='white', style='bun'),
    'nino': dict(height=1.19, skin='D8AB84',shirt='white',pants='dark',hair='dark',shoes='leather',style='crop',apron='coral',broad=1.08),
    'leo': dict(height=1.21,skin='BC9478',shirt='527B88',pants='slate',hair='dark',shoes='dark',style='cap',cap='slate'),
    'ada': dict(height=1.14,skin='BA8E72',shirt='white',pants='45514E',hair='dark',shoes='leather',style='bun',coat=True),
    'elena': dict(height=1.16,skin='D7AA82',shirt='dark',pants='slate',hair='chestnut',shoes='leather',style='waves',apron='cream'),
    'headphones': dict(height=1.10,skin='C19A7C',shirt='teal',pants='slate',hair='dark',shoes='white',style='crop',headphones=True),
    'businesswoman': dict(height=1.19,skin='CBA37F',shirt='slate',pants='slate',hair='chestnut',shoes='dark',style='bob',briefcase=True),
}


def shorten_z(z, leg_scale=.91):
    # Compress the legs 9%; translate torso/head together to retain joint continuity.
    return z if z<=.065 else .065+(z-.065)*leg_scale if z<.52 else z-(.52-.065)*(1-leg_scale)


def build_model(cast_id, revision):
    c = CAST[cast_id]
    m = Model(revision)
    broad = c.get('broad', 1)
    leg_scale = c.get('leg_scale', .91) if revision >= 6 else .91
    # Shaped shoulder, chest and waist cross-sections, not a uniform capsule torso.
    m.surface('shirt', [((0, 0, z), x * broad, y) for z, x, y in [(.53, .12, .072), (.60, .115, .075), (.73, .15, .082), (.80, .15, .081), (.84, .139, .075), (.872, .092, .061)]], c['shirt'], 'chest', sides=12)
    shirt=m.parts[-1]
    sub=shirt.modifiers.new('Soft cloth cage','SUBSURF');sub.levels=1
    bpy.context.view_layer.objects.active=shirt;bpy.ops.object.modifier_apply(modifier=sub.name)
    m.surface('hips', [((0,0,.551),.13*broad,.080),((0,0,.535),.153*broad,.084),((0,0,.485),.151*broad,.080)], c['pants'], 'hips', sides=12)
    m.box('neck', (0, 0, .891), (.073, .072, .115), c['skin'], 'neck')
    head = m.box('face_head', (0, -.008, 1.035), (.24, .21, .25), c['skin'], 'head', level=2)
    # Cheek volume and tapered jaw keep smooth skin while making the face non-spherical.
    for v in head.data.vertices:
        if v.co.z < -.035:
            v.co.x *= .94 if revision >= 2 else .93
        if v.co.y < -.055:
            v.co.y = -.055 + (v.co.y + .055) * .65
    for side, sign in [('R', -1), ('L', 1)]:
        m.box('ear_' + side, (sign * .12, -.002, 1.018), (.033, .040, .058), c['skin'], 'head')
        x = sign * .085
        leg = m.surface('trouser_' + side, [((x, 0, z), rx, ry) for z, rx, ry in [(.55, .068, .073), (.43, .069, .069), (.29, .058, .059), (.22, .055, .056), (.09, .052 if cast_id != 'giulia' else .073, .057)]], c['pants'], 'thigh_' + side)
        # Smooth two-bone blend across the knee; both walkers use this same body template.
        shin = leg.vertex_groups.new(name='shin_' + side)
        thigh = leg.vertex_groups.get('thigh_' + side)
        for v in leg.data.vertices:
            w = max(0., min(1., (.36 - v.co.z) / .14))
            if w:
                shin.add([v.index], w, 'REPLACE')
                thigh.add([v.index], 1 - w, 'REPLACE')
        m.box('shoe_' + side, (x, -.033, .055), (.112, .185, .095), c['shoes'], 'foot_' + side)
        m.box('sole_' + side, (x, -.035, .020), (.115, .187, .027), 'cream', 'foot_' + side)
        # Continuous sleeve -> elbow -> forearm surface; cuff ends leave wrist visible.
        arm = m.surface('arm_' + side, [((sign * xx, 0, z), rx, ry) for xx, z, rx, ry in [(.145, .845, .062, .063), (.19, .78, .055, .054), (.22, .68, .046, .045), (.24, .60, .035, .035), (.25, .51, .030, .030)]], c['skin'], 'upper_arm_' + side)
        attr = arm.data.color_attributes['Color']
        from palette import rgba
        for poly in arm.data.polygons:
            if poly.center.z > .69:
                for li in poly.loop_indices:
                    attr.data[li].color_srgb = rgba(c['shirt'])
        fore = arm.vertex_groups.new(name='forearm_' + side)
        upper = arm.vertex_groups.get('upper_arm_' + side)
        for v in arm.data.vertices:
            w = max(0., min(1., (.735 - v.co.z) / .105))
            if w:
                fore.add([v.index], w, 'REPLACE')
                upper.add([v.index], 1 - w, 'REPLACE')
        m.box('rolled_cuff_' + side, (sign * .215, -.002, .706), (.095, .092, .045), c['shirt'], 'upper_arm_' + side)
        m.box('palm_' + side, (sign * .25, -.005, .474), (.063, .047, .080), c['skin'], 'hand_' + side)
        m.box('thumb_' + side, (sign * .221, -.024, .482), (.024, .035, .045), c['skin'], 'hand_' + side, rotation=(0, sign * -.35, 0))
    # Broad inset neckline, no detached collar ornaments.
    m.stroke('neckline',[(-.046,-.059,.862),(0,-.074,.831),(.046,-.059,.862)],.003,c['shirt'],'chest')
    if cast_id != 'rita':
        m.box('belt', (0, -.004, .558), (.252 * broad, .165, .025), 'leather', 'hips')
    if revision >= 6 and cast_id in ('davide', 'bruno'):
        m.ribbon('open_jacket_shirt', [(0, -.068, .85), (0, -.089, .75), (0, -.083, .59)], .080, 'cream', 'chest')
        for s in (-1, 1):
            m.ribbon('jacket_lapel', [(s*.040, -.073, .84), (s*.065, -.095, .77), (s*.047, -.091, .69)], .022, c['shirt'], 'chest')
    # Shallow facial geometry lies on a shaped face, never at a detached flat billboard.
    face_y = -.105
    for s in (-1, 1):
        m.box('eye_white', (s * .047, face_y, 1.041), (.049 if revision==4 else .052, .012, .036), 'white', 'head', level=2 if revision>=3 else 1)
        m.box('pupil', (s * .047, face_y - .008, 1.040), (.023, .008, .028), 'dark', 'head', level=2 if revision>=3 else 1)
        m.box('eye_glint', (s * .044, face_y - .013, 1.048), (.006, .004, .008), 'white', 'head')
        brow = [(s * .074, face_y + .002, 1.080), (s * .062, face_y - .002, 1.085), (s * .049, face_y - .004, 1.087), (s * .037, face_y - .002, 1.085), (s * .027, face_y, 1.080)]
        m.stroke('brow', brow, .0035 if revision >= 5 else .006, 'leather' if cast_id == 'rita' else c['hair'], 'head')
    m.box('nose', (0, -.118, 1.007), (.029, .026, .034), c['skin'], 'head')
    mouth = m.box('mouth', (0, -.109, .976), (.046, .012, .007), 'mouth', 'head')
    mouth.vertex_groups.new(name='mouth_shape').add(list(range(len(mouth.data.vertices))), 1, 'REPLACE')
    m.stroke('smile_corner', [(-.027, -.106, .981), (0, -.110, .974), (.027, -.106, .981)], .003, 'mouth', 'head')
    # Deliberately sculpted overlapping subdivision masses, with asymmetry and ear gaps.
    m.box('hair_back', (0, .047, 1.075), (.247, .15, .225 if c['style'] in ('bob', 'waves') else .17), c['hair'], 'head', level=2)
    if revision >= 2:
        m.surface('parted_sweep', [((x,y,z),rx,ry) for x,y,z,rx,ry in [( .049,-.025,1.183,.018,.03),(.02,-.047,1.174,.075,.07),(-.039,-.059,1.142,.091,.069),(-.084,-.048,1.105,.061,.061),(-.116,-.018,1.075,.012,.019)]], c['hair'],'head',sides=10)
        m.surface('short_sweep', [((x,y,z),rx,ry) for x,y,z,rx,ry in [(.052,-.005,1.177,.016,.02),(.087,-.034,1.146,.050,.058),(.112,-.018,1.099,.038,.054),(.116,.005,1.056,.012,.018)]],c['hair'],'head')
    else:
        locks = [(-.078, -.015, 1.135, -.45), (.008, -.035, 1.153, -.45), (.085, -.008, 1.126, .35)]
        for x, y, z, rot in locks:
            m.box('swept_hair', (x, y, z), (.13, .15, .092), c['hair'], 'head', rotation=(0, rot, .12))
    if c['style'] in ('bob', 'waves'):
        for side in (-1,1):
            x=side*.108
            m.surface('side_lock', [((x,.035,1.133),.035,.064),((x*1.07,.036,1.065),.045,.070),((x*1.18,.012,.985 if c['style']=='bob' else .965),.041,.072),((x*1.3,.016,.958 if c['style']=='bob' else .943),.008,.02)],c['hair'],'head')
    if c['style'] == 'braid':
        for i in range(3):
            m.box('braid_lobe', (.125 + (.013 if i % 2 else 0), -.044, 1.001 - i * .072), (.08 - i * .008, .09, .09), c['hair'], 'head', rotation=(0, (-1) ** i * .25, 0))
    if c['style'] == 'bun':
        m.box('bun', (0, .078, 1.18), (.12, .12, .13), c['hair'], 'head', level=2)
    if c['style'] == 'cap':
        color = c.get('cap', 'ochre' if cast_id == 'davide' else 'leather')
        m.box('cap_crown', (0, .013, 1.162), (.255, .225, .11), color, 'head')
        m.box('cap_brim', (0, -.119, 1.130), (.24, .17, .023), color, 'head')
    if cast_id == 'player':
        m.box('backpack', (0, .13, .728), (.25, .115, .29), 'coral', 'chest', level=2)
        m.box('backpack_flap', (0, .195, .80), (.23, .026, .13), 'coral', 'chest')
        for s in (-1, 1):
            m.ribbon('backpack_strap', [(s * .08, .15, .81), (s * .115, .025, .843 if revision >= 5 else .88), (s * .10, -.074, .80), (s * .09, -.08, .64), (s * .08, .10, .59)], .032, 'coral', 'chest')
        m.box('projector_band', (-.25, 0, .528), (.079, .078, .039), 'dark', 'hand_R')
        m.box('projector_inset', (-.25, -.041, .531), (.050, .012, .030), 'cyan', 'hand_R')
    if cast_id == 'rita' or c.get('apron'):
        apron=c.get('apron','teal')
        ease = .04 if cast_id == 'rita' and revision >= 6 else 0
        m.surface('apron_skirt', [((0, -.018, z), rx + ease, ry) for z, rx, ry in [(.64, .139, .094), (.48, .157, .103), (.345, .18, .110)]], apron, 'hips', sides=12, caps=False)
        # Curved, tapered front panel sits clear of the blouse at every row.
        verts=[]
        for z,width,depth,radius in [(.827,.080,.080,.16),(.735,.105,.084,.174),(.625,.132,.081,.145)]:
            for i in range(5):
                x=width*(i/2-1);verts.append((x,-depth*math.sqrt(max(.05,1-(x/radius)**2))-.014,z))
        data=bpy.data.meshes.new('curved apron bib');data.from_pydata(verts,[],[(j*5+i,j*5+i+1,(j+1)*5+i+1,(j+1)*5+i) for j in range(2) for i in range(4)])
        bib=bpy.data.objects.new('curved apron bib',data);bpy.context.collection.objects.link(bib)
        m.finish(bib,'apron_bib',apron,'chest')
        for s in (-1, 1):
            m.ribbon('apron_neck_strap', [(s * .065, -.083, .74), (s * .070, -.060, .86), (s * .060, .045, .865)], .024, apron, 'chest')
            m.ribbon('apron_tie', [(0, .11, .60), (s * .065, .12, .57), (s * .07, .12, .45)], .026, apron, 'hips')
        m.box('apron_knot', (0, .116, .597), (.07, .04, .042), apron, 'hips')
    if cast_id == 'davide':
        m.box('satchel', (.16, .03, .55), (.16, .10, .18), 'leather', 'hips')
        m.ribbon('satchel_strap', [(-.12, -.07, .86), (0, -.092, .72), (.15, -.073, .57)], .028, 'leather', 'chest')
    if c.get('coat'):
        m.surface('coat_hem',[((0,0,.65),.127,.086),((0,0,.50),.16,.10),((0,0,.405),.17,.105)],'white','hips',sides=12,caps=False)
        for side in (-1,1):
            m.ribbon('coat_lapel',[(side*.035,-.073,.86),(side*.052,-.096,.75),(side*.025,-.09,.65)],.03,'cream','chest')
        m.box('coat_pocket',(.075,-.099,.70),(.04,.008,.045),'teal','chest')
    if cast_id == 'leo':
        m.box('transit_badge',(.075,-.084,.76),(.045,.009,.029),'ochre','chest')
        m.ribbon('uniform_placket',[(0,-.080,.81),(0,-.086,.60)],.012,'cream','chest')
    if c.get('headphones'):
        pts=[(.14*math.cos(a),0,1.06+.13*math.sin(a)) for a in [i*math.pi/8 for i in range(9)]]
        m.stroke('headphone_band',pts,.012,'slate','head')
        for side in (-1,1):m.box('ear_pad',(side*.133,-.005,1.045),(.045,.068,.078),'ochre','head')
    if c.get('briefcase'):
        m.box('briefcase',(.235,.015,.365),(.10,.17,.17),'leather','hand_L')
        m.stroke('case_handle',[(.235,-.025,.44),(.235,-.025,.465),(.235,.04,.465),(.235,.04,.44)],.008,'dark','hand_L')
    if revision >= 5:
        m.soften_pants(c['pants'])
        m.soften_hair()
    # Shorter legs keep the whole person at the original world height. Enlarge the
    # head predominantly in width/depth: readable warmth at about 4.3 face-heights.
    for obj in m.parts:
        group=obj.vertex_groups.get('head')
        is_head=group is not None
        transform=obj.matrix_world.copy();inverse=transform.inverted()
        for vertex in obj.data.vertices:
            v=transform @ vertex.co
            if is_head:
                v.x*=1.28 if revision==4 else 1.30
                v.y=-.008+(v.y+.008)*1.25
                v.z=.93+(v.z-.93)*(1.12 if revision==4 else 1.15)
            v.z=shorten_z(v.z, leg_scale)
            vertex.co=inverse @ v
    mesh = m.join(cast_id + '_skin')
    # Cheap face morphs: only the mouth's few vertices differ; exporter uses sparse deltas.
    mesh.shape_key_add(name='Basis')
    group = mesh.vertex_groups['mouth_shape'].index
    mouth_vertices = [v.index for v in mesh.data.vertices if any(g.group == group for g in v.groups)]
    for name, factor in [('small', 2.2), ('open', 5.0)]:
        key = mesh.shape_key_add(name=name)
        key.value = 0
        for i in mouth_vertices:
            center = shorten_z(.93+(.976-.93)*(1.12 if revision==4 else 1.15), leg_scale)
            key.data[i].co.z = center + (key.data[i].co.z - center) * factor
    for key in mesh.data.shape_keys.key_blocks:
        key.value = 0
    return mesh, c
