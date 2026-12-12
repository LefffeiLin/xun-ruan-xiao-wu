import {makeStudyShelf} from './study-shelf.mjs?v=9efac53854eb';
import landingProfile from './stair-landing-profile.json' with {type:'json'};
import * as T from './vendor/three/three.module.js';
import {RoundedBoxGeometry} from './vendor/three/RoundedBoxGeometry.js';
import {entrySlipperParts} from './entry-slippers.mjs?v=4da172bf9cab';
import {buildToyMesh} from './squishies/geometry3d.mjs?v=pear-crown-20261206';
import {TOYS,canDiscover} from './core.mjs?v=f2e21c7dda84';
// Original soft-toy atelier: all room forms, palette and layout are built here.
export function buildRoomModel(){
 const root=new T.Group(),actions=new Map(),toys=new Map(),moving={};
 const colors={cream:'#FFF5DF',mint:'#B7CB91',butter:'#F2DCA3',wood:'#D8C7A1',ink:'#64704E',white:'#FFFCF0',leaf:'#8CA56C'};
 const mats=new Map(),geo=new Map();
 const ramp=new T.DataTexture(new Uint8Array([108,156,208,255]),4,1,T.RedFormat);ramp.minFilter=ramp.magFilter=T.NearestFilter;ramp.generateMipmaps=false;ramp.needsUpdate=true;
 function mat(c){if(c?.isMaterial)return c;if(!mats.has(c))mats.set(c,new T.MeshToonMaterial({color:colors[c]||c,gradientMap:ramp}));return mats.get(c)}
 function mesh(g,c,p,parent=root){const o=new T.Mesh(g,mat(c));o.position.set(...p);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o}
 function box(w,h,d,r,c,p,parent=root){const key=[w,h,d,r].join();if(!geo.has(key))geo.set(key,new RoundedBoxGeometry(w,h,d,4,Math.min(r,w/2-.001,h/2-.001,d/2-.001)));return mesh(geo.get(key),c,p,parent)}
 function ball(s,c,p,parent=root){const key='sphere';if(!geo.has(key))geo.set(key,new T.SphereGeometry(1,48,24));const o=mesh(geo.get(key),c,p,parent);o.scale.set(...s);return o}
 function cylinder(top,bottom,h,c,p,parent=root){return mesh(new T.CylinderGeometry(top,bottom,h,40),c,p,parent)}
 function group(id,p){const g=new T.Group();g.position.set(...p);g.userData.action=id;actions.set(id,g);root.add(g);return g}
 function eyes(parent,x,y,z,size=.035){for(const dx of [-x,x])ball([size,size*1.18,size*.4],'ink',[dx,y,z],parent);ball([.04,.022,.016],'rose',[0,y-.085,z+.004],parent)}
 function furniture(name,p){const g=new T.Group();g.name=name;g.position.set(...p);root.add(g);return g}
 // Deterministic local weave/grain maps: no external images or borrowed textures.
 function texture(size,sample){const data=new Uint8Array(size*size*4);for(let y=0;y<size;y++)for(let x=0;x<size;x++){const i=(y*size+x)*4,v=Math.max(0,Math.min(255,sample(x,y)));data[i]=data[i+1]=data[i+2]=v;data[i+3]=255}const t=new T.DataTexture(data,size,size,T.RGBAFormat);t.wrapS=t.wrapT=T.RepeatWrapping;t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.needsUpdate=true;return t}
 const weave=texture(64,(x,y)=>205+24*Math.sin(x*Math.PI/2)*Math.sin(y*Math.PI/2));weave.repeat.set(10,14);
 const grain=texture(128,(x,y)=>232+9*Math.sin(x*.35+Math.sin(y*.045)*1.5)+4*Math.sin(x*1.7+y*.013));grain.repeat.set(2,3);
 const finishes=new Map();
 function finish(kind,c){const key=kind+c;if(!finishes.has(key)){
  let m;if(kind==='metal')m=new T.MeshPhysicalMaterial({color:colors[c]||c,roughness:.28,metalness:.42,clearcoat:.1});
  else{m=new T.MeshToonMaterial({color:colors[c]||c,gradientMap:ramp});if(kind==='cloth'){m.bumpMap=weave;m.bumpScale=.004}if(kind==='wood'){m.map=grain;m.bumpMap=grain;m.bumpScale=.003}}
  m.userData.surface=kind;finishes.set(key,m)}return finishes.get(key)}
 function tube(points,r,c,parent=root){return mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p))),Math.max(16,points.length*5),r,6,false),c,[0,0,0],parent)}
 function piping(w,d,y,z,r,c,parent){const x=w/2,a=d/2,pts=[];for(const [cx,cz,start]of [[x-r,a-r,0],[-x+r,a-r,Math.PI/2],[-x+r,-a+r,Math.PI],[x-r,-a+r,Math.PI*1.5]])for(let i=0;i<=6;i++){const t=start+i*Math.PI/12;pts.push([cx+Math.cos(t)*r,y,z+cz+Math.sin(t)*r])}pts.push(pts[0]);return tube(pts,.012,c,parent)}
 function starShape(r){const shape=new T.Shape();for(let i=0;i<10;i++){const a=Math.PI/2+i*Math.PI/5,d=i%2?r*.44:r;i?shape.lineTo(Math.cos(a)*d,Math.sin(a)*d):shape.moveTo(Math.cos(a)*d,Math.sin(a)*d)}shape.closePath();return new T.ExtrudeGeometry(shape,{depth:.025,bevelEnabled:true,bevelThickness:.008,bevelSize:.008,bevelSegments:2,steps:1})}
 const hardware=finish('metal','#B8B79B'),linen=finish('cloth','#FFFAE7'),sage=finish('cloth','#BCCD9F');
 root.name='atelier-loft';root.userData.roomType='loft';root.userData.entryRoute=[[1.85,3.90],[1.85,1.35],[2.7,.45],[3.25,.45]];
 // A single open-plan dollhouse: no scene changes or extra room objectives.
 const groundArchitecture=new T.Group();groundArchitecture.name='ground-architecture';root.add(groundArchitecture);
 const plinth=box(12.4,.46,8.8,.12,'cream',[0,-.24,0],groundArchitecture);plinth.name='plinth';box(12.2,.065,8.6,.028,'#DCE4C3',[0,-.445,0],groundArchitecture);
 const floor=box(12.0,.12,8.4,.04,finish('wood','#F0E6CE'),[0,.01,0],groundArchitecture);floor.material=floor.material.clone();floor.name='ground-floor';floor.userData.floorReset=true;
 for(let j=0;j<12;j++)box(11.8,.005,.012,.002,'#DCD1B7',[0,.079,-3.85+j*.7],groundArchitecture);
 const wallArchitecture=new T.Group();wallArchitecture.name='wall-architecture';root.add(wallArchitecture);
 const wall=box(12.2,6.5,.24,.07,'#FAF6E7',[0,3.21,-4.18],wallArchitecture);wall.material=wall.material.clone();
 box(11.90,.14,.12,.025,'white',[0,.16,-4.0],wallArchitecture);
 // The side wall is glazed from floor to roof; the sky never casts a shadow.
 for(const z of [-4.18,4.18])box(.22,6.5,.20,.035,'cream',[6.08,3.21,z],wallArchitecture);
 for(const y of [.13,6.37])box(.22,.18,8.45,.035,'cream',[6.08,y,0],wallArchitecture);
 // Bedroom occupies the broad rear-left wing; the front and window side remain double height.
 const mezzanine=furniture('mezzanine',[-2.2,3.05,-1.675]);mezzanine.userData.floorY=3.25;
 const mezzanineStructure=new T.Group();mezzanineStructure.name='mezzanine-structure';mezzanine.add(mezzanineStructure);
 box(7.1,.30,4.65,.045,'cream',[0,0,0],mezzanineStructure);const mezzanineFloor=box(7.04,.035,4.59,.012,finish('wood','#F4ECD6'),[0,.167,0],mezzanineStructure);mezzanineFloor.name='mezzanine-floor';mezzanineFloor.userData.floorReset=true;
 const mezzanineRailStructure=new T.Group();mezzanineRailStructure.name='mezzanine-rail-structure';root.add(mezzanineRailStructure);
 for(const x of [-5.57,1.17])box(.16,2.8,.16,.02,'#D5E0BC',[x,1.50,.57],mezzanineRailStructure);
 box(7.12,.16,.12,.025,'mint',[-2.20,2.99,.67],mezzanineRailStructure);
 const glass=new T.MeshPhysicalMaterial({color:'#E8F2D7',transparent:true,opacity:.09,roughness:.16,metalness:0,clearcoat:.35,depthWrite:false,side:T.DoubleSide});
 const guard=box(6.98,.73,.022,.006,glass,[-2.20,3.64,.65],mezzanineRailStructure);guard.castShadow=false;guard.userData.decorativeOverlay=true;
 for(const x of [-5.65,-4.25,-2.85,-1.45,-.05,1.28])box(.035,.94,.035,.01,'#A3B888',[x,3.68,.65],mezzanineRailStructure);
 tube([[-5.68,4.15,.65],[-2.20,4.15,.65],[1.31,4.15,.65]],.032,'mint',mezzanineRailStructure);
 // Upper side rail has a genuine opening around the stair landing, never a barrier across it.
 const [cornerX,cornerH,cornerZ]=landingProfile.corner;
 const {turnRadius,bedroomRailX,bedroomRailEndZ}=landingProfile;
 for(const z of [bedroomRailEndZ,cornerZ-turnRadius,-1.184,.65])box(.035,.94,.035,.01,'mint',[bedroomRailX,3.68,z],mezzanineRailStructure);
 tube([[1.31,4.15,-1.184],[1.31,4.15,.65]],.03,'mint',mezzanineRailStructure);
 // Approaching the bedroom along -X, the landing's exposed left edge is at +Z.
 // Join the existing side post without extending a rail across the walking line.
 const railZ=-1.184;
 const leftCap=tube([[1.31,4.15,railZ],[1.835,4.15,railZ]],.030,'mint',mezzanineRailStructure);leftCap.name='landing-left-handrail';
 const railEnd=ball([.023,.0307,.0307],'mint',[1.835,4.15,railZ],mezzanineRailStructure);railEnd.name='landing-left-handrail-end-cap';
 const terminal=box(.035,.91,.035,.007,'mint',[1.835,3.695,railZ],mezzanineRailStructure);terminal.name='landing-left-terminal';
 const rightHeight=cornerH-3.25;
 box(.035,rightHeight,.035,.007,'mint',[cornerX,3.25+rightHeight/2,cornerZ],mezzanineRailStructure).name='landing-right-terminal';
 box(.054,.016,.052,.004,hardware,[cornerX,3.257,cornerZ],mezzanineRailStructure).name='landing-right-post-shoe';
 const leftGlass=box(.476,.75,.016,.004,glass,[1.5725,3.68,railZ],mezzanineRailStructure);leftGlass.name='landing-left-glass';leftGlass.castShadow=false;leftGlass.userData.decorativeOverlay=true;
 for(const x of [1.31,1.835]){
  box(.054,.016,.052,.004,hardware,[x,3.257,railZ],mezzanineRailStructure);
  for(const y of [3.41,3.96])box(.037,.042,.030,.005,hardware,[x+(x<1.5?.018:-.018),y,railZ],mezzanineRailStructure);
 }
 const landing=box(.68,.30,1.1,.025,'cream',[1.53,3.05,-1.7],mezzanineRailStructure);landing.name='stair-landing';landing.userData.floorReset=true;const threshold=box(.68,.05,1.1,.008,finish('wood','#F4ECD6'),[0,.175,0],landing);threshold.name='landing-threshold';threshold.userData.floorReset=true;
 const landingNose=box(.72,.055,1.12,.016,finish('wood','#E9DEBE'),[1.53,3.22,-1.7],mezzanineRailStructure);landingNose.name='landing-oak-nosing';landingNose.userData.floorReset=true;
 // A 270-degree spiral has a wide outer walking line and an unobstructed entry at the front.
 const stairs=furniture('stairs',[3.25,0,-1.7]);stairs.userData.kind='spiral';
 const steps=18,rise=3.25/steps,inner=.16,outer=1.5,start=Math.PI/2,turn=-Math.PI*1.5,da=turn/(steps-1);
 cylinder(.10,.13,4.12,hardware,[0,2.09,0],stairs);cylinder(.20,.25,.08,'cream',[0,.12,0],stairs);
 const railStation=i=>{
  const a=start+da*i,t=T.MathUtils.clamp((i-13)/2,0,1);
  return new T.Vector3(outer*Math.cos(a),(i+1)*rise+.94+landingProfile.upperLift*t*t*(3-2*t),outer*Math.sin(a));
 };
 for(let i=0;i<steps;i++){
  const angle=start+i*da,top=(i+1)*rise,shape=new T.Shape(),half=i===steps-1?.15:Math.abs(da)*.54,a0=angle-half,a1=angle+half;
  shape.moveTo(inner*Math.cos(a0),-inner*Math.sin(a0));shape.lineTo(outer*Math.cos(a0),-outer*Math.sin(a0));
  for(let j=1;j<=8;j++){const a=a0+(a1-a0)*j/8;shape.lineTo(outer*Math.cos(a),-outer*Math.sin(a))}shape.lineTo(inner*Math.cos(a1),-inner*Math.sin(a1));shape.closePath();
  const depth=i===steps-1?.10:.09,g=new T.ExtrudeGeometry(shape,{depth,bevelEnabled:false,steps:1});g.rotateX(-Math.PI/2);
  cylinder(.18,.18,.12,hardware,[0,top-.06,0],stairs);
  const tread=mesh(g,i%2?'#E9DEBE':'cream',[0,top-depth,0],stairs);tread.userData.stairTread=true;tread.userData.angle=angle;
  if(i<=15){
   const p=railStation(i),height=p.y-top-.015;
   cylinder(.015,.015,height,'mint',[p.x,top+height/2,p.z],stairs);
  }
 }
 // A single level timber infill fits from the landing nosing to the near edge of tread 18.
 const infillX=1.891-3.25,infillTip=-inner*Math.cos(.15),infillSeam=x=>x*Math.tan(.15)-.0015;
 const infillShape=new T.Shape();
 infillShape.moveTo(infillX,1.15-1.70);infillShape.lineTo(infillTip,infillSeam(infillTip));infillShape.lineTo(infillX,infillSeam(infillX));infillShape.closePath();
 const infillGeo=new T.ExtrudeGeometry(infillShape,{depth:.10,bevelEnabled:false,steps:1});infillGeo.rotateX(-Math.PI/2);
 const infill=mesh(infillGeo,finish('wood','#E9DEBE'),[0,3.15,0],stairs);infill.name='landing-triangle-infill';infill.userData.floorReset=true;
 // The free side runs from the end of the platform rail diagonally to the column.
 const guardAt=x=>new T.Vector3(x,4.15,.55-.029-(infillSeam(infillTip)+.55)*(x-infillX)/(infillTip-infillX));
 const v=(x,y,z)=>new T.Vector3(x,y,z),guardPath=new T.CurvePath();
 guardPath.add(new T.CubicBezierCurve3(v(-1.415,4.15,.516),v(-1.39,4.15,.516),guardAt(-1.351),guardAt(-1.322)));
 guardPath.add(new T.LineCurve3(guardAt(-1.322),guardAt(-.28)));
 guardPath.add(new T.CubicBezierCurve3(guardAt(-.28),guardAt(-.22),v(-.122,4.09,.002),v(-.061,4.09,0)));
 const infillRail=mesh(new T.TubeGeometry(guardPath,96,.035,12,false),'mint',[0,0,0],stairs);infillRail.name='landing-infill-round-handrail';
 for(const [i,t] of [.16,.48,.78].entries()){
  const p=guardAt(infillX+t*(infillTip-infillX));
  cylinder(.015,.015,.90,'mint',[p.x,3.695,p.z],stairs).name='landing-infill-baluster-'+(i+1);
 }
 for(const x of [-.92,-.50]){const cleat=box(.065,.008,.077,.0015,hardware,[x,3.146,-x*Math.tan(.15)],stairs);cleat.name='landing-underside-splice-cleat';cleat.rotation.y=.15}
 const ascent=new T.CurvePath(),local=(x,y,z)=>v(x-stairs.position.x,y,z-stairs.position.z);
 const cubicRail=(a,b,c,d)=>ascent.add(new T.CubicBezierCurve3(a,b,c,d));
 let last=railStation(0);
 for(let j=1;j<=15*12;j++){
  const next=railStation(j/12);ascent.add(new T.LineCurve3(last,next));last=next;
 }
 const endAngle=start+15*da,corner=local(cornerX,cornerH,cornerZ),handle=v(...landingProfile.cornerHandle);
 const tangent=v(Math.sin(endAngle),rise/(outer*Math.abs(da)),-Math.cos(endAngle));
 const level=local(landingProfile.levelStartX,4.15,cornerZ);
 cubicRail(last,last.clone().addScaledVector(tangent,.13),corner.clone().add(handle),corner);
 cubicRail(corner,corner.clone().sub(handle),level.clone().add(v(.09,0,0)),level);
 last=level;
 for(let i=0;i<=24;i++){
  const t=i*Math.PI/48,next=local(bedroomRailX+turnRadius*(1-Math.sin(t)),4.15,cornerZ-turnRadius*(1-Math.cos(t)));
  ascent.add(new T.LineCurve3(last,next));last=next;
 }
 ascent.add(new T.LineCurve3(last,local(bedroomRailX,4.15,bedroomRailEndZ)));
 mesh(new T.TubeGeometry(ascent,384,.035,16,false),'mint',[0,0,0],stairs).name='ascending-spiral-handrail';
 // Upper bedroom. Padded headboard and linen folds keep the soft miniature feel.
 const bedX=-2.38,bedZ=-2.394,wallPanelZ=-4.02,vanityX=-.445,vanityZ=-3.57;
 const bed=furniture('bed',[bedX,3.2,bedZ]);bed.userData.action='bed-focus';
 for(const x of [-.79,.79])for(const z of [-1.17,1.17])cylinder(.065,.085,.25,'wood',[x,.15,z],bed);
 box(2.05,.32,2.78,.14,'mint',[0,.40,0],bed);box(1.98,.25,2.68,.12,'white',[0,.67,0],bed);
 box(2.12,1.05,.19,.08,'#AEC48F',[0,.92,-1.29],bed);
 for(const [x,r]of [[-.68,.34],[-.25,.4],[.25,.4],[.68,.34]])ball([r,r*.65,.13],'mint',[x,1.43,-1.29],bed);
 box(1.90,.18,1.80,.08,sage,[0,.88,.41],bed);box(1.90,.09,.27,.04,'#E1E9CC',[0,.999,-.43],bed);
 const qp=[],qu=[],qi=[],nx=28,nz=30;
 for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){const x=(i/nx-.5)*1.87,z=-.36+j/nz*1.65,y=.978+.039*(1-(Math.abs(x)/.94)**4)+.014*Math.sin(z*8+x*3);qp.push(x,y,z);qu.push(i/nx,j/nz)}
 for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){const a=j*(nx+1)+i;qi.push(a,a+nx+1,a+1,a+1,a+nx+1,a+nx+2)}
 const qg=new T.BufferGeometry();qg.setAttribute('position',new T.Float32BufferAttribute(qp,3));qg.setAttribute('uv',new T.Float32BufferAttribute(qu,2));qg.setIndex(qi);qg.computeVertexNormals();const quilt=mesh(qg,sage,[0,0,0],bed);quilt.name='quilt-surface';quilt.userData.action='bed-blanket';
 piping(1.83,1.66,.995,.45,.08,'#E6EDD5',bed);
 const pillow=furniture('bed-pillow',[bedX,4.15,bedZ-.79]);pillow.userData.action='bed-pillow';box(1.30,.26,.59,.12,linen,[0,0,0],pillow);piping(1.22,.52,.0,0,.10,'#E8DFC2',pillow);
 // Separate Blender parts sit at the same bed anchor. They enter the scene only
 // when all four assets load, preserving the original bed as an intact fallback.
 const bedBlanket=furniture('bed-blanket',[bedX,3.2,bedZ]);bedBlanket.userData.action='bed-blanket';
 const bedPillowModel=furniture('bed-pillow-model',[bedX,3.2,bedZ]);bedPillowModel.userData.action='bed-pillow';
 // Both fixtures use the existing bedroom circuit. Keep lamps and targets outside
 // the replaceable geometry holders so loading a GLB never hides a light.
 const lamp=group('lamp',[0,0,0]);lamp.name='bedroom-lighting';
 function fixture(name,xyz){
  const anchor=new T.Group();anchor.name=name;anchor.position.set(...xyz);lamp.add(anchor);
  const structure=new T.Group();structure.name=name+'-structure';anchor.add(structure);
  return {anchor,structure};
 }
 // The wood frame of the bed ends at local z=-1.430 and y=1.620.
 // Fasten the channel immediately behind it and keep the shielding lip below the top.
 const cove=fixture('headboard-cove',[bed.position.x,bed.position.y+1.501,bed.position.z-1.568]);
 const taskLamp=fixture('bedroom-arc-lamp',[.85,3.25,vanityZ]);
 box(2.065,.025,.144,.006,'wood',[0,.011,.06],cove.structure);
 box(2.065,.094,.025,.006,'wood',[0,.047,.126],cove.structure);
 for(const side of [-1,1])box(.026,.09,.14,.005,'wood',[side*1.0195,.045,.06],cove.structure);
 const strip=box(2,.009,.032,.003,'white',[0,.034,.070],cove.structure);
 const line=new T.RectAreaLight('#FFE7C5',0,2,.032);line.name='cove-line-source';line.position.set(0,.042,.070);
 line.quaternion.setFromUnitVectors(new T.Vector3(0,0,-1),new T.Vector3(0,.70,-.714).normalize());cove.anchor.add(line);
 // The bed-facing arc is parallel to the vanity's long edge. Measure the
 // tapered linen shade along its optical axis, before tilting the entire head.
 cylinder(.19,.21,.065,'cream',[0,.065,0],taskLamp.structure).name='arc-lamp-foot';
 const shoulderY=2.325,arcReach=.31,arcRise=.105,rodRadius=.019;
 const hinge=new T.Vector3(-arcReach,2.30,0),opticalAxis=new T.Vector3(-.693108938,-Math.SQRT1_2,.14).normalize();
 const enamel=finish('metal','#839767');
 cylinder(rodRadius,rodRadius,shoulderY-.10,enamel,[0,(shoulderY+.10)/2,0],taskLamp.structure);
 const arch=Array.from({length:17},(_,i)=>{const a=i*Math.PI/16;return [arcReach/2*(Math.cos(a)-1),shoulderY+arcRise*Math.sin(a),0]});
 tube(arch,rodRadius,enamel,taskLamp.structure).name='arc-lamp-bend';
 cylinder(rodRadius,rodRadius,shoulderY-hinge.y,hardware,[hinge.x,(shoulderY+hinge.y)/2,0],taskLamp.structure);
 const head=new T.Group();head.name='linen-shade-hinge';head.position.copy(hinge);head.quaternion.setFromUnitVectors(new T.Vector3(0,-1,0),opticalAxis);taskLamp.structure.add(head);
 const cloth=new T.MeshStandardMaterial({color:'#EFE3C8',roughness:.91,side:T.DoubleSide,bumpMap:weave,bumpScale:.0012});
 const shell=mesh(new T.CylinderGeometry(.08,.12,.20,64,1,true),cloth,[0,-.10,0],head);shell.name='procedural-linen-shade-shell';
 for(const [r,y] of [[.078,-.002],[.118,-.198]]){
  const binding=mesh(new T.TorusGeometry(r,.002,8,64),finish('cloth','#D7C8AC'),[0,y,0],head);binding.rotation.x=Math.PI/2;
 }
 const deskLens=cylinder(.116,.116,.003,'white',[0,-.194,0],head);deskLens.name='procedural-frosted-bottom-diffuser';
 const linenSurfaces=[cloth];
 const lenses=[strip,deskLens].map(o=>(o.material=o.material.clone()));
 function beam(parent,name,pos,dir,reach,angle,penumbra,shadowSize){
  const l=new T.SpotLight('#FFE7C9',0,reach,angle,penumbra,2);l.name=name;
  l.position.copy(pos);l.target.position.copy(pos).add(dir);parent.add(l,l.target);
  l.castShadow=true;l.shadow.mapSize.set(shadowSize,shadowSize);l.shadow.camera.near=.035;l.shadow.normalBias=.006;l.shadow.bias=-.00012;
  return l;
 }
 const bedBeam=beam(taskLamp.anchor,'bedroom-round-beam',hinge.clone().addScaledVector(opticalAxis,.215),opticalAxis,7.8,50*Math.PI/180,.78,1024);
 bedBeam.shadow.radius=3;
 // Local diffuse spill from the lit cloth, separate from the shadowed cone through the bottom disc.
 const linenSpill=new T.PointLight('#FFE8C9',0,1.4,2);linenSpill.name='bedroom-linen-side-light';
 linenSpill.position.copy(hinge).addScaledVector(opticalAxis,.105);taskLamp.anchor.add(linenSpill);
 // The broad patch of illuminated plaster acts as a secondary area source.
 // Its size follows the visible wall wash, so the room receives soft diffuse
 // light from the wall rather than an overhead bulb.
 function reflectedPatch(parent,name,xyz,normal,width,height){
  const l=new T.RectAreaLight('#FFE6C5',0,width,height);l.name=name;l.position.set(...xyz);
  l.quaternion.setFromUnitVectors(new T.Vector3(0,0,-1),new T.Vector3(...normal).normalize());parent.add(l);return l;
 }
 const wallReflection=reflectedPatch(cove.anchor,'cove-wall-reflection',[0,.50,wallPanelZ+.046-cove.anchor.position.z],[0,0,1],2.51,.72);
 const art=furniture('bedroom-art',[bedX,5.63,-4.00]);
 box(1.31,.67,.075,.030,'wood',[0,0,0],art);
 const printPaper=new T.MeshStandardMaterial({color:0xffffff,roughness:.92});
 mesh(new T.PlaneGeometry(1.20,1.20*635/1356),printPaper,[0,0,.053],art).name='afternoon-arc-print';
 // A bedroom needs storage, a dressing surface and a clear side aisle from the landing.
 const wardrobe=group('wardrobe',[-5.23,3.2,-2.54]);wardrobe.name='bedroom-wardrobe';wardrobe.rotation.y=Math.PI/2;wardrobe.scale.x=1.30;
 const wardrobeStructure=new T.Group();wardrobeStructure.name='wardrobe-structure';wardrobe.add(wardrobeStructure);
 for(const x of [-.72,.72])box(.10,.16,.48,.025,'wood',[x,.14,0],wardrobeStructure);
 box(1.88,.12,.70,.035,'cream',[0,.26,0],wardrobeStructure);box(1.96,.10,.77,.03,'#D5DDBB',[0,2.45,0],wardrobeStructure);
 for(const x of [-.89,.89])box(.10,2.14,.70,.035,'cream',[x,1.35,0],wardrobeStructure);
 box(1.72,2.10,.07,.02,'#D2DEBC',[0,1.35,-.32],wardrobeStructure);box(1.72,.065,.62,.02,'cream',[0,.95,.01],wardrobeStructure);
 moving.wardrobeDoors=[];
 for(const side of [-1,1]){const door=new T.Group();door.position.set(side*.88,1.68,.395);wardrobe.add(door);moving.wardrobeDoors.push(door);
  const doorPanel=new T.Group();doorPanel.name='wardrobe-door-panel';doorPanel.position.x=-side*.44;doorPanel.scale.x=side<0?1:-1;door.add(doorPanel);
  box(.88,1.43,.055,.024,'#E2E9CF',[0,0,0],doorPanel);box(.75,1.26,.025,.015,'#EDF0DD',[0,0,.035],doorPanel);cylinder(.017,.017,.22,hardware,[.31,0,.08],doorPanel);
 }
 const towelDrawer=group('wardrobe_drawer',[0,.56,.34]);wardrobe.add(towelDrawer);const drawerStructure=new T.Group();drawerStructure.name='wardrobe-drawer-structure';towelDrawer.add(drawerStructure);box(1.72,.52,.09,.025,'#DCE5C8',[0,0,0],drawerStructure);box(1.62,.06,.56,.02,'wood',[0,-.24,-.25],drawerStructure);for(const x of [-.80,.80])box(.06,.38,.56,.02,'cream',[x,-.04,-.25],drawerStructure);ball([.055,.025,.025],hardware,[0,0,.07],drawerStructure);moving.towelDrawer=towelDrawer;
 const towels=new T.Group();towels.name='wardrobe-towels';towelDrawer.add(towels);for(let i=0;i<3;i++)box(.70,.085,.40,.035,finish('cloth',i%2?'#F0DDAF':'#FAF7E7'),[-.35,-.14+i*.09,-.24],towels);
 const wardrobeRail=new T.Group();wardrobeRail.name='wardrobe-rail-structure';wardrobe.add(wardrobeRail);const rail=cylinder(.018,.018,1.60,hardware,[0,2.08,.02],wardrobeRail);rail.rotation.z=Math.PI/2;
 const clothes=group('clothes',[0,0,0]);clothes.name='wardrobe-clothes';wardrobe.add(clothes);
 // Eight independent, side-hung clothes share the existing clothes action.
 const garmentStyles=[['tshirt','#FFF7E2'],['tshirt','#BDCE9F'],['tshirt','#BFCFD0'],['shirt','#F0DDAF'],['shirt','#F6F0E3'],['dress','#D9B7AF'],['sweater','#9FB69C'],['coat','#CBBBA6']];
 function clothPanel(points,depth,color,parent,z=0){const shape=new T.Shape();points.forEach(([x,y],i)=>i?shape.lineTo(x,y):shape.moveTo(x,y));shape.closePath();const geometry=new T.ExtrudeGeometry(shape,{depth,bevelEnabled:true,bevelSize:.008,bevelThickness:.008,bevelSegments:2,steps:1});geometry.translate(0,0,z-depth/2);return mesh(geometry,color,[0,0,0],parent)}
 for(const [index,[type,color]]of garmentStyles.entries()){
  const x=-.66+index*(1.32/7),garment=new T.Group();garment.name=`wardrobe-garment-${index+1}`;garment.userData={homeX:x,gatherX:index<4?-.71+index*.105:.395+(index-4)*.105,garmentType:type};garment.position.set(x,0,.04);garment.rotation.y=Math.PI/2;clothes.add(garment);
  tube([[0,1.94,0],[.035,2.015,0],[.042,2.08,0],[.02,2.115,0],[-.02,2.115,0],[-.042,2.08,0]],.009,hardware,garment);
  tube([[0,1.94,0],[-.22,1.79,0],[.22,1.79,0],[0,1.94,0]],.010,'cream',garment);
  const thick=type==='coat'?.15:type==='sweater'?.13:.10;
  const sleeve=(side,length,width,y,angle)=>{const o=box(width,length,thick,.022,color,[side*.19,y,0],garment);o.rotation.z=side*angle;return o};
  const neckline=()=>tube([[-.06,1.78,thick/2+.008],[-.04,1.74,thick/2+.008],[.04,1.74,thick/2+.008],[.06,1.78,thick/2+.008]],.012,'cream',garment);
  if(type==='tshirt'){
   box(.30,.50,thick,.035,color,[0,1.51,0],garment);for(const side of [-1,1])sleeve(side,.22,.14,1.69,.55);neckline();
  }else if(type==='shirt'){
   box(.30,.57,thick,.028,color,[0,1.485,0],garment);
   for(const side of [-1,1]){sleeve(side,.43,.105,1.52,.18);box(.11,.045,.12,.012,'cream',[side*.228,1.302,0],garment);clothPanel([[0,1.78],[side*.065,1.81],[side*.10,1.72],[side*.038,1.67]],.012,'white',garment,.065)}
   box(.018,.47,.012,.005,'cream',[0,1.46,.059],garment);for(let j=0;j<4;j++)ball([.009,.009,.007],'wood',[0,1.64-j*.10,.07],garment);
  }else if(type==='dress'){
   clothPanel([[-.10,1.78],[-.14,1.65],[-.12,1.49],[-.245,1.02],[.245,1.02],[.12,1.49],[.14,1.65],[.10,1.78]],thick,color,garment);neckline();
   box(.26,.035,.12,.012,'cream',[0,1.48,.01],garment);
   for(const side of [-1,1]){clothPanel([[0,1.48],[side*.065,1.52],[side*.075,1.44]],.015,'cream',garment,.075);tube([[side*.075,1.42,.06],[side*.14,1.08,.06]],.005,'#C99F98',garment)}
  }else if(type==='sweater'){
   box(.33,.56,thick,.045,color,[0,1.50,0],garment);for(const side of [-1,1]){sleeve(side,.42,.12,1.52,.16);box(.12,.055,.14,.014,'#B5C7A9',[side*.224,1.30,0],garment)}neckline();
   box(.33,.065,.145,.015,'#B5C7A9',[0,1.245,0],garment);for(let j=0;j<9;j++)box(.006,.045,.008,.002,color,[-.14+j*.035,1.245,.077],garment);
  }else{
   box(.34,.76,thick,.028,color,[0,1.415,0],garment);
   for(const side of [-1,1]){sleeve(side,.46,.12,1.54,.15);clothPanel([[0,1.76],[side*.08,1.82],[side*.14,1.66],[side*.065,1.53]],.018,'#E6D9C7',garment,.09);box(.095,.09,.015,.01,'#B8A78F',[side*.10,1.26,.09],garment)}
   box(.018,.58,.016,.005,'#A89680',[0,1.37,.086],garment);for(const y of [1.48,1.34,1.20])for(const x of [-.035,.035])ball([.012,.012,.008],'#8F806D',[x,y,.10],garment);
  }
 }
 const closetGlow=new T.PointLight('#FFF0CE',0,3.2,2);closetGlow.position.set(0,2.24,.20);wardrobe.add(closetGlow);
 const vanity=furniture('bedroom-vanity',[vanityX,3.2,vanityZ]);vanity.userData.inspect='vanity';
 const vanityStructure=new T.Group();vanityStructure.name='vanity-structure';vanity.add(vanityStructure);
 for(const x of [-.61,.61])for(const z of [-.23,.23])cylinder(.03,.05,.85,'wood',[x,.56,z],vanityStructure);
 box(1.55,.12,.66,.04,'cream',[0,1.02,0],vanityStructure).name='vanity fixed top';box(1.30,.20,.43,.035,'#D8E1BD',[0,.86,-.06],vanityStructure);
 const mirror=ball([.42,.59,.045],new T.MeshPhysicalMaterial({color:'#DCEDE5',metalness:.10,roughness:.20,clearcoat:.6}),[0,1.70,-.23],vanityStructure);
 mirror.name='mirror glass';
 const glint=ball([.018,.18,.008],new T.MeshBasicMaterial({color:'#FFFFFF',transparent:true,opacity:.65}),[-.17,1.87,-.176],vanityStructure);glint.rotation.z=-.35;glint.castShadow=false;
 for(const [side,x] of [['L',-.10],['R',.10]]){
  cylinder(.016,.016,.442,hardware,[x,1.271,-.373],vanityStructure).name='Fine mirror rear support '+side;
  // The fallback mirror is thinner and sits further forward than the oak-backed GLB.
  for(const [label,r,length,depth,height] of [['foot',.024,.078,-.350,1.052],['socket',.025,.143,-.320,1.49]]){
   const fitting=cylinder(r,r,length,hardware,[x,height,depth],vanityStructure);
   fitting.rotation.x=Math.PI/2;fitting.name='Fine mirror rear '+label+' '+side;
  }
 }
 const mirrorRim=mesh(new T.TorusGeometry(1,.027,8,64),hardware,[0,1.70,-.23],vanityStructure);mirrorRim.scale.set(.44,.61,1);
 cylinder(.055,.07,.16,'butter',[.50,1.15,.03],vanityStructure);ball([.045,.035,.045],'cream',[.50,1.25,.03],vanityStructure);
 const vanityDrawer=new T.Group();vanityDrawer.name='vanity-drawer';vanityDrawer.userData.action='vanity-drawer';vanity.add(vanityDrawer);
 box(.96,.13,.035,.014,'cream',[0,.88,.28],vanityDrawer);box(.93,.025,.43,.012,'cream',[0,.79,.09],vanityDrawer);
 for(const x of [-.17,.17])ball([.025,.018,.025],hardware,[x,.88,.31],vanityDrawer);
 const stool=furniture('dressing-stool',[vanityX,3.2,-2.72]);for(const x of [-.20,.20])for(const z of [-.17,.17])cylinder(.025,.04,.48,'wood',[x,.34,z],stool);box(.57,.14,.49,.065,linen,[0,.63,0],stool);
 const bedroomWallPanel=new T.Group();bedroomWallPanel.name='bedroom-wall-panel';bedroomWallPanel.position.set(bedX,4.42,wallPanelZ);root.add(bedroomWallPanel);box(3.23,1.64,.055,.025,'#E5EBD3',[0,0,0],bedroomWallPanel);
 // Living room in the unobstructed foreground, with a rounded sage sofa.
 const sofa=furniture('sofa',[-4.75,0,1.55]);sofa.rotation.y=Math.PI/2;
 const sofaStructure=new T.Group();sofaStructure.name='sofa-structure';sofa.add(sofaStructure);
 for(const x of [-1.13,1.13])for(const z of [-.45,.45])cylinder(.065,.08,.28,'wood',[x,.21,z],sofaStructure);
 box(3.05,.43,1.46,.18,'#C2D2AD',[0,.55,0],sofaStructure);box(2.65,.74,.32,.145,sage,[0,1.10,-.58],sofaStructure);
 for(const x of [-1.39,1.39])box(.35,.65,1.48,.16,sage,[x,.91,0],sofaStructure);
 for(const x of [-.64,.64]){box(1.23,.25,1.13,.115,sage,[x,.84,.06],sofaStructure);box(1.22,.55,.20,.09,sage,[x,1.18,-.40],sofaStructure)}
 const sofaPillow=group('cushion',[-.95,1.18,-.20]);sofaPillow.name='sofa-movable-cushion';sofa.add(sofaPillow);box(.53,.51,.20,.095,linen,[0,0,0],sofaPillow);sofaPillow.rotation.z=.16;moving.cushion=sofaPillow;const yellowPillow=box(.46,.43,.20,.09,finish('cloth','#F4E4B7'),[.93,1.16,-.20],sofaStructure);yellowPillow.rotation.z=-.2;
 // Fitted runner lies between the far platform edge and the left guard shoes.
 const landingMat=furniture('landing-rug',[1.53,3.251,-1.730]);landingMat.userData.floorReset=true;
 const halfWidth=.327,halfLength=.510;
 const cutX=cornerX-landingMat.position.x-.027-.005;
 const cutY=landingMat.position.z-cornerZ-.026-.005;
 const runnerOutline=new T.Shape();
 runnerOutline.moveTo(-halfWidth,-halfLength);
 runnerOutline.lineTo(halfWidth,-halfLength);
 runnerOutline.lineTo(halfWidth,cutY);
 runnerOutline.lineTo(cutX,cutY);
 runnerOutline.lineTo(cutX,halfLength);
 runnerOutline.lineTo(-halfWidth,halfLength);
 runnerOutline.closePath();
 const runnerGeometry=new T.ExtrudeGeometry(runnerOutline,{depth:.023,bevelEnabled:false,curveSegments:12});
 runnerGeometry.rotateX(-Math.PI/2);
 mesh(runnerGeometry,linen,[0,0,0],landingMat).userData.floorReset=true;
 const rugGroup=group('rug',[-2.85,.13,1.55]),rp=[0,0,0],ri=[];rugGroup.name='living-rug';rugGroup.scale.x=1.85/1.78;const rings=14,segments=80;
 for(let j=1;j<=rings;j++)for(let i=0;i<segments;i++){const a=i/segments*Math.PI*2,r=j/rings;rp.push(Math.cos(a)*1.78*r,0,Math.sin(a)*1.85*r)}
 for(let i=0;i<segments;i++)ri.push(0,1+(i+1)%segments,1+i);
 for(let j=1;j<rings;j++)for(let i=0;i<segments;i++){const a=1+(j-1)*segments+i,b=1+(j-1)*segments+(i+1)%segments,c=1+j*segments+i,d=1+j*segments+(i+1)%segments;ri.push(a,b,c,b,d,c)}
 const rugGeometry=new T.BufferGeometry();rugGeometry.setAttribute('position',new T.Float32BufferAttribute(rp,3));rugGeometry.setIndex(ri);rugGeometry.computeVertexNormals();const rugMaterial=linen.clone();rugMaterial.side=T.DoubleSide;const rug=mesh(rugGeometry,rugMaterial,[0,0,0],rugGroup);rug.name='rug-corner';const rugRest=new Float32Array(rp);let rugFold=0,rugBlender=[],rugVisualDirty=false;
 function attachRugVisual(asset){root.updateMatrixWorld(true);rugVisualDirty=true;rugBlender=[];asset.traverse(o=>{if(!o.isMesh||!o.geometry.attributes.position)return;o.geometry=o.geometry.clone();const attr=o.geometry.attributes.position,baseline=new Float32Array(attr.count*3),toRug=new T.Matrix4().copy(rugGroup.matrixWorld).invert().multiply(o.matrixWorld),fromRug=toRug.clone().invert(),p=new T.Vector3();for(let i=0;i<attr.count;i++){p.fromBufferAttribute(attr,i).applyMatrix4(toRug);baseline.set([p.x,p.y,p.z],i*3)}rugBlender.push({mesh:o,baseline,fromRug})})}
 const table=furniture('coffee-table',[-2.7,0,1.55]);table.rotation.y=Math.PI/2;const tableStructure=new T.Group();tableStructure.name='coffee-table-structure';table.add(tableStructure);for(const x of [-.42,.42])for(const z of [-.28,.28])cylinder(.045,.06,.48,'wood',[x,.33,z],tableStructure);box(1.42,.13,.92,.065,'cream',[0,.63,0],tableStructure);
 const coffeeStyling=new T.Group();coffeeStyling.name='coffee-table-styling';table.add(coffeeStyling);cylinder(.15,.18,.025,'butter',[.34,.712,.09],coffeeStyling);cylinder(.075,.065,.12,'white',[.34,.79,.09],coffeeStyling);
 mesh(new T.TorusGeometry(.052,.014,6,16),'white',[.43,.80,.09],coffeeStyling);
 const floorLamp=group('floor_lamp',[-5.20,0,-.60]);floorLamp.name='living-floor-lamp';const floorLampStructure=new T.Group();floorLampStructure.name='floor-lamp-structure';floorLamp.add(floorLampStructure);cylinder(.24,.27,.055,'cream',[0,.13,0],floorLampStructure);cylinder(.023,.023,1.63,hardware,[0,.97,0],floorLampStructure);
 const livingShade=cylinder(.22,.35,.42,linen,[0,1.91,0],floorLampStructure);livingShade.material=livingShade.material.clone();const livingGlow=new T.PointLight('#FFE2AC',0,7.8,2);livingGlow.name='living-bulb';livingGlow.position.set(0,1.66,0);floorLamp.add(livingGlow);
 // Under the mezzanine: a tiny reading niche, visible through the open side.
 const shelf=furniture('reading-shelf',[-5.1,0,-3.65]);
 const shelfStructure=new T.Group();shelfStructure.name='reading-shelf-structure';shelf.add(shelfStructure);
 for(const x of [-.52,.52])box(.09,1.72,.42,.025,'cream',[x,.96,0],shelfStructure);box(1.05,1.72,.055,.02,'cream',[0,.96,-.19],shelfStructure);box(1.13,.08,.44,.025,'cream',[0,1.85,0],shelfStructure);
 const shelfBooks=group('book',[0,0,0]);shelf.add(shelfBooks);moving.shelfBooks=[];
 for(const y of [.29,.84,1.39]){box(.99,.055,.40,.012,'wood',[0,y,.05],shelfStructure);for(let j=0;j<4;j++){if(y===.84){const b=new T.Group();b.name=`shelf-book-${j+1}`;b.position.set(-.33+j*.21,y+.21,.15);shelfBooks.add(b);const cover=box(.14,.35,.22,.02,j%2?'butter':'mint',[0,0,0],b);cover.rotation.z=(j-1)*.04;moving.shelfBooks.push(b)}else{const b=box(.14,.35,.22,.02,j%2?'butter':'mint',[-.33+j*.21,y+.21,.15],shelfStructure);b.rotation.z=(j-1)*.04}}}
 const readingWallPanel=new T.Group();readingWallPanel.name='reading-wall-panel';readingWallPanel.position.set(-3.1,1.2,-4);root.add(readingWallPanel);const wallPanel=box(2.55,1.72,.04,.018,'#E6ECD8',[0,0,0],readingWallPanel);wallPanel.material=wallPanel.material.clone();
 // Conversation seats face the table, leaving the entry/stair route clear on the right.
 const armchair=furniture('armchair',[-.70,0,1.55]);armchair.rotation.y=-Math.PI/2;
 for(const x of [-.36,.36])for(const z of [-.35,.35])cylinder(.04,.055,.28,'wood',[x,.21,z],armchair);
 box(1.03,.29,1.04,.13,'#DFE5C7',[0,.54,0],armchair);box(.83,.18,.83,.08,linen,[0,.77,.02],armchair);box(.97,.70,.20,.095,sage,[0,1.07,-.44],armchair);
 for(const x of [-.46,.46])box(.17,.42,.98,.08,sage,[x,.88,0],armchair);
 const ottoman=furniture('living-ottoman',[-1.15,0,3.13]);cylinder(.36,.39,.42,linen,[0,.35,0],ottoman);cylinder(.37,.37,.09,'butter',[0,.60,0],ottoman);
 // A small breakfast/reading nook occupies the protected space under the mezzanine.
 const bench=furniture('reading-bench',[-3.12,0,-3.28]);box(2.12,.45,.53,.07,'cream',[0,.40,0],bench);box(2.02,.14,.55,.06,sage,[0,.72,0],bench);box(2.05,.59,.10,.04,'#DCE4C8',[0,1.02,-.25],bench);
 const nookTable=furniture('nook-table',[-3.10,0,-2.04]);
 const nookTableStructure=new T.Group();nookTableStructure.name='nook-table-structure';nookTable.add(nookTableStructure);
 box(1.77,.10,.88,.04,'cream',[0,1.07,0],nookTableStructure);for(const x of [-.65,.65])for(const z of [-.28,.28])cylinder(.03,.05,.91,'wood',[x,.58,z],nookTableStructure);
 box(.37,.035,.49,.008,'mint',[.30,1.14,0],nookTableStructure);cylinder(.055,.065,.11,'white',[-.38,1.18,.1],nookTableStructure);
 // The study desk keeps the original rabbit's drawer after the window corner is cleared.
 const drawer=group('box',[-.10,.90,.26]);drawer.name='study-desk-drawer';nookTable.add(drawer);
 const studyDrawerStructure=new T.Group();studyDrawerStructure.name='study-desk-drawer-structure';drawer.add(studyDrawerStructure);
 box(.69,.21,.06,.022,'mint',[0,0,.16],studyDrawerStructure);ball([.033,.033,.022],hardware,[0,0,.205],studyDrawerStructure);
 box(.63,.04,.38,.015,'wood',[0,-.11,-.04],studyDrawerStructure);for(const x of [-.30,.30])box(.04,.16,.36,.012,'cream',[x,-.025,-.04],studyDrawerStructure);
 moving.box=drawer;
 for(const x of [-3.60,-2.60]){const seat=furniture('nook-stool',[x,0,-1.10]);for(const dx of [-.16,.16])for(const z of [-.16,.16])cylinder(.025,.04,.50,'wood',[dx,.36,z],seat);cylinder(.28,.28,.11,linen,[0,.65,0],seat)}
 // The cutaway entrance is indicated entirely inside the continuous plinth.
 const entryBench=furniture('entry-bench',[.77,3.20,-.54]);entryBench.rotation.y=Math.PI/2;box(1.1,.10,.55,.04,'cream',[0,.54,0],entryBench);for(const x of [-.44,.44])box(.08,.40,.49,.02,'wood',[x,.29,0],entryBench);
 box(.80,.045,.43,.015,'wood',[0,.165,0],entryBench);
 for(const piece of entrySlipperParts()){
  const g=new T.BufferGeometry(),idx=[];
  for(const face of piece.faces)for(let j=1;j<face.length-1;j++)idx.push(face[0],face[j],face[j+1]);
  g.setAttribute('position',new T.Float32BufferAttribute(piece.vertices.flat(),3));g.setAttribute('uv',new T.Float32BufferAttribute(piece.uv.flat(),2));g.setIndex(idx);g.computeVertexNormals();
  const finishColor={sole:'#DFCEAC',linen:'#DDCDB4',sage:'#A7AF89',binding:'#F2E7CE'};
  const m=piece.material==='sole'?mat(finishColor.sole):finish('cloth',finishColor[piece.material]);
  mesh(g,m,[0,0,0],entryBench).name=piece.name;
 }
 // Small shelves, ceramics and plants add lived-in density without filling the circulation aisle.
 const wallShelfStyling=new T.Group();wallShelfStyling.name='wall-shelf-styling';wallShelfStyling.position.set(-2.85,2.24,-3.83);root.add(wallShelfStyling);box(1.72,.08,.37,.024,'wood',[0,0,0],wallShelfStyling).name='Small oak floating shelf';
 wallShelfStyling.add(makeStudyShelf(finish('wood','#b99164')));
 const bedroomPlant=furniture('upper-plant',[-5.10,3.20,.16]);
 // The upper pot is free-standing on the deck. Petioles radiate from one rooted crown.
 const planterProfile=[
  [.192,.050],[.202,.055],[.208,.075],[.227,.384],[.226,.403],
  [.219,.412],[.201,.412],[.194,.402],[.191,.365]
 ].map(([r,h])=>new T.Vector2(r,h));
 const stoneware=new T.MeshStandardMaterial({color:'#E5D8BF',roughness:.89});
 mesh(new T.LatheGeometry(planterProfile,48),stoneware,[0,0,0],bedroomPlant).name='Oatmeal stoneware pot';
 cylinder(.194,.194,.012,'#5C4C3D',[0,.381,0],bedroomPlant).name='Potting earth';
 cylinder(.038,.048,.142,'#66724A',[0,.445,0],bedroomPlant);
 // Junction, leaf tip and half-width: outer leaves turn to the light and the largest
 // blades lean back from the narrow glass edge. Axis and relief are in room units.
 const leaves=[
  [[.13,1.535,-.21],[.43,1.25,-.10],.225,'#405E40'],
  [[-.12,1.48,-.14],[-.40,1.19,-.085],.23,'#506D44'],
  [[.19,1.21,.045],[.45,.85,.175],.235,'#3C6745'],
  [[-.20,1.225,.04],[-.43,.925,.19],.228,'#577849'],
  [[-.03,1.20,-.30],[.065,.89,-.575],.235,'#486641'],
  [[.045,1.055,.085],[.03,.67,.303],.234,'#456E48'],
  [[-.17,.935,-.095],[-.46,.67,-.21],.174,'#5B7949'],
  [[.125,.895,-.19],[.365,.655,-.34],.162,'#728C56']
 ];
 function addBlade(junction,tip,halfWidth,color,i){
  const base=new T.Vector3(...junction);
  const length=base.distanceTo(new T.Vector3(...tip))/.85;
  const axis=new T.Vector3(...tip).sub(base).normalize();
  const side=new T.Vector3(.28,0,.96).cross(axis).normalize();
  const face=axis.clone().cross(side).normalize();
  const stemBase=new T.Vector3(i%2?.018:-.018,.428,-.01);
  const bend=stemBase.clone().lerp(base,.52);
  bend.y+=.082;
  const stem=tube([stemBase.toArray(),bend.toArray(),base.toArray()],i<5?.015:.011,'#70835A',bedroomPlant);
  stem.name='Monstera petiole '+(i+1);
  // Two asymmetric, cordate halves have deep sinuses open at the margin.
  function margin(sign){
   const edge=new T.Path();
   edge.moveTo(0,.15);
   edge.bezierCurveTo(sign*.40,-.16,sign*.94,-.06,sign*.98,.18);
   const bands=i<5?3:2;
   for(let j=0;j<bands;j++){
    const t=.24+j*(.51/bands)+(sign>0?.025:0);
    const width=1.06-.50*t;
    edge.quadraticCurveTo(sign*(width+.04),t+.04,sign*width,t+.065);
    edge.quadraticCurveTo(sign*width*.76,t+.048,sign*width*(.43+.045*j),t-.033);
    edge.quadraticCurveTo(sign*width*.72,t+.115,sign*(width-.055),t+.105);
   }
   edge.bezierCurveTo(sign*.64,.80,sign*.24,.94,0,1);
   return edge.getPoints(7);
  }
  const outline=[...margin(-1),...margin(1).reverse().slice(1,-1)];
  const shape=new T.Shape(outline);
  for(const sign of [-1,1])for(const t of (i<5?[.23,.44]:[.27])){
   const window=new T.Path();
   window.absellipse(sign*.275,t+(sign>0?.025:0),.079,.033,0,Math.PI*2,false,sign*.32);
   shape.holes.push(window);
  }
  const geometry=new T.ShapeGeometry(shape,8);
  const positions=geometry.getAttribute('position');
  // Cupped wings, arched midrib and the recurved tip give each leaf depth in profile.
  function bladePoint(u,t){
   const relief=.038*Math.sin(Math.PI*t)-.032*u*u-.020*t*t+.009*u*Math.sin(7*t+i);
   return base.clone().addScaledVector(axis,length*(t-.15))
    .addScaledVector(side,halfWidth*u).addScaledVector(face,relief);
  }
  for(let j=0;j<positions.count;j++){
   const p=bladePoint(positions.getX(j),positions.getY(j));
   positions.setXYZ(j,p.x,p.y,p.z);
  }
  geometry.computeVertexNormals();
  const surface=new T.MeshStandardMaterial({color,roughness:.51,side:T.DoubleSide});
  mesh(geometry,surface,[0,0,0],bedroomPlant).name='Monstera leaf '+String(i+1).padStart(2,'0');
  const midrib=[.15,.30,.52,.74,.92].map(t=>bladePoint(0,t).addScaledVector(face,.002).toArray());
  tube(midrib,.0026,'#82915C',bedroomPlant);
 }
 leaves.forEach(([junction,tip,halfWidth,color],i)=>addBlade(junction,tip,halfWidth,color,i));
 // Rectangular long-pile carpet in the unobstructed wardrobe/bed aisle.
 const plushRug=furniture('bedroom-plush-rug',[-4.13,3.26,-1.98]);plushRug.scale.x=.82;box(1.40,.028,2.20,.035,linen,[0,.014,0],plushRug);
 const coatRack=furniture('bedroom-coat-rack',[.77,3.20,.32]);
 cylinder(.024,.035,1.64,'wood',[0,.90,0],coatRack);
 for(let i=0;i<3;i++){const a=i*Math.PI*2/3;
  tube([[0,.17,0],[Math.cos(a)*.15,.11,Math.sin(a)*.15],[Math.cos(a)*.23,.04,Math.sin(a)*.23]],.022,'wood',coatRack);
  const hook=tube([[0,1.43,0],[Math.cos(a)*.13,1.61,Math.sin(a)*.13],[Math.cos(a)*.28,1.69,Math.sin(a)*.28]],.018,'wood',coatRack);hook.name='rack-hook-'+i;
 }
 const coat=new T.Group();coat.name='brown-coat';coat.position.set(-.12,0,-.16);coatRack.add(coat);
 box(.43,.84,.13,.055,finish('cloth','#76523B'),[0,1.00,0],coat);for(const side of [-1,1]){const sleeve=box(.14,.61,.14,.04,finish('cloth','#76523B'),[side*.25,1.13,0],coat);sleeve.rotation.z=side*.18}
 const bag=new T.Group();bag.name='ivory-shoulder-bag';bag.position.set(.22,1.38,.04);coatRack.add(bag);box(.23,.15,.085,.04,'cream',[0,0,0],bag);tube([[-.08,.05,0],[-.08,.20,0],[0,.26,0],[.08,.20,0],[.08,.05,0]],.008,'cream',bag);
 // Medium A basket occupies the cleared window corner. Its right-hand C frame
 // holds a half-round rattan shell whose opening faces the sofa to the left.
 const basketStand=furniture('hanging-basket-stand',[5.62,0,1.56]);
 const standVisual=new T.Group();standVisual.name='hanging-basket-stand-structure';basketStand.add(standVisual);
 cylinder(.39,.43,.11,finish('metal','#A5B89A'),[0,.12,0],standVisual);
 tube([[0,.17,0],[.03,.6,0],[.06,1.2,0],[.01,1.8,0],[-.18,2.27,-.01],[-.45,2.49,-.02],[-.70,2.52,-.04],[-.86,2.45,-.05]],.05,finish('metal','#9DAD91'),standVisual);
 tube([[-.86,2.45,-.05],[-.86,2.25,-.05]],.018,hardware,standVisual);
 const basket=furniture('hanging-basket',[4.64,0,1.56]);basket.rotation.y=-Math.PI*.32;basket.userData.inspect='basket';
 const shellVisual=new T.Group();shellVisual.name='hanging-basket-shell';basket.add(shellVisual);
 const shellPoint=(theta,phi)=>{const t=Math.max(0,Math.min(1,(theta-2.64)/(Math.PI-2.64))),s=Math.sin(theta)+.14*t*t*(3-2*t);return [.84*s*Math.cos(phi),1.43+.84*Math.cos(theta),-.17+.70*s*Math.sin(phi)]};
 const shellKeep=([x,y,z])=>z<=-.17||(x/.76)**2+((y-1.43)/.72)**2>=1.015;
 const shellWeave=(pts,r,col)=>{let run=[];for(const point of [...pts,null]){if(point&&shellKeep(point))run.push(point);else{if(run.length>1)tube(run,r,col,shellVisual);run=[]}}};
 for(let j=0;j<24;j++){const phi=2*Math.PI*j/24,pts=[];for(let k=0;k<=48;k++)pts.push(shellPoint(.09+(Math.PI-.09)*k/48,phi));shellWeave(pts,.011,j%4?'wood':'cream')}
 for(let j=1;j<21;j++){const theta=.09+(Math.PI-.09)*j/21,pts=[];for(let k=0;k<=64;k++)pts.push(shellPoint(theta,2*Math.PI*k/64));shellWeave(pts,.009,j%5?'wood':'cream')}
 const opening=Array.from({length:65},(_,k)=>{const a=2*Math.PI*k/64,x=.76*Math.cos(a),y=1.43+.72*Math.sin(a),q=Math.max(0,1-(x/.84)**2-((y-1.43)/.84)**2);return [x,y,-.17+.70*Math.sqrt(q)+.012]});
 tube(opening,.035,'cream',shellVisual);
 const seatVisual=new T.Group();seatVisual.name='hanging-basket-seat';basket.add(seatVisual);
 ball([.55,.15,.31],finish('cloth','#B6C7A5'),[0,.96,-.12],seatVisual);
 const leftPillow=new T.Group();leftPillow.name='hanging-basket-pillow-left';leftPillow.userData={action:'basket_pillow',pillowSide:'left'};basket.add(leftPillow);
 const leftPillowBody=ball([.29,.25,.16],linen,[-.27,1.27,-.25],leftPillow);leftPillowBody.rotation.z=.14;
 const rightPillow=group('basket_pillow',[.22,1.25,-.30]);rightPillow.name='hanging-basket-pillow-right';basket.add(rightPillow);
 const rightPillowBody=ball([.26,.225,.155],linen,[0,0,0],rightPillow);rightPillowBody.rotation.z=-.18;moving.basketPillow=rightPillow;
 const plant=group('plant',[-5.50,.09,3.45]);const plantStructure=new T.Group();plantStructure.name='floor-plant-structure';plant.add(plantStructure);cylinder(.24,.19,.43,'cream',[0,.25,0],plantStructure);cylinder(.215,.215,.02,'#B0A58A',[0,.48,0],plantStructure);
 for(let i=0;i<7;i++){const a=i*2.4;const leaf=ball([.13,.36,.085],i%2?'mint':'leaf',[Math.cos(a)*.20,.73+i*.045,Math.sin(a)*.18],plantStructure);leaf.rotation.z=(i%2?1:-1)*.45}
 // Exactly two matching gardenia heads: collectible bloom and smaller living bloom.
 const gardenia=new T.Group();gardenia.name='gardenia-toy';
 gardenia.userData={toy:'gardenia',squishyId:'SQ023'};gardenia.position.set(-.12,1.15,.22);gardenia.rotation.x=.69;gardenia.scale.setScalar(.26);gardenia.visible=false;plant.add(gardenia);toys.set('gardenia',gardenia);
 for(const [count,r,y,size] of [[6,.68,.25,.60],[5,.43,.48,.48],[4,.20,.65,.29]])for(let i=0;i<count;i++){
  const a=i*Math.PI*2/count+y;const petal=ball([size,.12,size*.64],'white',[Math.cos(a)*r,y,Math.sin(a)*r],gardenia);petal.rotation.y=-a;
 }
 ball([.18,.10,.18],'butter',[0,.76,0],gardenia);
 const livingGardenia=gardenia.clone(true);livingGardenia.name='gardenia-living';livingGardenia.userData={};livingGardenia.position.set(.33,1.00,.39);livingGardenia.scale.setScalar(.14);plant.add(livingGardenia);
 const livingStem=tube([[0,.53,0],[.13,.79,.18],[.33,1.02,.39]],.008,'leaf',plant);livingStem.name='gardenia-living-stem';
 const toyStem=tube([[0,.53,0],[-.07,.89,.10],[-.12,1.16,.22]],.010,'leaf',plant);toyStem.name='gardenia-toy-stem';
 const can=group('watering_can',[-4.68,.31,3.62]);can.name='watering_can';cylinder(.14,.18,.29,'mint',[0,0,0],can);const spout=cylinder(.035,.055,.35,'mint',[.22,.1,0],can);spout.rotation.z=-.9;mesh(new T.TorusGeometry(.14,.024,8,24),'mint',[-.18,.035,0],can);
 // Grounded behind and to the left of the stair post. The bristle fan is
 // tangent to its round base, and the handle leans 17 degrees toward the post.
 const broom=group('broom',[2.93,.079,-2.115]);broom.name='broom';
 broom.rotation.set(17*Math.PI/180,Math.atan2(.32,.415),0,'YXZ');
 cylinder(.0132,.0132,1.08,'wood',[0,.855,0],broom);
 // A single low-poly fan remains usable while the detailed broom is loading.
 const stems=[],strawTriangles=[];
 for(let i=-16;i<=16;i++)for(const row of [-1,0,1]){
  const k=i/16,start=stems.length/3;
  for(const [x,y,z,r] of [[k*.158,0,.025*row+.007*Math.sin(i*3+row),.0075],[k*.047,.326,.012*row,.006]]){
   for(let j=0;j<5;j++){const a=j*Math.PI*2/5;stems.push(x+r*Math.cos(a),y,z+r*Math.sin(a))}
  }
  for(let j=0;j<5;j++){const a=start+j,b=start+(j+1)%5;strawTriangles.push(a,a+5,b,a+5,b+5,b)}
  for(let j=1;j<4;j++)strawTriangles.push(start,start+j,start+j+1);
 }
 const straw=new T.BufferGeometry();straw.setAttribute('position',new T.Float32BufferAttribute(stems,3));straw.setIndex(strawTriangles);straw.computeVertexNormals();
 mesh(straw,'#D8BD85',[0,0,0],broom);
 for(const y of [.262,.282,.309,.328]){
  const wrap=cylinder(.054,.057,.012,'#8F7952',[0,y,0],broom);wrap.scale.z=.45;
 }
 // The pile is 6 cm high; +Z points from the wardrobe rug toward the foot of the bed.
 const dust=group('dust',[plushRug.position.x,plushRug.position.y+.060,plushRug.position.z+.55]);dust.name='dust';
 const dustVisual=new T.Group();dustVisual.name='dust-stain';dust.add(dustVisual);for(const[x,z,s]of [[0,0,.1],[.18,.05,.065],[-.14,.08,.055]])ball([s,.016,s],'#C9C1A9',[x,0,z],dustVisual);moving.dust=dustVisual;
 const cleaningTarget=mesh(new T.CylinderGeometry(.52,.52,.012,40),new T.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false}),[0,0,0],dust);cleaningTarget.name='cleaning-target';cleaningTarget.castShadow=false;
 // Once clean, show a subtle ring only while sweeping again so the area remains easy to find.
 const sweepRing=mesh(new T.RingGeometry(.30,.315,48),new T.MeshBasicMaterial({color:'#fff4cd',transparent:true,opacity:.78,depthWrite:false,side:T.DoubleSide}),[0,.012,0],dust);
 sweepRing.rotation.x=-Math.PI/2;sweepRing.castShadow=false;sweepRing.visible=false;

 // Floor-to-ceiling glazing: tall, slender frames leave most of the wall clear.
 const window=furniture('floor-to-ceiling-window',[6.00,3.20,0]);window.rotation.y=-Math.PI/2;window.userData.action='curtain';window.userData.clearWidth=8.05;window.userData.clearHeight=6.15;
 const windowFrame=new T.Group();windowFrame.name='window-frame-structure';window.add(windowFrame);
 for(const x of [-4.00,-1.34,1.34,4.00])box(.065,6.18,.10,.02,'#E3E8D0',[x,0,.10],windowFrame);
 box(8.05,.065,.10,.02,'#E3E8D0',[0,.05,.10],windowFrame);for(const y of [-3.05,3.05])box(8.20,.12,.16,.035,'cream',[0,y,.08],windowFrame);
 // Two full-height pleated panels bunch at the sides and meet in the middle.
 const curtain=group('curtain',[0,0,.23]);window.add(curtain);
 for(const side of [-1,1]){
  const panel=new T.Group();panel.name=side<0?'left-curtain-panel':'right-curtain-panel';panel.position.x=side*3.83;panel.scale.x=.12;curtain.add(panel);
  const cloth=new T.PlaneGeometry(4.18,6.20,64,16),positions=cloth.attributes.position;
  for(let i=0;i<positions.count;i++){const x=positions.getX(i),y=positions.getY(i),fold=Math.sin((x+2.09)/4.18*Math.PI*14),drape=1-.035*Math.abs(y);positions.setXYZ(i,x+.012*Math.sin(y*1.2+x*1.8),y,.075*fold*drape+.025*Math.cos(y*.75))}
  cloth.computeVertexNormals();cloth.computeBoundingSphere();
  const material=finish('cloth',side<0?'#FFF9E9':'#F5F5DE').clone();material.side=T.DoubleSide;material.emissive.set('#F9EFD3');material.emissiveIntensity=.24;
  const fabric=mesh(cloth,material,[0,0,0],panel);fabric.name='pleated-curtain-fabric';fabric.userData.curtainFabric=true;fabric.receiveShadow=false;
  box(4.18,.11,.055,.015,finish('cloth','#E6E6C9'),[0,3.035,.015],panel);
  box(4.18,.07,.06,.012,finish('cloth','#E6E6C9'),[0,-3.045,.02],panel);
  moving['curtain'+side]=panel;
 }
 box(8.55,.065,.10,.024,'cream',[0,3.19,.25],windowFrame);
 const skyMaterial=new T.ShaderMaterial({uniforms:{top:{value:new T.Color('#8FC6E6')},bottom:{value:new T.Color('#E0F0F4')}},vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'uniform vec3 top;uniform vec3 bottom;varying vec2 vUv;void main(){gl_FragColor=vec4(mix(bottom,top,smoothstep(0.,1.,vUv.y)),1.);\n#include <colorspace_fragment>\n}'});
 const sky=mesh(new T.PlaneGeometry(8.05,6.15),skyMaterial,[0,0,-.06],window);sky.name='window-sky';sky.castShadow=false;
 function outside(o,name){o.name='weather-'+name;o.castShadow=false;o.receiveShadow=false;o.userData.decorativeOverlay=true;return o}
 const sun=outside(ball([.32,.32,.018],new T.MeshBasicMaterial({color:'#FFF1C2',transparent:true,toneMapped:false}),[1.9,1.8,.01],window),'sun');
 const clouds=[];for(const[x,y,r]of [[-2.5,1.2,.52],[-2.0,1.35,.62],[-1.5,1.2,.5],[.7,.9,.42]])clouds.push(outside(ball([r,r*.45,.013],new T.MeshBasicMaterial({color:'#FFFFFF',transparent:true,opacity:.7,depthWrite:false,toneMapped:false}),[x,y,.02],window),'cloud'));
 const moonShape=new T.Shape();moonShape.absarc(0,0,.18,.6,Math.PI*2-.6,false);moonShape.absarc(.08,0,.13,-1.25,1.25,true);moonShape.closePath();
 const moon=outside(mesh(new T.ShapeGeometry(moonShape),new T.MeshBasicMaterial({color:'#FFF3D2',transparent:true,opacity:0,depthWrite:false,toneMapped:false}),[1.9,1.8,.03],window),'moon');
 const starPositions=[];for(let i=0;i<24;i++)starPositions.push(-3.5+((i*37)%97)/97*7,-2.4+((i*23)%89)/89*4.8,.025);
 const starsGeometry=new T.BufferGeometry();starsGeometry.setAttribute('position',new T.Float32BufferAttribute(starPositions,3));const stars=outside(new T.Points(starsGeometry,new T.PointsMaterial({color:'#FFF9E9',size:.04,transparent:true,opacity:0,depthWrite:false,toneMapped:false})), 'stars');window.add(stars);
 const rainGeometry=new T.BufferGeometry(),rainPositions=new Float32Array(120*6);rainGeometry.setAttribute('position',new T.BufferAttribute(rainPositions,3));const rain=outside(new T.LineSegments(rainGeometry,new T.LineBasicMaterial({color:'#F1F7FF',transparent:true,opacity:0,depthWrite:false,toneMapped:false})),'rain');window.add(rain);
 const snow=outside(new T.InstancedMesh(new T.SphereGeometry(.027,6,4),new T.MeshBasicMaterial({color:'#FFFFFF',transparent:true,opacity:0,depthWrite:false,toneMapped:false}),120),'snow');snow.instanceMatrix.setUsage(T.DynamicDrawUsage);snow.frustumCulled=false;window.add(snow);const snowTransform=new T.Object3D();
 let lightOverrides={lamp:null,floor_lamp:null};
 function updateAtmosphere(a,time,reduced=false){
  skyMaterial.uniforms.top.value.fromArray(a.skyTop);skyMaterial.uniforms.bottom.value.fromArray(a.skyBottom);
  sun.material.opacity=(1-a.night)*(1-a.rain)*(1-a.snow*.9);sun.position.y=2.2-(a.position[0]-8)*1.25;moon.material.opacity=a.night;stars.material.opacity=a.night*.85;
  for(const c of clouds){c.material.opacity=a.cloud*.8;c.material.color.setRGB(1-a.night*.5,1-a.night*.46,1-a.night*.34)}
  rain.visible=a.rain>.001;rain.material.opacity=a.rain*.58;snow.visible=a.snow>.001;snow.material.opacity=a.snow*.92;
  const t=reduced?0:time;
  for(let i=0;i<120;i++){
   const seed=((i*71)%101)/101,phase=((i*43)%97)/97,x=-3.8+seed*7.6,y=2.9-((phase+t*.65)%1)*5.8,k=i*6;
   rainPositions.set([x,y,.045,Math.min(3.87,x+.06),Math.min(2.98,y+.27),.045],k);
   snowTransform.position.set(-3.75+seed*7.5+Math.sin(t*.8+i)*.09,2.9-((phase+t*(.045+seed*.025))%1)*5.8,.045);snowTransform.scale.setScalar(.65+seed*.8);snowTransform.updateMatrix();snow.setMatrixAt(i,snowTransform.matrix);
  }
  rainGeometry.attributes.position.needsUpdate=true;snow.instanceMatrix.needsUpdate=true;
  const level=lightOverrides.lamp===null?a.lamp/4.8:Number(lightOverrides.lamp);
  line.intensity=26*level;wallReflection.intensity=13.5*level;
  bedBeam.intensity=7.2*level;linenSpill.intensity=.24*level;
  for(const material of linenSurfaces){material.emissive.set('#FFE8C8');material.emissiveIntensity=.38*level}
  for(const material of [...lenses,...blenderLampShades.lamp]){material.emissive.set('#FFDEAE');material.emissiveIntensity=1.8*level}
  livingGlow.intensity=lightOverrides.floor_lamp===null?a.lamp*(4.6/4.8):lightOverrides.floor_lamp?4.6:0;livingShade.material.emissive.set('#FFE0A4');livingShade.material.emissiveIntensity=livingGlow.intensity*.08;
  for(const material of blenderLampShades.floor_lamp){material.emissive.set('#FFE0A4');material.emissiveIntensity=livingGlow.intensity*.09}
 }
 for(const[id,pos,scale,parent]of [
 ['ghost',[0,1.46,-.04],.22,wardrobe],
 ['pumpkin',[-.95,1.01,-.20],.15,sofa],
 ['bunny',[0,.12,-.06],.16,drawer],
 ['burger',[-1.85,.24,2.73],.16,root],
 ['koi',[.10,1.18,-.01],.13,basket]]){
  const design=TOYS[id],holder=new T.Group();
  holder.position.set(...pos);holder.scale.setScalar(scale);holder.visible=false;
  Object.assign(holder.userData,{toy:id,squishyId:design.squishyId});
  parent.add(holder);toys.set(id,holder);
  if(design.material==='jelly'){
   const source=buildToyMesh(design.shape,{color:design.color,faceDetails:design.faceDetails});
   const geometry=new T.BufferGeometry(),rgb=new Float32Array(source.positions.length),color=new T.Color();
   for(let i=0;i<source.colors.length/4;i++){
    color.setRGB(source.colors[i*4],source.colors[i*4+1],source.colors[i*4+2],T.SRGBColorSpace).toArray(rgb,i*3);
   }
   geometry.setAttribute('position',new T.BufferAttribute(source.positions,3));
   geometry.setAttribute('normal',new T.BufferAttribute(source.normals,3));
   geometry.setAttribute('color',new T.BufferAttribute(rgb,3));
   geometry.setIndex(new T.BufferAttribute(source.indices,1));
   const mesh=new T.Mesh(geometry,new T.MeshPhysicalMaterial({vertexColors:true,roughness:.43,clearcoat:.22,clearcoatRoughness:.36}));
   mesh.name=`jelly-${design.shape}`;mesh.castShadow=true;holder.add(mesh);
  }
 }
 const inkMaterial=new T.ShaderMaterial({side:T.BackSide,transparent:true,depthWrite:false,uniforms:{viewport:{value:new T.Vector2(900,610)},ink:{value:new T.Color('#747E5E')},width:{value:.78}},
  vertexShader:'uniform vec2 viewport;uniform float width;void main(){vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.);vec3 n=normalize(normalMatrix*normal);vec2 q=(projectionMatrix*vec4(n,0.)).xy;float d=max(length(q),.0001);p.xy+=q/d*width*2./viewport*p.w;gl_Position=p;}',
  fragmentShader:'uniform vec3 ink;void main(){gl_FragColor=vec4(ink,.64);\n#include <colorspace_fragment>\n}'});
 inkMaterial.userData.roomInk=true;
 const inkTargets=[];root.traverse(o=>{if(!o.isMesh||!o.material.isMeshToonMaterial||o.userData.decorativeOverlay)return;o.geometry.computeBoundingBox();const d=o.geometry.boundingBox.getSize(new T.Vector3()).multiply(o.scale);if(Math.max(d.x,d.y,d.z)>.55&&[d.x,d.y,d.z].filter(v=>v>.17).length>=2)inkTargets.push(o)});
 for(const o of inkTargets){const line=new T.Mesh(o.geometry,inkMaterial);line.name='room-ink';line.userData.decorativeOverlay=true;o.add(line)}
 function setViewport(width,height){inkMaterial.uniforms.viewport.value.set(width,height)}
 function update(s,dt){const ease=1-Math.exp(-Math.min(dt,1)*9),lerp=(o,key,value)=>o[key]+=(value-o[key])*ease;
  livingGardenia.visible=!!s.gardeniaBloomed;livingStem.visible=livingGardenia.visible;toyStem.visible=!!s.gardeniaBloomed&&!s.toys.gardenia.found;
  lerp(moving.cushion.position,'x',s.objects.cushion?.30:-.95);lerp(moving.cushion.rotation,'z',s.objects.cushion?-.20:.16);
  lerp(leftPillow.position,'x',s.basketLeftMoved?-.11:0);lerp(leftPillow.position,'y',s.basketLeftMoved?.18:0);lerp(leftPillow.position,'z',s.basketLeftMoved?.10:0);
  lerp(moving.basketPillow.position,'x',s.objects.basket_pillow?.38:.22);lerp(moving.basketPillow.position,'y',s.objects.basket_pillow?1.50:1.25);lerp(moving.basketPillow.position,'z',s.objects.basket_pillow?-.12:-.30);lerp(moving.basketPillow.rotation,'z',s.objects.basket_pillow?-.20:0);
  lerp(moving.box.position,'z',s.objects.box?.72:.26);for(let i=0;i<4;i++){lerp(moving.shelfBooks[i].position,'x',s.objects.book?-.37+i*.08:-.33+i*.21);lerp(moving.shelfBooks[i].scale,'x',s.objects.book?.55:1)}
  for(let i=0;i<clothes.children.length;i++){const g=clothes.children[i];lerp(g.position,'x',s.objects.clothes?g.userData.gatherX:g.userData.homeX);lerp(g.scale,'z',s.objects.clothes?.56:1)}lerp(moving.towelDrawer.position,'z',s.objects.wardrobe_drawer?.93:.34);
  const nextFold=s.objects.rug?1:0;const oldFold=rugFold;rugFold+=(nextFold-rugFold)*ease;if(rugVisualDirty||Math.abs(oldFold-rugFold)>.00001){rugVisualDirty=false;const p=rugGeometry.attributes.position;for(let i=0;i<p.count;i++){const x=rugRest[i*3],z=rugRest[i*3+2],w=Math.max(0,Math.min(1,(x/1.78+z/1.85-.6)/.8));p.setXYZ(i,x-w*.42*rugFold,.90*w*w*rugFold,z-w*.6*rugFold)}p.needsUpdate=true;rugGeometry.computeVertexNormals();rugGeometry.computeBoundingSphere();for(const {mesh,baseline,fromRug} of rugBlender){const a=mesh.geometry.attributes.position,v=new T.Vector3();for(let i=0;i<a.count;i++){const x=baseline[i*3],y=baseline[i*3+1],z=baseline[i*3+2],w=Math.max(0,Math.min(1,(x/1.78+z/1.85-.6)/.8));v.set(x-w*.42*rugFold,y+.90*w*w*rugFold,z-w*.6*rugFold).applyMatrix4(fromRug);a.setXYZ(i,v.x,v.y,v.z)}a.needsUpdate=true;mesh.geometry.computeVertexNormals();mesh.geometry.computeBoundingSphere()}}
  for(const side of [-1,1]){const panel=moving['curtain'+side];lerp(panel.position,'x',side*(s.objects.curtain?2:3.83));lerp(panel.scale,'x',s.objects.curtain?1:.12)}
  lightOverrides=s.lightOverrides;for(let i=0;i<2;i++)lerp(moving.wardrobeDoors[i].rotation,'y',s.objects.wardrobe?(i===0?-Math.PI/2:Math.PI/2):0);lerp(closetGlow,'intensity',s.objects.wardrobe?.9:0);
  moving.dust.visible=s.tasks.sweep!=='done';cleaningTarget.visible=s.heldTool==='broom';sweepRing.visible=cleaningTarget.visible&&!moving.dust.visible;
  for(const[id,o]of toys)o.visible=s.screen==='room'&&canDiscover(s,id)&&!s.toys[id].found;
 }
 const blenderLampShades={lamp:[],floor_lamp:[]};
 function attachLampVisual(kind,asset){
  const list=blenderLampShades[kind];if(!list)return;
  asset.traverse(o=>{
   if(!o.isMesh||!o.material?.emissive)return;
   const name=o.name.toLowerCase(),isLinen=kind==='lamp'&&o.material.name.toLowerCase().includes('bedroom ivory linen');
   if(!isLinen&&!name.includes(kind==='lamp'?'diffuser':'shade'))return;
   o.material=o.material.clone();
   if(isLinen){o.material.emissiveMap=o.material.map;linenSurfaces.push(o.material)}else list.push(o.material);
  })
 }
 function getLightStatus(){return{lamp:line.intensity>.01,floor_lamp:livingGlow.intensity>.01}}
 const inspectionOnly={sofa:'sofa',armchair:'armchair','bedroom-vanity':'vanity','reading-shelf':'shelf','living-ottoman':'ottoman','reading-bench':'readingBench','nook-table':'nookTable','entry-bench':'entryBench','coffee-table':'coffeeTable','dressing-stool':'stool','hanging-basket':'basket','hanging-basket-stand':'basket','bedroom-coat-rack':'coatRack','bedroom-plush-rug':'plushRug'};
 root.traverse(o=>{const key=inspectionOnly[o.name];if(key&&!o.userData.action)o.userData.inspect=key});
 const sharedViews={wardrobe_drawer:'wardrobe',clothes:'wardrobe',basket_pillow:'basket',cushion:'sofa',book:'shelf'};
 function getFocus(id){root.updateMatrixWorld(true);
  const key=sharedViews[id]??id;
  const settings={
   sofa:{node:sofa,offset:[0,1.00,0],yaw:.95,pitch:.43,distance:5.4,title:'沙发软包与木作细节'},
   armchair:{node:armchair,offset:[0,.88,0],yaw:-.90,pitch:.35,distance:3.9,title:'单人椅的软包缝边'},
   vanity:{node:vanity,offset:[0,1.28,0],yaw:.60,pitch:.29,distance:4.0,title:'梳妆台与镜框'},
   'vanity-drawer':{node:vanity,offset:[0,.94,.19],yaw:.42,pitch:.65,distance:3.55,title:'化妆桌小抽屉'},
   shelf:{node:shelf,offset:[0,.93,0],yaw:-.75,pitch:.30,distance:4.1,title:'书柜木作细节'},
   ottoman:{node:ottoman,offset:[0,.38,0],yaw:.75,pitch:.48,distance:3.6,title:'客厅小圆凳'},
   readingBench:{node:bench,offset:[0,.70,0],yaw:-.55,pitch:.36,distance:4.4,title:'阅读长凳'},
   nookTable:{node:nookTable,offset:[0,.88,0],yaw:-.55,pitch:.48,distance:4.2,title:'窗边小桌'},
   entryBench:{node:entryBench,offset:[0,.218,.004],yaw:1.9563,pitch:.3587,distance:.86,title:'二楼换鞋凳'},
   coffeeTable:{node:table,offset:[0,.60,0],yaw:.65,pitch:.49,distance:3.7,title:'客厅茶几'},
   stool:{node:stool,offset:[0,.50,0],yaw:.65,pitch:.45,distance:3.1,title:'梳妆凳'},
   basket:{node:basket,offset:[0,1.2,0],yaw:-.4,pitch:.35,distance:4.5,title:'窗边藤编吊篮'},
   bed:{node:bed,offset:[0,.92,0],yaw:.30,pitch:.72,distance:4.25,title:'床上的被子和枕头'},
   wardrobe:{node:wardrobe,offset:[0,1.25,.15],yaw:1.36,pitch:.36,distance:5.5,title:'靠墙衣柜'},
   box:{node:nookTable,offset:[0,.96,.25],yaw:-.55,pitch:.42,distance:4.2,title:'书房桌的抽屉'},
   rug:{node:rugGroup,offset:[.92,.17,1.05],yaw:.2,pitch:.85,distance:4.6,title:'客厅圆形地毯'},
   coatRack:{node:coatRack,offset:[0,1.05,0],yaw:-.6,pitch:.25,distance:3.5,title:'三枝挂衣架'},
   plushRug:{node:plushRug,offset:[0,.05,0],yaw:.4,pitch:.95,distance:4.2,title:'长方形毛绒地毯'},
   plant:{node:plant,offset:[0,.78,0],yaw:-1.2,pitch:.22,distance:3.7,title:'客厅绿植'},
   watering_can:{node:can,offset:[0,.22,0],yaw:-.7,pitch:.6,distance:3.5,title:'小水壶'},
   broom:{node:broom,offset:[0,.80,0],yaw:-.6,pitch:.38,distance:4.0,title:'扫帚'},
   dust:{node:dust,offset:[0,.02,0],yaw:-.3,pitch:.9,distance:3.6,title:'地毯上的灰尘'},
   curtain:{node:window,offset:[0,1.1,0],yaw:-.95,pitch:.25,distance:6.6,title:'落地窗帘'},
   lamp:{node:lamp,offset:[-1.30,4.87,-3.63],yaw:.03,pitch:.26,distance:5,title:'卧室灯光'},
   floor_lamp:{node:floorLamp,offset:[0,1.05,0],yaw:.8,pitch:.35,distance:4.1,title:'客厅落地灯'}
  },p=settings[key];if(!p)return null;const t=p.node.localToWorld(new T.Vector3(...p.offset));return{key,target:t.toArray(),yaw:p.yaw,pitch:p.pitch,distance:p.distance,title:p.title};
 }
 return{root,actions,toys,update,updateAtmosphere,setViewport,getLightStatus,getFocus,attachLampVisual,attachRugVisual};
}
