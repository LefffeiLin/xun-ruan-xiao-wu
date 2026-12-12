// Pure camera state: automatic inspection is interruptible, and orbit is a full 360 degrees.
export const ROOM_HOME=Object.freeze({target:Object.freeze([0,2.15,0]),yaw:-.55,pitch:.50,distance:22.8});
// Four views of the same open loft. Ground-floor regions follow the actual
// mezzanine edge and the window-side circulation route.
export const ROOM_ZONES=Object.freeze({
 upper:Object.freeze({target:[-1.74,3.85,-1.64],yaw:.62,pitch:.68,distance:11.4,title:'二楼卧室全景'}),
 study:Object.freeze({target:[-3.55,1.03,-2.50],yaw:.83,pitch:.13,distance:6.5,title:'楼下书房全景'}),
 living:Object.freeze({target:[-2.75,.95,1.85],yaw:-.55,pitch:.49,distance:9.4,title:'客厅全景'}),
 stair:Object.freeze({target:[3.30,1.55,-.10],yaw:-.32,pitch:.42,distance:10.1,title:'楼梯与落地窗全景'})
});
// A furniture view belongs to one region, even when the player entered it
// directly or can see the floor of a different region through the cutaway.
const ZONE_BY_FOCUS=Object.freeze({
 sofa:'living',armchair:'living',ottoman:'living',coffeeTable:'living',plant:'living',watering_can:'living',rug:'living',floor_lamp:'living',
 shelf:'study',readingBench:'study',nookTable:'study',box:'study',
 basket:'stair',broom:'stair',curtain:'stair',
 bed:'upper',wardrobe:'upper',vanity:'upper','vanity-drawer':'upper',stool:'upper',entryBench:'upper',coatRack:'upper',plushRug:'upper',dust:'upper',lamp:'upper'
});
export function roomFloorZone(point){
 if(point.y>2)return 'upper';
 if(point.x>=1.25)return 'stair';
 return point.z<.65?'study':'living';
}
export function roomDragMode(button,shiftKey){return button===0&&shiftKey?'pan':'orbit'}
export function roomActionStep(id,focusKey,distance,focusDistance){
 if(['watering_can','broom'].includes(id))return 'action';
 // Keep the player's desk view when operating its drawer.
 if(id==='box'&&focusKey==='nookTable')return 'action';
 if(focusKey===id&&['lamp','wardrobe','basket','sofa','shelf'].includes(id))return 'action';
 if(id==='curtain'&&focusKey===null&&distance>=14)return 'action';
 return focusKey===id&&distance<=focusDistance+.7?'action':'focus';
}
const copy=p=>({target:[...p.target],yaw:p.yaw,pitch:p.pitch,distance:p.distance});
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
export function createRoomView(){
 let from=copy(ROOM_HOME),to=copy(ROOM_HOME),started=-Infinity,key=null;
 function sample(now){const u=clamp((now-started)/1.05,0,1);if(u===1)return copy(to);const w=u*u*(3-2*u);return{target:to.target.map((v,i)=>from.target[i]+(v-from.target[i])*w),yaw:from.yaw+(to.yaw-from.yaw)*w,pitch:from.pitch+(to.pitch-from.pitch)*w,distance:from.distance+(to.distance-from.distance)*w}}
 function go(pose,now){if(!pose||pose.target?.length!==3||![...pose.target,pose.yaw,pose.pitch,pose.distance].every(Number.isFinite))throw Error('Invalid inspection pose');from=sample(now);to=copy(pose);const delta=Math.atan2(Math.sin(to.yaw-from.yaw),Math.cos(to.yaw-from.yaw));if(Math.abs(to.yaw-from.yaw)>Math.PI)from.yaw=to.yaw-delta;started=now}
 function manual(now){from=sample(now);to=copy(from);started=-Infinity;return to}
 return{sample,focus(id,pose,now){go(pose,now);key=id},home(now){go(ROOM_HOME,now);key=null},orbit(dx,dy,now){const p=manual(now);p.yaw+=dx;p.pitch=clamp(p.pitch+dy,.12,1.25)},pan(dx,dy,now,worldPerPixel){const p=manual(now),s=worldPerPixel,rightX=Math.cos(p.yaw),rightZ=-Math.sin(p.yaw),upX=-Math.sin(p.yaw)*Math.sin(p.pitch),upY=Math.cos(p.pitch),upZ=-Math.cos(p.yaw)*Math.sin(p.pitch);p.target[0]+=(-dx*rightX+dy*upX)*s;p.target[1]+=dy*upY*s;p.target[2]+=(-dx*rightZ+dy*upZ)*s},zoom(amount,now){const p=manual(now);p.distance=clamp(p.distance+amount,key==='entryBench'?.54:2.6,35)},get focusKey(){return key},
  get parentZone(){return ZONE_BY_FOCUS[key]??null}
 };
}
