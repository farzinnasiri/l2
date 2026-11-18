import { BoxGeometry, Color, CylinderGeometry, ExtrudeGeometry, Float32BufferAttribute, IcosahedronGeometry, Matrix4, Object3D, Shape, SphereGeometry } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { LandmarkPart } from "./district-layout";

const arch = new Shape();
arch.moveTo(-0.5, 0); arch.absarc(0, 0, 0.5, Math.PI, 0, true); arch.lineTo(0.34, 0); arch.absarc(0, 0, 0.34, 0, Math.PI, false); arch.closePath();
const archGeometry = new ExtrudeGeometry(arch, { depth: 1, bevelEnabled: false, curveSegments: 16 }); archGeometry.translate(0, 0, -0.5);
const roof = new Shape(); roof.moveTo(-0.5, 0); roof.lineTo(0, 1); roof.lineTo(0.5, 0); roof.closePath();
const roofGeometry = new ExtrudeGeometry(roof, { depth: 1, bevelEnabled: false }); roofGeometry.translate(0, 0, -0.5);
export const DISTRICT_GEOMETRY = {
  box: new BoxGeometry(1, 1, 1), column: new CylinderGeometry(0.5, 0.5, 1, 10), foliage: new IcosahedronGeometry(0.5, 0),
  dome: new SphereGeometry(0.5, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), roof: roofGeometry, arch: archGeometry,
};

/** One physical prototype per vehicle kind; paint is vertex data, not separate draw calls. */
export function bakeDistrictParts(parts: LandmarkPart[]) {
  const dummy = new Object3D(), tint = new Color(), matrix = new Matrix4();
  const pieces = parts.map(part => {
    dummy.position.set(...part.p); dummy.scale.set(...part.s); dummy.rotation.set(...(part.r ?? [0, 0, 0])); dummy.updateMatrix(); matrix.copy(dummy.matrix);
    const source = DISTRICT_GEOMETRY[part.shape], geometry = source.index ? source.toNonIndexed() : source.clone();
    geometry.applyMatrix4(matrix);
    for (const attribute of Object.keys(geometry.attributes)) if (attribute !== "position" && attribute !== "normal") geometry.deleteAttribute(attribute);
    const count = geometry.getAttribute("position").count, colors = new Float32Array(count * 3);
    tint.set(part.color);
    for (let i = 0; i < count; i++) { colors[i * 3] = tint.r; colors[i * 3 + 1] = tint.g; colors[i * 3 + 2] = tint.b; }
    geometry.setAttribute("color", new Float32BufferAttribute(colors, 3)); geometry.clearGroups(); return geometry;
  });
  const geometry = mergeGeometries(pieces)!; pieces.forEach(piece => piece.dispose()); geometry.computeBoundingSphere(); return geometry;
}
