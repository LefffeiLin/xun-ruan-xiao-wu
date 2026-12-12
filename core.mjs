export const BUILD='local-development-2026-10-19';
export const OBJECTS=Object.freeze(['cushion','basket_pillow','box','book','plant','watering_can','broom','dust','curtain','lamp','floor_lamp','wardrobe','clothes','rug','wardrobe_drawer']);
// The keys identify saved hiding spots. The display design can change independently.
export const TOYS=Object.freeze({
 ghost:{name:'雪梨',playName:'一颗大雪梨',squishyId:'SQ022',shape:'pear',material:'jelly',hiddenBy:'clothes',requires:['wardrobe','clothes'],color:'#F2D98E',emoji:'🍐'},
 pumpkin:{name:'南瓜',playName:'一个扁南瓜',squishyId:'SQ002',shape:'pumpkin',material:'jelly',hiddenBy:'cushion',color:'#EF8C36',faceDetails:false,emoji:'🎃'},
 bunny:{name:'脆皮苹果',playName:'一个大苹果',squishyId:'SQ010',shape:'apple',material:'crisp',hiddenBy:'box',model:'crisp-apple/crisp-apple.glb?v=round-apple-20261206',emoji:'🍎'},
 burger:{name:'脆皮汉堡',playName:'一个香喷喷汉堡',squishyId:'SQ004',shape:'burger',material:'crisp',hiddenBy:'rug',model:'crisp-apple/burger/model.glb',emoji:'🍔'},
 koi:{name:'锦鲤果冻',playName:'一条锦鲤',squishyId:'SQ005',shape:'koi',material:'jelly',hiddenBy:'basket_pillow',color:'#F7C96A',emoji:'🐟'},
 gardenia:{name:'栀子花',playName:'一朵栀子花',squishyId:'SQ023',shape:'gardenia',material:'crisp',hiddenBy:'plant',model:'assets/blender/gardenia-bloom.glb',emoji:'🌼'}
});
export const canDiscover=(s,id)=>id==='gardenia'?!!s.gardeniaBloomed:!!TOYS[id]&&(TOYS[id].requires||[TOYS[id].hiddenBy]).every(k=>s.objects[k]);
export const gardeniaRevealed=s=>!!s.gardeniaBloomed&&!s.toys.gardenia?.found;
const known=id=>typeof id==='string'&&Object.hasOwn(TOYS,id);
const TOY_IDS=Object.keys(TOYS);
const ROOM_CLUES={
 bunny:'书房的桌子抽屉好像有东西',
 gardenia:'沙发旁边的植物好像需要浇水',
 ghost:'卧室衣柜里面好像有东西',
 pumpkin:'沙发靠枕后面好像有东西',
 burger:'客厅地毯下面好像有东西',
 koi:'吊篮的靠枕后面好像有东西'
};
export function pickRoomClue(state,random=Math.random){
 const clues=TOY_IDS.filter(id=>!state.toys[id].found).map(id=>ROOM_CLUES[id]);
 if(!clues.length)return null;
 if(clues.includes(state.activeClue))return state.activeClue;
 return clues[Math.floor(random()*clues.length)];
}
export const roomCompleted=s=>TOY_IDS.every(id=>s.toys[id].popped);
export const collectionCelebrationDue=s=>s.screen==='room'&&!s.activeToy&&TOY_IDS.every(id=>s.toys[id].found)&&!s.events.some(e=>e.type==='collection_celebrated');
export const collectionCardOpen=s=>TOY_IDS.every(id=>s.toys[id].found)&&s.events.some(e=>e.type==='collection_celebrated')&&!s.events.some(e=>e.type==='collection_card_closed');
const emptyToy=()=>({found:false,steps:0,popped:false});
export function createState(attemptId){return{schema:6,basketLeftMoved:false,heldTool:null,gardeniaBloomed:false,lightOverrides:{lamp:null,floor_lamp:null},build:BUILD,traffic:'development',attemptId,screen:'welcome',activeToy:null,objects:Object.fromEntries(OBJECTS.map(id=>[id,false])),toys:Object.fromEntries(TOY_IDS.map(id=>[id,emptyToy()])),tasks:{water:'idle',sweep:'idle'},events:[],processed:[]}}
export function act(input,event,now=0){
 if(!event||typeof event.id!=='string'||input.processed.includes(event.id))return input;
 if(event.type==='reset'){const fresh=createState(event.attemptId);fresh.screen='room';fresh.events.push({seq:1,type:'attempt_started',at_ms:0,attempt:fresh.attemptId,build:BUILD,traffic:'development',target:'replay'});return fresh}
 const s=structuredClone(input),target=event.target;
 const log=(type,extra={})=>s.events.push({seq:s.events.length+1,type,at_ms:Math.max(0,Number.isFinite(now)?now:0),attempt:s.attemptId,build:BUILD,traffic:'development',target:target??null,...extra});
 const invalid=()=>log('product_error',{target:'invalid_action'});
 if(event.type==='start'){if(s.screen==='welcome'){s.screen='room';log('attempt_started')}}
 else if(event.type==='object'){
  if(s.screen!=='room'||s.activeToy||!OBJECTS.includes(target)||target==='clothes'&&!s.objects.wardrobe)invalid();
  else{
   if(['lamp','floor_lamp'].includes(target)&&event.lightOn!==undefined&&typeof event.lightOn!=='boolean'){invalid();s.processed.push(event.id);return s}
   if(['watering_can','broom'].includes(target)){
    const taking=s.heldTool!==target;
    if(s.heldTool)s.objects[s.heldTool]=false;
    s.heldTool=taking?target:null;s.objects[target]=taking;
    log(taking?'tool_picked_up':'tool_returned');
   }else if(target==='plant'&&s.heldTool==='watering_can'){
    s.gardeniaBloomed=true;s.tasks.water='done';s.objects.watering_can=false;s.heldTool=null;log('plant_watered');
   }else if(target==='dust'&&s.heldTool==='broom'){
    s.tasks.sweep='done';s.objects.broom=false;s.heldTool=null;log('floor_swept');
   }else if(target==='basket_pillow'&&event.side==='left'&&!s.heldTool){
    s.basketLeftMoved=!s.basketLeftMoved;log('object_interacted',{side:'left'});
   }else if(!s.heldTool){
    s.objects[target]=!s.objects[target];
    if(['lamp','floor_lamp'].includes(target))s.lightOverrides[target]=event.lightOn??(s.lightOverrides[target]!==true);
    log('object_interacted',['lamp','floor_lamp'].includes(target)?{on:s.lightOverrides[target]}:{});
   }
  }
 }
 else if(event.type==='tidy'){
  if(s.screen!=='room'||s.activeToy)invalid();
  else{
   const closed=OBJECTS.filter(id=>!['lamp','floor_lamp'].includes(id)&&(s.objects[id]||(id==='basket_pillow'&&s.basketLeftMoved)));
   s.heldTool=null;s.basketLeftMoved=false;for(const id of closed)s.objects[id]=false;
   log('room_tidied',{target:'room',closed});
  }
 }
 else if(event.type==='toy'){
  if(s.screen!=='room'||!known(target))invalid();
  else{const toy=s.toys[target];if(toy.found||(!s.heldTool&&canDiscover(s,target))){if(!toy.found){toy.found=true;log('toy_found')}s.activeToy=target;log('toy_view_opened')}}
 }
 else if(event.type==='squeeze'){
  if(s.screen==='room'&&known(target)&&s.activeToy===target&&s.toys[target].found){
   const toy=s.toys[target];
   toy.steps++;log('squeeze_completed',{step:toy.steps});
   if(!toy.popped){
    toy.popped=true;log('toy_popped');
    if(roomCompleted(s)&&!s.events.some(e=>e.type==='room_completed'))log('room_completed',{target:'room'});
   }
  }
 }
 else if(event.type==='celebrate_collection'){if(collectionCelebrationDue(s))log('collection_celebrated',{target:'room'})}
 else if(event.type==='dismiss_collection'){if(s.screen==='room'&&!s.activeToy&&collectionCardOpen(s))log('collection_card_closed',{target:'room'})}
 else if(event.type==='back'){s.activeToy=null}
 else if(event.type==='help'){log('help_requested')}
 else if(event.type==='miss'){if(s.screen==='room')log('room_empty_click')}
 else invalid();
 s.processed.push(event.id);if(s.processed.length>2000)s.processed.shift();return s;
}
// Validate a save against its own historical format before translating any fields.
const legacyObjects=OBJECTS.map(id=>id==='basket_pillow'?'cabinet':id);
const objectKeys=v=>v===1?legacyObjects.slice(0,10):v===2?legacyObjects.slice(0,12):v===3?legacyObjects:OBJECTS;
const toyKeys=v=>v<=2?['ghost','pumpkin','bunny']:v<=4?TOY_IDS.filter(id=>id!=='gardenia'):TOY_IDS;
const record=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const exactKeys=(x,keys)=>record(x)&&Object.keys(x).length===keys.length&&keys.every(id=>Object.hasOwn(x,id));

export function restoreState(raw){
 try{
  const s=JSON.parse(raw),v=s?.schema;
  if(!Number.isInteger(v)||v<1||v>6||s.build!==BUILD||s.traffic!=='development'||
     typeof s.attemptId!=='string'||!/^[-a-zA-Z0-9_]{1,80}$/.test(s.attemptId)||
     !(v<6?['welcome','room','result']:['welcome','room']).includes(s.screen))return null;
  const ids=toyKeys(v),objects=objectKeys(v);
  if(!exactKeys(s.objects,objects)||!objects.every(id=>typeof s.objects[id]==='boolean')||!exactKeys(s.toys,ids))return null;
  for(const id of ids){
   const t=s.toys[id];
   if(!record(t)||typeof t.found!=='boolean'||typeof t.popped!=='boolean'||
      !Number.isSafeInteger(t.steps)||t.steps<0||(!t.found&&t.steps!==0))return null;
   if(v<6?(t.steps>4||t.popped!==(t.steps===4)):t.popped!==(t.steps>0))return null;
  }
  if(v<6&&(s.screen==='result')!==ids.every(id=>s.toys[id].popped))return null;
  if(s.activeToy!==null&&(s.screen!=='room'||!ids.includes(s.activeToy)||!s.toys[s.activeToy].found))return null;
  if(s.screen==='welcome'&&ids.some(id=>s.toys[id].found))return null;
  if(!exactKeys(s.tasks,['water','sweep'])||!Object.values(s.tasks).every(x=>['idle','active','done'].includes(x)))return null;
  if(v>=2&&(!exactKeys(s.lightOverrides,['lamp','floor_lamp'])||!Object.values(s.lightOverrides).every(x=>x===null||typeof x==='boolean')))return null;
  if(v>=5&&(![null,'watering_can','broom'].includes(s.heldTool)||typeof s.gardeniaBloomed!=='boolean'||
     s.objects.watering_can!==(s.heldTool==='watering_can')||s.objects.broom!==(s.heldTool==='broom')||
     (s.toys.gardenia.found&&!s.gardeniaBloomed)))return null;
  if(!Array.isArray(s.processed)||s.processed.some(id=>typeof id!=='string')||!Array.isArray(s.events))return null;
  for(let i=0;i<s.events.length;i++){
   const e=s.events[i];
   if(!record(e)||e.seq!==i+1||e.attempt!==s.attemptId||e.build!==BUILD||e.traffic!=='development'||
      !Number.isFinite(e.at_ms)||e.at_ms<0||typeof e.type!=='string')return null;
  }
  if(s.basketLeftMoved===undefined)s.basketLeftMoved=false;
  if(typeof s.basketLeftMoved!=='boolean')return null;
  if(v===6)return s;
  if(v===1){
   s.objects.floor_lamp=s.objects.lamp;s.objects.wardrobe=s.objects.cabinet;
   s.lightOverrides={lamp:s.objects.lamp?true:null,floor_lamp:s.objects.lamp?true:null};
  }
  if(v<=2){
   Object.assign(s.objects,{clothes:false,rug:false,wardrobe_drawer:false});
   Object.assign(s.toys,{burger:emptyToy(),koi:emptyToy()});
  }
  if(v<=3){delete s.objects.cabinet;s.objects.basket_pillow=false}
  if(v<=4){
   s.toys.gardenia=emptyToy();s.heldTool=null;s.gardeniaBloomed=s.tasks.water==='done';
   s.objects.watering_can=false;s.objects.broom=false;
  }
  // Old steps represent real gestures; migration never manufactures historical events.
  for(const toy of Object.values(s.toys))toy.popped=toy.steps>0;
  if(s.screen==='result')s.screen='room';
  s.schema=6;return s;
 }catch{return null}
}
