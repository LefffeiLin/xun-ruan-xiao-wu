const steps=[
 ['collection-toggle','找到的捏捏','会显示在此列表内，','点开后可继续捏'],
 ['weather-toggle','根据你的当前心情，','切换早晚时刻与屋外天气'],
 ['hint-toggle','找不到捏捏的时候，','点击这里获取提示吧！'],
 ['reset','如需刷新小屋','或者重新开始游戏，','可点击重置按钮'],
 ['sound','点击这里，','控制声音开/关'],
 ['help','还是不知道怎么找？','点击这里看看吧！']
];

// The label has its final dimensions before the first character is revealed.
// Use a shorter, vertical bend when there isn't room beside the control.
function positionNote(dialog,item,art){
 const W=dialog.clientWidth,H=dialog.clientHeight;
 const button=item.button.getBoundingClientRect();
 const list=item.id==='collection-toggle',bottom=item.id==='help';
 const cx=button.left+button.width/2,cy=button.top+button.height/2;
 const panelLeft=item.area.getBoundingClientRect().left;
 const {w,h}=art.measure(list?panelLeft-34:W-40);
 const {box}=art;
 const gap=Math.max(88,Math.min(175,W*.12));
 const beside=list?panelLeft-gap-w:bottom?cx-gap-w:cx+gap;
 const wide=beside>=20&&beside+w<=W-20;
 const x=wide?beside:((list?panelLeft:W)-w)/2;
 const offset=Math.max(105,Math.min(188,H*.21),wide||list?0:button.height/2+h/2+(bottom?104:94));
 const y=Math.max(14,Math.min(H-h-20,cy+(bottom?-offset:offset)-h/2));
 box.style.left=x+'px';
 box.style.top=y+'px';
 const tx=list?panelLeft-12:cx,ty=list?cy:bottom?button.top-12:button.bottom+12;
 const sx=wide?(bottom||list?x+w+15:x-15):list?x+w*.65:
  Math.max(x+16,Math.min(x+w-16,tx+(bottom?-36:36)));
 const sy=wide?y+h*.5:bottom?y+h+24:y-14;
 art.point(sx,sy,tx,ty,list?1:0,list?0:bottom?1:-1,wide);
}

// One drawing and one silent typewriter serve both parts of the walkthrough.
// The dialog captures taps during the introduction. In the room the art lets
// input through to the real floor, objects and squishy underneath it.
function createTourArt(layer){
 const mask=layer.querySelector('#tour-mask'),arrow=layer.querySelector('#tour-arrow');
 const box=layer.querySelector('.tour-copy'),wave=box.querySelector('path');
 const text=layer.querySelector('#tour-text'),announcement=layer.querySelector('#tour-announcement');
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 let timer;
 function spotlight(shape){
  const hole=document.createElementNS('http://www.w3.org/2000/svg',shape);
  hole.classList.add('tour-hole');
  mask.append(hole);
  return hole;
 }
 function measure(maxWidth){
  box.style.maxWidth=maxWidth+'px';
  box.style.width='max-content';
  const phrases=[...box.querySelectorAll('#tour-text > span')].map(el=>el.getBoundingClientRect());
  const lineWidth=Math.max(...phrases.map(r=>r.right))-Math.min(...phrases.map(r=>r.left));
  box.style.width=Math.ceil(lineWidth)+'px';
  const w=box.offsetWidth,h=box.offsetHeight;
  const count=Math.max(2,Math.round(w/21)),half=w/count/2;
  wave.setAttribute('d','M0 5'+Array.from({length:count},(_,i)=>{
   const amplitude=i%2?4.5:5.6;
   return ` q${half/2} ${-amplitude} ${half} 0 t${half} 0`;
  }).join(''));
  return {w,h};
 }
 function point(sx,sy,tx,ty,ux,uy,horizontal){
  // Keep the final dash, gap and arrowhead on the same axis, even on short curves.
  const dash=6,space=7,shaft=12,tail=dash+space+shaft;
  const join=[tx-tail*ux,ty-tail*uy];
  const dx=join[0]-sx,dy=join[1]-sy;
  const first=horizontal?[sx+dx*.6,sy]:[sx,sy+dy*.45];
  const last=ux?[join[0]-dx*.5,ty]:[tx,join[1]-dy*.55];
  arrow.setAttribute('d',`M${sx} ${sy} C${first} ${last} ${join} L${tx} ${ty}`);
  const curve=arrow.getTotalLength()-tail;
  const intervals=Math.max(1,Math.round(curve/(dash+space)));
  const scale=curve/(intervals*(dash+space));
  arrow.style.strokeDasharray=(`${dash*scale} ${space*scale} `).repeat(intervals)+`${dash} ${space} ${shaft+1} 0`;
 }
 function stop(){
  clearTimeout(timer);
  for(const el of [wave,arrow])for(const animation of el.getAnimations())animation.cancel();
 }
 function write(phrases,spot,delay=130){
  stop();
  for(const hole of mask.querySelectorAll('.tour-hole'))hole.classList.toggle('lit',hole===spot);
  const message=phrases.join('');
  announcement.textContent=message;
  const words=phrases.map(phrase=>{
   const word=document.createElement('span');
   word.dataset.rest=phrase;
   return word;
  });
  text.replaceChildren(...words);
  let current=0;
  function type(){
   const word=words[current],rest=word.dataset.rest;
   word.textContent+=rest[0];
   word.dataset.rest=rest.slice(1);
   if(!word.dataset.rest)current++;
   if(current<words.length)timer=setTimeout(type,52);
  }
  timer=setTimeout(type,delay);
  if(!reduced.matches){
   arrow.animate([{opacity:0},{opacity:1}],{duration:330,delay:delay-130,fill:'backwards',easing:'ease-out'});
   wave.animate([{strokeDashoffset:1},{strokeDashoffset:0}],{duration:message.length*52,delay:delay+10,fill:'backwards'});
  }
 }
 return {layer,box,text,measure,point,write,stop,spotlight};
}

export function createRoomTour(dialog,onFinish){
 const art=createTourArt(dialog.querySelector('#tour-art'));
 const next=dialog.querySelector('#tour-next');
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const items=steps.map(([id,...phrases])=>{
  const button=document.getElementById(id);
  const area=id==='collection-toggle'?button.closest('.collection-panel'):button;
  const hole=art.spotlight('rect');
  return {id,phrases,button,area,hole};
 });
 let index=0;
 function layout(){
  if(!dialog.open||!items[index])return;
  for(const {area,hole} of items){
   const rect=area.getBoundingClientRect(),pad=4;
   const rx=area.classList.contains('collection-panel')?22:rect.height/2+pad;
   const bounds={x:rect.x-pad,y:rect.y-pad,width:rect.width+pad*2,height:rect.height+pad*2,rx};
   for(const [name,value] of Object.entries(bounds))hole.setAttribute(name,value);
  }
  positionNote(dialog,items[index],art);
 }
 const resize=new ResizeObserver(layout);
 function present(){
  const item=items[index];
  dialog.dataset.target=item.id;
  next.setAttribute('aria-label',index===items.length-1?'结束介绍':'下一条说明');
  art.write(item.phrases,item.hole);
  layout();
 }
 dialog.addEventListener('cancel',event=>event.preventDefault());
 function advance(skip){
  if(!items[index])return;
  art.stop();
  index=skip?items.length:index+1;
  if(index<items.length){present();return}
  resize.disconnect();
  function finish(){
   dialog.close();
   onFinish(skip);
  }
  if(!skip||reduced.matches)finish();
  else dialog.animate({opacity:0},{duration:140,easing:'ease-in-out'}).finished.then(finish,finish);
 }
 next.addEventListener('click',()=>advance(false));
 dialog.querySelector('#tour-skip').addEventListener('click',()=>advance(true));
 function show(){
  if(dialog.open)return;
  dialog.prepend(art.layer);
  index=0;
  dialog.showModal();
  present();
  resize.observe(dialog);
  for(const {area} of items)resize.observe(area);
  if(!reduced.matches)dialog.animate([{opacity:0},{opacity:1}],{duration:300});
 }
 return {show,art};
}
