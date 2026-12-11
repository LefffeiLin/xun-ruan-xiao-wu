// Room music and the three-second finale share the game's unlocked context.
// The room and its toys share a single loop. Mute and backgrounding pause it.
export function createRoomMusic(getContext){
 let ctx,mode='story',enabled=true,visible=true,bed=null,offset=0,cue=null,cueStarted=null,closed=false,revision=0;
 const loads=new Map();
 const files={bed:'a-small-fire-will-do.m4a',cue:'collection-lineup.wav'};
 const wanted=()=>!closed&&enabled&&visible&&(mode==='room'||mode==='toy');
 function buffer(id){
  if(!loads.has(id))loads.set(id,(async()=>{
   const response=await fetch(new URL('./assets/audio/'+files[id],import.meta.url));
   if(!response.ok)throw Error('Room audio unavailable');
   return ctx.decodeAudioData(await response.arrayBuffer());
  })().catch(err=>{loads.delete(id);throw err}));
  return loads.get(id);
 }
 function start(buf,loop,where,level){
  const src=ctx.createBufferSource(),gain=ctx.createGain(),now=ctx.currentTime;
  src.buffer=buf;src.loop=loop;src.connect(gain).connect(ctx.destination);
  gain.gain.value=loop?0:level;
  if(loop)gain.gain.setTargetAtTime(level,now,.18);
  src.onended=()=>{src.disconnect();gain.disconnect()};
  src.start(now,where);return {src,gain,origin:now-where,duration:buf.duration};
 }
 function stopBed(){
  if(!bed)return;
  const {src,origin,duration}=bed;bed=null;
  offset=(ctx.currentTime-origin)%duration;src.stop();
 }
 function level(){return cueStarted===null ? .21 : .066}
 function mix(){if(bed)bed.gain.gain.setTargetAtTime(level(),ctx.currentTime,.10)}
 function stopCue(){if(cue){cue.src.stop();cue=null}cueStarted=null;mix()}
 async function guitar(ticket){
  try{
   ctx??=getContext();const resumed=ctx.state==='running'?Promise.resolve():ctx.resume();
   const [buf]=await Promise.all([buffer('bed'),resumed]);
   if(ticket===revision&&wanted()&&!bed&&ctx.state==='running')bed=start(buf,true,offset%buf.duration,level());
  }catch{/* Audio failure never blocks exploring. A new room entry retries. */}
 }
 return {
  sync(nextMode,nextEnabled,nextVisible){
   if(closed||mode===nextMode&&enabled===nextEnabled&&visible===nextVisible)return;
   mode=nextMode;enabled=nextEnabled;visible=nextVisible;const ticket=++revision;
   if(!wanted()){stopCue();stopBed();if(mode==='story')offset=0;return}
   if(mode==='toy'&&cueStarted!==null)stopCue();
   if(!bed)void guitar(ticket);
   // Cache the short cue while exploring for a sample-accurate start on return.
   if(ctx)void buffer('cue').catch(()=>{});
  },
  retry(){if(wanted()&&!bed&&ctx?.state!=='running')void guitar(revision)},
  async celebrate(){
   if(!wanted()||mode!=='room')return;
   const since=performance.now();cueStarted=since;mix();
   try{
    ctx??=getContext();const buf=await buffer('cue'),elapsed=(performance.now()-since)/1000;
    if(wanted()&&cueStarted===since&&ctx.state==='running'&&elapsed<buf.duration)cue=start(buf,false,elapsed,.52);
   }catch{/* Keep the visual celebration if the cue cannot be decoded. */}
  },
  stopCue,
  destroy(){closed=true;revision++;stopCue();stopBed();loads.clear()}
 };
}
