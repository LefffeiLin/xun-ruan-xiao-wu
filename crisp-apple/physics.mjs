/** D = 2. All positions and grip forces are in the apple's rest coordinates. */
const levels = [.115,.235,.39,.61];
export const clamp = (v,lo=0,hi=1) => Math.max(lo,Math.min(hi,v));
const distance = (a,b) => Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
const stageLimit = spec => spec.detachable ? 4 : 3;

export function createDamage(plan,saved={}) {
  return new Map(plan.shells.map(spec => {
    const item=saved?.[spec.id];
    const stage=Number.isInteger(item?.stage) ? clamp(item.stage,0,stageLimit(spec)) : 0;
    const energy=Number.isFinite(item?.energy) ? clamp(item.energy,0,8) : 0;
    const impact=Array.isArray(item?.impact)&&item.impact.length===3&&item.impact.every(Number.isFinite)
      && distance(item.impact,spec.center)<.66 ? item.impact : undefined;
    return [spec.id,{spec,energy,stage,impact}];
  }));
}

export function serializeDamage(damage) {
  return Object.fromEntries([...damage].filter(([,s])=>s.energy>0||s.stage>0)
    .map(([id,{energy,stage,impact}])=>[id,{energy,stage,impact}]));
}

function breakShell(state,stage,stress,point) {
  const newCrack=state.stage===0;
  if (newCrack) state.impact=[...point];
  state.stage=stage;
  state.energy=Math.max(state.energy,levels[stage-1]*state.spec.threshold);
  return {id:state.spec.id,stage,stress,newCrack,impact:state.impact};
}

/** A tap drives a fracture immediately, even when pointerup precedes the next frame. */
export function strikeShell(damage,point,hitId) {
  const target=damage.get(hitId);
  const reachable=[...damage.values()].filter(s=>s.stage<stageLimit(s.spec)&&distance(point,s.spec.center)<.39);
  reachable.sort((a,b)=>distance(point,a.spec.center)-distance(point,b.spec.center));
  const primary=target && target.stage<stageLimit(target.spec) ? target : reachable[0];
  if (!primary) return [];
  const stage=primary.stage===0 ? 3 : primary.stage+1;
  const events=[breakShell(primary,stage,.95,point)];
  const neighbors=primary.spec.connections.map(c=>damage.get(c.id)).filter(s=>s?.stage===0)
    .sort((a,b)=>distance(point,a.spec.center)-distance(point,b.spec.center));
  for (const neighbor of neighbors.slice(0,2)) {
    if (distance(point,neighbor.spec.center)<.44) events.push(breakShell(neighbor,1,.62,point));
  }
  return events;
}

export function smoothPressure(now,target,dt) {
  const rate=target>now ? 52 : 8.3;
  return target+(now-target)*Math.exp(-rate*dt);
}

export function updateDamage(damage,grips,dt) {
  if (!grips.length || dt<=0) return [];
  const previous = new Map([...damage].map(([id,s])=>[id,s.stage]));
  const events=[];
  for (const state of damage.values()) {
    const {spec}=state;
    if (state.stage>=stageLimit(spec)) continue;
    let stress=0;
    let strongest=0,point;
    for (const g of grips) {
      if (g.validationOnly && !spec.validationZone) continue;
      const d=distance(g.point,spec.center);
      if (d>.52) continue;
      const shearCenter=g.point.map((v,i)=>v+g.shear[i]*.34);
      const pull=distance(shearCenter,spec.center);
      const coupling=.65*Math.exp(-d*d/.092)+.35*Math.exp(-pull*pull/.092);
      const force=Math.max(0,g.power-.43)*coupling*(.88+Math.min(g.travel,.34)*3.1);
      stress+=force;
      if (force>strongest) {strongest=force;point=g.point;}
    }
    if (!stress) continue;
    const cracked=spec.connections.filter(c=>previous.get(c.id)>=1).length;
    state.energy += dt*stress*(1+.20*cracked+(grips.length-1)*.20);
    if (state.energy>=levels[state.stage]*spec.threshold) {
      events.push(breakShell(state,state.stage+1,clamp(stress),point));
    }
  }
  return events;
}

export function deformPoint(x,y,z,grips,out=[0,0,0]) {
  let dx=0,dy=0,dz=0;
  for (const {point,normal,power,shear} of grips) {
    if (power<=.001) continue;
    const rx=x-point[0],ry=y-point[1],rz=z-point[2], r2=rx*rx+ry*ry+rz*rz;
    if (r2>.86) continue;
    const contact=Math.exp(-r2/.088);
    const shoulder=Math.exp(-r2/.25)-contact;
    const depth=.235*power*contact;
    const bulge=.13*power*shoulder;
    dx+=-normal[0]*depth+shear[0]*.48*contact+x*bulge;
    dy+=-normal[1]*depth+shear[1]*.48*contact+(y-.93)*bulge;
    dz+=-normal[2]*depth+shear[2]*.48*contact+z*bulge;
  }
  out[0]=x+dx;
  out[1]=y+dy;
  out[2]=z+dz;
  return out;
}
