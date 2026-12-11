import {getPalettes,ART_REVISION} from './art-direction.mjs?v=blender-all-20261114-v24';
import {createToyScene} from './renderer3d.mjs?v=a500a39d1d0a';
import {playSoftFeedback,playSoftCrack} from './audio.mjs';
import {CATALOG,getSquishy,createInstance,exportInstance} from './catalog.mjs?v=blender-all-20261114-v24';
import {TEMPLATE} from './template.mjs?v=78138ae5f2d8';

import {mountPlayControls} from './play-controls.mjs?v=9fba7a4aba5b';

const decorations=[{id:'none',emoji:'♡',label:'不装饰'},{id:'bow',emoji:'🎀',label:'蝴蝶结'},{id:'flower',emoji:'🌼',label:'小花'},{id:'star',emoji:'⭐',label:'星星'}];
export function mountSquishy(host,options={}){
 if(host.shadowRoot)throw new Error('Host already mounted');const root=host.attachShadow({mode:'open'});root.innerHTML=TEMPLATE;if(options.compact)host.setAttribute('compact','');
 const $=s=>root.querySelector(s),$$=s=>[...root.querySelectorAll(s)],canvas=$('#toyCanvas'),design=options.design;
 if(options.roomControls){
  $('#soundBtn').remove();$('#soundSwitch').remove();
 }
 const toys=design?[design]:CATALOG.filter(t=>t.status==='playable'),initial=toys.find(t=>t.id===options.squishyId)||toys[0];
 const getDesign=id=>id===design?.id?design:getSquishy(id);
 const getDesignPalettes=t=>t.bodyColor?[{name:t.name,body:t.bodyColor}]:getPalettes(t.face);
 let palettes=getDesignPalettes(initial);
 const inputResetListeners=new Set();
 function notifyInputReset(reason){for(const fn of inputResetListeners)fn(reason)}
 const state={id:initial.id,color:initial.defaultColor,decor:'none',sound:options.sound??true},settings=new Map(),instanceId=options.instanceId??crypto.randomUUID();let scene,disposed=false,audioCtx,audioMeter,audioSamples,lastSound=0,meterFrame=0,toastTimer;
 function toast(text){$('#toast').textContent=text;$('#toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').classList.remove('show'),1800)}
 function meter(until){if(disposed||!audioMeter)return;audioMeter.getFloatTimeDomainData(audioSamples);let peak=0;for(const sample of audioSamples)peak=Math.max(peak,Math.abs(sample));canvas.dataset.audioSignalPeak=String(Math.max(Number(canvas.dataset.audioSignalPeak||0),peak));canvas.dataset.audioState=audioCtx.state;if(performance.now()<until)meterFrame=requestAnimationFrame(()=>meter(until))}
 function audioFailed(error){canvas.dataset.audioState='error';canvas.dataset.audioError=error?.name||'AudioError';toast(options.roomControls?'音效暂时无法播放。':'声音还没有启动，点一下音符按钮再试。')}
 function sound(type,power=1){if(!state.sound||disposed)return;const now=performance.now(),gap=type==='squish'?170:type==='crack'?100:55;if(type!=='crack'&&lastSound&&now-lastSound<gap)return;lastSound=now;try{audioCtx??=new(window.AudioContext||window.webkitAudioContext)();if(!audioMeter){audioMeter=audioCtx.createAnalyser();audioMeter.fftSize=1024;audioSamples=new Float32Array(1024);audioMeter.connect(audioCtx.destination)}const play=()=>{if(disposed||!state.sound)return;if(type==='crack')playSoftCrack(audioCtx,power,audioMeter);else playSoftFeedback(audioCtx,type,power,audioMeter);canvas.dataset.audioProfile='soft-v3';canvas.dataset.audioState=audioCtx.state;canvas.dataset.lastSound=type;cancelAnimationFrame(meterFrame);meter(performance.now()+500)};if(audioCtx.state!=='running')audioCtx.resume().then(play).catch(audioFailed);else play()}catch(error){audioFailed(error)}}
 function soundUI(){if(options.roomControls)return;$('#soundSwitch').classList.toggle('on',state.sound);$('#soundSwitch').setAttribute('aria-pressed',String(state.sound));$('#soundBtn').textContent=state.sound?'♫':'♪'}
 function toggleSound(){state.sound=!state.sound;soundUI();if(!options.roomControls)toast(state.sound?'软软音效已开启':'声音已关闭');if(state.sound){lastSound=0;sound('squish')}}
 function save(){settings.set(state.id,{color:state.color,decor:state.decor})}
 function appearanceUI(){$('#swatches').innerHTML=palettes.map((p,i)=>`<button class="swatch ${i===state.color?'selected':''}" title="${p.name}" aria-label="${p.name}" data-color="${i}" style="background:${p.body}"></button>`).join('');$$('[data-color]').forEach(b=>b.onclick=()=>configure({color:Number(b.dataset.color)}));$('#decors').innerHTML=decorations.map(d=>`<button class="decor ${state.decor===d.id?'selected':''}" title="${d.label}" aria-label="${d.label}" data-decor="${d.id}">${d.emoji}</button>`).join('');$$('[data-decor]').forEach(b=>b.onclick=()=>configure({decor:b.dataset.decor}))}
 function listUI(){$('#toyList').innerHTML=toys.map((t,i)=>`<button class="toy-option ${t.id===state.id?'active':''}" data-toy="${i}"><span class="thumb">${t.emoji}</span><span><div class="toy-label">${t.id} · ${t.name}</div><div class="toy-material">立体果冻 · 软弹</div></span><span class="material-dot ${t.material}">果冻</span></button>`).join('');$$('[data-toy]').forEach(b=>b.onclick=()=>select(toys[Number(b.dataset.toy)].id))}
 function labels(){const t=getDesign(state.id),jelly=t.material==='jelly';canvas.dataset.squishyId=t.id;canvas.dataset.artRevision=ART_REVISION;canvas.dataset.material=t.material;$('#toyName').textContent=`${t.id} · ${t.name}`;$('#toyDesc').textContent=jelly?'有厚度的软软小伙伴，按住、拉长、松手弹回来。':'圆鼓鼓的脆皮小伙伴，按住先压软，再咔嚓裂壳；里面还是软软的。';$('#assetFacts').textContent=`${t.id} · ${t.theme} · ${t.shape}`;$('#materialTag').textContent=jelly?'✧ 立体果冻 · 软弹拉捏':'✧ 立体脆皮 · 局部碎裂';$('#hint').textContent='按住捏 · 拖动拉长 · 空白处或右键拖动，转个面';$('#rightTip').innerHTML=jelly?'表面、侧面、背面都是软软的。<br>按住时滚动，可向前后拉捏。':'裂壳会保留，点击恢复再捏一次。<br>拖动空白处，看看另一面。';listUI();appearanceUI();soundUI()}
 function configure(appearance){if(appearance.color!==undefined){if(!Number.isInteger(appearance.color)||appearance.color<0||appearance.color>=palettes.length)throw new RangeError('Invalid color');state.color=appearance.color}if(appearance.decor!==undefined){if(!decorations.some(d=>d.id===appearance.decor))throw new RangeError('Invalid decoration');state.decor=appearance.decor}save();notifyInputReset('configure');scene?.configure({color:palettes[state.color].body,decor:state.decor});appearanceUI()}
 function select(id){if(disposed)throw new Error('Instance disposed');const d=getDesign(id);if(d.status!=='playable')throw new RangeError('This design has no playable model yet');save();state.id=id;palettes=getDesignPalettes(d);const saved=settings.get(id)||{color:d.defaultColor,decor:'none'};state.color=saved.color;state.decor=saved.decor;notifyInputReset('select');scene?.configure({face:d.face,material:d.material,faceDetails:d.faceDetails??true,color:palettes[state.color].body,decor:state.decor,reset:true});labels();options.onSelect?.(id)}
 function snapshot(){return{instanceId,squishyId:state.id,appearance:{color:state.color,decor:state.decor},damage:scene?.snapshot().damage||[]}}
 let roomTools;
 function reset(){roomTools?.resetInput();notifyInputReset('reset');scene?.reset();if(!options.roomControls)toast('又是一只圆鼓鼓的软软 ♡');sound('restore')}
 function download(id){const data=id===state.id?snapshot():createInstance(id),url=URL.createObjectURL(new Blob([exportInstance(data)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download=`${id}-squishy.json`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
 const backdrop=$('#catalogBackdrop');
 function concept(id){const d=getDesign(id);$('#conceptDetail').innerHTML=`<div class="asset-number">${id} · ${d.theme}</div><h3>${d.emoji} ${d.name}</h3><p>形态：${d.shape}</p><p>手感：${d.feel}</p><p>操作：${d.gesture}</p><small>${d.status==='playable'?'立体可玩原型 · 等你确认':'概念设计 · 还没有可玩模型'}</small><div class="concept-actions"><button class="pill" id="detailExport">导出设计卡</button>${d.status==='playable'?'<button class="pill" id="detailPlay">试试这只</button>':''}</div>`;$('#detailExport').onclick=()=>download(id);if($('#detailPlay'))$('#detailPlay').onclick=()=>{select(id);backdrop.classList.remove('open')}}
 $('#catalogGroups').innerHTML=[...new Set(CATALOG.map(d=>d.theme))].map(theme=>`<section class="catalog-group"><h3>${theme}</h3><div class="catalog-grid">${CATALOG.filter(d=>d.theme===theme).map(d=>`<button class="catalog-card ${d.status==='playable'?'playable':''}" data-design="${d.id}"><span class="asset-number">${d.id}</span><div class="c-emoji">${d.emoji}</div><b>${d.name}</b><small>${d.status==='playable'?'立体可玩':'概念设计'}</small></button>`).join('')}</div></section>`).join('');$$('[data-design]').forEach(b=>b.onclick=()=>concept(b.dataset.design));concept(state.id);
 $('#resetBtn').onclick=reset;if(!options.roomControls){$('#soundSwitch').onclick=toggleSound;$('#soundBtn').onclick=toggleSound;}$('.series-note').onclick=()=>backdrop.classList.add('open');$('#closeCatalog').onclick=()=>backdrop.classList.remove('open');backdrop.onclick=e=>{if(e.target===backdrop)backdrop.classList.remove('open')};root.addEventListener('keydown',e=>{if(e.key==='Escape')backdrop.classList.remove('open')});
 $('#standaloneBtn').onclick=()=>{const a=document.createElement('a');a.href=`instance.html?preview=blender-all-20261114-v24&squishy=${state.id}&color=${state.color}&decor=${state.decor}`;a.target='_blank';a.rel='noopener';a.click()};$('#exportBtn').onclick=()=>download(state.id);
 canvas.addEventListener('squishy-press',()=>{sound('squish',getDesign(state.id).material==='jelly'?1:.45)});canvas.addEventListener('squishy-crack',()=>sound('crack'));canvas.addEventListener('squishy-release',()=>{sound('release',getDesign(state.id).material==='jelly'?.8:.40);options.onGesture?.({squishyId:state.id,material:getDesign(state.id).material})});
 try{scene=createToyScene(canvas,{face:initial.face,color:palettes[state.color].body,material:initial.material,faceDetails:initial.faceDetails,procedural:options.procedural,finishStyle:options.finishStyle,framing:options.framing})}catch(error){canvas.hidden=true;const message=document.createElement('p');message.setAttribute('role','alert');message.style.cssText='padding:30px;color:#8b5968;max-width:400px;line-height:1.8';message.textContent=error.message;if(options.roomControls){
 message.textContent+=' 轻点此处或按空格，仍可捏一下。';message.tabIndex=0;message.setAttribute('role','button');
 message.onclick=()=>options.onGesture?.({squishyId:state.id,material:getDesign(state.id).material});
 message.onkeydown=e=>{if(!e.repeat&&(e.code==='Space'||e.key==='Enter')){e.preventDefault();message.click()}};
 }$('#toyStage').append(message);canvas.dataset.renderer='unavailable';$('#resetBtn').disabled=true}
 if(options.roomControls){
  roomTools=mountPlayControls($('#toyStage').closest('.stage'),$('#resetBtn'),'还原形状',{
   handInput:(...args)=>scene?.handInput(...args)||false,inputRect:()=>canvas.getBoundingClientRect(),
   primeAudio(){if(state.sound)try{audioCtx??=new(window.AudioContext||window.webkitAudioContext)();void audioCtx.resume().catch(audioFailed)}catch(error){audioFailed(error)}}
  });
  roomTools.camera.disabled=!scene;
 }
 labels();if(options.appearance)configure(options.appearance);options.onSelect?.(state.id);
 return{select,configure,reset,snapshot,onInputReset(fn){inputResetListeners.add(fn);return()=>inputResetListeners.delete(fn)},primeAudio:()=>sound('switch'),handInput:(...args)=>scene?.handInput(...args)||false,inputRect:()=>canvas.getBoundingClientRect(),destroy(){if(disposed)return;roomTools?.destroy();notifyInputReset('destroy');inputResetListeners.clear();disposed=true;scene?.destroy();cancelAnimationFrame(meterFrame);clearTimeout(toastTimer);audioCtx?.close();root.replaceChildren()}};
}
