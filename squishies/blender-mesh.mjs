import * as T from '../vendor/three/three.module.js';
import {computeNormals} from './geometry3d.mjs';

const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const rgb=hex=>[0,2,4].map(i=>parseInt(hex.slice(i+1,i+3),16)/255);
const mix=(a,b,t)=>a.map((v,i)=>v*(1-t)+b[i]*t);
export const accessoryOffset={ghost:[-.2,.99,.54],pumpkin:[-.2,.99,.54],cupcake:[-.2,1.12,.16],burger:[-.2,.90,.40],koi:[-.2,.61,.34]};

// Flatten Blender's separate closed parts into the existing spring engine's
// indexed mesh. Matrix conversion is left to GLTFLoader; colors remain sRGB
// for the player's shader, which linearizes tint before lighting.
export function meshFromBlenderScene(scene,{face,color,accessory=null,decor='none'}={}){
 const positions=[],indices=[],colors=[],point=new T.Vector3(),base=rgb(color||'#F1DAB8');
 function append(root,offset=[0,0,0]){
  root.updateMatrixWorld(true);
  root.traverse(o=>{
   if(!o.isMesh||!o.geometry?.attributes.position)return;
   const g=o.geometry,pos=g.attributes.position,paint=g.attributes.color,material=Array.isArray(o.material)?o.material[0]:o.material;
   const recolor=material?.name?.includes('Recolor Body'),tint=material?.color?.clone?.().convertLinearToSRGB()||new T.Color('#FFFFFF'),fallback=[tint.r,tint.g,tint.b],start=positions.length/3;
   for(let i=0;i<pos.count;i++){
    point.fromBufferAttribute(pos,i).applyMatrix4(o.matrixWorld);positions.push(point.x+offset[0],point.y+offset[1],point.z+offset[2]);
    let shade=recolor?base:fallback;
    if(face==='koi'&&recolor&&paint){const spot=clamp((1-paint.getY(i))/.78);shade=mix(base,[.95,.40,.17],spot)}
    else if(paint)shade=shade.map((v,k)=>v*paint.getComponent(i,k));
    colors.push(...shade,clamp(material?.roughness??.35,.12,.95));
   }
   if(g.index){for(let i=0;i<g.index.count;i++)indices.push(start+g.index.getX(i))}
   else for(let i=0;i<pos.count;i++)indices.push(start+i);
  });
 }
 append(scene);
 if(accessory&&decor!=='none')append(accessory,accessoryOffset[face]||[0,1,.5]);
 if(!positions.length||!indices.length)throw new Error('Blender toy has no mesh vertices');
 const p=new Float32Array(positions),idx=new Uint32Array(indices),groups=new Map();
 for(let i=0;i<p.length;i+=3){const key=[p[i],p[i+1],p[i+2]].map(x=>Math.round(x*1e5)).join(',');if(!groups.has(key))groups.set(key,[]);groups.get(key).push(i/3)}
 const normalGroups=[...groups.values()].filter(g=>g.length>1);
 return{positions:p,normals:computeNormals(p,idx,normalGroups),normalGroups,colors:new Float32Array(colors),indices:idx,removedTriangles:0};
}
