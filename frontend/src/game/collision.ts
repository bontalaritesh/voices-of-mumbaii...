import { inPolygon, shore, type Footprint } from '../world/layout.ts';

export function isWalkable(x: number, z: number, obstacles: readonly Footprint[]): boolean {
  const dock = x >= 14 && x <= 20 && z >= 3 && z <= 4.4;
  if (!dock && !inPolygon(x, z, shore)) return false;
  const r = 0.24;
  return !obstacles.some(o => Math.abs(x - o.x) < o.w / 2 + r && Math.abs(z - o.z) < o.d / 2 + r);
}

