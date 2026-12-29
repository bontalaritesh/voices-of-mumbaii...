import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mesh, cylinder, disc } from '../world/geometry';

const skin=0xb87952, hair=0x302824, eye=0x302725;
const softMaterials=new Map<number,THREE.MeshLambertMaterial>();
function oval(p:THREE.Object3D,x:number,y:number,z:number,a:number,b:number,c:number,color:number) {
  let material=softMaterials.get(color);
  if (!material) {
    material=new THREE.MeshLambertMaterial({color});
    softMaterials.set(color,material);
  }
  const m=new THREE.Mesh(new THREE.SphereGeometry(1,14,10),material);
  p.add(m); m.position.set(x,y,z);
  m.scale.set(a,b,c); return m;
}
function soft(p:THREE.Object3D,x:number,y:number,z:number,a:number,b:number,c:number,color:number) {
  return mesh(p,new RoundedBoxGeometry(a,b,c,2,Math.min(a,b,c)*.22),color,x,y,z);
}
function stroke(p:THREE.Object3D, points:number[][], r:number, color:number) {
  const curve=new THREE.CatmullRomCurve3(points.map(v=>new THREE.Vector3(v[0],v[1],v[2])));
  return mesh(p,new THREE.TubeGeometry(curve,10,r,5,false),color);
}
function batchRigid(group:THREE.Object3D) {
  for (const child of [...group.children]) if (child instanceof THREE.Group) batchRigid(child);
  const batches=new Map<THREE.Material,THREE.BufferGeometry[]>();
  for (const child of [...group.children]) {
    if (!(child instanceof THREE.Mesh) || Array.isArray(child.material)) continue;
    child.updateMatrix();
    const geometry=child.geometry.index ? child.geometry.toNonIndexed() : child.geometry.clone();
    geometry.applyMatrix4(child.matrix);
    const list=batches.get(child.material) || []; list.push(geometry); batches.set(child.material,list);
    group.remove(child); child.geometry.dispose();
  }
  for (const [material,parts] of batches) {
    const geometry=mergeGeometries(parts,false);
    if (geometry) group.add(new THREE.Mesh(geometry,material));
    parts.forEach(part=>part.dispose());
  }
}
type Style='child'|'adult'|'sari'|'glasses';
function person(shirt:number, backpack:boolean, style:Style='child') {
  const root=new THREE.Group(), body=new THREE.Group(); root.add(body);
  disc(root,0,.012,0,.27,.20,0x65704e);
  const torso=mesh(body,new THREE.LatheGeometry([
    new THREE.Vector2(.16,0),new THREE.Vector2(.18,.08),new THREE.Vector2(.15,.26),
    new THREE.Vector2(.19,.36),new THREE.Vector2(.11,.40)
  ],12),shirt,0,.40,0);
  torso.scale.z=.72;
  cylinder(body,0,.82,0,.065,.072,.13,skin);
  const head=new THREE.Group(); head.position.set(0,1.00,.015); body.add(head);
  oval(head,0,0,0,.215,.235,.195,skin);
  for (const s of [-1,1]) oval(head,s*.205,-.015,0,.045,.069,.040,skin);
  oval(head,0,-.02,.19,.044,.047,.050,skin);
  const eyes=new THREE.Group(); head.add(eyes);
  for (const s of [-1,1]) {
    oval(eyes,s*.078,.035,.166,.048,.061,.035,0xf2dfba);
    oval(eyes,s*.076,.032,.194,.026,.043,.019,eye);
    oval(eyes,s*.068,.051,.210,.008,.012,.007,0xffefcf);
    stroke(head,[[s*.038,.108,.174],[s*.08,.121,.171],[s*.124,.103,.151]],.014,hair);
  }
  stroke(head,[[-.052,-.084,.171],[0,-.100,.186],[.052,-.081,.172]],.010,0x754431);
  mesh(head,new THREE.SphereGeometry(1,16,10,0,Math.PI*2,0,Math.PI*.56),hair,0,.045,-.015).scale.set(.224,.223,.205);
  for (let i=0;i<7;i++) {
    const a=i*Math.PI*2/7;
    oval(head,Math.cos(a)*.155,.177+Math.sin(i*2)*.018,Math.sin(a)*.13-.025,.083,.070,.081,hair);
  }
  const fringe=oval(head,-.057,.155,.142,.148,.066,.061,hair); fringe.rotation.z=.23;
  for (const s of [-1,1]) oval(head,s*.184,.040,-.049,.052,.115,.13,hair);
  if (style==='sari') {
    oval(head,0,.045,-.19,.12,.13,.11,hair);
    oval(head,0,.100,.187,.017,.019,.012,0xa34c36);
    const skirt=mesh(body,new THREE.CylinderGeometry(.15,.23,.34,12),shirt,0,.40,0);
    skirt.scale.z=.77;
    stroke(body,[[-.14,.77,.07],[-.07,.70,.11],[.06,.59,.12],[.15,.49,.06]],.047,0xe2ae58);
  }
  if (style==='glasses') {
    for (const s of [-1,1]) {
      mesh(head,new THREE.TorusGeometry(.055,.008,5,14),0x55473b,s*.078,.034,.205);
    }
    stroke(head,[[-.025,.036,.21],[0,.044,.22],[.025,.036,.21]],.008,0x55473b);
  }
  const legs:THREE.Group[]=[], arms:THREE.Group[]=[];
  for (const s of [-1,1]) {
    const leg=new THREE.Group(); leg.position.set(s*.087,.43,0); body.add(leg); legs.push(leg);
    cylinder(leg,0,-.105,0,.072,.065,.22,0x475b71);
    cylinder(leg,0,-.27,0,.049,.044,.17,style==='glasses'||style==='adult'?0x475b71:skin);
    cylinder(leg,0,-.335,0,.051,.049,.08,0xe1d1aa);
    soft(leg,0,-.395,.042,.125,.082,.22,0x544235);
    const arm=new THREE.Group(); arm.position.set(s*.176,.75,0); body.add(arm); arms.push(arm);
    cylinder(arm,0,-.072,0,.062,.070,.15,shirt);
    cylinder(arm,0,-.211,0,.046,.039,.18,skin);
    oval(arm,0,-.312,0,.047,.062,.044,skin);
  }
  if (backpack) {
    soft(body,0,.59,-.156,.28,.34,.15,0xad6547);
    soft(body,0,.54,-.235,.21,.15,.07,0xc17d50);
    for (const s of [-1,1])
      stroke(body,[[s*.12,.77,-.16],[s*.13,.79,.01],[s*.12,.68,.105],[s*.12,.47,.06]],.019,0xa96546);
  }
  batchRigid(body);
  let gait=0;
  return {root,body,head,eyes,animate(t:number,walking:boolean,height:number,look=0) {
    gait+=(Number(walking)-gait)*.13;
    body.position.y=height+Math.abs(Math.sin(t*8))*.021*gait;
    body.rotation.z=Math.sin(t*4)*.025*gait;
    head.rotation.y=look+Math.sin(t*1.4)*.055;
    head.rotation.z=Math.sin(t*1.1)*.025;
    eyes.scale.y=(t%4.7>4.54)? .13:1;
    legs.forEach((v,i)=>v.rotation.x=Math.sin(t*9+i*Math.PI)*.52*gait);
    arms.forEach((v,i)=>{v.rotation.x=-Math.sin(t*9+i*Math.PI)*.42*gait; v.rotation.z=(i?1:-1)*.08;});
  }};
}
export function createPlayer(scene:THREE.Scene) {
  const rig=person(0x448f88,true); scene.add(rig.root);
  return {player:rig.root,animate:rig.animate};
}
export function createDog(scene:THREE.Scene) {
  const dog=new THREE.Group(); scene.add(dog);
  disc(dog,0,.012,0,.27,.18,0x65704e);
  const body=new THREE.Group(); dog.add(body);
  oval(body,0,.29,-.015,.148,.155,.27,0xcf965c);
  oval(body,0,.30,-.12,.15,.13,.15,0xb37342);
  oval(body,0,.34,.13,.12,.15,.13,0xe7bb7c);
  const head=new THREE.Group(); head.position.set(0,.43,.19); body.add(head);
  oval(head,0,0,0,.155,.155,.15,0xd49b60);
  oval(head,0,-.047,.117,.108,.080,.115,0xf0c78d);
  oval(head,0,-.012,.203,.053,.037,.039,0x40342b);
  const ears:THREE.Group[]=[];
  for (const s of [-1,1]) {
    oval(head,s*.063,.033,.127,.029,.038,.026,eye);
    oval(head,s*.060,.047,.146,.009,.011,.008,0xffe6ba);
    const ear=new THREE.Group(); ear.position.set(s*.126,.06,-.03); head.add(ear); ears.push(ear);
    oval(ear,s*.025,-.075,0,.063,.13,.075,0x965b36);
  }
  const collar=mesh(body,new THREE.TorusGeometry(.105,.025,6,14),0x47857e,0,.34,.13);
  collar.rotation.x=Math.PI/2;
  const legs:THREE.Group[]=[];
  for (const s of [-1,1]) for (const z of [-.16,.13]) {
    const leg=new THREE.Group(); leg.position.set(s*.09,.25,z); body.add(leg); legs.push(leg);
    cylinder(leg,0,-.09,0,.043,.038,.18,0xc78d53);
    oval(leg,0,-.20,.028,.052,.048,.076,0xe2b173);
  }
  const tail=new THREE.Group(); tail.position.set(0,.33,-.23); body.add(tail);
  stroke(tail,[[0,0,0],[0,.09,-.09],[0,.21,-.12],[0,.25,-.09]],.043,0xcf965c);
  batchRigid(body);
  return {dog,animate(t:number,walking=false) {
    tail.rotation.z=Math.sin(t*10)*.48;
    head.rotation.z=Math.sin(t*1.8)*.085;
    ears.forEach((v,i)=>v.rotation.z=(i?1:-1)*(.08+Math.sin(t*8)*.06));
    legs.forEach((v,i)=>v.rotation.x=walking?Math.sin(t*12+((i===0||i===3)?0:Math.PI))*.42:0);
  }};
}
export function createLocalNpc(scene:THREE.Scene,x:number,z:number,color:number,style:Style='adult') {
  const rig=person(color,false,style);
  if (style!=='child') rig.root.scale.setScalar(1.12);
  rig.root.position.set(x,.13,z); scene.add(rig.root);
  const phase=x*.7+z*.5;
  rig.root.userData.animate=(t:number,px:number,pz:number) => {
    const dx=px-x,dz=pz-z, near=Math.hypot(dx,dz)<2.5;
    if (near) {
      const target=Math.atan2(dx,dz);
      const delta=Math.atan2(Math.sin(target-rig.root.rotation.y),Math.cos(target-rig.root.rotation.y));
      rig.root.rotation.y+=delta*.06;
    }
    rig.animate(t+phase,false,0,near?Math.sin(t*2)*.10:0);
  };
  return rig.root;
}

