import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { box, cylinder, disc, ink, mesh, polygon } from './geometry';
import { shore, type Footprint, type Point2 } from './layout';
import { createRickshaw } from '../vehicles/rickshaw';

export interface World {
  obstacles: Footprint[];
  update: (time: number) => void;
}

export function createWorld(scene: THREE.Scene): World {
  const root = new THREE.Group();
  scene.add(root);
  const obstacles: Footprint[] = [];
  let seed = 1847;
  function random() {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const inkColor = 0x4d5146;
  const water = mesh(root, new THREE.PlaneGeometry(220, 220), 0x69b8b1, 0, -0.47, 0);
  water.rotation.x = -Math.PI / 2;
  const waterPaint = new Map<number, THREE.MeshBasicMaterial>();
  function paintWater(obj: THREE.Mesh, color: number) {
    let mat = waterPaint.get(color);
    if (!mat) {
      mat = new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide });
      waterPaint.set(color, mat);
    }
    obj.material = mat;
  }
  paintWater(water, 0x58b8bd);
  // Small irregular paint marks across the water.
  for (let i = 0; i < 510; i++) {
    const x = (random() - 0.5) * 95, z = (random() - 0.5) * 75;
    const w = 0.08 + random() ** 3 * 1.15;
    const c = [0x72c7c6, 0x4ca9b0, 0x91d3c9][i % 3];
    const points: Point2[] = [[x-w,z],[x-w*.4,z-.09],[x+w*.6,z-.07],[x+w,z+.02],[x,z+.10]];
    paintWater(polygon(root, points, -0.455 + (i % 3) * 0.001, c), c);
  }
  const foam = shore.map(([x,z]) => [x*1.025,z*1.035] as Point2);
  paintWater(polygon(root, foam, -0.438, 0x9ad0bd), 0x9ad0bd);
  ink(polygon(root, shore, -0.62, 0xd1ac79, 0.57));
  // Cut sandstone and tidal rocks give the island a layered, sculpted edge.
  for (let i=0;i<shore.length;i++) {
    const [ax,az]=shore[i], [bx,bz]=shore[(i+1)%shore.length];
    const length=Math.hypot(bx-ax,bz-az), steps=Math.ceil(length/.62);
    for (let j=0;j<steps;j++) {
      const t=(j+.35+random()*.3)/steps;
      const x=ax+(bx-ax)*t, z=az+(bz-az)*t;
      const rock=mesh(root,new THREE.DodecahedronGeometry(1,0),
        [0x98795c,0xb38d65,0xa17d5d,0xc39b70][j%4],x,-.36,z);
      rock.scale.set(.37+random()*.30,.25+random()*.18,.36+random()*.27);
      rock.rotation.y=random()*Math.PI;
      if (j%3===0) {
        const foamMark=mesh(root,new THREE.RingGeometry(.30,.34,8,1,0,Math.PI*.75),
          0xa0d0be,x*1.04,-.429,z*1.065);
        foamMark.rotation.x=-Math.PI/2;
        foamMark.rotation.z=random()*Math.PI*2;
      }
    }
  }
  const town: Point2[] = [
    [-16.7,-10.9],[-12,-11.5],[-7,-11.2],[-2,-11.8],[4,-11.3],[9.7,-11.3],
    [11.8,-9.5],[12.1,-6.4],[11.9,-3.4],[12.8,-.7],[12.5,1.5],[13.3,4.1],
    [12.1,6.6],[8,8.2],[3,8.8],[-3,8.3],[-8,9],[-13,8.1],[-16.6,6.7]
  ];
  polygon(root, town, -0.045, 0x95b56e, 0.07);
  // Soft, sculpted clouds beyond the miniature coastline.
  for (const [x,z,y,s] of [[-18,-17,2.2,1.1],[-6,-19,2.7,.8],[10,-18,2.4,1.15],[21,-11,2,.75]]) {
    for (let k=0;k<4;k++) {
      const cloud=mesh(root,new THREE.IcosahedronGeometry(1,1),k%2?0xe5e5cb:0xf0e9d3,
        x+(k-1.5)*.65*s,y+Math.sin(k*1.1)*.20*s,z);
      cloud.scale.set((.78+Math.sin(k)*.12)*s,(.32+Math.sin(k)*.12)*s,.55*s);
    }
  }
  // Streets and their pale raised edges.
  function street(x: number, z: number, w: number, d: number) {
    box(root, x, .052, z, w + .30, .065, d + .30, 0xc9ae82);
    box(root, x, .092, z, w, .035, d, 0x77786b);
  }
  street(-2.2, 0, 28.5, 2.05);
  street(-4.1, -1.0, 1.5, 17.8);
  street(8.5, -2.8, 1.15, 12.6);
  for (let x = -15.8; x < 11; x += 2.1) {
    box(root, x, .115, 0, .65, .012, .045, 0xe2c997);
  }
  // Railway at the northern edge, with sleepers, rails and a platform.
  box(root, -2.5, .055, -9.5, 27.5, .07, 1.55, 0x9c927d);
  for (let x = -15.8; x < 11; x += .48) box(root, x, .115, -9.5, .15, .08, 1.22, 0x75654e);
  for (const z of [-9.94,-9.06]) box(root, -2.5, .19, z, 27.5, .10, .075, 0x535b55);
  box(root, 1.8, .21, -8.25, 5.9, .32, .75, 0xc5ae88);
  for (const x of [-.4,2.1,4.5]) cylinder(root, x,.83,-8.25,.055,.055,1.25,inkColor);
  const shelter = ink(box(root, 2.05,1.48,-8.25,5.7,.14,1.0,0x728d86));
  shelter.rotation.z = .012;
  // Clock pavilion at the local station.
  ink(box(root,2.1,2.05,-8.28,1.15,1.12,.78,0xe0a677));
  box(root,2.1,2.64,-8.28,1.36,.13,.94,0xd18b5d);
  const stationRoof=mesh(root,new THREE.CylinderGeometry(.08,1,.39,4),0xb9684b,2.1,2.88,-8.28);
  stationRoof.rotation.y=Math.PI/4; stationRoof.scale.set(1.0,1,.70);
  const clock=cylinder(root,2.1,2.16,-7.865,.26,.26,.065,0xf1d59b,20);
  clock.rotation.x=Math.PI/2;
  const rim=mesh(root,new THREE.TorusGeometry(.26,.025,6,20),0x745941,2.1,2.16,-7.815);
  rim.rotation.y=0;
  box(root,2.1,2.23,-7.80,.035,.17,.025,0x584837);
  const hand=box(root,2.17,2.15,-7.80,.16,.03,.025,0x584837);
  hand.rotation.z=.25;

  const palette = [0xe5a077,0x86b5a4,0xe3b66b,0xd68e80,0x9eb6b1,0xe1be96];
  function building(x: number, z: number, w: number, d: number, h: number, color: number, face = 1, kind = 0) {
    const p = new THREE.Group();
    p.position.set(x, .08, z);
    p.rotation.y = face < 0 ? Math.PI : 0;
    root.add(p);
    obstacles.push({ x, z, w, d });
    // Offset painted shadow and plinth.
    polygon(root, [[x-w/2,z-d/2],[x+w/2+.55,z-d/2-.57],
      [x+w/2+.55,z+d/2-.55],[x+w/2,z+d/2],[x-w/2,z+d/2]], .037, 0x6f895b);
    ink(box(p, 0,.08,0,w+.18,.16,d+.18,0xb59c75));
    ink(box(p, 0,h/2+.15,0,w,h,d,color));
    ink(box(p, 0,h+.17,0,w+.20,.15,d+.20,0x706d58));
    box(p, 0,h+.27,0,w+.14,.10,d+.14,0xe2caa0);
    if (kind === 1) {
      const roof = ink(mesh(p, new THREE.CylinderGeometry(0.07,1,.48,4).rotateY(Math.PI/4),
        0xb77759,0,h+.54,0));
      roof.scale.set(w*.75,1,d*.75);
    } else {
      box(p,0,h+.34,0,w-.20,.09,d-.20,0xb9a386);
      if (kind === 2) {
        cylinder(p,w*.24,h+.64,-d*.15,.25,.25,.55,0x678c88);
        cylinder(p,w*.24,h+.93,-d*.15,.27,.27,.07,inkColor);
      }
    }
    const front = d/2 + .025;
    const count = Math.max(2, Math.floor(w/.78));
    for (let i = 0; i < count; i++) {
      const xx = (i-(count-1)/2) * (w-.35)/count;
      box(p,xx,.68,front,.48,.91,.07,inkColor);
      box(p,xx,.68,front+.045,.36,.79,.04, i%2 ? 0x64857b : 0x77765f);
      if (h > 2.15) {
        box(p,xx,1.95,front,.46,.54,.07,inkColor);
        box(p,xx,1.95,front+.045,.35,.43,.04,0x86a298);
        box(p,xx,1.95,front+.07,.025,.43,.025,0xb8ad89);
      }
      if (h > 3.1) {
        box(p,xx,2.92,front,.45,.50,.07,inkColor);
        box(p,xx,2.92,front+.04,.34,.39,.04,0x86a298);
      }
    }
    if (h > 2.15) {
      box(p,0,1.56,front+.17,w+.06,.12,.42,0xc4aa80);
      box(p,0,1.87,front+.34,w,.055,.055,inkColor);
      for (let xx = -w/2+.10; xx < w/2; xx += .30)
        box(p,xx,1.73,front+.34,.035,.29,.035,0x72735d);
    } else {
      const awning = ink(box(p,0,1.30,front+.25,w+.12,.10,.64,0xb66f52));
      awning.rotation.x = .12;
      for (let xx = -w/2+.13; xx < w/2; xx += .48)
        box(p,xx,1.36,front+.25,.19,.025,.61,0xe1c28a);
    }
    // Rear windows and painted lintels keep all sides finished.
    for (let xx=-w/2+.42;xx<w/2-.25;xx+=.82) {
      for (const yy of h>2.15 ? [1.05,2.35] : [.73]) {
        box(p,xx,yy,-d/2-.035,.44,.52,.07,inkColor);
        box(p,xx,yy,-d/2-.08,.34,.41,.035,0x77948a);
      }
    }
    if (h>2.15) {
      // Rooftop parapets, vents and a small clothesline.
      for (const side of [-1,1]) {
        box(p,0,h+.41,side*(d/2-.04),w,.20,.075,0xd0b58b);
      }
      box(p,-w*.28,h+.45,0,.29,.21,.30,0x9a9177);
      // Lintels and sunshades catch light above the windows.
      for (let xx=-w/2+.42;xx<w/2-.25;xx+=.82) {
        box(p,xx,2.27,front+.13,.52,.065,.32,0xd4b88c);
        if (h>3.1) box(p,xx,3.21,front+.12,.51,.055,.27,0xd4b88c);
      }
      if (w>3) {
        for (const xx of [-.63,.63]) cylinder(p,xx,h+.65,0,.025,.025,.60,inkColor);
        box(p,0,h+.92,0,1.28,.025,.025,inkColor);
        for (let xx=-.48,k=0;xx<.5;xx+=.32,k++)
          box(p,xx,h+.75,0,.23,.30,.025,[0xb86f55,0xe1bd70,0x6b9590][k%3]);
      }
    }
    // Side windows and a small stoop.
    for (const side of [-1,1]) {
      for (const zz of [-d*.26,d*.26]) {
        for (const yy of h > 2.15 ? [1.05,2.15] : [.72]) {
          box(p,side*(w/2+.025),yy,zz,.06,.52,.42,inkColor);
          box(p,side*(w/2+.06),yy,zz,.035,.39,.30,0x829c91);
          box(p,side*(w/2+.09),yy-.27,zz,.17,.065,.49,0xd5bd91);
        }
      }
    }
    box(p,0,.12,front+.19,w*.72,.11,.39,0xc1aa82);
  }
  building(-11.9,-5.4,6.0,2.1,3.35,palette[0],1,2);
  building(-.1,-5.35,4.8,2.1,3.0,palette[1],1,2);
  building(5.3,-5.25,3.2,2.0,2.55,palette[3],1,0);
  building(-13.4,-2.45,2.5,1.55,1.35,palette[2],1,0);
  building(-9.9,-2.45,2.7,1.55,1.35,palette[3],1,1);
  building(-6.6,-2.5,2.2,1.45,1.45,palette[4],1,0);
  building(-12.3,3.3,3.0,1.9,2.8,palette[1],-1,0);
  building(-8.4,3.3,3.2,1.9,3.55,palette[3],-1,2);
  building(-1.0,3.25,3.2,1.9,2.85,palette[0],-1,1);
  building(3.1,3.3,3.0,1.9,1.35,palette[2],-1,0);
  building(6.6,3.3,2.3,1.7,1.4,palette[4],-1,0);

  // Painted shop boards use original lettering.
  function sign(x: number, y: number, z: number, words: string, background: string, turn = 0) {
    const canvas = document.createElement('canvas');
    canvas.width=256; canvas.height=64;
    const ctx=canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle=background; ctx.fillRect(0,0,256,64);
    ctx.strokeStyle='#4d5146'; ctx.lineWidth=6; ctx.strokeRect(3,3,250,58);
    ctx.fillStyle='#f1e5c7'; ctx.font='bold 28px system-ui, sans-serif';
    ctx.textAlign='center'; ctx.textBaseline='middle'; ctx.fillText(words,128,34,236);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace=THREE.SRGBColorSpace;
    const board=new THREE.Mesh(new THREE.PlaneGeometry(1.35,.34),
      new THREE.MeshBasicMaterial({map:texture,side:THREE.DoubleSide}));
    board.position.set(x,y,z); board.rotation.y=turn; scene.add(board);
  }
  sign(-13.4,1.66,-1.63,'CHAI • TEA','#846744');
  sign(-9.9,1.68,-1.63,'CORNER SHOP','#52776a');
  sign(-6.6,1.68,-1.72,'TEA STALL','#936a4b');
  sign(3.1,1.68,2.27,'TEA HOUSE','#936a4b',Math.PI);
  sign(2.0,1.73,-7.69,'LOCAL STATION','#55766d');
  sign(-1,1.68,2.27,'HOME','#936a4b',Math.PI);
  sign(-12.3,1.68,2.27,'SCHOOL','#55766d',Math.PI);

  // A local train sits along the platform.
  for (const x of [-12.7,-9.4,-6.1]) {
    ink(box(root,x,.79,-9.5,3.04,1.06,1.12,0xb0bfae));
    box(root,x,1.35,-9.5,3.12,.16,1.17,0x687c75);
    box(root,x,.61,-8.93,3.02,.14,.04,0x9e6652);
    for (let dx=-1.15;dx<=1.2;dx+=.46) {
      box(root,x+dx,1.00,-8.93,.34,.32,.045,inkColor);
      box(root,x+dx,1.01,-8.90,.26,.23,.035,0x799591);
    }
  }
  function palm(x: number,z: number) {
    disc(root,x,.04,z,.65,.4,0xb69d69);
    const trunk=cylinder(root,x,.9,z,.085,.13,1.8,0x927149);
    trunk.rotation.z=-.10;
    for (let i=0;i<7;i++) {
      const a=i*Math.PI*2/7;
      const leaf=mesh(root,new THREE.IcosahedronGeometry(1,0),i%2?0x548749:0x6a974c,
        x+Math.cos(a)*.43,1.78,z+Math.sin(a)*.43);
      leaf.scale.set(.65,.14,.23); leaf.rotation.y=-a;
      leaf.rotation.z=-.18;
    }
    obstacles.push({x,z,w:.26,d:.26});
  }
  for (const [x,z] of [[12,0],[12.4,1.6],[11,5.8],[9.7,7.2],[14.1,5.7]]) palm(x,z);
  // A small painted beach parasol beside the fishing jetty.
  for (const [x,z] of [[12.6,6.7],[14.2,1.0]]) {
    cylinder(root,x,.59,z,.035,.045,1.15,0x886446);
    for (let k=0;k<8;k++) {
      const canopy=mesh(root,new THREE.ConeGeometry(.58,.30,3,1,false,k*Math.PI/4,Math.PI/4),
        k%2?0xf1d59b:0xc86c54,x,1.18,z);
      canopy.rotation.y=0;
    }
    disc(root,x,.045,z,.64,.48,0xc5a574);
  }
  function tree(x: number, z: number, size = 1) {
    disc(root,x,.044,z,.76*size,.50*size,0x718459);
    cylinder(root,x,.58*size,z,.095*size,.14*size,1.1*size,0x806343);
    const colors = [0x598951,0x72994f,0x4d804e];
    for (let k=0;k<4;k++) {
      const a=k*Math.PI/2+.4;
      const crown = mesh(root,new THREE.IcosahedronGeometry((.48+random()*.15)*size,1),
        colors[k%3], x+Math.cos(a)*.28*size, 1.2*size+random()*.25*size, z+Math.sin(a)*.28*size);
      crown.scale.y = 1.1;
    }
    const top=mesh(root,new THREE.IcosahedronGeometry(.48*size,1),0x789e56,
      x,1.54*size,z);
    top.scale.y=.83;
    obstacles.push({x,z,w:.35*size,d:.35*size});
  }
  for (const [x,z,s] of [
    [-15.9,-6.8,1.15],[-15.8,1.8,.9],[-15.7,5.3,1.1],[-14.7,7.2,1.1],
    [-6.0,7.8,1.1],[-5.8,5.1,.9],[-2.9,7.2,1.0],[1.3,7.5,1.1],
    [5.7,7.4,1.0],[10.3,6.1,1.0],[11,-4.8,1.1],[10.7,-7.3,.9],
    [-7.3,-7.4,.9],[-3,-7.4,1.1],[8.0,-7.4,.9]
  ]) tree(x,z,s);
  // Low clusters of grass and flowers break up the open ground.
  for (const [x,z] of [[-16,0],[-14,7.8],[-5.2,6.8],[-3,5.5],[0,7.7],[4.2,6.4],
    [8,5.5],[10,-5.5],[-15,-7.3],[-7,-7.5],[-1.8,-7.3],[6.9,-7.4]]) {
    for (let k=0;k<5;k++) {
      const xx=x+(random()-.5)*.65, zz=z+(random()-.5)*.48;
      const sprig=mesh(root,new THREE.ConeGeometry(.09,.26,4),0x638c4e,xx,.15,zz);
      sprig.rotation.z=(random()-.5)*.55;
      if (k%2===0) mesh(root,new THREE.IcosahedronGeometry(.065,0),0xe3b45d,xx,.27,zz);
    }
  }
  // Hand-painted ground flecks and planted verges.
  for (let i=0;i<155;i++) {
    const x=-16+random()*27, z=-7.5+random()*15.5;
    if (Math.abs(z)<1.5 || Math.abs(x+4.1)<1.1 || Math.abs(x-8.5)<.9) continue;
    if (obstacles.some(o => Math.abs(x-o.x)<o.w/2+.3 && Math.abs(z-o.z)<o.d/2+.3)) continue;
    if (x<-7 && z>4.8) continue;
    disc(root,x,.038,z,.07+random()*.27,.04+random()*.12,
      [0x76985d,0x8aa971,0x789f62][i%3]);
  }
  // Street lights and overhead utility lines.
  const poles=[-14,-7,0,7];
  for (const x of poles) {
    cylinder(root,x,1.03,-1.48,.045,.07,2.05,0x675c46);
    box(root,x,1.85,-1.48,.58,.055,.055,inkColor);
    box(root,x+.19,2.05,-1.48,.25,.13,.23,0xe4be72);
    box(root,x+.19,2.13,-1.48,.31,.055,.29,inkColor);
  }
  for (let i=0;i<poles.length-1;i++) {
    const a=poles[i], b=poles[i+1];
    const curve=new THREE.QuadraticBezierCurve3(new THREE.Vector3(a,1.90,-1.48),
      new THREE.Vector3((a+b)/2,1.49,-1.48),new THREE.Vector3(b,1.90,-1.48));
    mesh(root,new THREE.TubeGeometry(curve,12,.012,4,false),inkColor);
  }
  // Playground with a slide, swings and a painted play surface.
  disc(root,-10.2,.044,6.8,3.05,1.65,0xc6a16e);
  for (const x of [-12.1,-10.5]) {
    for (const dz of [-.42,.42]) {
      const leg = cylinder(root,x,.78,6.7+dz,.045,.045,1.5,0xa36148);
      leg.rotation.x = dz > 0 ? -.20 : .20;
    }
  }
  box(root,-11.3,1.5,6.7,1.8,.09,.09,0xb1724b);
  for (const x of [-11.7,-10.9]) {
    for (const dx of [-.16,.16]) box(root,x+dx,1.03,6.7,.025,.86,.025,inkColor);
    box(root,x,.60,6.7,.43,.07,.24,0x68928a);
  }
  box(root,-8.7,.72,6.5,.75,.12,.65,0xc77b4b);
  for (const dx of [-.3,.3]) cylinder(root,-8.7+dx,.37,6.5,.045,.045,.7,inkColor);
  const slide = ink(box(root,-8.7,.43,7.15,.56,.09,1.35,0xe3bb62));
  slide.rotation.x = .5;
  for (const x of [-13.5,-7.4]) {
    cylinder(root,x,.77,1.55,.045,.065,1.5,inkColor);
    box(root,x,.06,1.55,.27,.12,.27,0x9c8b69);
    box(root,x,1.5,1.55,.32,.23,.32,0xe4bd72);
    box(root,x,1.64,1.55,.40,.08,.40,inkColor);
  }
  for (const x of [-10.1,9.4]) {
    const p = new THREE.Group();
    p.position.set(x,.12,.78); p.scale.setScalar(1.45);
    root.add(p); createRickshaw(p);
  }
  // Timber jetty and fishing boats.
  for (let x=13.3;x<20.2;x+=.34) ink(box(root,x,-.02,3.7,.31,.16,1.42,0xa68760));
  for (const x of [14,16,18,20]) for (const z of [3.05,4.35])
    cylinder(root,x,-.27,z,.09,.11,.85,0x71644e);
  function boat(x: number, z: number, angle: number) {
    const p = new THREE.Group();
    p.position.set(x,-.40,z); p.rotation.y=angle; root.add(p);
    const hull: Point2[] = [[-1.35,0],[-.85,-.43],[.72,-.43],[1.35,0],[.72,.43],[-.85,.43]];
    ink(polygon(p,hull,-.07,0x72533c,.28));
    polygon(p,[[-1.14,0],[-.74,-.32],[.67,-.32],[1.12,0],[.67,.32],[-.74,.32]],.215,0xc29c68);
    ink(box(p,-.30,.43,0,.62,.43,.60,0xd3b68a));
    box(p,-.30,.68,0,.78,.09,.72,0x597d78);
    cylinder(p,.40,.66,0,.035,.045,1.15,inkColor);
    const flag = box(p,.59,1.12,0,.38,.21,.025,0xc97954);
    flag.rotation.z = -.10;
    disc(p,0,-.055,0,1.55,.54,0x5ca9a3);
  }
  boat(19.3,1.2,.18); boat(17.4,6.3,-.28); boat(22,4.9,.75);
  // Batch static geometry and ink edges by material.
  root.updateMatrixWorld(true);
  const batches = new Map<THREE.Material, THREE.BufferGeometry[]>();
  const outlines: THREE.BufferGeometry[] = [];
  root.traverse(obj => {
    if (!(obj instanceof THREE.Mesh)) return;
    if (obj.userData.ink) {
      const edge = new THREE.EdgesGeometry(obj.geometry, 28);
      edge.applyMatrix4(obj.matrixWorld);
      outlines.push(edge);
    }
    const geo = obj.geometry.index ? obj.geometry.toNonIndexed() : obj.geometry.clone();
    geo.applyMatrix4(obj.matrixWorld);
    const mat = obj.material as THREE.Material;
    const list = batches.get(mat) ?? [];
    list.push(geo); batches.set(mat,list);
  });
  scene.remove(root);
  for (const [mat, list] of batches) {
    const combined = mergeGeometries(list, false);
    if (combined) {
      const batch=new THREE.Mesh(combined,mat);
      batch.castShadow=!(mat instanceof THREE.MeshBasicMaterial);
      batch.receiveShadow=true;
      scene.add(batch);
    }
    list.forEach(g => g.dispose());
  }
  if (outlines.length) {
    const edges = mergeGeometries(outlines, false);
    if (edges) scene.add(new THREE.LineSegments(edges,new THREE.LineBasicMaterial({color:inkColor, transparent:true, opacity:.88})));
    outlines.forEach(g => g.dispose());
  }
  // A pair of slow-moving gulls above the coast.
  const gulls = new THREE.Group();
  scene.add(gulls);
  for (let i=0;i<3;i++) {
    const bird = new THREE.Group();
    bird.position.set(i*1.1, i*.20, i*.75);
    gulls.add(bird);
    for (const s of [-1,1]) {
      const wing = box(bird,s*.20,0,0,.42,.035,.10,0xf0e5ce);
      wing.rotation.z = s*.25;
    }
  }
  return {
    obstacles,
    update(time) {
      gulls.position.set(14+Math.sin(time*.16)*3,3.4+Math.sin(time*.5)*.18,-3+Math.cos(time*.16)*3);
      gulls.rotation.y = Math.cos(time*.16)*.5;
    }
  };
}
