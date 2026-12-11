// Editable miniature pieces in shelf space. +Y is up and +Z faces the room.
// Both the Blender asset builder and the immediate WebGL model use these meshes.
import * as T from './vendor/three/three.module.js';
import {RoundedBoxGeometry} from './vendor/three/RoundedBoxGeometry.js';

export const shelfFinishes={
 oak:['#b99164',.47], frameWood:['#d8b68c',.50], paper:['#f4e9d6',.90], print:['#ffffff',.88], backing:['#806244',.78],
 clay:['#c09c7a',.75], biscuit:['#e3c8a4',.78], eye:['#382c20',.26], nose:['#63452f',.49],
 scarf:['#98a383',.81], glass:['#fffdf5',.055], ribbon:['#cbd6b9',.27], bubble:['#eeeadd',.14]
};
const v=(x,y,z)=>new T.Vector3(x,y,z);
const pi=Math.PI;
function roundedOutline(x,y,w,h,r){
 const p=new T.Path();
 p.moveTo(x+r,y);p.lineTo(x+w-r,y);p.absarc(x+w-r,y+r,r,-pi/2,0);
 p.lineTo(x+w,y+h-r);p.absarc(x+w-r,y+h-r,r,0,pi/2);
 p.lineTo(x+r,y+h);p.absarc(x+r,y+h-r,r,pi/2,pi);
 p.lineTo(x,y+r);p.absarc(x+r,y+r,r,pi,1.5*pi);
 return p;
}
function rectangleRing(w,h,inset,depth,bevel){
 const outer=roundedOutline(-w/2,0,w,h,.010);
 const shape=new T.Shape(outer.getPoints(8));
 shape.holes.push(roundedOutline(-w/2+inset,inset,w-2*inset,h-2*inset,.006));
 return new T.ExtrudeGeometry(shape,{depth,bevelEnabled:true,bevelThickness:bevel,bevelSize:bevel,bevelSegments:3,curveSegments:10});
}
export function studyShelfParts(){
 const parts=[];
 function add(name,key,geometry){parts.push({name:'Fine shelf '+name,key,geometry});return geometry}
 function sphere(center,radii,segments=36){
  return new T.SphereGeometry(1,segments,Math.ceil(segments/2)).scale(...radii).translate(...center);
 }
 function line(points,r){return new T.TubeGeometry(new T.CatmullRomCurve3(points),28,r,8,false)}
 const deck=.040;
 // Portrait and easel. A real stepped oak lip stands proud of the mat and print.
 const frameX=-.441,frameZ=.054,frameAngle=-.102;
 function frame(name,key,g){
  g.applyMatrix4(new T.Matrix4().makeShear(0,0,-.064,0,0,0)).rotateX(frameAngle).rotateY(-.087).translate(frameX,deck+.002,frameZ);
  return add(name,key,g);
 }
 const rim=rectangleRing(.284,.424,.016,.020,.002);
 // The mitered rails each carry long grain parallel to their own edge.
 const rimUV=rim.attributes.uv,pos=rim.attributes.position;
 for(let face=0;face<pos.count;face+=3){
  const x=(pos.getX(face)+pos.getX(face+1)+pos.getX(face+2))/3;
  const y=(pos.getY(face)+pos.getY(face+1)+pos.getY(face+2))/3-.212;
  const upright=.142-Math.abs(x)<.212-Math.abs(y);
  for(let j=face;j<face+3;j++){
   const xx=pos.getX(j),yy=pos.getY(j);rimUV.setXY(j,(upright?yy:xx)*8,(upright?xx:yy)*26+pos.getZ(j)*21);
  }
 }
 frame('portrait rim','frameWood',rim);
 frame('portrait back','backing',new RoundedBoxGeometry(.279,.416,.010,3,.003).translate(0,.211,-.004));
 frame('portrait mat','paper',new RoundedBoxGeometry(.253,.395,.005,3,.002).translate(0,.212,.011));
 frame('landscape print','print',new T.PlaneGeometry(.172,.240).translate(0,.215,.0142));
 add('portrait easel','backing',new RoundedBoxGeometry(.071,.250,.012,3,.004).rotateX(.26).translate(frameX,deck+.123,-.033));

 // Glass paperweight. A widening and tapering ribbon winds inside the solid sphere.
 const orbX=-.014,R=.0945,orbZ=.040,orbY=deck+.011+R-.003;
 add('crystal base','oak',new T.CylinderGeometry(.077,.078,.013,64).translate(orbX,deck+.0065,orbZ));
 add('crystal sphere','glass',sphere([orbX,orbY,orbZ],[R,R,R],64));
 const verts=[],uv=[],indices=[];
 for(let i=0;i<=84;i++){
  const u=i/84,a=pi*(2.75*u-.68),y=R*(u*1.72-.86);
  const radius=.74*Math.sqrt(R*R-y*y),width=.00055+.0083*Math.sin(pi*u)**.75;
  for(const edge of [-1,1]){
   const r=radius+edge*width*.40;
   verts.push(orbX-r*Math.cos(a),orbY+y+edge*width*.88,orbZ+r*Math.sin(a));
   uv.push(u,(edge+1)/2);
  }
  if(i){const k=2*i;indices.push(k-2,k,k-1,k,k+1,k-1)}
 }
 const swirl=new T.BufferGeometry();swirl.setAttribute('position',new T.Float32BufferAttribute(verts,3));
 swirl.setAttribute('uv',new T.Float32BufferAttribute(uv,2));swirl.setIndex(indices);swirl.computeVertexNormals();add('glass ribbon','ribbon',swirl);
 for(const [i,[x,y,z,r]] of [[-.032,.032,.02,.0024],[.032,-.034,.015,.003],[-.044,-.030,-.015,.0018],[.016,.062,-.005,.0016]].entries())
  add('glass seed '+i,'bubble',sphere([orbX+x,orbY+y,orbZ+z],[r,r,r],14));

 // Measurements are in pixels of the approved bear silhouette, with its base
 // at y=0. Sculpt in these units and fit once to the existing 1.72 m shelf.
 const k=1.72/1454,bearX=.421,bearZ=.007;
 function bear(name,key,g){return add('bear '+name,key,g.scale(k,k,k).translate(bearX,deck,bearZ))}
 function oval(name,key,p,r,rot=0){
  bear(name,key,sphere([0,0,0],r).rotateZ(rot).translate(...p));
 }
 // Smooth varying sections model the full cheeks and narrowed neck of the clay piece.
 function sections(rows){
  const cx=new T.SplineCurve(rows.map(([h,x])=>new T.Vector2(h,x)));
  const rz=new T.SplineCurve(rows.map(([h,x,z])=>new T.Vector2(h,z)));
  const profile=cx.getPoints((rows.length-1)*6),depth=rz.getPoints(profile.length-1);
  const g=new T.LatheGeometry(profile.map(p=>new T.Vector2(Math.max(.01,p.y),p.x)),56);
  const pos=g.attributes.position;
  for(let i=0;i<pos.count;i++){
   const j=i%profile.length;pos.setZ(i,pos.getZ(i)*Math.max(.01,depth[j].y)/Math.max(.01,profile[j].y));
  }
  g.computeVertexNormals();return g;
 }
 bear('body','clay',sections([[0,39,28],[3,55,42],[18,72,53],[46,82,60],[72,78,55],[105,62,46],[137,44,34],[154,31,26],[157,1,1]]));
 bear('head','clay',sections([[144,1,1],[148,40,29],[157,53,39],[177,63,48],[199,65,53],[219,61,51],[240,50,43],[254,31,29],[260,1,1]]));
 for(const [side,sign] of [['left',-1],['right',1]]){
  // Concave cup rolled into a round ear, with a continuous lip around the dish.
  const ear=new T.LatheGeometry([[.01,-10],[12,-9],[20,-5],[22,0],[21,5],[17.5,9],[14,9.6],[11,7],[7,4],[.01,3]].map(([r,h])=>new T.Vector2(r,h)),48);
  ear.rotateX(pi/2).scale(.98,1,.90).translate(sign*47,246,-7);bear(side+' ear','clay',ear);
  const arm=sections([[50,.5,1],[54,10,12],[67,19,21],[85,22,23],[108,20,23],[129,14,18],[143,8,10],[147,.2,.3]]);
  const joints=new T.SplineCurve([v(58,33),v(65,28),v(65,20),v(54,11),v(40,3)].map(q=>new T.Vector2(q.x,q.y)));
  const verts=arm.attributes.position;
  for(let i=0;i<verts.count;i++){
   const h=verts.getY(i),c=joints.getPoint(T.MathUtils.clamp((h-50)/97,0,1));
   verts.setXYZ(i,verts.getX(i)+sign*c.x,h,verts.getZ(i)+c.y);
  }
  arm.computeVertexNormals();bear(side+' arm','clay',arm);
  oval(side+' foot','clay',[sign*52,34,35],[34,39,36]);
  // The lower clay section is pressed flat where it sits on the timber.
  const foot=parts.at(-1).geometry.attributes.position;
  for(let i=0;i<foot.count;i++)foot.setY(i,Math.max(deck,foot.getY(i)));
  parts.at(-1).geometry.computeVertexNormals();
  oval(side+' sole','biscuit',[sign*52,27,67],[18,21,5]);
  for(const [i,[x,y]] of [[-12,49],[0,55],[13,51]].entries()){
   const dx=x*sign;oval(side+' toe '+i,'biscuit',[sign*52+dx,y,65-(Math.abs(dx)*.15)],[4.8,5.4,2.9]);
  }
  oval(side+' eye','eye',[sign*23,215,46],[4.8,5.3,4.2]);
 }
 oval('muzzle','biscuit',[0,189,50],[27,24,11]);
 const nose=sections([[.2,.5,.5],[2,3,1.6],[6,7,3],[9,8.4,3.7],[12,7,3.4],[13,4.2,2],[13.3,.2,.1]]);
 bear('nose','nose',nose.translate(0,193,59.8));
 bear('mouth','nose',line([v(0,194,61),v(0,188,61.3),v(0,181,60.8),v(-4,179,60),v(-8,180,59)],.92));
 bear('mouth right','nose',line([v(0,181,60.8),v(4,179,60),v(8,180,59)],.92));
 // Low, softly folded scarf collar and two pointed ends at the bear's left cheek.
 const collar=sections([[-1,46,35],[0,50,38],[3,53,40],[8,52,39.6],[13,53,40],[16,51,38],[18,45,33]]);
 bear('scarf collar','scarf',collar.rotateZ(.025).translate(0,135,0));
 oval('scarf knot','scarf',[40,148,24],[9.5,10,8],.25);
 function tail(name,points,width){
  const path=new T.CatmullRomCurve3(points),vs=[],ids=[],tex=[],axis=v(0,0,1);
  const n=24,m=12;
  for(let i=0;i<=n;i++){
   const t=i/n,p=path.getPoint(t),right=path.getTangent(t).cross(axis).normalize();
   const w=.18+width*Math.sin(pi*t)**.75;
   for(let j=0;j<=m;j++){
    const a=2*pi*j/m,pt=p.clone().addScaledVector(right,Math.cos(a)*w);
    pt.z+=Math.sin(a)*(.18+w*.30)+.14*w*Math.cos(2*a);vs.push(...pt.toArray());tex.push(t,j/m);
    if(i&&j){const d=i*(m+1)+j;ids.push(d-m-2,d-1,d,d-m-2,d,d-m-1)}
   }
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vs,3));g.setAttribute('uv',new T.Float32BufferAttribute(tex,2));
  g.setIndex(ids);g.computeVertexNormals();bear(name,'scarf',g);
 }
 tail('right scarf tail',[v(44,149,25),v(58,148,25),v(70,142,23),v(87,133,20)],9.5);
 tail('lower scarf tail',[v(40,144,26),v(36,129,38),v(39,119,43),v(44,104,49)],10);
 return parts;
}

export function makeStudyShelf(wood){
 const group=new T.Group(),materials={oak:wood};
 for(const [key,[color,roughness]] of Object.entries(shelfFinishes)){
  if(key==='oak')continue;
  materials[key]=new T.MeshPhysicalMaterial({color,roughness});
 }
 Object.assign(materials.glass,{transmission:1,thickness:.155,ior:1.50});
 Object.assign(materials.ribbon,{side:T.DoubleSide,clearcoat:.4});
 materials.scarf.side=T.DoubleSide;
 for(const {name,key,geometry} of studyShelfParts()){
  const obj=new T.Mesh(geometry,materials[key]);obj.name=name;obj.castShadow=key!=='glass';obj.receiveShadow=true;group.add(obj);
 }
 return group;
}
