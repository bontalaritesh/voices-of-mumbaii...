import * as THREE from 'three';
import { createWorld } from '../world/createWorld';
import { createDog, createPlayer, createLocalNpc } from '../characters/player';
import { isWalkable } from './collision';
import { findPath, type Point } from './navigation';
import { landmarks, npcPositions, roadStops } from './landmarks';
import { createRickshaw } from '../vehicles/rickshaw';
import { box, cylinder, disc, mesh } from '../world/geometry';
import type { Language, VoiceAction } from '../voice/types';
import { createChapterSets, roomWalkable, spawns, type StoryScene } from '../story/sets';

export function createGame() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x69b8b1);
  scene.fog = new THREE.Fog(0x91d4d5,38,92);
  const camera = new THREE.OrthographicCamera(-10,10,7,-7,.1,180);
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.setSize(innerWidth,innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  document.querySelector('#game')!.appendChild(renderer.domElement);
  scene.add(new THREE.HemisphereLight(0xfff2dc,0xc0c8b4,1.55));
  const sun = new THREE.DirectionalLight(0xffe1b5,2.0);
  sun.position.set(-12,22,9);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024,1024);
  Object.assign(sun.shadow.camera, { left:-30, right:30, top:30, bottom:-30, near:1, far:75 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -.0003;
  sun.shadow.normalBias = .035;
  scene.add(sun);
  const townScene=new THREE.Scene();
  const world = createWorld(townScene);
  createLocalNpc(townScene,-5.8,-1.52,0x78958b);
  createLocalNpc(townScene,3.2,-7.25,0x986e56);
  const child=createLocalNpc(townScene,-10.8,6.7,0xc88b5b,'child'); child.scale.setScalar(.78);
  const friend=createLocalNpc(townScene,-9.1,6.5,0x75918b,'child'); friend.scale.setScalar(.78);
  createLocalNpc(townScene,13.4,3.7,0x778b81);
  createLocalNpc(townScene,10.4,0,0xb27655);
  disc(townScene,13.2,.045,2.1,1.1,.8,0xd5ac73);
  cylinder(townScene,13.4,.72,2.2,.035,.035,1.4,0x806347);
  mesh(townScene,new THREE.ConeGeometry(.66,.30,8),0xd89761,13.4,1.43,2.2);
  box(townScene,12.6,.24,2.5,.45,.38,.48,0x9e744f);
  const townRoot=new THREE.Group(); scene.add(townRoot);
  while (townScene.children.length) townRoot.add(townScene.children[0]);
  const sets=createChapterSets(scene);
  const hero = createPlayer(scene);
  const companion = createDog(scene);
  const townsfolk:THREE.Object3D[]=[];
  scene.traverse(obj=>{ if (typeof obj.userData.animate==='function') townsfolk.push(obj); });
  hero.player.visible=companion.dog.visible=false;
  const auto = new THREE.Group();
  scene.add(auto); auto.scale.setScalar(1.45); createRickshaw(auto);
  auto.position.set(1.4,.12,.78);
  const ball=new THREE.Mesh(new THREE.SphereGeometry(.15,9,7),
    new THREE.MeshStandardMaterial({color:0xe3a548,flatShading:true}));
  ball.position.set(landmarks.ball[0],.28,landmarks.ball[1]); scene.add(ball);
  const marker=new THREE.Mesh(new THREE.RingGeometry(.48,.59,32),
    new THREE.MeshBasicMaterial({color:0xffd76e,side:THREE.DoubleSide,transparent:true,opacity:.9}));
  marker.rotation.x=-Math.PI/2; scene.add(marker); marker.visible=false;
  const position = new THREE.Vector3(-4.1,.13,-.4);
  const dogPosition = new THREE.Vector3(-4.5,.13,.15);
  const direction = new THREE.Vector3(0,0,-1);
  const forward = new THREE.Vector3(), right = new THREE.Vector3(), motion = new THREE.Vector3();
  const target = new THREE.Vector3(), cameraTarget = new THREE.Vector3(), cameraOffset = new THREE.Vector3();
  const keys = new Set<string>();
  let yaw = .65, playing = false, jumpTime = 0, elapsed = 0;
  let viewHeight = 31;
  let route: Point[] = [], dogRoute: Point[] = [];
  let dogSearching=false, riding=false, boarding=false;
  let rideTarget: string | null=null;
  let selectedNpc: 'tea_vendor'|'station_guide' | null=null;
  let joystickX = 0, joystickY = 0;
  let dogFollowing = true;
  let activeScene:StoryScene='town', cinematicStart=0, ending=false;
  let lastRideTarget:string|null=null;
  const obstacles=()=>activeScene==='town'||activeScene==='cinematic'?world.obstacles:[];
  const canWalk=(x:number,z:number,obs:readonly import('../world/layout').Footprint[]) =>
    activeScene==='home'||activeScene==='school'||activeScene==='ship' ? roomWalkable(x,z) : isWalkable(x,z,obs);
  function navigate(end: Point) {
    const path=findPath([position.x,position.z],end,obstacles(),canWalk);
    if (!path.length) return false;
    route=path;
    return true;
  }
  function vehicleRoute(end: Point) {
    const start: Point=[auto.position.x,auto.position.z];
    const inflated=world.obstacles.map(o=>({...o,w:o.w+.65,d:o.d+.65}));
    const path=findPath(start,end,inflated,canWalk);
    if (!path.length) return false;
    route=path;
    return true;
  }
  function driveTo(name: string) {
    const stop=roadStops[name], end=landmarks[name];
    if (!stop || !end || !vehicleRoute(stop)) return false;
    rideTarget=name;
    return true;
  }
  function exitAuto() {
    riding=false; hero.player.visible=companion.dog.visible=true;
    route=[]; rideTarget=null;
    position.y=.13;
  }
  function nearestLandmark() {
    return Object.entries(landmarks).sort((a,b)=>
      Math.hypot(a[1][0]-position.x,a[1][1]-position.z)-
      Math.hypot(b[1][0]-position.x,b[1][1]-position.z))[0][0];
  }
  const intro = document.querySelector<HTMLElement>('#intro')!;
  const hud = document.querySelector<HTMLElement>('#hud')!;
  const help = document.querySelector<HTMLElement>('#help')!;
  const stick = document.querySelector<HTMLElement>('#stick')!;
  const jump = document.querySelector<HTMLElement>('#jump')!;
  const coarse = matchMedia('(pointer: coarse)').matches;
  function project() {
    const aspect=innerWidth/innerHeight;
    camera.left=-viewHeight*aspect/2; camera.right=viewHeight*aspect/2;
    camera.top=viewHeight/2; camera.bottom=-viewHeight/2;
    camera.updateProjectionMatrix();
  }
  function resize() {
    viewHeight=playing ? 10.5 : Math.max(24,41/(innerWidth/innerHeight));
    project();
    renderer.setSize(innerWidth,innerHeight);
  }
  function start() {
    playing = true;
    hero.player.visible=companion.dog.visible=true;
    intro.hidden = true; hud.hidden = false; help.hidden = false;
    document.querySelector<HTMLElement>('#voice-panel')!.hidden=false;
    stick.hidden = !coarse; jump.hidden = !coarse;
    if (coarse) document.querySelector('#control-hint')!.textContent = 'Use the stick to walk';
  }
  document.querySelector('#begin')!.addEventListener('click',start);
  document.querySelector('#reset')!.addEventListener('click',() => {
    const [x,z]=spawns[activeScene];
    position.set(x,.13,z); dogPosition.set(x-.35,.13,z+.4);
    direction.set(0,0,-1); yaw=.65; route=[]; dogRoute=[]; jumpTime=0; keys.clear(); dogFollowing=true;
    riding=boarding=dogSearching=false; rideTarget=null; selectedNpc=null; lastRideTarget=null;
    auto.position.set(1.4,.12,.78); auto.rotation.y=0; hero.player.visible=companion.dog.visible=true;
  });
  function doJump() { if (playing && !jumpTime) jumpTime=.8; }
  jump.addEventListener('click',doJump);
  addEventListener('keydown',e => {
    if (!playing || activeScene==='cinematic' || ending || (e.target instanceof HTMLElement && (['INPUT','SELECT','TEXTAREA'].includes(e.target.tagName) || (e.target.tagName === 'BUTTON' && e.key === ' ')))) return;
    if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' '].includes(e.key)) e.preventDefault();
    keys.add(e.key.toLowerCase());
    if (e.key === ' ' && !e.repeat) doJump();
  });
  addEventListener('keyup',e => keys.delete(e.key.toLowerCase()));
  addEventListener('blur',() => { keys.clear(); joystickX=joystickY=0; });
  let pointer: { id: number; x: number; y: number; moved: number } | null = null;
  const canvas = renderer.domElement;
  canvas.addEventListener('pointerdown',e => {
    if (!playing || activeScene==='cinematic' || ending) return;
    pointer={id:e.pointerId,x:e.clientX,y:e.clientY,moved:0}; canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove',e => {
    if (!pointer || pointer.id!==e.pointerId) return;
    const dx=e.clientX-pointer.x;
    pointer.moved+=Math.abs(dx)+Math.abs(e.clientY-pointer.y);
    if (pointer.moved>5) yaw-=dx*.006;
    pointer.x=e.clientX; pointer.y=e.clientY;
  });
  const ray = new THREE.Raycaster();
  const ground = new THREE.Plane(new THREE.Vector3(0,1,0),-.13);
  canvas.addEventListener('pointerup',e => {
    if (!pointer || pointer.id!==e.pointerId) return;
    if (pointer.moved<6) {
      ray.setFromCamera(new THREE.Vector2(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2),camera);
      const hit=ray.ray.intersectPlane(ground,new THREE.Vector3());
      if (hit && !riding) navigate([hit.x,hit.z]);
    }
    pointer=null;
  });
  canvas.addEventListener('pointercancel',() => pointer=null);
  function updateStick(e: PointerEvent) {
    const rect=stick.getBoundingClientRect();
    const x=e.clientX-rect.left-rect.width/2, y=e.clientY-rect.top-rect.height/2;
    const scale=Math.max(1,Math.hypot(x,y)/32);
    joystickX=x/scale/32; joystickY=y/scale/32;
    stick.querySelector<HTMLElement>('i')!.style.transform=`translate(${joystickX*32}px,${joystickY*32}px)`;
  }
  stick.addEventListener('pointerdown',e => { stick.setPointerCapture(e.pointerId); updateStick(e); });
  stick.addEventListener('pointermove',e => { if (stick.hasPointerCapture(e.pointerId)) updateStick(e); });
  function releaseStick() {
    joystickX=joystickY=0; stick.querySelector<HTMLElement>('i')!.style.transform='';
  }
  stick.addEventListener('pointerup',releaseStick);
  stick.addEventListener('pointercancel',releaseStick);
  addEventListener('resize',resize);
  resize();
  const clock = new THREE.Clock();
  function frame() {
    requestAnimationFrame(frame);
    const dt=Math.min(clock.getDelta(),.05); elapsed+=dt;
    const goalHeight=playing
      ? (ending ? 16 : activeScene==='cinematic' ? 20 : riding ? 13 : 10.5)
      : Math.max(24,41/(innerWidth/innerHeight));
    if (Math.abs(viewHeight-goalHeight)>.005) {
      viewHeight+=(goalHeight-viewHeight)*(1-Math.exp(-dt*4));
      project();
    }
    forward.set(-Math.sin(yaw),0,-Math.cos(yaw));
    right.set(Math.cos(yaw),0,-Math.sin(yaw));
    let f=Number(keys.has('w')||keys.has('arrowup'))-Number(keys.has('s')||keys.has('arrowdown'))-joystickY;
    let s=Number(keys.has('d')||keys.has('arrowright'))-Number(keys.has('a')||keys.has('arrowleft'))+joystickX;
    if (f || s) {
      route=[]; boarding=false; rideTarget=null;
      if (riding) exitAuto();
    }
    motion.copy(forward).multiplyScalar(f).addScaledVector(right,s);
    if (route.length && playing) {
      const mover=riding ? auto.position : position;
      const next=route[0];
      motion.set(next[0]-mover.x,0,next[1]-mover.z);
      const speed=riding?5:3;
      if (motion.length()<=Math.max(.10,dt*speed)) {
        if (riding) { auto.position.x=next[0]; auto.position.z=next[1]; }
        else { position.x=next[0]; position.z=next[1]; }
        route.shift(); motion.set(0,0,0);
        if (!route.length && boarding) {
          boarding=false; riding=true;
          hero.player.visible=companion.dog.visible=false;
          position.x=auto.position.x; position.z=auto.position.z;
          if (rideTarget) driveTo(rideTarget);
        } else if (!route.length && riding && rideTarget) {
          const final=landmarks[rideTarget];
          lastRideTarget=rideTarget;
          exitAuto();
          if (final) navigate(final);
        }
      } else motion.normalize();
    }
    const walking=playing && motion.lengthSq()>.001;
    if (walking) {
      motion.clampLength(0,1);
      if (riding) {
        auto.position.x+=motion.x*dt*5; auto.position.z+=motion.z*dt*5;
        auto.rotation.y=Math.atan2(-motion.z,motion.x);
        position.x=auto.position.x; position.z=auto.position.z;
      } else {
        const nx=position.x+motion.x*dt*3.0, nz=position.z+motion.z*dt*3.0;
        if (canWalk(nx,position.z,obstacles())) position.x=nx;
        if (canWalk(position.x,nz,obstacles())) position.z=nz;
        if (!canWalk(nx,nz,obstacles())) route=[];
      }
      direction.copy(motion).normalize();
    }
    hero.player.position.copy(position);
    hero.player.rotation.y=Math.atan2(direction.x,direction.z);
    jumpTime=Math.max(0,jumpTime-dt);
    hero.animate(elapsed,walking,jumpTime ? Math.sin(Math.PI*(1-jumpTime/.8))*.58 : 0);
    const follow=position.clone().sub(dogPosition); follow.y=0;
    if (playing && riding) { dogPosition.x=position.x; dogPosition.z=position.z; }
    if (playing && !riding && dogFollowing && follow.length()>1.05 &&
        (!dogRoute.length || Math.random()<dt)) {
      dogRoute=findPath([dogPosition.x,dogPosition.z],[position.x,position.z],obstacles(),canWalk);
    }
    if (playing && !riding && dogRoute.length) {
      const next=dogRoute[0], dx=next[0]-dogPosition.x, dz=next[1]-dogPosition.z;
      const distance=Math.hypot(dx,dz), amount=dt*3.25;
      if (distance<=amount) {
        dogPosition.x=next[0]; dogPosition.z=next[1]; dogRoute.shift();
        if (!dogRoute.length && dogSearching) { dogSearching=false; dogFollowing=true; }
      } else {
        dogPosition.x+=dx/distance*amount; dogPosition.z+=dz/distance*amount;
        companion.dog.rotation.y=Math.atan2(dx,dz);
      }
    }
    companion.dog.position.copy(dogPosition); companion.animate(elapsed,follow.length()>1.05 || dogSearching);
    for (const person of townsfolk) {
      if (typeof person.userData.animate==='function') person.userData.animate(elapsed,position.x,position.z);
    }
    world.update(elapsed);
    if (playing && !ending && activeScene!=='cinematic') {
      target.copy(position).addScaledVector(forward,1.0); target.y=.45;
      cameraTarget.lerp(target,1-Math.exp(-dt*5));
    } else if (!playing) {
      cameraTarget.set(0,0,0);
    }
    sets.wave.visible=activeScene==='cinematic';
    if (activeScene==='cinematic') {
      const t=Math.min(1,(performance.now()-cinematicStart)/8000);
      sets.wave.position.set(15-27*t, -.35+Math.sin(t*Math.PI)*.85, 0);
      cameraTarget.lerp(new THREE.Vector3(2-8*t,0,0),.04);
    }
    const angle=playing?yaw:.46+Math.sin(elapsed*.15)*.035;
    cameraOffset.set(Math.sin(angle)*20,playing?15:19,Math.cos(angle)*20);
    if (ending) {
      const t=Math.min(1,(performance.now()-cinematicStart)/6500);
      cameraOffset.set(8-15*t,12-8*t,16+8*t);
      cameraTarget.lerp(new THREE.Vector3(0,0,-7-18*t),.04);
    }
    if (marker.visible) marker.scale.setScalar(1+Math.sin(elapsed*3)*.06);
    camera.position.copy(cameraTarget).add(cameraOffset);
    camera.lookAt(cameraTarget);
    renderer.render(scene,camera);
  }
  frame();
  return {
    nearestLandmark,
    storyPosition() { return {position:[position.x,position.z] as [number,number],
      dog_position:[dogPosition.x,dogPosition.z] as [number,number]}; },
    rideArrived(name:string) {
      const end=landmarks[name];
      return !!end && lastRideTarget===name && Math.hypot(position.x-end[0],position.z-end[1])<1.65;
    },
    autoPickup() { return [auto.position.x,auto.position.z+.67] as [number,number]; },
    isDriving() { return riding || boarding; },
    restartCinematic() { cinematicStart=performance.now(); },
    guideTo(point:Point) { return navigate(point); },
    setStoryScene(next:StoryScene, point:Point|null, completed:number, finished=false) {
      const changed=next!==activeScene;
      if (changed) {
        activeScene=next;
        renderer.shadowMap.needsUpdate=true;
        const [x,z]=spawns[next];
        position.set(x,.13,z); dogPosition.set(x-.35,.13,z+.4);
        route=[]; dogRoute=[]; boarding=riding=dogSearching=false; rideTarget=null; dogFollowing=true;
        hero.player.visible=companion.dog.visible=true;
        selectedNpc=null; lastRideTarget=null; cinematicStart=performance.now();
      }
      townRoot.visible=next==='town'||next==='cinematic';
      sets.groups.home.visible=next==='home'; sets.groups.school.visible=next==='school';
      sets.groups.ship.visible=next==='ship';
      auto.visible=ball.visible=next==='town';
      sets.supplies.visible=completed<1;
      marker.visible=!!point && next!=='cinematic' && !finished;
      if (point) marker.position.set(point[0],.17,point[1]);
      if (finished && !ending) cinematicStart=performance.now();
      ending=finished;
      const names:Record<StoryScene,string>={home:'Kavin’s home',town:'Mumbai neighborhood',
        school:'Classroom',cinematic:'The coast',ship:'Damaged ship'};
      document.querySelector('#hud strong')!.textContent=names[next];
    },
    context() {
      const distance=(p:Point)=>Math.hypot(position.x-p[0],position.z-p[1]);
      const station=selectedNpc ? selectedNpc==='station_guide' :
        distance(npcPositions.station_guide)<distance(npcPositions.tea_vendor);
      return station ? { character_id:'station_guide' as const, scene_id:'station' as const } :
        { character_id:'tea_vendor' as const, scene_id:'coastal_market' as const };
    },
    applyVoiceAction(action: VoiceAction, target?: string | null, language: Language='en-IN') {
      if (!playing || activeScene==='cinematic' || ending) return;
      const messages: Record<Language,[string,string,string]> = {
        'en-IN':['That route is blocked. Try another destination.','Ask about a place, a person, Bruno or an auto.','The ball is at the playground.'],
        'hi-IN':['रास्ता बंद है। दूसरी जगह चुनें।','किसी जगह, व्यक्ति, ब्रूनो या ऑटो के बारे में पूछें।','गेंद खेल के मैदान में है।'],
        'ta-IN':['பாதை தடைப்பட்டுள்ளது. வேறு இடத்தைத் தேர்ந்தெடுக்கவும்.','இடம், நபர், ப்ரூனோ அல்லது ஆட்டோ பற்றி கேளுங்கள்.','பந்து விளையாட்டு மைதானத்தில் உள்ளது.'],
        'mr-IN':['रस्ता बंद आहे. दुसरी जागा निवडा.','ठिकाण, व्यक्ती, ब्रूनो किंवा ऑटोबद्दल विचारा.','चेंडू मैदानात आहे।']
      };
      const [blocked,help,ballLabel]=messages[language];
      if (action==='stop') {
        route=[]; boarding=false; rideTarget=null; keys.clear(); joystickX=joystickY=0;
        return;
      }
      if (action==='dog_wait') { dogFollowing=false; dogSearching=false; dogRoute=[]; }
      if (action==='dog_follow') { dogFollowing=true; dogSearching=false; dogRoute=[]; }
      if (action==='dog_find') {
        dogRoute=findPath([dogPosition.x,dogPosition.z],landmarks.ball,obstacles(),canWalk);
        if (!dogRoute.length) return blocked;
        dogFollowing=false; dogSearching=true;
      }
      if (action==='help') return help;
      if (action==='identify') {
        const nearest=nearestLandmark();
        const labels:Record<Language,Record<string,string>>={
          'en-IN':{home:'home',school:'school',beach:'the beach',station:'the station',tea_stall:'the tea stall',playground:'the playground',ball:'the ball'},
          'hi-IN':{home:'घर',school:'स्कूल',beach:'समुद्र किनारा',station:'स्टेशन',tea_stall:'चाय की दुकान',playground:'मैदान',ball:'गेंद'},
          'ta-IN':{home:'வீடு',school:'பள்ளி',beach:'கடற்கரை',station:'நிலையம்',tea_stall:'தேநீர் கடை',playground:'விளையாட்டு மைதானம்',ball:'பந்து'},
          'mr-IN':{home:'घर',school:'शाळा',beach:'समुद्रकिनारा',station:'स्टेशन',tea_stall:'चहाची टपरी',playground:'मैदान',ball:'चेंडू'}
        };
        return labels[language][nearest];
      }
      if (action==='talk') {
        selectedNpc=target==='station'?'station_guide':target==='tea_stall'?'tea_vendor':
          (Math.hypot(position.x-3.2,position.z+7.25)<Math.hypot(position.x+5.8,position.z+1.52)?'station_guide':'tea_vendor');
        const point:Point=selectedNpc==='station_guide'?[3.2,-6.9]:[-5.6,-1.1];
        if (!riding && !navigate(point)) return blocked;
        return;
      }
      if (action==='ride') {
        if (riding) { if (target && !driveTo(target)) return blocked; return; }
        const pickup:Point=[auto.position.x,auto.position.z+.67];
        rideTarget=target || null;
        if (!navigate(pickup)) { rideTarget=null; return blocked; }
        boarding=true; return;
      }
      if (action==='exit_vehicle') { boarding=false; if (riding) exitAuto(); return; }
      if (action==='follow_road') {
        if (riding) return;
        if (!navigate([position.x<0?11:-15,0])) return blocked;
      }
      if ((action==='move' || action==='go_to' || action==='directions') && target) {
        if (riding && action!=='move') {
          if (!driveTo(target)) return blocked;
          return;
        }
        const points:Record<string,Point>={...landmarks,
          north:[position.x,position.z-3],south:[position.x,position.z+3],
          east:[position.x+3,position.z],west:[position.x-3,position.z]};
        if (!points[target] || !navigate(points[target])) return blocked;
        boarding=false; rideTarget=null; selectedNpc=null;
      }
      if (action==='dog_find') return ballLabel;
    }
  };
}


