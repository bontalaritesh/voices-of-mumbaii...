import { isWalkable } from './collision.ts';
import type { Footprint } from '../world/layout.ts';

export type Point = readonly [number, number];
export type Walkable = (x:number,z:number,obstacles:readonly Footprint[])=>boolean;

export function clearSegment(a: Point, b: Point, obstacles: readonly Footprint[], walkable:Walkable=isWalkable): boolean {
  const steps=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/.12));
  for (let i=0;i<=steps;i++) {
    const t=i/steps;
    if (!walkable(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,obstacles)) return false;
  }
  return true;
}

export function findPath(start: Point, end: Point, obstacles: readonly Footprint[], walkable:Walkable=isWalkable): Point[] {
  if (!walkable(...start,obstacles) || !walkable(...end,obstacles)) return [];
  if (clearSegment(start,end,obstacles,walkable)) return [end];
  const step=.5;
  const key=(x:number,z:number) => x+','+z;
  type Node={x:number; z:number; cost:number; score:number; parent:Node|null};
  const heuristic=(x:number,z:number) => Math.hypot(x*step-end[0],z*step-end[1]);
  const open:Node[]=[];
  const best=new Map<string,number>();
  const sx=Math.round(start[0]/step), sz=Math.round(start[1]/step);
  // Connect the actual start to nearby grid points.
  for (let x=sx-1;x<=sx+1;x++) for (let z=sz-1;z<=sz+1;z++) {
    if (!clearSegment(start,[x*step,z*step],obstacles,walkable)) continue;
    const cost=Math.hypot(x*step-start[0],z*step-start[1]);
    open.push({x,z,cost,score:cost+heuristic(x,z),parent:null});
    best.set(key(x,z),cost);
  }
  for (let iterations=0;open.length && iterations<12000;iterations++) {
    open.sort((a,b)=>b.score-a.score);
    const current=open.pop()!;
    if (current.cost>(best.get(key(current.x,current.z)) ?? Infinity)) continue;
    const point:Point=[current.x*step,current.z*step];
    if (clearSegment(point,end,obstacles,walkable)) {
      const raw:Point[]=[end];
      let node:Node|null=current;
      while (node) { raw.unshift([node.x*step,node.z*step]); node=node.parent; }
      const smooth:Point[]=[];
      let from=start, index=0;
      while (index<raw.length) {
        let next=raw.length-1;
        while (next>index && !clearSegment(from,raw[next],obstacles,walkable)) next--;
        smooth.push(raw[next]); from=raw[next]; index=next+1;
      }
      return smooth;
    }
    for (const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]) {
      const x=current.x+dx,z=current.z+dz,cost=current.cost+step*Math.hypot(dx,dz);
      if (cost>=(best.get(key(x,z)) ?? Infinity) || !clearSegment(point,[x*step,z*step],obstacles,walkable)) continue;
      best.set(key(x,z),cost); open.push({x,z,cost,score:cost+heuristic(x,z),parent:current});
    }
  }
  return [];
}
