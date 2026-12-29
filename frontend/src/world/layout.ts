export type Point2 = readonly [number, number];
export interface Footprint { x: number; z: number; w: number; d: number }
export const shore: Point2[] = [
  [-17,-11],[-13,-12],[-8,-11.8],[-3,-12.4],[3,-11.8],[8,-12],
  [12,-10.6],[13.5,-8],[13,-5],[15,-2],[14,1],[16,3.5],
  [15.5,6],[13,8],[8,9],[4,9.6],[-2,9],[-7,10],[-12,9.3],[-16.8,7],[-17.5,2]
];
export function inPolygon(x: number, z: number, points: readonly Point2[]): boolean {
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [xi,zi] = points[i], [xj,zj] = points[j];
    if ((zi > z) !== (zj > z) && x < (xj-xi) * (z-zi) / (zj-zi) + xi) inside = !inside;
  }
  return inside;
}
