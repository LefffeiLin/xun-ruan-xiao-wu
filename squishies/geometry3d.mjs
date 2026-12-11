// Native indexed, closed 3D geometry. No raster cutouts or plane deformation.
const sq=x=>x*x;
const TAU=Math.PI*2,clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export const V={add:(a,b)=>({x:a.x+b.x,y:a.y+b.y,z:a.z+b.z}),sub:(a,b)=>({x:a.x-b.x,y:a.y-b.y,z:a.z-b.z}),mul:(a,s)=>({x:a.x*s,y:a.y*s,z:a.z*s}),dot:(a,b)=>a.x*b.x+a.y*b.y+a.z*b.z,cross:(a,b)=>({x:a.y*b.z-a.z*b.y,y:a.z*b.x-a.x*b.z,z:a.x*b.y-a.y*b.x}),unit(a){const d=Math.hypot(a.x,a.y,a.z)||1;return{x:a.x/d,y:a.y/d,z:a.z/d}}};
const rgb=hex=>{const h=hex.replace('#','');return[0,2,4].map(i=>parseInt(h.slice(i,i+2),16)/255)};
const mix=(a,b,t)=>a.map((v,i)=>v*(1-clamp(t,0,1))+b[i]*clamp(t,0,1));
export function computeNormals(positions,indices,weld=[]){const n=new Float32Array(positions.length);for(let i=0;i<indices.length;i+=3){const a=indices[i]*3,b=indices[i+1]*3,c=indices[i+2]*3,ux=positions[b]-positions[a],uy=positions[b+1]-positions[a+1],uz=positions[b+2]-positions[a+2],vx=positions[c]-positions[a],vy=positions[c+1]-positions[a+1],vz=positions[c+2]-positions[a+2],nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;for(const k of [a,b,c]){n[k]+=nx;n[k+1]+=ny;n[k+2]+=nz}}for(const group of weld){let x=0,y=0,z=0;for(const i of group){x+=n[i];y+=n[i+1];z+=n[i+2]}for(const i of group){n[i]=x;n[i+1]=y;n[i+2]=z}}for(let i=0;i<n.length;i+=3){const d=Math.hypot(n[i],n[i+1],n[i+2])||1;n[i]/=d;n[i+1]/=d;n[i+2]/=d}return n}
export function buildToyMesh(face,{color='#f4eee2',decor='none',damage=[],faceDetails=true}={}){
 const positions=[],colors=[],indices=[],base=rgb(color),cream=rgb('#FFF1DC'),brown=rgb('#534746'),pink=rgb('#F39CB5'),green=rgb('#A8D8BE');
 function surface(fn,tint=base,rough=.3,segments=40,rings=28){const offset=positions.length/3;for(let j=0;j<=rings;j++)for(let i=0;i<=segments;i++){const p=fn(i/segments,j/rings),c=typeof tint==='function'?tint(p,i/segments,j/rings):tint;positions.push(p.x,p.y,p.z);colors.push(...c,rough)}for(let j=0;j<rings;j++)for(let i=0;i<segments;i++){const a=offset+j*(segments+1)+i,b=a+segments+1;indices.push(a,a+1,b,a+1,b+1,b)}}
 function ellipsoid(center,radii,tint=base,rough=.3,angle=0,segments=28,rings=18,warp=null){surface((u,v)=>{const a=u*TAU,b=v*Math.PI;let x=Math.sin(b)*Math.cos(a)*radii[0],y=Math.cos(b)*radii[1],z=Math.sin(b)*Math.sin(a)*radii[2];if(warp){const p=warp({x,y,z},a,b);x=p.x;y=p.y;z=p.z}return{x:center[0]+x*Math.cos(angle)-y*Math.sin(angle),y:center[1]+x*Math.sin(angle)+y*Math.cos(angle),z:center[2]+z}},tint,rough,segments,rings)}
 function curve(profile,v){const f=v*(profile.length-1),i=Math.min(profile.length-2,Math.floor(f)),t=f-i,cat=k=>{const a=i===0?(k===0?profile[1][0]:-profile[1][1]):profile[i-1][k],b=profile[i][k],c=profile[i+1][k],d=i+2>=profile.length?(k===0?profile[i][0]:-profile[i][1]):profile[i+2][k];return .5*((2*b)+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t*t*t)};return{y:cat(0),r:Math.max(0,cat(1))}}
 function lathe(profile,depth,tint=base,rough=.3,waves=0,{skirt=false,ribs=0,warp=null}={}){surface((u,v)=>{const c=curve(profile,v),a=u*TAU,r=c.r*(1+(ribs?.016*Math.cos(a*ribs):0)),hem=skirt?clamp((v-.62)/.26,0,1)*clamp(r/.65,0,1):Math.pow(Math.sin(Math.PI*v),2),p={x:r*Math.cos(a),y:c.y+waves*Math.cos(a*(skirt?5:7))*hem,z:r*Math.sin(a)*depth};return warp?warp(p):p},tint,rough,72,56)}
 function latheFront(profile,depth){return(x,y)=>{let lo=0,hi=1;for(let i=0;i<16;i++){const mid=(lo+hi)/2;if(curve(profile,mid).y>y)lo=mid;else hi=mid}const r=curve(profile,(lo+hi)/2).r;return depth*Math.sqrt(Math.max(.01,r*r-x*x))+.012}}
 function surfaceFront(){const body={positions:positions.slice(),indices:indices.slice()},cache=new Map();return(x,y)=>{const key=`${x.toFixed(6)},${y.toFixed(6)}`;if(!cache.has(key)){const hit=raycastMesh(body,{x,y,z:5},{x:0,y:0,z:-1});cache.set(key,(hit?.point.z||.7)+.012)}return cache.get(key)}}
 function front(cx,cy,rx,ry,rz,offset=.018){return(x,y)=>rz*Math.sqrt(Math.max(.03,1-((x-cx)/rx)**2-((y-cy)/ry)**2))+offset}
 function eyes(x,y,z,size=.078){for(const sx of [-x,x]){const depth=typeof z==='function'?z(sx,y):z;ellipsoid([sx,y,depth],[size,size*1.04,size*.24],brown,.46,0,24,16);ellipsoid([sx-size*.26,y+size*.30,depth+size*.23],[size*.12,size*.14,size*.035],cream,.35,0,12,8)}}
 function smile(cx,y,z,r=.11){surface((u,v)=>{const a=.18+(Math.PI-.36)*v,b=u*TAU,px=cx+Math.cos(a)*r,py=y-Math.sin(a)*r*.44,radius=.015*Math.pow(Math.sin(Math.PI*v),.2),nx=Math.cos(a)*.44,ny=-Math.sin(a),length=Math.hypot(nx,ny);return{x:px+nx/length*Math.cos(b)*radius,y:py+ny/length*Math.cos(b)*radius,z:(typeof z==='function'?z(px,py):z)+Math.sin(b)*radius}},brown,.62,12,28)}
 function littleNose(y,z){ellipsoid([0,y,z],[.031,.022,.012],pink,.65,0,16,12)}
 if(face==='ghost'){
  // Cream mochi ghost: a round cap, short scalloped hem and a tiny pumpkin hug.
  const mantle=[[1.02,0],[.98,.32],[.80,.66],[.44,.88],[.02,.97],[-.39,1.0],[-.68,.95],[-.79,.73],[-.81,.37],[-.80,0]];
  lathe(mantle,.85,p=>mix(cream,base,.05+.22*clamp((.4-p.y)/1.3,0,1)),.48,.065,{skirt:true});
  const f=surfaceFront();eyes(.235,.19,f,.068);
  ellipsoid([0,.015,f(0,.015)],[.035,.045,.013],brown,.5,0,20,16);
  for(const x of [-.39,.39])ellipsoid([x,.015,f(x,.015)+.004],[.095,.039,.014],mix(cream,pink,.63),.6);
  ellipsoid([0,-.43,.76],[.28,.225,.22],rgb('#F7C96A'),.45,0,40,28,(p,a,b)=>{const w=1+.075*Math.cos(a*6)*Math.sin(b);return{x:p.x*w,y:p.y,z:p.z*w}});
  ellipsoid([.015,-.19,.76],[.035,.075,.035],green,.6,-.2);
  for(const x of [-.32,.32])ellipsoid([x,-.37,.79],[.155,.11,.13],mix(cream,base,.08),.5,x<0?-.22:.22);
 }else if(face==='pumpkin'){
  // Plump six-lobed bonbon, a recessed crown and a small two-leaf stem.
  ellipsoid([0,-.10,0],[1.14,.84,.94],(p,u)=>mix(base,cream,.045+.065*(1+Math.cos(u*TAU*6))*.5),.46,0,96,56,(p,a,b)=>{const w=1+.115*Math.cos(a*6)*Math.sin(b);return{x:p.x*w,y:p.y*(1-.12*Math.pow(Math.abs(Math.cos(b)),8)),z:p.z*w}});
  ellipsoid([-.025,.73,-.035],[.07,.20,.075],rgb('#73935A'),.58,-.25);
  ellipsoid([.20,.78,.005],[.25,.055,.12],rgb('#8BB578'),.50,.25);
  ellipsoid([-.15,.78,-.045],[.16,.045,.10],rgb('#9BC48A'),.50,-.30);
  if(faceDetails){
   const f=surfaceFront();eyes(.29,-.055,f,.072);smile(0,-.22,f,.10);
   for(const x of [-.47,.47])ellipsoid([x,-.21,f(x,-.21)+.004],[.09,.043,.012],mix(base,pink,.20),.55);
  }
 }else if(face==='pear'){
  // A rounded crown flows from the short neck into the wider, gently uneven belly.
  const profile=[
   [1.065,0],[1.085,.17],[1.045,.31],[.955,.40],[.815,.44],
   [.65,.48],[.47,.59],[.27,.76],[.03,.91],[-.24,.96],
   [-.49,.87],[-.70,.67],[-.82,.39],[-.85,.15],[-.83,0]
  ];
  const ivory=rgb('#FFF4D7'),honey=rgb('#DFBE79'),freckle=rgb('#B69B60');
  const spots=[[11,25],[22,37],[30,22],[43,39],[56,27],[63,46]];
  lathe(profile,.91,(p,u,v)=>{
   const shaded=clamp((.20-p.y)/1.15,0,1),lit=Math.exp(-sq((p.x+.28)/.80)-sq((p.y-.41)/.92));
   const skin=mix(mix(base,honey,.24*shaded),ivory,.25+.31*lit);
   let mark=0;
   for(const [column,row] of spots){
    const dx=Math.abs(u-column/72),dy=v-row/56;
    const distance=Math.hypot(Math.min(dx,1-dx)/.017,dy/.022);
    mark=Math.max(mark,clamp(1-distance,0,1));
   }
   return mix(skin,freckle,.22*mark);
  },.39,.014,{warp:p=>({
   x:p.x-.072*clamp(p.y+.05,0,1)**2,
   y:p.y+.032*p.x*clamp(.59-p.y,0,1),
   z:p.z
  })});
  ellipsoid([-.048,1.136,-.029],[.044,.114,.041],p=>mix(rgb('#85613F'),rgb('#B88D57'),clamp((p.y-1.05)/.20,0,1)),.55,-.23,28,18);
 }else if(face==='cupcake'){
  // Compact mochi rabbit tucked into frosting instead of a large head on a flat disc.
  lathe([[-.14,0],[-.15,.92],[-.28,.95],[-1.02,.76],[-1.12,.65],[-1.12,0]],.88,(p,u)=>mix(cream,base,.07+.025*Math.cos(u*TAU*24)),.82,0,{ribs:24});
  lathe([[.47,0],[.42,.40],[.27,.79],[-.02,1.0],[-.18,.96],[-.20,0]],.88,mix(base,cream,.18),.62,.024);
  ellipsoid([0,.58,.035],[.48,.42,.44],cream,.66);
  const earTint=(p,u,v)=>{const t=clamp((Math.sin(u*TAU)-.73)/.2,0,1)*clamp((v-.17)/.15,0,1)*clamp((.84-v)/.18,0,1);return mix(cream,pink,t*.57)};
  ellipsoid([-.235,1.065,.015],[.125,.33,.15],earTint,.68,-.12,36,26);ellipsoid([.235,1.055,.015],[.125,.32,.15],earTint,.68,.18,36,26);
  const f=(x,y)=>front(0,.58,.48,.42,.44,.014)(x,y)+.035;eyes(.155,.59,f,.055);littleNose(.48,f(0,.48)+.008);smile(0,.435,f,.065);
  for(let i=0;i<5;i++){const a=i*1.9,x=Math.cos(a)*.72,z=Math.sin(a)*.59;ellipsoid([x,.23-Math.abs(x)*.1,z],[.042,.016,.065],mix(base,cream,.48),.8,i,10,8)}
 }else if(face==='burger'){
  // Short bakery bun with small cat ears; the fillings carry half the silhouette.
  const bunProfile=[[.79,0],[.75,.40],[.58,.85],[.30,1.14],[.04,1.23],[-.12,1.16],[-.16,.72],[-.16,0]];
  lathe(bunProfile,.85,p=>mix(base,cream,.07+.13*clamp((p.y+.16)/.95,0,1)),.48,0,{warp:p=>{const gate=clamp((p.y-.20)/.48,0,1),ear=.19*(Math.exp(-sq((p.x-.67)/.16)-sq((p.z+.02)/.32))+Math.exp(-sq((p.x+.67)/.16)-sq((p.z+.02)/.32)))*gate;return{x:p.x,y:p.y+ear,z:p.z}}});
  lathe([[-.17,0],[-.18,.80],[-.20,1.15],[-.28,1.12],[-.30,.65],[-.30,0]],.84,cream,.53,.03);
  ellipsoid([0,-.32,0],[1.13,.065,.96],rgb('#EBA2A2'),.50);
  lathe([[-.36,0],[-.38,1.20],[-.45,1.23],[-.49,.75],[-.49,0]],.82,green,.49,.045);
  ellipsoid([0,-.52,0],[1.08,.035,.87],rgb('#F7D78B'),.54,-.035,48,18,(p,a,b)=>({x:Math.sign(p.x)*Math.pow(Math.abs(p.x)/1.08,.65)*1.08,y:p.y,z:Math.sign(p.z)*Math.pow(Math.abs(p.z)/.87,.65)*.87}));
  ellipsoid([0,-.65,0],[1.10,.105,.94],rgb('#A77B67'),.62);
  ellipsoid([0,-.88,0],[1.18,.19,1.0],mix(base,cream,.12),.50);
  const f=latheFront(bunProfile,.85);eyes(.27,.27,f,.074);littleNose(.14,f(0,.14)+.007);smile(-.049,.10,f,.049);smile(.049,.10,f,.049);
  for(const x of [-.46,.46])ellipsoid([x,-.075,.99],[.135,.085,.11],cream,.55);
  for(const [x,y,a] of [[-.54,.50,-.3],[-.24,.62,.2],[.10,.65,-.1],[.43,.55,.3],[.65,.39,-.3]])ellipsoid([x,y,f(x,y)+.005],[.018,.040,.011],cream,.58,a,12,10);
 }else if(face==='koi'){
  const body=[1.30,.76,.76],cx=-.17;
  ellipsoid([cx,0,0],body,(p)=>{const a=Math.exp(-sq((p.x+.65)/.52)-sq((p.y-.16)/.45)),b=.95*Math.exp(-sq((p.x-.58)/.48)-sq((p.y+.12)/.61)),t=clamp((a+b-.22)/.55,0,1);return mix(mix(cream,base,.04),base,t*t*(3-2*t))},.60,0,72,48);
  // A continuous, padded fan with a shallow V notch, replacing the two bean-like lobes.
  surface((u,v)=>{const a=u*TAU,b=v*Math.PI,localX=.39*Math.sin(b)*Math.cos(a),y=.48*Math.cos(b),notch=.18*Math.exp(-sq(y/.18))*clamp((localX+.08)/.47,0,1);return{x:1.32+localX+.29*Math.abs(y/.48)-notch,y,z:.105*Math.sin(b)*Math.sin(a)}},mix(base,cream,.12),.66,44,32);
  ellipsoid([-.05,.685,-.03],[.30,.12,.065],mix(base,cream,.15),.72,-.12);ellipsoid([-.05,-.30,.64],[.22,.075,.19],mix(base,cream,.15),.72,-.25);
  const f=front(cx,0,body[0],body[1],body[2],.01);const ex=-.78,ey=.12,ez=f(ex,ey);ellipsoid([ex,ey,ez],[.075,.08,.021],brown,.46,0,24,16);ellipsoid([ex-.018,ey+.022,ez+.020],[.01,.012,.003],cream,.4,0,12,8);ellipsoid([ex,ey,-ez],[.075,.08,.021],brown,.46);smile(-.72,-.10,f,.075);
 }else throw new RangeError(`Unknown playable shape: ${face}`);
 if(decor!=='none'){const y=face==='cupcake'?1.12:face==='burger'?.90:face==='koi'?.61:face==='pear'?.72:.99,z=face==='koi'?.34:face==='cupcake'?.16:face==='burger'?.40:face==='pear'?.36:.54;
  if(decor==='bow'){ellipsoid([-.44,y,z],[.29,.18,.13],pink,.38,-.35);ellipsoid([.05,y,z],[.29,.18,.13],pink,.38,.35);ellipsoid([-.2,y,z+.07],[.13,.14,.11],pink,.35)}
  else{const tint=decor==='star'?rgb('#c5b18d'):cream;for(let i=0;i<5;i++){const a=i/5*TAU;ellipsoid([-.25+Math.sin(a)*.18,y+Math.cos(a)*.18,z],[.12,.2,.09],tint,.4,-a)}ellipsoid([-.25,y,z+.06],[.12,.12,.1],rgb('#bdab8b'),.4)}
 }
 let removedTriangles=0;
 if(damage.length){const kept=[];for(let i=0;i<indices.length;i+=3){let cut=false;for(const d of damage){if((d.stage??2)<2)continue;let count=0;for(let k=0;k<3;k++){const n=indices[i+k]*3;if(Math.hypot(positions[n]-d.x,positions[n+1]-d.y,positions[n+2]-d.z)<d.radius)count++}if(count>=2){cut=true;break}}if(cut)removedTriangles++;else kept.push(indices[i],indices[i+1],indices[i+2])}indices.splice(0,indices.length,...kept);
  for(const d of damage){if((d.stage??2)<2)continue;const n=V.unit(d.normal||{x:0,y:0,z:1}),t=V.unit(V.cross(n,Math.abs(n.y)>.9?{x:1,y:0,z:0}:{x:0,y:1,z:0})),b=V.cross(n,t);surface((u,v)=>{const a=u*TAU,r=d.radius*.96*Math.sin(v*Math.PI/2),depth=((d.stage??2)>=3?-.09:-.04)*Math.cos(v*Math.PI/2)+r*r*.25;return{x:d.x+t.x*Math.cos(a)*r+b.x*Math.sin(a)*r-n.x*depth,y:d.y+t.y*Math.cos(a)*r+b.y*Math.sin(a)*r-n.y*depth,z:d.z+t.z*Math.cos(a)*r+b.z*Math.sin(a)*r-n.z*depth}},mix(base,cream,.72),.48,24,8)}
 }
 const p=new Float32Array(positions),idx=new Uint32Array(indices),groups=new Map();for(let i=0;i<p.length;i+=3){const key=[p[i],p[i+1],p[i+2]].map(x=>Math.round(x*1e5)).join(',');if(!groups.has(key))groups.set(key,[]);groups.get(key).push(i)}const normalGroups=[...groups.values()].filter(g=>g.length>1);return{positions:p,normals:computeNormals(p,idx,normalGroups),normalGroups,colors:new Float32Array(colors),indices:idx,removedTriangles};
}
export function volumeOfMesh(m){let volume=0;const p=m.positions;for(let i=0;i<m.indices.length;i+=3){const a=m.indices[i]*3,b=m.indices[i+1]*3,c=m.indices[i+2]*3;volume+=(p[a]*(p[b+1]*p[c+2]-p[b+2]*p[c+1])+p[a+1]*(p[b+2]*p[c]-p[b]*p[c+2])+p[a+2]*(p[b]*p[c+1]-p[b+1]*p[c]))/6}return Math.abs(volume)}
export function raycastMesh(mesh,origin,direction){let best=null;const p=mesh.positions;for(let i=0;i<mesh.indices.length;i+=3){const k=mesh.indices[i]*3,l=mesh.indices[i+1]*3,m=mesh.indices[i+2]*3,a={x:p[k],y:p[k+1],z:p[k+2]},e1={x:p[l]-a.x,y:p[l+1]-a.y,z:p[l+2]-a.z},e2={x:p[m]-a.x,y:p[m+1]-a.y,z:p[m+2]-a.z},h=V.cross(direction,e2),det=V.dot(e1,h);if(Math.abs(det)<1e-8)continue;const inv=1/det,s=V.sub(origin,a),u=inv*V.dot(s,h);if(u<0||u>1)continue;const q=V.cross(s,e1),v=inv*V.dot(direction,q);if(v<0||u+v>1)continue;const distance=inv*V.dot(e2,q);if(distance<=0||best&&distance>=best.distance)continue;best={distance,point:V.add(origin,V.mul(direction,distance)),normal:V.unit(V.cross(e1,e2)),triangle:i/3}}return best}
export function deformTarget3D(p,grab,pull,pressure=0){
 if(!grab)return {...p};
 // A three dimensional grip patch: falloff through the body anchors the back,
 // radial falloff anchors distant features. The patch does not widen with drag.
 const n=V.unit(Math.hypot(grab.x,grab.y,grab.z)<.1?{x:0,y:0,z:1}:grab);
 const delta=V.sub(p,grab),depth=V.dot(delta,n),perp=V.sub(delta,V.mul(n,depth));
 const q=clamp(1+depth/1.85,0,1),front=q*q*(3-2*q);
 const radial=Math.exp(-V.dot(perp,perp)/(2*.86*.86));
 const weight=front*radial,length=Math.hypot(pull.x,pull.y,pull.z);
 // Pushing into the body uses an axial squash, not a local surface dent.
 // The far side anchors a monotone compression, so the face cannot cross the core.
 const inward=Math.max(0,-V.dot(pull,n));
 if(inward>.0001){
  const extent=Math.max(.7,V.dot(grab,n)),span=2*extent;
  const compression=.64*extent*(1-Math.exp(-inward/(.64*extent)));
  const axial=V.dot(p,n),u=clamp((axial+extent)/span,0,1);
  const cross=V.sub(p,V.mul(n,axial));
  const expansion=1/Math.sqrt(1-compression/span)-1;
  const tangent=V.add(pull,V.mul(n,inward));
  const slide=weight/(1+inward*1.8);
  return{
   x:p.x-n.x*compression*u+cross.x*expansion+tangent.x*slide,
   y:p.y-n.y*compression*u+cross.y*expansion+tangent.y*slide,
   z:p.z-n.z*compression*u+cross.z*expansion+tangent.z*slide
  };
 }
 const axis=length>.03?V.unit(pull):n;
 // Keep a round cross section rather than collapsing both sides into a sheet.
 const transverse=V.sub(delta,V.mul(axis,V.dot(delta,axis)));
 const contraction=Math.min(.34,1-1/Math.sqrt(1+length*.42))*weight;
 const local=Math.exp(-V.dot(delta,delta)/.72);
 const bulge=pressure*.13*local;
 return{
  x:p.x+pull.x*weight-transverse.x*contraction+perp.x*bulge-n.x*pressure*.28*local,
  y:p.y+pull.y*weight-transverse.y*contraction+perp.y*bulge-n.y*pressure*.28*local,
  z:p.z+pull.z*weight-transverse.z*contraction+perp.z*bulge-n.z*pressure*.28*local
 };
}
export function stepVertex3D(v,target,dt,held=false){const count=Math.max(1,Math.ceil(dt*120)),h=dt/count,k=held?205:165,damping=held?10:6.8;for(let i=0;i<count;i++)for(const a of ['x','y','z']){const velocity='v'+a;v[velocity]+=((target[a]-v[a])*k-v[velocity]*damping)*h;v[a]+=v[velocity]*h}return v}
