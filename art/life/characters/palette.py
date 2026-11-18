"""Approved sRGB colors; one vertex-color material shared by the cast."""
import bpy

COLORS = {
    'cream': 'EEE3CA', 'white': 'F8F1E5', 'coral': 'C75F4B',
    'teal': '285C57', 'violet': '88739E', 'ochre': 'C9923F',
    'rose': 'BD7B80', 'slate': '394552', 'olive': '565C49',
    'leather': '8E624A', 'dark': '292A2D', 'silver': 'C9C4B8',
    'cyan': '55D9F2', 'skin': 'D4A17C', 'rita_skin': 'DCB08C',
    'davide_skin': 'C4946C', 'chiara_skin': 'E3B896',
    'bruno_skin': 'D9B08F', 'giulia_skin': 'C99A74',
    'chestnut': '7A4A2C', 'mouth': '733D38', 'sole': 'C3B79E',
}


def rgba(key):
    value = COLORS.get(key, key).lstrip('#')
    return tuple(int(value[i:i + 2], 16) / 255 for i in (0, 2, 4)) + (1.0,)


def material():
    mat = bpy.data.materials.get('LifePalette')
    if mat:
        return mat
    mat = bpy.data.materials.new('LifePalette')
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get('Principled BSDF')
    bsdf.inputs['Roughness'].default_value = 0.85
    bsdf.inputs['Metallic'].default_value = 0.0
    color = mat.node_tree.nodes.new('ShaderNodeVertexColor')
    color.layer_name = 'Color'
    mat.node_tree.links.new(color.outputs['Color'], bsdf.inputs['Base Color'])
    return mat


def paint(obj, color):
    obj.data.materials.clear()
    obj.data.materials.append(material())
    attr = obj.data.color_attributes.new(name='Color', type='BYTE_COLOR', domain='CORNER')
    value = rgba(color)
    for item in attr.data:
        item.color_srgb = value
