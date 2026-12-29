import * as THREE from 'three';

const materials = new Map<number, THREE.MeshLambertMaterial>();
function material(color: number) {
  let value = materials.get(color);
  if (!value) {
    value = new THREE.MeshLambertMaterial({ color, flatShading: true, side: THREE.DoubleSide });
    materials.set(color, value);
  }
  return value;
}
export function mesh(parent: THREE.Object3D, geo: THREE.BufferGeometry, color: number, x = 0, y = 0, z = 0) {
  const obj = new THREE.Mesh(geo, material(color));
  obj.position.set(x, y, z);
  parent.add(obj);
  return obj;
}
export function box(p: THREE.Object3D, x: number, y: number, z: number, w: number, h: number, d: number, c: number) {
  return mesh(p, new THREE.BoxGeometry(w, h, d), c, x, y, z);
}
export function cylinder(p: THREE.Object3D, x: number, y: number, z: number, a: number, b: number, h: number, c: number, n = 7) {
  return mesh(p, new THREE.CylinderGeometry(a, b, h, n), c, x, y, z);
}
export function disc(p: THREE.Object3D, x: number, y: number, z: number, w: number, d: number, c: number) {
  const obj = mesh(p, new THREE.CircleGeometry(1, 12), c, x, y, z);
  obj.rotation.x = -Math.PI / 2;
  obj.scale.set(w, d, 1);
  return obj;
}
export function polygon(p: THREE.Object3D, points: readonly (readonly [number, number])[], y: number, color: number, depth = 0) {
  const shape = new THREE.Shape();
  points.forEach(([x,z], i) => i ? shape.lineTo(x, -z) : shape.moveTo(x, -z));
  shape.closePath();
  const geo = depth > 0 ? new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false }) : new THREE.ShapeGeometry(shape);
  geo.rotateX(-Math.PI / 2);
  return mesh(p, geo, color, 0, y, 0);
}
export function ink(obj: THREE.Mesh) { obj.userData.ink = true; return obj; }
