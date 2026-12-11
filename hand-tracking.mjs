// The workbench and room share mirrored landmark mapping, pinch hysteresis and local inference.
const sides=['Left','Right'];
const clamp=value=>Math.max(0,Math.min(1,value));
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
export function createHandGrips(player,{gain=()=>1.1,onPoint=()=>{}}={}){
 const hands=new Map(sides.map(side=>[side,{}]));
 function clear(side){
  const h=hands.get(side);
  if(h.grabbing)player.handInput('cancel',.5,.5,0,side);
  hands.set(side,{});onPoint(side,null);
 }
 function consume(detections,now){
  const seen=new Set();
  for(const {side,points} of detections){
   if(!hands.has(side)||seen.has(side)||points?.length!==21)continue;
   seen.add(side);
   if(hands.get(side).wrist&&distance(hands.get(side).wrist,points[0])>.34)clear(side);
   const h=hands.get(side);
   h.wrist=points[0];h.lastSeen=now;
   const a=points[4],b=points[8],palm=Math.max(.035,(distance(points[5],points[17])+distance(points[0],points[9]))/2);
   const ratio=distance(a,b)/palm;
   const target={x:clamp((.90-(a.x+b.x)/2)/.80),y:clamp(((a.y+b.y)/2-.10)/.80)};
   if(!h.smooth)h.smooth=target;
   else{h.smooth.x+=(target.x-h.smooth.x)*.38;h.smooth.y+=(target.y-h.smooth.y)*.38}
   const x=h.closed?clamp(h.origin.x+(h.smooth.x-h.origin.x)*gain()):h.smooth.x;
   const y=h.closed?clamp(h.origin.y+(h.smooth.y-h.origin.y)*gain()):h.smooth.y;
   if(!h.armed){
    h.armed=ratio>.55;h.message=h.armed?'已就绪，请瞄准捏合':'先张开拇指与食指';
   }else if(!h.closed){
    if(ratio<.30){
     h.candidate??=now;
     if(now-h.candidate>80){
      h.closed=true;h.origin={...h.smooth};h.candidate=null;
      h.grabbing=player.handInput('begin',x,y,.5,side);
      h.message=h.grabbing?'抓住了，可以拉伸':'未抓到，张开后重新瞄准';
     }
    }else h.candidate=null;
   }else if(ratio>.48){
    h.candidate??=now;
    if(now-h.candidate>60){
     if(h.grabbing)player.handInput('end',x,y,0,side);
     h.grabbing=false;h.closed=false;h.candidate=null;h.message='已松开';
    }
   }else{
    h.candidate=null;
    if(h.grabbing)player.handInput('move',x,y,Math.max(.12,clamp(1-ratio/.48)),side);
   }
   onPoint(side,{x,y,grabbing:!!h.grabbing,message:h.message});
  }
  for(const [side,h] of hands)if(!seen.has(side)&&h.lastSeen!==undefined&&now-h.lastSeen>300)clear(side);
  return {count:seen.size,grips:[...hands.values()].filter(h=>h.grabbing).length};
 }
 return {consume,reset(){for(const side of sides)clear(side)}};
}

export function createHandSession(video,player,{onState,onPoint,onCounts=()=>{},gain,keepReady=false}){
 let model='idle',camera='off',worker=null,modelTimer,timer,stream=null,disposed=false;
 let generation=0,epoch=0,frameId=0,pending=null,lastVideo=-1,lastResult=0,receivedFrame=false,playing=false;
 const grips=createHandGrips(player,{onPoint,gain});
 function state(message=''){onState({camera,model,message})}
 function resetInput(){epoch++;grips.reset();onCounts({count:0,grips:0})}
 function unload(){clearTimeout(modelTimer);worker?.terminate();worker=null;pending=null;model='idle'}
 function stop(message='',modelError=false){
  generation++;camera='off';playing=false;clearTimeout(timer);
  stream?.getTracks().forEach(t=>t.stop());stream=null;video.srcObject=null;
  resetInput();
  if(!keepReady||modelError)unload();
  if(modelError)model='error';
  state(message);
 }
 function prepare(){
  if(disposed||worker)return;
  model='loading';state();
  try{
   const current=new Worker(new URL('./hand-worker.js',import.meta.url));worker=current;
   current.onerror=()=>{if(current===worker)stop('手势识别暂不可用，请重试。',true)};
   current.onmessage=({data})=>{
    if(current!==worker||disposed)return;
    if(data.type==='ready'){clearTimeout(modelTimer);model='ready';state();beginFrames();return}
    if(data.frameId===pending)pending=null;
    if(data.session!==undefined&&data.session!==generation)return;
    if(data.type==='error'){stop('手势识别失败，请重试。',true);return}
    if(data.type==='landmarks'&&camera==='running'){
     receivedFrame=true;lastResult=performance.now();
     if(data.inputEpoch!==epoch)return;
     const r=player.inputRect();
     if(r.width<1||r.height<1||r.bottom<=0||r.top>=innerHeight){resetInput();return}
     onCounts(grips.consume(data.hands||[],lastResult));
    }
   };
   modelTimer=setTimeout(()=>stop('手部模型加载超时，请重试。',true),30000);
   current.postMessage({type:'init'});
  }catch{stop('浏览器无法启动手势识别。',true)}
 }
 function beginFrames(){
  if(camera!=='requesting'||!playing||model!=='ready')return;
  camera='running';receivedFrame=false;lastVideo=-1;lastResult=performance.now();state();pump(generation);
 }
 async function pump(token){
  if(token!==generation||camera!=='running')return;
  const now=performance.now();
  if(now-lastResult>(receivedFrame?2500:12000)){stop('手势识别超时，摄像头已关闭。',true);return}
  if(receivedFrame&&pending!==null&&now-lastResult>400)resetInput();
  if(pending===null&&video.readyState>=2&&video.currentTime!==lastVideo){
   const id=++frameId,inputEpoch=epoch;pending=id;lastVideo=video.currentTime;
   try{
    const bitmap=await createImageBitmap(video,{resizeWidth:640,resizeHeight:480});
    if(token!==generation){bitmap.close();if(pending===id)pending=null;return}
    worker.postMessage({type:'frame',bitmap,time:now,session:token,inputEpoch,frameId:id},[bitmap]);
   }catch{if(token===generation)stop('无法读取摄像头画面，请重试。',true);return}
  }
  if(token===generation)timer=setTimeout(()=>pump(token),45);
 }
 async function start(){
  if(disposed||camera!=='off')return;
  const getMedia=navigator.mediaDevices?.getUserMedia;
  if(!getMedia){stop('此页面无法访问摄像头，请使用本机地址或 HTTPS 打开。');return}
  const token=++generation;camera='requesting';state();
  prepare();
  if(token!==generation)return;
  try{
   const acquired=await getMedia.call(navigator.mediaDevices,{video:{width:{ideal:640},height:{ideal:480},facingMode:'user'},audio:false});
   if(token!==generation){acquired.getTracks().forEach(t=>t.stop());return}
   stream=acquired;video.srcObject=stream;
   const track=stream.getVideoTracks()[0];
   track.addEventListener('ended',()=>{if(token===generation)stop('摄像头连接已结束。')},{once:true});
   await video.play();if(token!==generation)return;
   playing=true;beginFrames();
  }catch(error){
   if(token!==generation)return;
   const messages={NotAllowedError:'摄像头未获授权，可在浏览器中允许后重试。',NotFoundError:'没有找到摄像头。',NotReadableError:'摄像头被占用或无法读取。'};
   stop(messages[error.name]||'摄像头未能开启，请重试。');
  }
 }
 function visibility(){if(document.hidden&&camera!=='off')stop()}
 function pagehide(){stop()}
 function moved(){if(camera==='running')resetInput()}
 document.addEventListener('visibilitychange',visibility);window.addEventListener('pagehide',pagehide);
 window.addEventListener('scroll',moved,true);window.addEventListener('resize',moved);
 function destroy(){
  if(disposed)return;disposed=true;stop();unload();
  document.removeEventListener('visibilitychange',visibility);window.removeEventListener('pagehide',pagehide);
  window.removeEventListener('scroll',moved,true);window.removeEventListener('resize',moved);
 }
 return {start,stop,prepare,resetInput,destroy};
}
