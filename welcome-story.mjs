// Local arrival dialogue. Room state begins only after the final reply.
export const WELCOME_STORY=Object.freeze([
 Object.freeze({text:'下班啦？累了一天了吧。',reply:'对啊，好累啊....'}),
 Object.freeze({text:'最近很流行的捏捏或许能帮你放松一下，要试试吗？',reply:'真的吗？'}),
 Object.freeze({text:'就在房间里，去找找吧！',reply:'进入房间'})
]);
export function createWelcomeSequence({onUpdate=()=>{},onEnter=()=>{},onCue=()=>{},schedule=setTimeout,cancel=clearTimeout,reducedMotion=false,waitForOpening=false}={}){
 let active=false,destroyed=false,entered=false,stage=0,count=0,phase='welcome',openingStarted=false,generation=0;
 const timers=new Set();
 const snapshot=()=>({active,stage,text:WELCOME_STORY[stage].text.slice(0,count),reply:WELCOME_STORY[stage].reply,openingStarted,ready:!phase.startsWith('welcome')&&count===WELCOME_STORY[stage].text.length,phase});
 const emit=()=>onUpdate(snapshot());
 function clear(){generation++;for(const timer of timers)cancel(timer);timers.clear()}
 function later(fn,ms){const version=generation,token=schedule(()=>{timers.delete(token);if(active&&!destroyed&&generation===version)fn()},ms);timers.add(token)}
 function tick(){const line=WELCOME_STORY[stage].text;count++;phase=count===line.length?'ready':'typing';if(!/[，。？！\s]/.test(line[count-1]))onCue('typing');emit();if(count<line.length)later(tick,/[，。？！]/.test(line[count-1])?260:85)}
 function typeLine(){phase='typing';if(reducedMotion){count=WELCOME_STORY[stage].text.length;phase='ready';emit()}else tick()}
 function opening(){clear();openingStarted=true;count=0;phase='welcome';emit();onCue('door');if(reducedMotion)later(typeLine,1800);else{later(()=>{phase='welcome-fade';emit()},1800);later(typeLine,2800)}}
 return{
  snapshot,
  setActive(next){if(destroyed||active===next)return;clear();active=next;if(next){entered=false;stage=0;count=0;phase='welcome';openingStarted=false;if(waitForOpening)emit();else opening()}else{onCue('stop');emit()}},
  beginOpening(){if(active&&!destroyed&&!openingStarted&&stage===0)opening()},
  restartOpening(){if(active&&!destroyed&&stage===0)opening()},
  completeLine(){if(!active||destroyed||snapshot().ready||phase.startsWith('welcome'))return;clear();count=WELCOME_STORY[stage].text.length;phase='ready';onCue('stop');emit()},
  advance(){if(!active||destroyed||entered||!snapshot().ready)return false;clear();if(stage===WELCOME_STORY.length-1){entered=true;active=false;onCue('stop');emit();onEnter()}else{stage++;count=0;typeLine()}return true},
  destroy(){clear();active=false;destroyed=true;onCue('stop')}
 };
}

// Two original local WAVs, shared AudioContext with the existing game.
// A blocked autoplay policy affects sound only; subtitles always proceed.
export function createWelcomeAudio({getContext,getEnabled,isVisible,onState=()=>{},onPlay=()=>{}}){
 let context,loading,buffers,unavailable=false,heardPrelude=false,generation=0,lastType=-Infinity;
 const sources=new Set();
 function status(){onState(unavailable?'unavailable':!getEnabled()?'muted':context?.state==='running'?'ready':'locked')}
 async function prepare(){
  if(unavailable)return false;
  if(!loading)loading=(async()=>{try{context=getContext();status();const names=['door','type'];const decoded=await Promise.all(names.map(async name=>{const response=await fetch(new URL(`./assets/audio/welcome-${name}.wav?v=arrival-samples-20261209-r1`,import.meta.url));if(!response.ok)throw Error('arrival sound unavailable');return context.decodeAudioData(await response.arrayBuffer())}));buffers=Object.fromEntries(names.map((name,i)=>[name,decoded[i]]));status();return true}catch{unavailable=true;status();return false}})();
  return loading;
 }
 function play(name,at=context?.currentTime){
  if(!buffers?.[name]||!getEnabled()||!isVisible()||context?.state!=='running')return false;
  const source=context.createBufferSource(),gain=context.createGain();source.buffer=buffers[name];gain.gain.value=name==='type'?.12:.65;source.connect(gain).connect(context.destination);sources.add(source);
  source.onended=()=>{sources.delete(source);source.disconnect();gain.disconnect()};source.start(at);onPlay(name);return true;
 }
 async function prelude(){const version=generation;if(heardPrelude||!await prepare()||version!==generation||heardPrelude||!isVisible())return;status();if(context.state!=='running'||!getEnabled())return;heardPrelude=true;const now=context.currentTime;play('door',now)}
 function stop(){generation++;for(const source of sources){try{source.stop()}catch{}}sources.clear()}
 return{
  prepare,prelude,
  resetCycle(){stop();heardPrelude=false;lastType=-Infinity},
  async unlock({withPrelude=true}={}){if(unavailable)return;try{context??=getContext();const resumed=context.resume();await resumed;await prepare();status();if(withPrelude)await prelude()}catch{status()}},
  type(){const now=context?.currentTime??0;if(now-lastType>=.17&&play('type'))lastType=now},
  sync(){if(!getEnabled())stop();status()},
  stop,destroy(){stop()}
 };
}

export function mountWelcomeStory(root,{onEnter,getAudioContext,getSoundEnabled,onSoundToggle,reducedMotion=false}){
 const text=root.querySelector('#story-text'),button=root.querySelector('#start'),complete=root.querySelector('#story-complete'),announcement=root.querySelector('#story-announcement'),soundButton=root.querySelector('#story-sound'),hint=root.querySelector('#story-audio-hint');
 let visible=false,announcedStage=-1,cycle=0,starting=false;
 const sound=createWelcomeAudio({getContext:getAudioContext,getEnabled:getSoundEnabled,isVisible:()=>visible&&!document.hidden,onState:state=>{root.dataset.audioState=state;hint.textContent=state==='locked'?'轻点一下，开启回家的声音':''},onPlay:name=>{root.dataset.lastSound=name;root.dataset.soundsPlayed=String(Number(root.dataset.soundsPlayed||0)+1)}});
 const sequence=createWelcomeSequence({reducedMotion,waitForOpening:true,onEnter,onUpdate:frame=>{
  root.dataset.stage=String(frame.stage);root.dataset.phase=frame.phase;root.dataset.waitingAudio=String(!frame.openingStarted);root.dataset.typing=String(!frame.ready);
  text.textContent=frame.text;root.querySelector('#welcome-title').setAttribute('aria-hidden',String(!frame.phase.startsWith('welcome')));
  root.querySelector('.story-copy').setAttribute('aria-busy',String(!frame.ready));if(!frame.ready)announcement.textContent='';
  button.textContent=frame.reply;button.disabled=!frame.ready||!frame.active;complete.hidden=frame.ready||!frame.active||frame.phase.startsWith('welcome');
  if(frame.ready&&frame.active&&announcedStage!==frame.stage){announcedStage=frame.stage;announcement.textContent=WELCOME_STORY[frame.stage].text;if(root.open&&root.contains(document.activeElement))button.focus({preventScroll:true})}
 },onCue:name=>{if(name==='typing')sound.type();else if(name==='stop')sound.stop()}});
 // Start the timer only once the door cue can actually play. A locked first visit
 // keeps the welcome visible; the first tap resumes audio in the gesture itself.
 async function startOpening(unlock=false){
  if(!visible||document.hidden||sequence.snapshot().openingStarted)return;
  if(!getSoundEnabled()){starting=false;sequence.beginOpening();return}
  const unlocking=unlock?sound.unlock({withPrelude:false}):null;
  if(starting){if(unlocking)await unlocking;return}
  starting=true;const version=cycle;
  if(unlocking)await unlocking;else await sound.prepare();
  if(version!==cycle)return;
  starting=false;if(!visible||document.hidden||sequence.snapshot().openingStarted)return;
  if(getSoundEnabled()&&root.dataset.audioState==='locked')return;
  if(getSoundEnabled())await sound.prelude();
  if(version===cycle&&visible&&!sequence.snapshot().openingStarted)sequence.beginOpening();
 }
 function syncSound(){const enabled=getSoundEnabled();soundButton.setAttribute('aria-pressed',String(enabled));soundButton.setAttribute('aria-label',enabled?'关闭剧情声音':'开启剧情声音');sound.sync();if(visible&&!enabled)void startOpening()}
 function gesture(event){
  if(event.target.closest('#story-sound'))return;
  if(event.type==='keydown'&&!['Enter',' '].includes(event.key))return;
  if(!sequence.snapshot().openingStarted)void startOpening(true);else void sound.unlock({withPrelude:false});
 }
 root.addEventListener('pointerdown',gesture);root.addEventListener('keydown',gesture);
 const cancel=event=>event.preventDefault();root.addEventListener('cancel',cancel);
 const visibility=()=>{if(document.hidden)sound.stop();else if(visible&&!sequence.snapshot().openingStarted)void startOpening()};document.addEventListener('visibilitychange',visibility);
 button.onclick=()=>{root.querySelector('.story-card').focus({preventScroll:true});sequence.advance()};complete.onclick=()=>sequence.completeLine();
 soundButton.onclick=()=>{onSoundToggle();syncSound();if(getSoundEnabled()){if(!sequence.snapshot().openingStarted)void startOpening(true);else void sound.unlock({withPrelude:false})}};
 return{
  syncSound,unlock:()=>sequence.snapshot().openingStarted?sound.unlock({withPrelude:false}):startOpening(true),
  setVisible(next){
   if(visible===next)return;cycle++;starting=false;visible=next;root.hidden=!next;
   if(next){announcedStage=-1;announcement.textContent='';sound.resetCycle();syncSound();sequence.setActive(true);root.showModal();root.querySelector('.story-card').focus({preventScroll:true});void startOpening()}
   else{sequence.setActive(false);sound.stop();if(root.open)root.close()}
  },
  destroy(){cycle++;visible=false;sequence.destroy();sound.destroy();root.removeEventListener('pointerdown',gesture);root.removeEventListener('keydown',gesture);root.removeEventListener('cancel',cancel);document.removeEventListener('visibilitychange',visibility)}
 };
}
