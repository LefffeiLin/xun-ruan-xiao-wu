// The walkthrough observes the normal game actions. It never moves the
// camera, opens a hiding place, or grants a collectible on the player's behalf.
export function createGuideSteps(){
 let started=false,finished=false,playingKoi=false;
 return (state,focus)=>{
  if(playingKoi&&!state.activeToy){
   playingKoi=false;
   return state.screen==='room'&&state.toys.koi.found?'controls':null;
  }
  if(finished||state.screen!=='room')return null;
  // Restoring a saved toy window is not a discovery in this visit.
  if(state.activeToy){
   if(!started)return null;
   finished=true;
   playingKoi=state.activeToy==='koi';
   return null;
  }
  started=true;
  if(state.heldTool)return null;
  if(focus==='basket')return state.objects.basket_pillow?'koi':'pillow';
  if(focus==='zone-stair')return 'basket';
  return focus?null:'floor';
 };
}

const copy={
 floor:['双击地板靠近目标区域'],
 basket:['单击家具可再次靠近'],
 pillow:['靠枕背后会不会有东西呢？'],
 koi:['找到你了，','点开试试捏捏的手感吧！']
};
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));

// Try all four edges of the caption. Reserve the underline and keep the
// arrow's last dash on a straight line normal to the rim of the spotlight.
export function guideLayout(step,x,y,width,height,w,h,rx,ry,obstacles=[]){
 const room={top:height-y-ry-h-24,bottom:y-ry-h-24,right:x-rx-w-10,left:width-x-rx-w-10};
 // A portrait view has the hanging chair almost directly above the floor.
 // Approach the floor from below so the arrow never implies "tap the chair".
 const preferred=y<ry?'top':y>height-ry?'bottom':x<rx?'left':x>width-rx?'right':
  step==='koi'||(step==='floor'&&width<height)?'top':step==='pillow'?'bottom':'right';
 const gap=clamp(width*.13,92,172);
 const overlaps=(left,top,r)=>left<r.right+7&&left+w>r.left-7&&top<r.bottom+7&&top+h+12>r.top-7;
 let best;
 for(const side of ['right','bottom','top','left']){
  if(room[side]<1)continue;
  const vertical=side==='top'||side==='bottom';
  const ux=vertical?0:side==='right'?1:-1,uy=vertical?(side==='top'?-1:1):0;
  const d=Math.min(gap,room[side]);
  const l=clamp(x-w/2-ux*(d+rx+w/2)-(vertical?36:0),10,width-w-10);
  const t=clamp(y-h/2-uy*(d+ry+h/2+6)-(vertical?6:38),12,height-h-24);
  const candidates=[[l,t]];
  for(const r of obstacles){
   if(!overlaps(l,t,r))continue;
   candidates.push([r.left-w-9,t],[r.right+9,t],[l,r.top-h-21],[l,r.bottom+9]);
  }
  for(const [left,top] of candidates){
   if(left<10||left+w>width-10||top<12||top+h+12>height-12)continue;
   const clearance=vertical?uy*(y-top-h/2-6)-ry-h/2-6:ux*(x-left-w/2)-rx-w/2;
   if(clearance<1)continue;
   const blocked=obstacles.some(r=>overlaps(left,top,r));
   const score=(blocked?800:0)+Math.max(0,74-clearance)*6+gap-d+(side===preferred?0:20)
    +Math.abs(vertical?x-left-w/2:y-top-h/2)*.1+Math.hypot(l-left,t-top)*.32;
   if(best&&best.score<=score)continue;
   const sx=vertical?clamp(x-36,left+15,left+w-15):left+w/2+ux*(w/2+14);
   const sy=vertical?top+h/2+6+uy*(h/2+20):top+h/2;
   best={left,top,side,score,sx,sy,tx:x-ux*(rx+10),ty:y-uy*(ry+10),ux,uy};
  }
 }
 return best;
}

const radii={floor:[.78,.42],basket:[.96,1.04],pillow:[.29,.30],koi:[.285,.20]};

export function createFirstFind(root,koiButton,art){
 const holes=Object.fromEntries(Object.keys(radii).map(step=>[step,art.spotlight('ellipse')]));
 const original=koiButton.textContent,accessible=koiButton.getAttribute('aria-label');
 const home=koiButton.parentElement,nextToy=koiButton.nextSibling;
 const hud=[...document.querySelectorAll('#room-toolbar,.collection-panel,#help,#room-home,#keyboard-panel,#guide-skip')];
 let choose=null,step=null,lastPosition='',obstacles,size,arriving=false,finishTimer;
 const resize=new ResizeObserver(()=>{
  lastPosition='';obstacles=null;size=null;
  if(root.dataset.step==='finish')art.measure(innerWidth-40);
 });
 for(const el of hud)resize.observe(el);
 resize.observe(root.parentElement);
 function attachKoi(show){
  // Keep the original discovery button, including its keyboard action.
  if(show&&koiButton.parentElement!==art.box){
   art.box.prepend(koiButton);
   koiButton.replaceChildren(art.text);
   koiButton.setAttribute('aria-label',copy.koi.join(''));
  }else if(!show&&koiButton.parentElement===art.box){
   art.box.prepend(art.text);
   home.insertBefore(koiButton,nextToy);
   koiButton.textContent=original;
   koiButton.setAttribute('aria-label',accessible);
  }
 }
 // The closing line is non-modal. The next action still reaches the room.
 function dismissFinish(){
  if(root.dataset.step!=='finish')return;
  clearTimeout(finishTimer);
  document.removeEventListener('pointerdown',dismissFinish);
  document.removeEventListener('keydown',dismissFinish);
  art.stop();
  root.hidden=true;
  root.dataset.step='';
 }
 function finish(){
  root.prepend(art.layer);
  root.dataset.step='finish';
  root.hidden=false;
  art.box.style.left=art.box.style.top='';
  art.write(['去小屋探索发现更多捏捏吧！']);
  art.measure(innerWidth-40);
  document.addEventListener('pointerdown',dismissFinish);
  document.addEventListener('keydown',dismissFinish);
  finishTimer=setTimeout(dismissFinish,4200);
 }
 function update(state,focus,ready){
  if(!ready||state.activeToy)dismissFinish();
  const next=ready&&choose?choose(state,focus):null;
  // Only closing the guided koi hands the shared drawing layer to the buttons.
  if(next==='controls'){
   choose=null;
   return true;
  }
  if(next===step)return false;
  step=next;
  lastPosition='';size=null;obstacles=null;
  root.dataset.step=step||'';
  root.classList.toggle('arriving',arriving&&step==='floor');
  attachKoi(step==='koi');
  if(!step){
   root.hidden=true;
   art.stop();
   return false;
  }
  if(art.layer.parentElement!==root)root.prepend(art.layer);
  art.write(copy[step],holes[step],arriving?450:130);
  arriving=false;
  return false;
 }
 function place(x,y,width,height,pixelsPerMeter){
  const [radiusX,radiusY]=radii[step];
  const rx=clamp(Math.round(radiusX*pixelsPerMeter),step==='floor'?30:22,width*.26);
  const ry=clamp(Math.round(radiusY*pixelsPerMeter),17,height*.29);
  const position=[x,y,width,height,rx,ry].join(',');
  if(position===lastPosition)return;
  lastPosition=position;
  root.hidden=x<0||y<0||x>width||y>height;
  if(step==='koi')attachKoi(!root.hidden);
  if(root.hidden)return;
  root.style.left=x+'px';
  root.style.top=y+'px';
  if(step==='koi')root.style.setProperty('--spread',Math.max(72,Math.round(.49*pixelsPerMeter))+'px');
  const hole=holes[step];
  for(const [name,value] of Object.entries({cx:x,cy:y,rx,ry}))hole.setAttribute(name,value);
  obstacles??=hud.map(el=>el.getBoundingClientRect()).filter(r=>r.width&&r.height);
  size??=art.measure(width-40);
  const p=guideLayout(step,x,y,width,height,size.w,size.h,rx,ry,obstacles);
  if(!p)return;
  art.box.style.left=p.left+'px';
  art.box.style.top=p.top+'px';
  art.point(p.sx,p.sy,p.tx,p.ty,p.ux,p.uy,!!p.ux);
 }
 return {update,place,finish,get step(){return step},
  start(){choose=createGuideSteps();arriving=true},
  skip(){choose=null;arriving=false}
 };
}
