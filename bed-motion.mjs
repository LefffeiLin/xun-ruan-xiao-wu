// Local furniture-only motion; it never changes game progress or collection.
export function pillowDentWeight(x,z,hitX,hitZ,y){
 const radiusX=.40,radiusZ=.31;
 const d=((x-hitX)/radiusX)**2+((z-hitZ)/radiusZ)**2;
 const top=Math.max(0,Math.min(1,(y+.06)/.16));
 return Math.exp(-1.35*d)*top;
}

export function pillowHitFromLocal(point,bounds){
 const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
 return{x:clamp(point.x,bounds.min.x,bounds.max.x),z:clamp(point.z,bounds.min.z,bounds.max.z)};
}

export function pillowBodyScore(bounds){
 const size=axis=>Math.max(0,bounds.max[axis]-bounds.min[axis]);
 return size('x')*size('y')*size('z');
}

export function cornerLiftWeight(x,z,side=1){
 const smooth=n=>{const t=Math.max(0,Math.min(1,n));return t*t*(3-2*t)};
 return smooth((side*x-.20)/.75)*smooth((z-.48)/.85);
}

export function foldedQuiltPoint(x,y,z,fold,side=1){
 const beyond=Math.max(0,side*x+z-1.47);
 if(!beyond||!fold)return [x,y,z];
 // Rotate the triangular corner around its diagonal crease. This keeps the
 // fabric attached at the crease and turns its underside upward at the tip.
 const soften=Math.min(1,beyond/.16),theta=(Math.PI*5/6)*fold*soften;
 const normal=beyond/Math.SQRT2,height=y-.96;
 const turnedNormal=normal*Math.cos(theta)-height*Math.sin(theta);
 const turnedHeight=normal*Math.sin(theta)+height*Math.cos(theta);
 const shift=(turnedNormal-normal)/Math.SQRT2;
 return [x+side*shift,.96+turnedHeight,z+shift];
}

export function createBedMotion(){
 let open=false,fold=0,foldStart=0,foldTime=1,pillowTime=10;
 const ease=t=>{t=Math.max(0,Math.min(1,t));return t*t*t*(t*(t*6-15)+10)};
 return {
  toggleBlanket(){open=!open;foldStart=fold;foldTime=0;return open},
  pressPillow(){pillowTime=0},
  reset(){open=false;foldStart=fold;foldTime=0;pillowTime=10},
  sample(dt){
   dt=Math.max(0,Math.min(.05,dt));
   foldTime=Math.min(.78,foldTime+dt);
   fold=foldStart+(Number(open)-foldStart)*ease(foldTime/.78);
   pillowTime=Math.min(10,pillowTime+dt);
   const dent=pillowTime>2?0:pillowTime<.10?ease(pillowTime/.10):pillowTime<.26?1:Math.exp(-(pillowTime-.26)*4.3)*(.88+.12*Math.cos((pillowTime-.26)*14));
   return {fold,dent:Math.max(0,dent),open};
  },
  get open(){return open}
 };
}
