import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { box, cylinder, mesh } from '../world/geometry';

export function createRickshaw(p:THREE.Object3D) {
  const round=(x:number,y:number,z:number,w:number,h:number,d:number,c:number)=>
    mesh(p,new RoundedBoxGeometry(w,h,d,2,Math.min(w,h,d)*.19),c,x,y,z);
  round(-.03,.19,0,.75,.16,.36,0x317e68);
  round(-.18,.31,0,.36,.12,.31,0x3e4940);
  round(-.11,.45,0,.49,.25,.35,0x42483e);
  round(-.10,.58,0,.55,.075,.40,0xe9b94d);
  round(-.18,.35,0,.25,.075,.29,0xb97c47);
  round(.27,.29,0,.19,.16,.31,0xe6ad42);
  const windshield=box(p,.115,.44,0,.035,.22,.29,0x88a9a1);
  windshield.rotation.z=.22;
  for (const z of [-.17,.17]) {
    box(p,.13,.45,z,.035,.24,.035,0xd1a447);
    box(p,-.34,.43,z,.035,.26,.035,0x5d5944);
    box(p,-.11,.30,z,.47,.045,.035,0xdcb04b);
    box(p,.16,.46,z*1.45,.09,.065,.06,0x474b40);
  }
  for (const [x,z] of [[-.25,-.19],[-.25,.19],[.27,0]]) {
    const wheel=cylinder(p,x,.115,z,.105,.105,.065,0x373e38,12);
    wheel.rotation.x=Math.PI/2;
    const hub=cylinder(p,x,.115,z*1.10,.045,.045,.073,0xa6a28a,10);
    hub.rotation.x=Math.PI/2;
  }
  const lamp=cylinder(p,.375,.30,0,.055,.055,.04,0xf5d788,10);
  lamp.rotation.z=Math.PI/2;
}
