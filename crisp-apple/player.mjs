import * as T from '../vendor/three/three.module.js';
import {GLTFLoader} from '../vendor/three/loaders/GLTFLoader.js';
import {clamp,createDamage,deformPoint,serializeDamage,smoothPressure,strikeShell,updateDamage} from './physics.mjs';
import {createAudio} from './sound.mjs';

import {mountPlayControls} from '../squishies/play-controls.mjs?v=9fba7a4aba5b';

const canvas=document.querySelector('#apple');
const status=document.querySelector('#status');
const play=document.querySelector('#replay');
const reset=document.querySelector('#reset');
const soundButton=document.querySelector('#audio');
const params=new URLSearchParams(location.search);
const embedded=params.get('embed')==='1';
const variants={
  apple:{name:'苹果',model:'./crisp-apple.glb?v=round-apple-20261206',map:'./shell-map.json?v=round-apple-20261206',elevation:.23},
  burger:{name:'汉堡',model:'./burger/model.glb',map:'./burger/shell-map.json',elevation:.33},
  gardenia:{name:'栀子花',model:'./gardenia/model.glb',map:'./gardenia/shell-map.json',elevation:.97}
};
const type=Object.hasOwn(variants,params.get('toy')) ? params.get('toy') : 'apple';
const variant=variants[type];
const title=`${variant.name}脆皮`;
document.title=`${title} · 捏捏屋`;
document.querySelector('#title').textContent=title;
document.querySelector('#hint').textContent=`点一下${variant.name}，薄壳就会咔嚓裂开。`;
canvas.setAttribute('aria-label',`${title}。空格或回车轻捏，方向键翻面。`);
if(embedded) {
  document.body.dataset.embedded='';
  soundButton.remove();
  document.querySelector('header').remove();
  play.hidden=true;
}
const tuple=v=>v.toArray();
const vec=a=>new T.Vector3(...a);
const mix=(a,b,t)=>a+(b-a)*t;
const hits=new Map(), grips=new Map();
const scratch=[0,0,0];
let renderer,asset,plan,damage,demo=null,last=0,dirty=true,shapeDirty=true,ready=false;
let angle=.32,elevation=variant.elevation,keyUntil=0,inputAt=null;
let lastSave=0;
const attempt=params.get('attempt');
const roomAttempt=embedded&&/^[-a-zA-Z0-9_]{1,80}$/.test(attempt||'');
const saveKey=roomAttempt?`crisp-${type}-room-${attempt}`:`crisp-${type}-damage-v1`;
const trackedRoom=roomAttempt&&window.parent!==window;
const roomTools=embedded?mountPlayControls(document.querySelector('.copy'),reset,'还原外壳',trackedRoom?{
 inputRect:()=>canvas.getBoundingClientRect(),handInput,primeAudio:()=>sound.unlock()
}:undefined):null;
if(roomTools)roomTools.camera.disabled=true;
function tellRoom(eventType){if(trackedRoom)window.parent.postMessage({type:eventType,toy:type,attempt},location.origin)}
const pieces=new Map(), marks=[];
const scene=new T.Scene();
scene.background=new T.Color('#f1dfcd');
scene.fog=new T.FogExp2('#f1dfcd',.105);
const camera=new T.PerspectiveCamera(35,1,.1,40);
const aim=new T.Vector3(0,.87,0);
const light=new T.DirectionalLight('#fff1e4',2.65);
light.position.set(-3,5,5);
light.castShadow=true;
light.shadow.mapSize.set(1024,1024);
Object.assign(light.shadow.camera,{left:-3,right:3,top:3,bottom:-3,far:15});
light.shadow.normalBias=.012;
light.shadow.radius=3;
scene.add(light,new T.HemisphereLight('#fff6eb','#b49a89',1.50));
const fill=new T.DirectionalLight('#ffeeee',.95);
fill.position.set(2,3,-3);
scene.add(fill);
const ground=new T.Mesh(new T.PlaneGeometry(100,100),new T.MeshStandardMaterial({color:'#efdac5',roughness:.91}));
ground.rotateX(-Math.PI/2);
ground.position.y=.04;
ground.receiveShadow=true;
scene.add(ground);
const ray=new T.Raycaster();
const cursor=new T.Vector2();
const q=new T.Quaternion();
const temp=new T.Vector3();
const up=new T.Vector3(0,1,0);
const pressedStages=['完整','细裂缝','壳片翘起','壳片松动','碎片脱落'];
const sound=createAudio();
if(params.get('sound')==='off') {
  sound.toggle();
  if(!embedded){soundButton.setAttribute('aria-pressed','false');soundButton.textContent='声音关'}
}
let core;
let stem;
let announce='';

function say(s) {
  if (announce!==s) status.textContent=announce=s;
}

function cameraPose() {
  const visibleWidth=(plan?.width??2)*1.20+.16;
  const r=Math.max(4.6,visibleWidth/(2*Math.tan(T.MathUtils.degToRad(camera.fov/2))*camera.aspect));
  camera.position.set(Math.sin(angle)*r*Math.cos(elevation),aim.y+r*Math.sin(elevation),Math.cos(angle)*r*Math.cos(elevation));
  camera.lookAt(aim);
  camera.updateMatrixWorld();
  dirty=true;
}

function setupMesh(root) {
  const attrs=[];
  root.traverse(child=>{
    if (!child.isMesh) return;
    child.castShadow=true;
    child.receiveShadow=true;
    child.geometry.computeBoundingSphere();
    const position=child.geometry.attributes.position;
    position.setUsage(T.DynamicDrawUsage);
    attrs.push({child,position,rest:position.array.slice()});
  });
  return attrs;
}

function mapGeometry(records,origin,forces,strength=1) {
  for (const {child,position,rest} of records) {
    const values=position.array;
    for (let i=0;i<rest.length;i+=3) {
      const x=rest[i]+origin.x,y=rest[i+1]+origin.y,z=rest[i+2]+origin.z;
      const p=deformPoint(x,y,z,forces,scratch);
      values[i]=rest[i]+(p[0]-x)*strength;
      values[i+1]=rest[i+1]+(p[1]-y)*strength;
      values[i+2]=rest[i+2]+(p[2]-z)*strength;
    }
    position.needsUpdate=true;
    if (records===core) child.geometry.computeVertexNormals();
  }
}

function pointOnApple(e) {
  const box=canvas.getBoundingClientRect();
  cursor.set((e.clientX-box.left)/box.width*2-1,1-(e.clientY-box.top)/box.height*2);
  ray.setFromCamera(cursor,camera);
  const hit=ray.intersectObject(asset,true).find(h=>{
    const piece=h.object.userData.applePiece;
    return piece ? !piece.fall : h.object.userData.softCore;
  });
  if (!hit) return null;
  const piece=hit.object.userData.applePiece;
  const data=(piece?.attrs || core).find(r=>r.child===hit.object);
  const local=hit.object.worldToLocal(hit.point.clone());
  const {a,b,c}=hit.face;
  const pos=data.position;
  const bary=T.Triangle.getBarycoord(local,new T.Vector3().fromBufferAttribute(pos,a),
    new T.Vector3().fromBufferAttribute(pos,b),new T.Vector3().fromBufferAttribute(pos,c),new T.Vector3());
  const p=new T.Vector3();
  const origin=piece?.origin;
  if (bary) {
    for (const [id,w] of [[a,bary.x],[b,bary.y],[c,bary.z]]) p.addScaledVector(temp.fromArray(data.rest,id*3),w);
    if(origin) p.add(origin);
  } else {
    p.copy(hit.point);
  }
  const n=piece ? vec(piece.spec.normal) : local.clone().sub(new T.Vector3(0,.93,0)).normalize();
  return {point:tuple(p),normal:tuple(n),world:hit.point.clone(),shellId:piece?.spec.id};
}

function addGrip(id,point,normal,shellId) {
  const events=strikeShell(damage,point,shellId);
  grips.set(id,{point,normal,power:.39,target:.52,held:0,shear:[0,0,0],travel:0,ended:false,validationOnly:id==='demo'});
  if(events.length) {
    chips(events,true);
    saveDamage();
  } else sound.play('press',.32);
  canvas.dataset.pressed='true';
  dirty=true;
  // Pressing the exposed soft core is still a real gesture after the shell is gone.
  if(id!=='demo')tellRoom('crisp-room-strike');
}

function end(id) {
  const grip=grips.get(id);
  if (grip) {grip.ended=true;grip.target=0;}
  hits.delete(id);
  if (!hits.size) canvas.dataset.pressed='false';
}

function updatePinch(strength) {
  const pair=[...hits.entries()].filter(([,h])=>h.grab);
  if (pair.length!==2) return;
  const [[a,x],[b,y]]=pair;
  const pinch=clamp((Math.hypot(x.x-y.x,x.y-y.y)-Math.hypot(x.lastX-y.lastX,x.lastY-y.lastY))/100);
  for (const id of [a,b]) {
    const grip=grips.get(id);
    if (grip) grip.pinch=Math.max(pinch,strength);
  }
}

canvas.addEventListener('pointerdown',e=>{
  if (!ready || ![0,2].includes(e.button) || hits.size>=2) return;
  e.preventDefault();
  canvas.focus({preventScroll:true});
  sound.unlock();
  stopDemo();
  const grab=e.button===0 && !e.shiftKey ? pointOnApple(e) : null;
  beginContact(e.pointerId,e.clientX,e.clientY,grab);
  canvas.setPointerCapture(e.pointerId);
});

function beginContact(id,x,y,grab){
 const event={grab,x,y,lastX:x,lastY:y};hits.set(id,event);
 if(grab){
  event.plane=new T.Plane().setFromNormalAndCoplanarPoint(camera.getWorldDirection(new T.Vector3()),grab.world);
  inputAt=performance.now();addGrip(id,grab.point,grab.normal,grab.shellId);updatePinch(.18);
 }
}

function moveContact(id,x,y){
  const event=hits.get(id);
  if(!event)return;
  if (!event.grab) {
    angle-=(x-event.lastX)*.008;
    elevation=clamp(elevation+(y-event.lastY)*.007,-.11,1.22);
    cameraPose();
  } else {
    const box=canvas.getBoundingClientRect();
    cursor.set((x-box.left)/box.width*2-1,1-(y-box.top)/box.height*2);
    ray.setFromCamera(cursor,camera);
    const point=ray.ray.intersectPlane(event.plane,temp);
    if (point) {
      const change=point.sub(event.grab.world).clampLength(0,.53);
      const grip=grips.get(id);
      grip.shear=tuple(change);
      grip.travel=change.length();
    }
  }
  event.lastX=x;event.lastY=y;
  updatePinch(0);
}
canvas.addEventListener('pointermove',e=>moveContact(e.pointerId,e.clientX,e.clientY));

function handInput(action,nx,ny,strength,side){
 const id='hand-'+side;
 if(action==='end'||action==='cancel'){if(hits.has(id))end(id);return false}
 if(!ready)return false;
 const box=canvas.getBoundingClientRect(),x=box.left+nx*box.width,y=box.top+ny*box.height;
 if(action==='begin'){
  if(hits.has(id)||hits.size>=2)return false;
  const grab=pointOnApple({clientX:x,clientY:y});if(!grab)return false;
  stopDemo();beginContact(id,x,y,grab);return true;
 }
 if(action!=='move'||!hits.has(id))return false;
 moveContact(id,x,y);return true;
}
for(const name of ['pointerup','pointercancel','lostpointercapture']) canvas.addEventListener(name,e=>end(e.pointerId));
window.addEventListener('blur',()=>{for(const id of hits.keys()) end(id);});
canvas.addEventListener('contextmenu',e=>e.preventDefault());
// Sample visible model surfaces in the current view. Repeated keyboard presses
// can move on to fresh shell panels and eventually squeeze the exposed core.
function keyboardContact(){
 const box=canvas.getBoundingClientRect();
 let first;
 for(const [dx,dy] of [[0,0],[-.12,0],[.12,0],[0,-.13],[0,.13],[-.11,-.12],[.11,-.12],[-.11,.12],[.11,.12]]){
  const hit=pointOnApple({clientX:box.left+box.width*(.5+dx),clientY:box.top+box.height*(.5+dy)});
  if(!hit)continue;
  first??=hit;
  const panel=damage.get(hit.shellId);
  if(panel&&panel.stage<(panel.spec.detachable?4:3))return hit;
 }
 return first;
}
function keyboardStrike(){
  if(!ready)return;
  sound.unlock();
  stopDemo();
  const hit=keyboardContact();if(!hit)return;
  addGrip('keyboard',hit.point,hit.normal,hit.shellId);
  keyUntil=performance.now()+265;
}
document.addEventListener('keydown',event=>{
  if(trackedRoom&&event.key==='Escape')tellRoom('crisp-room-back');
});
canvas.addEventListener('keydown',e=>{
  if (!ready || e.repeat) return;
  if (e.key===' ' || e.key==='Enter') {
    e.preventDefault();
    keyboardStrike();
  }
  if (!e.key.startsWith('Arrow')) return;
  e.preventDefault();
  if (e.key==='ArrowLeft') angle+=.23;
  if (e.key==='ArrowRight') angle-=.23;
  if (e.key==='ArrowUp') elevation=clamp(elevation+.14,-.11,1.22);
  if (e.key==='ArrowDown') elevation=clamp(elevation-.14,-.11,1.22);
  cameraPose();
});

function updateCounts() {
  const current=[...damage.values()];
  const cracked=current.filter(p=>p.stage>0).length;
  const detached=current.filter(p=>p.stage===4).length;
  const stage=Math.max(0,...current.map(s=>s.stage));
  Object.assign(canvas.dataset,{cracked:String(cracked),detached:String(detached),stage:String(stage)});
  play.disabled=demo===null && cracked>0;
  say(pressedStages[stage]);
}

function saveDamage() {
  if(!damage) return;
  try {(roomAttempt?sessionStorage:localStorage).setItem(saveKey,JSON.stringify(serializeDamage(damage)));} catch {}
}

function restoreDamage() {
  try {return JSON.parse((roomAttempt?sessionStorage:localStorage).getItem(saveKey)||'{}');} catch {return {};}
}

window.addEventListener('pagehide',saveDamage);
if(roomTools)window.addEventListener('room-player-dispose',()=>roomTools.destroy(),{once:true});

function resetApple() {
  roomTools?.resetInput();
  stopDemo();
  for (const id of hits.keys()) {
    if (typeof id==='number'&&canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
  }
  hits.clear();grips.clear();keyUntil=0;
  sound.silence();
  damage=createDamage(plan);
  for (const p of pieces.values()) {
    p.object.parent!==p.parent && p.parent.add(p.object);
    p.object.position.copy(p.origin);
    p.object.quaternion.identity();
    p.fall=null;
    p.lift=0;
    p.fresh=0;
    p.moving=false;
    p.local=false;
    mapGeometry(p.attrs,p.origin,[]);
    for(const {obj,local} of p.attachments) obj.position.copy(local);
  }
  canvas.dataset.pressed='false';
  updateCounts();
  saveDamage();
  shapeDirty=dirty=true;
}

function stopDemo() {
  if (demo!==null) end('demo');
  demo=null;
  play.textContent='演示破壳';
  play.setAttribute('aria-pressed','false');
  if (damage) play.disabled=[...damage.values()].some(s=>s.stage>0);
}

play.addEventListener('click',()=>{
  sound.unlock();
  if (demo!==null) {stopDemo();return;}
  angle=.32;elevation=variant.elevation;cameraPose();
  demo=performance.now();
  addGrip('demo',plan.contact,plan.contactNormal||[.37,.03,.93]);
  play.textContent='停止演示';
  play.setAttribute('aria-pressed','true');
});
reset.addEventListener('click',()=>{if(ready){resetApple();say('外壳已还原。')}});
if(!embedded)soundButton.addEventListener('click',()=>{
  const enabled=sound.toggle();
  soundButton.setAttribute('aria-pressed',String(enabled));
  soundButton.textContent=enabled?'声音开':'声音关';
  if(enabled) sound.unlock();
});

function sampleGrips(dt,now) {
  if (keyUntil && now>=keyUntil) {end('keyboard');keyUntil=0;}
  for (const [id,g] of grips) {
    if (!g.ended) {
      g.held+=dt;
      const pinch=g.pinch||0;
      g.target=clamp(.50+.39*clamp((g.held-.12)/.65)+g.travel*.86+pinch*.22);
      const soft=[...damage.values()].some(s=>s.stage>=2 && Math.hypot(...s.spec.center.map((x,i)=>x-g.point[i]))<.25);
      if (soft) g.target=clamp(g.target+.075);
      if (id==='keyboard') g.target=.38;
      if (id==='demo') {
        const t=(now-demo)/1000;
        g.target=mix(.55,.98,clamp(t/.85));
        g.shear=t<.58?[0,0,0]:[.13*Math.sin(t*12),.15*Math.sin(t*16),0];
        g.travel=Math.hypot(...g.shear);
        if(t>2.55) {stopDemo();g.target=0;}
      }
      if (!g.ended && g.power>.48 && g.travel>.065 && (!g.coreSound || now-g.coreSound>290)) {
        g.coreSound=now;
        sound.play('core',.38);
      }
    }
    g.power=smoothPressure(g.power,g.target,dt);
    if (g.ended) {
      g.shear=g.shear.map(x=>x*Math.exp(-8.3*dt));
      if(g.power<.004) grips.delete(id);
    }
  }
  return [...grips.values()];
}

function fitHinge(piece,impact) {
  const contact=vec(impact);
  piece.away.copy(piece.origin).sub(contact);
  piece.away.addScaledVector(piece.normal,-piece.away.dot(piece.normal)).normalize();
  let farthest=-1;
  for (const {edge} of piece.spec.connections) {
    const a=vec(edge[0]),b=vec(edge[1]);
    const middle=a.clone().lerp(b,.5);
    const distance=middle.distanceToSquared(contact);
    if (distance<=farthest) continue;
    farthest=distance;
    piece.hinge.copy(middle);
    piece.axis.copy(b).sub(a).normalize();
  }
  if (piece.axis.clone().cross(piece.origin.clone().sub(piece.hinge)).dot(piece.normal)<0) {
    piece.axis.negate();
  }
}

function chips(events,impact=false) {
  if(!events.length) return;
  let broken=0,peel=0;
  for(const event of events) {
    const p=pieces.get(event.id);
    if(event.newCrack) {
      broken++;
      if(event.impact) fitHinge(p,event.impact);
    }
    if(event.stage===1) p.fresh=impact?.09:.035;
    if(event.stage===2||event.stage===3) {peel++;p.fresh=impact?.13:.055;}
    if(event.stage!==4 || p.fall) continue;
    p.fall={velocity:p.normal.clone().multiplyScalar(.39).add(new T.Vector3(.09,.24,.04)),
      spin:1.8+(p.spec.threshold-.8)*3.7,settled:false};
    p.debris.add(p.object);
    peel++;
  }
  sound.fracture(impact?Math.max(1,broken):broken,peel,impact);
  updateCounts();
}

function shellPose(p,s,forces,dt) {
  if(p.fall) {
    const fall=p.fall;
    if(fall.settled) return false;
    if(fall.landed) {
      p.object.quaternion.slerp(fall.flat,1-Math.exp(-17*dt));
      p.object.position.addScaledVector(fall.velocity,dt);
      fall.velocity.multiplyScalar(Math.exp(-16*dt));
      const floor=floorHeight(p);
      p.object.position.y=floor;
      fall.settled=p.object.quaternion.angleTo(fall.flat)<.027;
      return true;
    }
    fall.velocity.y-=4.1*dt;
    fall.velocity.x*=Math.exp(-1.45*dt);
    fall.velocity.z*=Math.exp(-1.45*dt);
    p.object.position.addScaledVector(fall.velocity,dt);
    p.object.rotateOnAxis(p.axis,fall.spin*dt);
    const resting=floorHeight(p);
    if(p.object.position.y<resting) {
      p.object.position.y=resting;
      sound.play('land',.38);
      fall.landed=true;
      fall.velocity.y=0;
      fall.velocity.multiplyScalar(.43);
      const face=p.normal.clone().applyQuaternion(p.object.quaternion);
      const target=face.y>0?up:up.clone().negate();
      fall.flat=new T.Quaternion().setFromUnitVectors(face,target).multiply(p.object.quaternion);
    }
    return true;
  }
  const stage=s.stage;
  const target=[0,.09,.36,.66][stage]*(.82+p.spec.threshold*.18);
  const before=p.lift;
  p.lift=mix(target,p.lift,Math.exp(-39*dt));
  p.fresh*=Math.exp(-27*dt);
  const local=forces.some(g=>Math.hypot(...p.spec.center.map((x,i)=>x-g.point[i]))<.69);
  if(local || p.local) {
    const strength=stage ? .72 : 1;
    mapGeometry(p.attrs,p.origin,forces,strength);
    for(const {obj,world,local:rest} of p.attachments) {
      const [x,y,z]=world;
      const bent=deformPoint(x,y,z,forces,scratch);
      obj.position.set(rest.x+(bent[0]-x)*strength,rest.y+(bent[1]-y)*strength,rest.z+(bent[2]-z)*strength);
    }
  }
  p.local=local;
  if(!stage && !p.moving) return local;
  q.setFromAxisAngle(p.axis,p.lift+p.fresh);
  p.object.quaternion.copy(q);
  p.object.position.copy(p.origin).sub(p.hinge).applyQuaternion(q).add(p.hinge);
  if (stage) {
    const gap=[0,.009,.018,.027][stage];
    p.object.position.addScaledVector(p.away,gap);
    p.object.position.addScaledVector(p.normal,stage===3?.012:0);
  }
  p.moving=stage>0;
  return local || Math.abs(before-p.lift)>.0001 || p.fresh>.0001;
}

function floorHeight(piece) {
  let lowest=Infinity;
  for(const {position} of piece.attrs) {
    for(let i=0;i<position.count;i++) {
      temp.fromBufferAttribute(position,i).applyQuaternion(piece.object.quaternion);
      lowest=Math.min(lowest,temp.y);
    }
  }
  return plan.floor+.002-lowest;
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt=clamp((now-last)/1000,0,.039);
  last=now;
  if(!ready) return;
  const forces=sampleGrips(dt,now);
  if(forces.length || shapeDirty) {
    mapGeometry(core,new T.Vector3(),forces);
    for(const item of marks) {
      const {x,y,z}=item.origin;
      item.obj.position.fromArray(deformPoint(x,y,z,forces,scratch));
    }
    if(stem) {
      const [x,y,z]=stem.anchor;
      stem.obj.position.fromArray(deformPoint(x,y,z,forces,scratch)).sub(stem.restAnchor);
    }
    dirty=true;
  }
  const active=forces.filter(g=>!g.ended);
  chips(updateDamage(damage,active,dt));
  if (active.length && now-lastSave>200) {
    saveDamage();
    lastSave=now;
  }
  for(const p of pieces.values()) {
    if(shellPose(p,damage.get(p.spec.id),forces,dt)) dirty=true;
  }
  shapeDirty=forces.length>0;
  if(dirty) {
    renderer.render(scene,camera);
    dirty=false;
    if (inputAt!==null) {
      canvas.dataset.inputFrameMs=String(Math.round(performance.now()-inputAt));
      inputAt=null;
    }
  }
}

async function start() {
  try {
    renderer=new T.WebGLRenderer({canvas,antialias:true});
    renderer.setPixelRatio(Math.min(devicePixelRatio,1.65));
    renderer.shadowMap.enabled=true;
    renderer.shadowMap.type=T.PCFShadowMap;
    renderer.toneMapping=T.ACESFilmicToneMapping;
    renderer.toneMappingExposure=1.10;
    const [model,map]=await Promise.all([new GLTFLoader().loadAsync(variant.model),
      fetch(variant.map).then(r=>{if(!r.ok) throw new Error(r.status);return r.json();}),sound.prepare]);
    asset=model.scene;
    plan=map;
    aim.y=plan.focus??.87;
    ground.position.y=plan.floor-.008;
    scene.add(asset);
    const debris=asset.getObjectByName('Debris') || new T.Group();
    if (!debris.parent) asset.add(debris);
    core=setupMesh(asset.getObjectByName('Core'));
    const stemAnchor=plan.stemAnchor||[0,1.60,0];
    const stemObject=asset.getObjectByName('Stem');
    if(stemObject) {
      stem={obj:stemObject,anchor:stemAnchor,restAnchor:vec(stemAnchor)};
      setupMesh(stem.obj);
    }
    for(const r of core) r.child.userData.softCore=true;
    for(const s of plan.shells) {
      const object=asset.getObjectByName(s.id);
      const origin=object.position.clone();
      const p={spec:s,object,origin,attrs:setupMesh(object),hinge:vec(s.hinge),axis:vec(s.axis),parent:object.parent,
        debris,normal:vec(s.normal),away:origin.clone().sub(vec(plan.contact)).normalize(),lift:0,fresh:0,local:false,moving:false,fall:null,attachments:[]};
      for(const r of p.attrs) r.child.userData.applePiece=p;
      pieces.set(s.id,p);
    }
    for(const name of plan.details) {
      const obj=asset.getObjectByName(name);
      marks.push({obj,origin:obj.position.clone()});
    }
    for(const [name,id] of Object.entries(plan.attachments||{})) {
      const obj=asset.getObjectByName(name),piece=pieces.get(id);
      const world=tuple(obj.getWorldPosition(new T.Vector3()));
      piece.object.attach(obj);
      piece.attachments.push({obj,world,local:obj.position.clone()});
      setupMesh(obj);
    }
    const resize=()=>{
      const {width,height}=canvas.getBoundingClientRect();
      if(!width||!height) return;
      renderer.setSize(width,height,false);
      camera.aspect=width/height;
      camera.updateProjectionMatrix();
      cameraPose();
    };
    new ResizeObserver(resize).observe(canvas);
    resize();
    ready=true;
    damage=createDamage(plan,restoreDamage());
    for (const p of pieces.values()) {
      const state=damage.get(p.spec.id);
      if (state.impact) fitHinge(p,state.impact);
      if (state.stage!==4) continue;
      p.debris.add(p.object);
      p.object.position.set(p.origin.x+.06,0,p.origin.z+.26);
      p.object.quaternion.setFromUnitVectors(p.normal,up);
      p.object.position.y=floorHeight(p);
      p.fall={settled:true};
    }
    updateCounts();
    reset.disabled=false;
    if(roomTools)roomTools.camera.disabled=false;
    canvas.dataset.ready='true';
    tellRoom('crisp-room-ready');
    canvas.dataset.toy=type;
    canvas.dataset.modelSource='blender-glb';
    requestAnimationFrame(frame);
  } catch (err) {
    console.error(err);
    status.dataset.error='';
    say(`${variant.name}加载失败。请刷新重试。`);
  }
}
start();
