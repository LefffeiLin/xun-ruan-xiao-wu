import {buildToyMesh,computeNormals,raycastMesh,deformTarget3D,V} from './geometry3d.mjs?v=pear-crown-20261206';
import {GLTFLoader} from '../vendor/three/loaders/GLTFLoader.js';
import {meshFromBlenderScene} from './blender-mesh.mjs?v=blender-all-20261114-v24';
const blenderLoader=new GLTFLoader(),blenderAssets=new Map();
function blenderAsset(name){
 if(!blenderAssets.has(name))blenderAssets.set(name,blenderLoader.loadAsync(new URL(`../assets/blender/toy-${name}.glb?v=blender-all-20261114-v24`,import.meta.url).href).then(result=>result.scene));
 return blenderAssets.get(name);
}
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function multiply(a,b){const r=new Float32Array(16);for(let c=0;c<4;c++)for(let row=0;row<4;row++)for(let k=0;k<4;k++)r[c*4+row]+=a[k*4+row]*b[c*4+k];return r}
function perspective(fov,aspect,near,far){const f=1/Math.tan(fov/2);return new Float32Array([f/aspect,0,0,0,0,f,0,0,0,0,(far+near)/(near-far),-1,0,0,2*far*near/(near-far),0])}
function ortho(l,r,b,t,n,f){return new Float32Array([2/(r-l),0,0,0,0,2/(t-b),0,0,0,0,-2/(f-n),0,-(r+l)/(r-l),-(t+b)/(t-b),-(f+n)/(f-n),1])}
function lookAt(eye,target){const z=V.unit(V.sub(eye,target)),x=V.unit(V.cross({x:0,y:1,z:0},z)),y=V.cross(z,x);return new Float32Array([x.x,y.x,z.x,0,x.y,y.y,z.y,0,x.z,y.z,z.z,0,-V.dot(x,eye),-V.dot(y,eye),-V.dot(z,eye),1])}
const vertex=`#version 300 es
precision highp float;
layout(location=0) in vec3 position;layout(location=1) in vec3 normal;layout(location=2) in vec4 color;layout(location=3) in vec3 restPosition;
uniform mat4 viewProjection;uniform mat4 lightProjection;
out vec3 world;out vec3 surfaceNormal;out vec4 tint;out vec4 shadowPosition;out vec3 pigmentPosition;
void main(){world=position;surfaceNormal=normal;tint=color;pigmentPosition=restPosition;shadowPosition=lightProjection*vec4(position,1.);gl_Position=viewProjection*vec4(position,1.);}`;
const fragment=`#version 300 es
precision highp float;
in vec3 world;in vec3 surfaceNormal;in vec4 tint;in vec4 shadowPosition;in vec3 pigmentPosition;
uniform vec3 camera;uniform vec3 light;uniform sampler2D shadowMap;uniform float materialSoft;uniform bool painted;uniform float brushAmount;uniform int crackCount;uniform vec4 cracks[16];uniform vec4 crackNormals[16];
out vec4 outputColor;
float shadow(){vec3 p=shadowPosition.xyz/shadowPosition.w*.5+.5;if(p.x<0.||p.x>1.||p.y<0.||p.y>1.||p.z>1.)return 1.;float s=0.;for(int x=-2;x<=2;x++)for(int y=-2;y<=2;y++){float z=texture(shadowMap,p.xy+vec2(float(x),float(y))*3./1024.).r;s+=p.z-.0035>z?.68:1.;}return s/25.;}
float shellCracks(){float mask=0.;for(int i=0;i<16;i++){if(i>=crackCount)break;vec3 axis=normalize(crackNormals[i].xyz),d=world-cracks[i].xyz;float z=dot(d,axis);if(abs(z)>.19)continue;vec3 t=normalize(cross(axis,abs(axis.y)>.9?vec3(1.,0.,0.):vec3(0.,1.,0.))),b=cross(axis,t);vec2 q=vec2(dot(d,t),dot(d,b));float r=length(q),a=atan(q.y,q.x);if(crackNormals[i].w>1.&&r<cracks[i].w*.47)continue;float line=abs(sin(a*2.5+.13*sin(r*32.+a*3.)))*r;float reach=cracks[i].w;mask=max(mask,(1.-smoothstep(.003,.012,line))*(1.-smoothstep(reach*.72,reach,r))*(1.-smoothstep(.10,.19,abs(z))));}return mask;}
float pigmentCell(vec3 p){
 p=fract(p*.1031);
 p+=dot(p,p.yzx+33.33);
 return fract((p.x+p.y)*p.z);
}
float pigmentNoise(vec3 p){
 vec3 i=floor(p),t=fract(p);t=t*t*(3.-2.*t);
 float a=mix(pigmentCell(i),pigmentCell(i+vec3(1,0,0)),t.x);
 float b=mix(pigmentCell(i+vec3(0,1,0)),pigmentCell(i+vec3(1,1,0)),t.x);
 float c=mix(pigmentCell(i+vec3(0,0,1)),pigmentCell(i+vec3(1,0,1)),t.x);
 float d=mix(pigmentCell(i+vec3(0,1,1)),pigmentCell(i+vec3(1,1,1)),t.x);
 return mix(mix(a,b,t.y),mix(c,d,t.y),t.z);
}
vec3 paintedJelly(vec3 base,vec3 n,vec3 l,vec3 v,float sh){
 // Pigment stays attached to the rest mesh while the gel stretches.
 vec3 p=pigmentPosition;
 vec3 stroke=vec3(p.x*.88+p.y*.47,p.y*.88-p.x*.47,p.z);
 float broadGrain=pigmentNoise(stroke*vec3(8.,23.,13.))-.5;
 float fineGrain=pigmentNoise(stroke*vec3(41.,94.,75.))-.5;
 float spread=dot(n,l)+broadGrain*.09*brushAmount;
 float mid=smoothstep(-.60,.78,spread);
 float lit=smoothstep(.26,.84,spread)*sh;
 vec3 underpaint=mix(vec3(.79,.70,.64),vec3(1.02,.99,.91),mid);
 vec3 diffuse=base*underpaint*(.60+.36*mid+.18*lit+(broadGrain*.077+fineGrain*.035)*brushAmount);
 float fill=max(0.,dot(n,normalize(vec3(3.,1.5,3.)-world)));
 diffuse+=base*.11*fill;
 float broad=pow(max(0.,dot(n,normalize(l+v))),16.);
 float rim=pow(1.-clamp(dot(n,v),0.,1.),2.6);
 float pigment=smoothstep(.10,.36,max(tint.r,max(tint.g,tint.b)));
 diffuse+=pigment*mix(base,vec3(.98,.90,.78),.68)*(broad*.122+rim*.068);
 return diffuse;
}
void main(){vec3 n=normalize(surfaceNormal);if(!gl_FrontFacing)n=-n;vec3 l=normalize(light-world),v=normalize(camera-world),h=normalize(l+v);float ndl=max(dot(n,l),0.),facing=max(dot(n,v),0.);float sh=shadow();vec3 base=pow(tint.rgb,vec3(2.2));base*=1.-shellCracks()*.68;
if(painted){outputColor=vec4(pow(clamp(paintedJelly(base,n,l,v,sh),0.,1.),vec3(1./2.2)),1.);return;}
// Approximate translucent candy: absorption through the centre, transmitted rim,
// and two broad softbox reflections. Opaque depth keeps faces and cracks readable.
float pigment=smoothstep(.12,.35,max(tint.r,max(tint.g,tint.b)));
float glaze=mix(.62,1.,materialSoft)*pigment;
float rough=mix(clamp(tint.a,.28,.9),.19,glaze);
float fres=pow(1.-facing,3.);
float heightTint=smoothstep(-1.15,1.15,world.y);
float thickness=pow(facing,.65);
vec3 absorption=exp(-(.22+1.6*(vec3(1.)-tint.rgb))*thickness*.48);
vec3 body=base*mix(vec3(1.),absorption,glaze*.70);
body*=mix(.82,1.08,heightTint);
vec3 fill=normalize(vec3(4.,2.,-3.)-world);
vec3 diffuse=body*(.34+.62*ndl*sh+.13*max(dot(n,fill),0.));
float wrap=pow(max(dot(-n,l)*.65+.35,0.),2.);
diffuse+=base*wrap*.44*glaze;
vec3 transmitted=mix(base,sqrt(base),.40);
diffuse+=transmitted*pow(1.-facing,2.2)*.34*glaze;
float broad=pow(max(dot(n,h),0.),30.);
float tight=pow(max(dot(n,h),0.),150.);
vec3 secondLight=normalize(vec3(3.5,4.5,3.)-world);
vec3 secondHalf=normalize(secondLight+v);
float secondSpec=pow(max(dot(n,secondHalf),0.),95.);
vec3 reflection=vec3(1.,.98,.95)*(broad*.22+tight*.63)+vec3(.83,.93,1.)*secondSpec*.30;
diffuse+=reflection*glaze*mix(.8,1.,sh);
diffuse+=vec3(.92,.97,1.)*fres*.13*glaze;
float peak=max(diffuse.r,max(diffuse.g,diffuse.b));diffuse/=max(1.,peak);
outputColor=vec4(pow(clamp(diffuse,0.,1.),vec3(1./2.2)),1.);}`;
const depthVertex=`#version 300 es
precision highp float;layout(location=0) in vec3 position;uniform mat4 viewProjection;void main(){gl_Position=viewProjection*vec4(position,1.);}`;
const depthFragment=`#version 300 es
precision highp float;void main(){}`;
function program(gl,vs,fs){const compile=(type,src)=>{const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(s));return s};const p=gl.createProgram(),a=compile(gl.VERTEX_SHADER,vs),b=compile(gl.FRAGMENT_SHADER,fs);gl.attachShader(p,a);gl.attachShader(p,b);gl.linkProgram(p);gl.deleteShader(a);gl.deleteShader(b);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(p));return p}
export function createToyScene(canvas,{face='ghost',color='#f4eee2',decor='none',material='jelly',procedural=false,faceDetails=true,finishStyle='glossy',framing={scale:1,minAspect:.82}}={}){
 const gl=canvas.getContext('webgl2',{alpha:false,antialias:true,powerPreference:'high-performance'});if(!gl)throw new Error('当前浏览器没有启用 WebGL 2，无法显示立体捏捏。请换用支持 WebGL 的浏览器。');
 const shader=program(gl,vertex,fragment),depthShader=program(gl,depthVertex,depthFragment),uniforms=Object.fromEntries(['viewProjection','lightProjection','camera','light','shadowMap','materialSoft','painted','brushAmount','crackCount','cracks[0]','crackNormals[0]'].map(x=>[x,gl.getUniformLocation(shader,x)])),depthUniform=gl.getUniformLocation(depthShader,'viewProjection');
 const painted=finishStyle==='painted';
 const buffers=Array.from({length:5},()=>gl.createBuffer());
 canvas.dataset.finishStyle=finishStyle;
 const depthTexture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,depthTexture);gl.texImage2D(gl.TEXTURE_2D,0,gl.DEPTH_COMPONENT24,1024,1024,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
 const shadowBuffer=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,shadowBuffer);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,depthTexture,0);gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw new Error('立体阴影缓冲区创建失败');gl.bindFramebuffer(gl.FRAMEBUFFER,null);
 const handGrips=new Map();
 const light={x:-3.8,y:7,z:5},target={x:0,y:.1,z:0},lightVP=multiply(ortho(-5.5,5.5,-5.5,5.5,.1,25),lookAt(light,target));
 let mesh,rest,velocity,damage=[],pull={x:0,y:0,z:0},gripHit=null,heldTime=0,crackTime=0,gestureCracked=false,grab=null,depthOffset=0,pressure=0,down=false,frame=0,disposed=false,last=0,dirty=true,yaw=-.34,pitch=.19,distance=8.3,width=1,height=1,referenceHeight=1,eye,viewVP,right,up,forward,activePointer=null,rotate=false,start=null,startHit=null,particles=[],blenderScene=null,blenderDecor=null,loadGeneration=0;
 function upload(m,bs,dynamic=false){for(let i=0;i<3;i++){gl.bindBuffer(gl.ARRAY_BUFFER,bs[i]);gl.bufferData(gl.ARRAY_BUFFER,[m.positions,m.normals,m.colors][i],dynamic?gl.DYNAMIC_DRAW:gl.STATIC_DRAW)}if(bs[4]&&painted){gl.bindBuffer(gl.ARRAY_BUFFER,bs[4]);gl.bufferData(gl.ARRAY_BUFFER,rest,gl.STATIC_DRAW)}gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,bs[3]);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,m.indices,gl.STATIC_DRAW)}
 function bind(bs){for(let i=0;i<3;i++){gl.bindBuffer(gl.ARRAY_BUFFER,bs[i]);gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,i===2?4:3,gl.FLOAT,false,0,0)}if(painted){gl.bindBuffer(gl.ARRAY_BUFFER,bs[4]??bs[0]);gl.enableVertexAttribArray(3);gl.vertexAttribPointer(3,3,gl.FLOAT,false,0,0)}gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,bs[3])}
 function rebuild(preserve=false){const previous=new Map();if(preserve&&rest)for(let i=0;i<rest.length;i+=3)previous.set([rest[i],rest[i+1],rest[i+2]].join(','),[mesh.positions[i]-rest[i],mesh.positions[i+1]-rest[i+1],mesh.positions[i+2]-rest[i+2],velocity[i],velocity[i+1],velocity[i+2]]);mesh=blenderScene?meshFromBlenderScene(blenderScene,{face,color,accessory:blenderDecor,decor}):buildToyMesh(face,{color,decor,damage,faceDetails});rest=mesh.positions.slice();velocity=new Float32Array(rest.length);if(preserve)for(let i=0;i<rest.length;i+=3){const saved=previous.get([rest[i],rest[i+1],rest[i+2]].join(','));if(saved)for(let a=0;a<3;a++){mesh.positions[i+a]+=saved[a];velocity[i+a]=saved[a+3]}}upload(mesh,buffers,true);canvas.dataset.renderer='webgl2-volume';canvas.dataset.modelSource=blenderScene?'blender-glb':procedural?'procedural':'procedural-fallback';canvas.dataset.vertexCount=String(rest.length/3);canvas.dataset.triangleCount=String(mesh.indices.length/3);canvas.dataset.damageCount=String(damage.length);canvas.dataset.shellStage=String(damage.length?Math.max(...damage.map(d=>d.stage||0)):0);canvas.dataset.depthExtent=String(Math.max(...rest.filter((_,i)=>i%3===2))-Math.min(...rest.filter((_,i)=>i%3===2)));canvas.dataset.environment='free-space';dirty=true}
 function loadBlender(){if(procedural)return;const generation=++loadGeneration,currentFace=face,currentDecor=decor;blenderScene=null;blenderDecor=null;canvas.dataset.modelSource='loading';Promise.all([blenderAsset(currentFace),currentDecor==='none'?Promise.resolve(null):blenderAsset(currentDecor)]).then(([scene,accessory])=>{if(disposed||generation!==loadGeneration)return;finish();blenderScene=scene;blenderDecor=accessory;rebuild()}).catch(error=>{if(disposed||generation!==loadGeneration)return;canvas.dataset.modelSource='procedural-fallback';canvas.dataset.modelError=error.message})}
 function resize(){const r=canvas.getBoundingClientRect();width=Math.max(1,r.width);height=Math.max(1,r.height);referenceHeight=framing.referenceHeight?.()||height;const dpr=Math.min(devicePixelRatio||1,2);canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);camera();dirty=true}
 function camera(){const d=distance/framing.scale*Math.max(height/referenceHeight,framing.minAspect/(width/height));pitch=clamp(pitch,-1.35,1.35);eye={x:Math.sin(yaw)*Math.cos(pitch)*d,y:Math.sin(pitch)*d+.1,z:Math.cos(yaw)*Math.cos(pitch)*d};forward=V.unit(V.sub(target,eye));right=V.unit(V.cross(forward,{x:0,y:1,z:0}));up=V.cross(right,forward);viewVP=multiply(perspective(.61,width/height,.1,60),lookAt(eye,target));canvas.dataset.viewYaw=yaw.toFixed(3);canvas.dataset.viewPitch=pitch.toFixed(3);canvas.dataset.cameraHeight=eye.y.toFixed(3)}
 function ray(e){const r=canvas.getBoundingClientRect(),nx=((e.clientX-r.left)/width*2-1)*Math.tan(.61/2)*width/height,ny=(1-(e.clientY-r.top)/height*2)*Math.tan(.61/2);return{origin:eye,direction:V.unit(V.add(forward,V.add(V.mul(right,nx),V.mul(up,ny))))}}
 function planePoint(e){const rayValue=ray(e),den=V.dot(rayValue.direction,forward),t=V.dot(V.sub(startHit,eye),forward)/den;return V.add(eye,V.mul(rayValue.direction,t))}
 function chip(hit){if(material!=='crisp')return;let d=damage.find(d=>Math.hypot(d.x-hit.point.x,d.y-hit.point.y,d.z-hit.point.z)<.42);if(d&&d.stage>=3)return;if(!d){if(damage.length>=16)return;let normal=hit.normal;if(V.dot(normal,hit.point)<0)normal=V.mul(normal,-1);d={...hit.point,normal,radius:.17,stage:0};damage.push(d)}d.stage++;d.radius=.16+d.stage*.045;gestureCracked=true;if(d.stage>1)for(let i=0;i<6;i++)particles.push({p:{...hit.point},v:{x:(Math.random()-.5)*.5,y:.15+Math.random()*.4,z:(Math.random()-.5)*.5},age:0,color,size:.035+Math.random()*.045});rebuild(true);canvas.dataset.shellStage=String(Math.max(...damage.map(d=>d.stage)));canvas.dispatchEvent(new CustomEvent('squishy-crack',{bubbles:true,composed:true}));}
 function pointerDown(e){if(activePointer!==null||handGrips.size||disposed)return;e.preventDefault();canvas.focus({preventScroll:true});const r=ray(e),hit=raycastMesh(mesh,r.origin,r.direction);activePointer=e.pointerId;canvas.setPointerCapture(e.pointerId);start={x:e.clientX,y:e.clientY};rotate=e.button===2||!hit;canvas.dataset.gestureMode=rotate?'rotate':'squeeze';if(rotate)return;down=true;gripHit=hit;heldTime=0;crackTime=.10;gestureCracked=false;startHit=hit.point;grab={...hit.point};pressure=1;depthOffset=0;pull={x:0,y:0,z:0};canvas.dataset.peakDeformation='0';canvas.dispatchEvent(new CustomEvent('squishy-press',{bubbles:true,composed:true}));dirty=true}
 function pointerMove(e){if(activePointer!==e.pointerId)return;e.preventDefault();if(rotate){yaw-=(e.clientX-start.x)*.009;pitch=clamp(pitch+(e.clientY-start.y)*.006,-1.35,1.35);start={x:e.clientX,y:e.clientY};camera();dirty=true;return}const point=planePoint(e),delta=V.sub(point,startHit),length=Math.hypot(delta.x,delta.y,delta.z),scale=length>3.6?3.6/length:1;pull=V.mul(delta,scale);const gripNormal=V.unit(startHit),inwardAmount=Math.max(0,-V.dot(pull,gripNormal));const outward=1.15*(1-Math.exp(-length*.75))*Math.exp(-inwardAmount*5)+depthOffset;canvas.dataset.gripResponse=inwardAmount>.05?'compress':'stretch';pull=V.add(pull,V.mul(forward,-outward));canvas.dataset.gripModel='local-volume';canvas.dataset.viewDepthPull=outward.toFixed(3);pressure=Math.max(.08,1-length*2.8);canvas.dataset.lastStretch=String(Math.hypot(e.clientX-start.x,e.clientY-start.y));canvas.dataset.pullDepth=pull.z.toFixed(3);dirty=true}

 function finish(e){if(!e){handGrips.clear();canvas.dataset.handGripCount='0'}if(activePointer===null||e&&e.pointerId!==activePointer)return;const id=activePointer,wasDown=down,cancel=e&&['pointercancel','lostpointercapture'].includes(e.type);if(wasDown&&!cancel&&e&&material==='crisp'&&!gestureCracked&&gripHit)chip(gripHit);activePointer=null;down=false;pressure=0;pull={x:0,y:0,z:0};if(canvas.hasPointerCapture(id))canvas.releasePointerCapture(id);if(wasDown&&!cancel&&e){canvas.dataset.gestureCount=String(Number(canvas.dataset.gestureCount||0)+1);canvas.dispatchEvent(new CustomEvent('squishy-release',{bubbles:true,composed:true}))}rotate=false;dirty=true}
 function wheel(e){e.preventDefault();if(down){const change=clamp(e.deltaY,-40,40)*.008;depthOffset=clamp(depthOffset-change,-1.2,1.5);pull=V.add(pull,V.mul(forward,change));canvas.dataset.pullDepth=pull.z.toFixed(3)}else{distance=clamp(distance+e.deltaY*.004,6.8,10);camera()}dirty=true}
 function keyboard(e){if(e.repeat)return;if(e.code==='Space'){e.preventDefault();const hit=raycastMesh(mesh,eye,forward);if(!hit)return;if(material==='crisp')chip(hit);{grab=hit.point;for(let i=0;i<velocity.length;i+=3){const p={x:rest[i],y:rest[i+1],z:rest[i+2]},distance=V.dot(V.sub(p,grab),V.sub(p,grab)),w=Math.exp(-distance/2);const impulse=material==='crisp'?2.4:4;velocity[i]-=hit.normal.x*w*impulse;velocity[i+1]-=hit.normal.y*w*impulse;velocity[i+2]-=hit.normal.z*w*impulse}}canvas.dispatchEvent(new CustomEvent('squishy-press',{bubbles:true,composed:true}));canvas.dispatchEvent(new CustomEvent('squishy-release',{bubbles:true,composed:true}));dirty=true}else if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)){e.preventDefault();if(e.shiftKey){if(e.key==='ArrowLeft'||e.key==='ArrowRight')yaw+=e.key==='ArrowLeft'?.22:-.22;else pitch=clamp(pitch+(e.key==='ArrowUp'?-.14:.14),-1.35,1.35);camera()}else{const axis=e.key.includes('Left')||e.key.includes('Right')?right:up,sign=['ArrowLeft','ArrowDown'].includes(e.key)?-1:1;grab={x:0,y:0,z:1};for(let i=0;i<velocity.length;i+=3){const w=Math.max(0,(rest[i+2]+1)/2);velocity[i]+=axis.x*sign*w*3;velocity[i+1]+=axis.y*sign*w*3;velocity[i+2]+=axis.z*sign*w*3}}dirty=true}}
 // Normalized camera input shares the real surface raycast and three-axis pull.
 function handInput(action,x=.5,y=.5,strength=.5,id='Left'){
  if(action==='end'||action==='cancel'){
   const removed=handGrips.delete(id);canvas.dataset.handGripCount=String(handGrips.size);
   if(removed&&action==='end')canvas.dispatchEvent(new CustomEvent('squishy-release',{bubbles:true,composed:true}));dirty=true;return false;
  }
  if(material!=='jelly'||disposed||activePointer!==null)return false;
  const r=canvas.getBoundingClientRect(),e={clientX:r.left+clamp(x,0,1)*r.width,clientY:r.top+clamp(y,0,1)*r.height};
  if(action==='begin'){
   if(handGrips.has(id)||handGrips.size>=2)return false;const v=ray(e),hit=raycastMesh(mesh,v.origin,v.direction);if(!hit)return false;
   handGrips.set(id,{grab:{...hit.point},startHit:{...hit.point},pull:{x:0,y:0,z:0},pressure:clamp(strength,.15,1)});
   canvas.dataset.handGripCount=String(handGrips.size);canvas.dataset.peakDeformation='0';canvas.dataset.inputSource='hand';canvas.dispatchEvent(new CustomEvent('squishy-press',{bubbles:true,composed:true}));dirty=true;return true;
  }
  const g=handGrips.get(id);if(action!=='move'||!g)return false;
  const v=ray(e),den=V.dot(v.direction,forward);if(Math.abs(den)<.00001)return true;
  const t=V.dot(V.sub(g.startHit,eye),forward)/den,point=V.add(eye,V.mul(v.direction,t)),delta=V.sub(point,g.startHit),len=Math.hypot(delta.x,delta.y,delta.z);
  g.pull=V.mul(delta,len>3.6?3.6/len:1);
  const inward=Math.max(0,-V.dot(g.pull,V.unit(g.grab))),outward=1.15*(1-Math.exp(-len*.75))*Math.exp(-inward*5);
  g.pull=V.add(g.pull,V.mul(forward,-outward));g.pressure=clamp(strength,.08,1)*Math.max(.12,1-len*.7);dirty=true;return true;
 }
 function handTarget(p){let target={...p};for(const g of handGrips.values()){const q=deformTarget3D(p,g.grab,g.pull,g.pressure);target=V.add(target,V.mul(V.sub(q,p),handGrips.size===2?.88:1))}return target}
 const handlers={pointerdown:pointerDown,pointermove:pointerMove,pointerup:finish,pointercancel:finish,lostpointercapture:finish,contextmenu:e=>e.preventDefault(),wheel,keydown:keyboard};for(const [name,fn] of Object.entries(handlers))canvas.addEventListener(name,fn,{passive:false});
 let debrisMesh=null,debrisBuffers=[gl.createBuffer(),gl.createBuffer(),gl.createBuffer(),gl.createBuffer()];
 function crispTarget(p,softness){const q=deformTarget3D(p,grab,V.mul(pull,softness*.65),pressure*softness),axis=V.unit(grab||{x:0,y:0,z:1}),axial=1-pressure*softness*.30,along=V.mul(axis,V.dot(q,axis)),cross=V.sub(q,along);return V.add(V.mul(along,axial),V.mul(cross,1/Math.sqrt(axial)))}
 function update(dt){if(down&&material==='crisp'&&gripHit){heldTime+=dt;if(heldTime>=crackTime){chip(gripHit);crackTime=heldTime+.22}}const held=down||handGrips.size>0;let moving=held,max=0;const steps=Math.max(1,Math.ceil(dt*120)),h=dt/steps,k=material==='crisp'?(held?145:85):(held?205:165),damping=material==='crisp'?14:(held?10:6.8),softness=material==='crisp'?(.42+Math.min(.4,damage.length*.08)):1;for(let i=0;i<rest.length;i+=3){const original={x:rest[i],y:rest[i+1],z:rest[i+2]},target=handGrips.size?handTarget(original):down?(material==='crisp'?crispTarget(original,softness):deformTarget3D(original,grab,pull,pressure)):original;for(let n=0;n<steps;n++)for(let a=0;a<3;a++){const t=[target.x,target.y,target.z][a];velocity[i+a]+=((t-mesh.positions[i+a])*k-velocity[i+a]*damping)*h;mesh.positions[i+a]+=velocity[i+a]*h;}const diff=Math.hypot(mesh.positions[i]-rest[i],mesh.positions[i+1]-rest[i+1],mesh.positions[i+2]-rest[i+2]);max=Math.max(max,diff);if(diff>.00015||Math.abs(velocity[i])+Math.abs(velocity[i+1])+Math.abs(velocity[i+2])>.002)moving=true;else if(!held){mesh.positions[i]=rest[i];mesh.positions[i+1]=rest[i+1];mesh.positions[i+2]=rest[i+2];velocity[i]=velocity[i+1]=velocity[i+2]=0}}
 if(moving){mesh.normals=computeNormals(mesh.positions,mesh.indices,mesh.normalGroups);gl.bindBuffer(gl.ARRAY_BUFFER,buffers[0]);gl.bufferSubData(gl.ARRAY_BUFFER,0,mesh.positions);gl.bindBuffer(gl.ARRAY_BUFFER,buffers[1]);gl.bufferSubData(gl.ARRAY_BUFFER,0,mesh.normals)}let minY=Infinity,minZ=Infinity,maxZ=-Infinity;for(let i=0;i<mesh.positions.length;i+=3){minY=Math.min(minY,mesh.positions[i+1]);minZ=Math.min(minZ,mesh.positions[i+2]);maxZ=Math.max(maxZ,mesh.positions[i+2])}canvas.dataset.deformedDepthExtent=String(maxZ-minZ);canvas.dataset.minimumVertexHeight=String(minY);canvas.dataset.deformation=String(max);canvas.dataset.peakDeformation=String(Math.max(Number(canvas.dataset.peakDeformation||0),max));
 if(particles.length){moving=true;for(const p of particles){p.age+=dt;p.v.y-=4.3*dt;p.p=V.add(p.p,V.mul(p.v,dt));}particles=particles.filter(p=>p.age<4);const positions=[],normals=[],colors=[],indices=[];for(const p of particles){const c=p.color.match(/\w\w/g).map(s=>parseInt(s,16)/255),offset=positions.length/3;for(const a of [[0,.85,0],[-1,-.6,.08],[1,-.6,.08],[0,-.4,-.08]]){positions.push(p.p.x+a[0]*p.size,p.p.y+a[1]*p.size,p.p.z+a[2]*p.size);normals.push(...a);colors.push(...c,.6)}for(const tri of [[0,1,2],[0,2,3],[0,3,1],[1,3,2]])indices.push(...tri.map(i=>i+offset))}debrisMesh={positions:new Float32Array(positions),normals:new Float32Array(normals),colors:new Float32Array(colors),indices:new Uint32Array(indices)};upload(debrisMesh,debrisBuffers,true)}else debrisMesh=null;return moving}
 function render(){gl.enable(gl.DEPTH_TEST);gl.disable(gl.BLEND);gl.disable(gl.CULL_FACE);gl.bindFramebuffer(gl.FRAMEBUFFER,shadowBuffer);gl.viewport(0,0,1024,1024);gl.clear(gl.DEPTH_BUFFER_BIT);gl.useProgram(depthShader);gl.uniformMatrix4fv(depthUniform,false,lightVP);bind(buffers);gl.drawElements(gl.TRIANGLES,mesh.indices.length,gl.UNSIGNED_INT,0);if(debrisMesh){bind(debrisBuffers);gl.drawElements(gl.TRIANGLES,debrisMesh.indices.length,gl.UNSIGNED_INT,0)}gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,canvas.width,canvas.height);if(painted)gl.clearColor(.945,.875,.804,1);else gl.clearColor(.972,.963,.943,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.useProgram(shader);gl.uniformMatrix4fv(uniforms.viewProjection,false,viewVP);gl.uniformMatrix4fv(uniforms.lightProjection,false,lightVP);gl.uniform3f(uniforms.camera,eye.x,eye.y,eye.z);gl.uniform3f(uniforms.light,light.x,light.y,light.z);gl.uniform1f(uniforms.materialSoft,material==='jelly'?1:0);gl.uniform1i(uniforms.painted,painted?1:0);gl.uniform1f(uniforms.brushAmount,face==='pear'?.20:1);gl.uniform1i(uniforms.crackCount,material==='crisp'?damage.length:0);if(damage.length){gl.uniform4fv(uniforms['cracks[0]'],new Float32Array(damage.flatMap(d=>[d.x,d.y,d.z,d.radius*1.9])));gl.uniform4fv(uniforms['crackNormals[0]'],new Float32Array(damage.flatMap(d=>[d.normal.x,d.normal.y,d.normal.z,d.stage])));}gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,depthTexture);gl.uniform1i(uniforms.shadowMap,0);bind(buffers);gl.drawElements(gl.TRIANGLES,mesh.indices.length,gl.UNSIGNED_INT,0);if(debrisMesh){bind(debrisBuffers);gl.drawElements(gl.TRIANGLES,debrisMesh.indices.length,gl.UNSIGNED_INT,0)}canvas.dataset.frame=String(Number(canvas.dataset.frame||0)+1);dirty=false}
 function animate(now){if(disposed)return;const dt=last?Math.min((now-last)/1000,.035):1/60;last=now;const moving=update(dt);if(dirty||moving)render();frame=requestAnimationFrame(animate)}
 rebuild();loadBlender();const observer=new ResizeObserver(resize);observer.observe(canvas);if(framing.referenceHeight)observer.observe(document.documentElement);resize();frame=requestAnimationFrame(animate);
 return{handInput,configure(next){finish();if(next.faceDetails!==undefined)faceDetails=next.faceDetails;const reload=next.face!==undefined&&next.face!==face||next.decor!==undefined&&next.decor!==decor;if(next.face!==undefined)face=next.face;if(next.color!==undefined)color=next.color;if(next.decor!==undefined)decor=next.decor;if(next.material!==undefined)material=next.material;if(next.reset){damage=[];particles=[]}if(reload){blenderScene=null;blenderDecor=null}rebuild();if(reload)loadBlender()},reset(){finish();damage=[];particles=[];pull={x:0,y:0,z:0};pressure=0;rebuild()},snapshot:()=>({damage:structuredClone(damage),yaw,pitch,vertices:rest.length/3}),destroy(){if(disposed)return;finish();disposed=true;loadGeneration++;cancelAnimationFrame(frame);observer.disconnect();for(const [name,fn] of Object.entries(handlers))canvas.removeEventListener(name,fn);for(const b of [...buffers,...debrisBuffers])gl.deleteBuffer(b);gl.deleteFramebuffer(shadowBuffer);gl.deleteTexture(depthTexture);gl.deleteProgram(shader);gl.deleteProgram(depthShader)}};
}
