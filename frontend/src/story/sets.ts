import * as THREE from 'three';
import { box, cylinder, mesh, polygon } from '../world/geometry';
import { createLocalNpc } from '../characters/player';

export type StoryScene='home'|'town'|'school'|'cinematic'|'ship';
export const spawns:Record<StoryScene,readonly [number,number]> = {
  home:[-5,-.5], town:[-4.1,-.4], school:[0,2.5], cinematic:[11,0], ship:[-6,2]
};
export function roomWalkable(x:number,z:number) {
  return x>=-7.5 && x<=7.5 && z>=-3.5 && z<=3.5;
}

export function createChapterSets(scene:THREE.Scene) {
  const groups={home:new THREE.Group(),school:new THREE.Group(),ship:new THREE.Group()};
  for (const group of Object.values(groups)) { scene.add(group); group.visible=false; }
  const home=groups.home;
  box(home,0,-.12,0,16,.45,8,0xb18a60);
  box(home,0,1.25,-3.85,16,2.6,.20,0xdcae78);
  box(home,-7.85,.65,0,.20,1.3,8,0xdcae78);
  box(home,7.85,.65,0,.20,1.3,8,0xdcae78);
  // Painted floorboards, window shutters and woven mat.
  for (let x=-7.5;x<7.6;x+=.65) box(home,x,.113,0,.018,.012,7.6,0x9d7653);
  box(home,0,.126,1.7,3.0,.025,1.45,0xb46e50);
  for (let x=-1.35;x<1.4;x+=.23) box(home,x,.142,1.7,.055,.012,1.34,0xd9ae72);
  for (const x of [-2,2.3]) {
    box(home,x,1.65,-3.70,1.65,1.18,.12,0x765940);
    box(home,x,1.65,-3.62,1.43,.97,.06,0x86b3ad);
    box(home,x,1.65,-3.57,.055,1.0,.05,0xc49b65);
    box(home,x,1.65,-3.57,1.45,.055,.05,0xc49b65);
    for (const s of [-1,1]) box(home,x+s*.93,1.65,-3.62,.24,1.15,.10,0x659489);
    box(home,x,1.04,-3.58,1.83,.12,.26,0xb88958);
  }
  box(home,-5,.30,-1.8,3,.55,1.65,0x92664b);
  box(home,-5,.61,-1.8,2.9,.14,1.55,0xe1b879);
  box(home,-6,.72,-1.8,.65,.20,1.25,0xe6d3a4);
  box(home,-6.48,.63,-1.8,.12,.70,1.67,0x79553d);
  box(home,-4.65,.705,-1.8,1.65,.07,1.5,0x71958a);
  for (const z of [-2.45,-1.15]) box(home,-4.65,.75,z,1.62,.018,.07,0xd8b57c);
  for (const z of [-2.35,-1.25]) box(home,-5,.69,z,2.8,.018,.09,0xb77956);
  box(home,5,.42,-2.7,2.8,.75,1.25,0x966a4d);
  for (const x of [4.1,5,5.9]) cylinder(home,x,.95,-2.7,.22,.27,.42,0xc59158);
  box(home,5,1.8,-3.68,2.8,.12,.42,0x976b47);
  for (const x of [4.0,4.5,5.1,5.7]) {
    cylinder(home,x,2.02,-3.63,.12,.13,.31,0x668f83);
  }
  for (const x of [-5.8,5.8]) {
    box(home,x,2.1,-3.69,.66,.53,.09,0x77543e);
    box(home,x,2.1,-3.63,.53,.40,.04,0xc69b63);
  }
  const motherScene=new THREE.Scene();
  const mother=createLocalNpc(motherScene,0,-2.5,0xc47d46,'sari');
  home.add(mother);
  const father=createLocalNpc(motherScene,4.5,.5,0x69867d,'glasses'); home.add(father);
  const school=groups.school;
  box(school,0,-.12,0,16,.45,8,0xc59d70);
  box(school,0,1.3,-3.85,16,2.6,.20,0xd9b786);
  box(school,0,1.6,-3.68,4,1.15,.10,0x486c59);
  box(school,0,1.00,-3.57,4.2,.09,.22,0x9e704b);
  for (let i=0;i<4;i++) {
    box(school,-1.4+i*.72,1.8,-3.61,.45,.025,.018,0xb6c5a1);
    box(school,-1.5+i*.72,1.56,-3.61,.24,.025,.018,0xb6c5a1);
  }
  for (const x of [-5,-2.5,2.5,5]) {
    box(school,x,.56,0,1.7,.15,.85,0xb17b4d);
    for (const dx of [-.65,.65]) box(school,x+dx,.28,0,.12,.55,.66,0x745b46);
  }
  const teacherScene=new THREE.Scene();
  const teacher=createLocalNpc(teacherScene,0,-2.7,0x647f79,'sari'); school.add(teacher);
  const ship=groups.ship;
  const water=mesh(ship,new THREE.PlaneGeometry(240,240),0x398f9a,0,-.8,0);
  water.rotation.x=-Math.PI/2;
  polygon(ship,[[-9,-2.7],[-6,-4.2],[6,-4.2],[9,0],[6,4.2],[-6,4.2],[-9,2.7]],-.18,0x515f61,.8);
  box(ship,0,.015,0,15.5,.20,7.3,0x9f8870);
  for (let x=-7.4;x<7.5;x+=.55) box(ship,x,.121,0,.025,.012,7.2,0x796b59);
  for (const z of [-3.65,3.65]) {
    for (let x=-7.3;x<7.4;x+=1.1) {
      if (z>0 && x>-.8 && x<2.8) continue;
      cylinder(ship,x,.51,z,.045,.045,.8,0x56605b);
    }
    if (z<0) box(ship,0,.91,z,15,.07,.07,0x68726a);
    else {
      box(ship,-4.2,.91,z,6.4,.07,.07,0x68726a);
      box(ship,5.2,.91,z,4.3,.07,.07,0x68726a);
      const bent=box(ship,1.2,.47,z,2,.07,.07,0x68726a); bent.rotation.z=-.31;
    }
  }
  const mast=cylinder(ship,-2.8,1.1,-2.8,.065,.09,2.1,0x68695d);
  mast.rotation.z=.38;
  for (const [x,z,angle] of [[-3.4,1.7,.3],[.6,-2.3,-.6],[2.1,2.1,.8]]) {
    const debris=box(ship,x,.20,z,1.1,.10,.16,0x77634e); debris.rotation.y=angle;
  }
  // Bridge walls leave the radio and the player's route visible.
  box(ship,5.4,.48,-2.7,3.4,.75,1.5,0xb8a586);
  box(ship,5.4,1.13,-3.35,3.4,.65,.14,0x8a9a90);
  for (const x of [-5.8,3.3]) {
    const ring=mesh(ship,new THREE.TorusGeometry(.24,.065,6,16),0xd88b53,x,.72,-3.52);
    ring.rotation.y=.08;
  }
  for (const x of [4.4,5.3,6.2]) {
    box(ship,x,1.30,-3.25,.65,.38,.09,0x638887);
  }
  box(ship,4,.47,-1.8,.9,.18,.65,0x646f65);
  box(ship,4,.68,-1.8,.62,.26,.40,0x455957);
  cylinder(ship,4.25,1.02,-1.8,.025,.025,.65,0x424e49);
  const supplies=new THREE.Group(); ship.add(supplies);
  box(supplies,-5,.33,-.45,.75,.45,.6,0xb3794e);
  box(supplies,-5,.60,-.45,.78,.10,.64,0xd6a768);
  cylinder(supplies,-4.65,.48,-.45,.10,.10,.4,0x64a8a3);
  for (const x of [-2,-.8]) box(ship,x,.28,2.8,.8,.3,.65,0x927052);
  const wave=new THREE.Group(); scene.add(wave); wave.visible=false;
  const vertices:number[]=[], indices:number[]=[];
  const across=12, along=28;
  for (let j=0;j<=along;j++) for (let i=0;i<=across;i++) {
    const x=-3+i/across*6, z=-14+j/along*28;
    const taper=Math.sin(Math.PI*j/along);
    const h=1.7*Math.exp(-Math.pow(x+.3,2)*.65)*Math.pow(taper,.35);
    vertices.push(x,h,z);
    if (i<across && j<along) {
      const a=j*(across+1)+i;
      indices.push(a,a+1,a+across+1,a+1,a+across+2,a+across+1);
    }
  }
  const surface=new THREE.BufferGeometry();
  surface.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  surface.setIndex(indices); surface.computeVertexNormals();
  const crest=new THREE.Mesh(surface,new THREE.MeshStandardMaterial({
    color:0x78bfb9,transparent:true,opacity:.8,flatShading:true,side:THREE.DoubleSide
  }));
  wave.add(crest);
  for (const group of Object.values(groups)) {
    group.traverse(obj=>{
      if (obj instanceof THREE.Mesh) {
        obj.receiveShadow=true;
        obj.castShadow=!(obj.geometry instanceof THREE.PlaneGeometry);
      }
    });
  }
  return {groups,wave,supplies};
}
