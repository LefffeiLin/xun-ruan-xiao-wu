// Reference 01. Bench space is Y up, +Z towards the room. The shoe last is
// measured separately from its final miniature scale, which fits the existing shelf.
export const slipperPose={scale:1.43,separation:.18206,stagger:-.00563,centerZ:.004,angles:[-.26327,-.18611]};
export function entrySlipperParts(){
 const parts=[],pi=Math.PI,shelf=.1875,L=.139,{scale:K,separation,stagger,centerZ,angles}=slipperPose;
 const halfWidth=z=>Math.sqrt(Math.max(0,1-Math.min(1,Math.abs(z/L))**3.7))*(.0515+.009*Math.exp(-(((z-.057)/.075)**2))-.0062*Math.exp(-(((z+.029)/.049)**2))-.0049/(1+Math.exp((z+.060)*80)));
 for(const [index,side] of ['L','R'].entries()){
  const sign=index?1:-1,cx=sign*separation/2,cz=sign*stagger/2,ang=angles[index];
  const pos=(x,y,z)=>[K*(cx+x*Math.cos(ang)+z*Math.sin(ang)),shelf+K*y,centerZ+K*(cz+z*Math.cos(ang)-x*Math.sin(ang))];
  function part(name,material){const o={name:'Slipper '+side+' '+name,material,vertices:[],uv:[],faces:[]};parts.push(o);return o}
  function vert(p,x,y,z,u,v){p.vertices.push(pos(x,y,z));p.uv.push([u,v]);return p.vertices.length-1}
  const center=z=>-sign*(.0021*Math.sin(pi*z/L)+.0013*z/L);
  function outline(theta){
   const s=Math.sin(theta),z=L*Math.cos(theta);
   return [center(z)+Math.sign(s)*halfWidth(z),z];
  }
  const heel=z=>Math.pow(Math.max(0,-z/L),2);
  const spring=z=>.0021*Math.pow(Math.max(0,(z/L-.40)/.60),2);
  function layer(name,material,rings){
   const p=part(name,material),N=96;
   for(const [scale,height] of rings)for(let k=0;k<N;k++){
    const [x,z]=outline(k*2*pi/N);
    vert(p,x*scale,height(z,scale),z*scale,.5+6*x*scale,.5+3.4*z*scale);
   }
   for(let j=1;j<rings.length;j++)for(let k=0;k<N;k++){const a=(j-1)*N+k,b=(j-1)*N+(k+1)%N;p.faces.push([a,b,b+N,a+N])}
   for(const upper of [false,true]){
    const j=upper?rings.length-1:0,mid=vert(p,0,rings[j][1](0,0),0,.5,.5);
    for(let k=0;k<N;k++){const a=j*N+k,b=j*N+(k+1)%N;p.faces.push(upper?[mid,a,b]:[mid,b,a])}
   }
  }
  // Shallow flexible sole, gently raised heel, then the soft rolled outer lip.
  const outsole=(h,heelLift)=>z=>h+heelLift*heel(z)+spring(z);
  layer('outsole','sole',[[.95,outsole(0,0)],[.981,outsole(.0006,0)],[.996,outsole(.0027,.001)],[1,outsole(.0056,.0046)],[.993,outsole(.0084,.0104)],[.982,outsole(.0092,.014)],[.951,outsole(.0089,.013)],[.92,outsole(.0075,.009)],[.70,outsole(.0068,.003)],[.40,outsole(.0065,.001)]]);
  const cush=(h,heelLift)=>z=>h+heelLift*heel(z)+spring(z);
  layer('footbed','linen',[[.963,cush(.0084,.012)],[.966,cush(.0103,.0132)],[.927,cush(.0117,.0128)],[.78,cush(.0128,.0067)],[.56,cush(.0122,.0029)],[.31,cush(.0119,.001)]]);
  // Upholstered rim around the footbed; oval section flattened into the sole.
  const rim=part('footbed welt','binding'),n=96,m=12;
  for(let i=0;i<n;i++){
   const t=2*pi*i/n,[x,z]=outline(t),[xa,za]=outline(t-.003),[xb,zb]=outline(t+.003),dl=Math.hypot(xb-xa,zb-za);
   for(let j=0;j<m;j++){
    const a=2*pi*j/m,d=.0025*Math.cos(a),h=.0096+.014*heel(z)+spring(z);
    vert(rim,.975*x+d*(za-zb)/dl,h+.00225*Math.sin(a),.975*z+d*(xb-xa)/dl,i/n,j/m);
   }
  }
  for(let i=0;i<n;i++)for(let j=0;j<m;j++)rim.faces.push([i*m+j,((i+1)%n)*m+j,((i+1)%n)*m+(j+1)%m,i*m+(j+1)%m]);
  // A foot-shaped last rather than an extruded arch. The back cut sweeps up
  // and forward over the instep. The cloth drapes out to two low side seams.
  function surface(t,v,thick){
   const a=(t-.5)*pi,s=Math.sin(a),c=Math.max(0,Math.cos(a));
   const z=-.0129+.10805*v+(.0362*(1-v)+.001*v)*c**1.35+.0013*sign*s;
   const r=halfWidth(z)-.0013;
   const crown=.0744*(1-v)+.0462*v+.0069*Math.sin(pi*v);
   const easing=.79+.15*v;
   const puffy=.00135*Math.sin(pi*v)**2*Math.exp(-(((Math.abs(s)-.67)/.28)**2));
   return [center(z)+(r+thick+puffy)*s-.0016*sign*c,.009+(crown-.009)*c**easing+thick*c+puffy*c,z];
  }
  const steps=72;
  function arch(name,mat,profile){
   const p=part(name,mat),q=profile.length;
   for(let i=0;i<=steps;i++)for(const [v,d] of profile)vert(p,...surface(i/steps,v,d),i/steps,v);
   for(let i=0;i<steps;i++)for(let j=0;j<q;j++){const a=i*q+j,b=i*q+(j+1)%q;p.faces.push([a,a+q,b+q,b])}
   p.faces.push(Array.from({length:q},(_,j)=>j),Array.from({length:q},(_,j)=>steps*q+q-1-j));
  }
  const outer=Array.from({length:19},(_,i)=>[.994-i*.971/18,.0022+.0012*Math.sin(pi*i/18)**.7]);
  const inner=Array.from({length:15},(_,i)=>[.018+i*.975/14,-.00025]);
  arch('sage upper','sage',[...outer,[.014,.00255],[.005,.0024],[0,.0013],[.003,.0003],[.010,0],...inner,[1,.0012]]);
  arch('ivory toe binding','binding',[[1.012,.00335],[1,.00365],[.982,.00375],[.968,.00335],[.964,.00275],[.973,.00220],[.998,.00195],[.999,.0001],[.978,-.0003],[.979,-.0007],[1.003,-.0008],[1.017,-.0001],[1.021,.0015],[1.019,.0028]]);
 }
 return parts;
}
