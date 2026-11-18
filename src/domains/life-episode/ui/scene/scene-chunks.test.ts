import { expect, it } from "vitest";
import { Box3, BoxGeometry, Color, Group, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, Vector3 } from "three";
import { mergeStatic } from "./scene-chunks";

it("batches district colors and instances without moving source geometry or losing emission", () => {
  const source = new Group(); source.position.x = 10;
  const geometry = new BoxGeometry(), red = new MeshStandardMaterial({ color: "red" }), blue = new MeshStandardMaterial({ color: "blue" });
  const first = new Mesh(geometry, red); first.position.x = 2;
  const instances = new InstancedMesh(geometry, blue, 2);
  instances.setMatrixAt(0, new Matrix4().makeTranslation(4, 0, 0)); instances.setMatrixAt(1, new Matrix4().makeTranslation(6, 0, 0));
  instances.setColorAt(0, new Color("white")); instances.setColorAt(1, new Color("#888888"));
  const glow = new Mesh(geometry, new MeshStandardMaterial({ color: "green", emissive: "green", transparent: true, opacity: 0.3 }));
  source.add(first, instances, glow);
  const baked = mergeStatic(source);
  expect(baked.children).toHaveLength(2);
  const physical = baked.children[0] as Mesh;
  expect(physical.geometry.getAttribute("position").count).toBe(36 * 3);
  expect(physical.geometry.getAttribute("color").getX(0)).toBeCloseTo(1);
  expect(physical.geometry.getAttribute("color").getZ(36)).toBeCloseTo(1);
  const bounds = new Box3().setFromObject(baked);
  expect(bounds.max.x).toBeCloseTo(6.5);
  expect(geometry.boundingBox).toBeNull();
  expect(first.position.x).toBe(2);
  expect((baked.children[1] as Mesh< BoxGeometry, MeshStandardMaterial>).material.emissive.g).toBeGreaterThan(0);
  expect(bounds.containsPoint(new Vector3(4, 0, 0))).toBe(true);
  baked.traverse(o => { if (o instanceof Mesh) { o.geometry.dispose(); (o.material as MeshStandardMaterial).dispose(); } });
  geometry.dispose(); red.dispose(); blue.dispose(); (glow.material as MeshStandardMaterial).dispose();
});
