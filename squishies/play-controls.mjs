import {createHandSession} from '../hand-tracking.mjs?v=0e902d8bd7bc';
export function mountPlayControls(parent, reset, resetLabel, handPlayer) {
 const bar=document.createElement('div');bar.className='room-toy-tools';
 bar.setAttribute('role','group');bar.setAttribute('aria-label','捏捏操作');
 const style=document.createElement('style');
 style.textContent=`
 .room-toy-tools{position:absolute;top:14px;left:14px;z-index:3;display:flex;align-items:center;gap:8px;pointer-events:auto}
 .room-toy-tools>button{display:grid;place-items:center;box-sizing:border-box;width:38px;height:38px;min-width:0;margin:0;padding:0;border:1px solid #d9cebc;border-radius:50%;background:#fffaf0f2;color:#574b3d;cursor:pointer;touch-action:manipulation}
 .room-toy-tools>button:hover:not(:disabled){background:#f3eddd}
 .room-toy-tools>button:focus-visible{outline:2px solid #536b47;outline-offset:2px}
 .room-toy-tools>button:disabled{opacity:.5;cursor:default}
 .room-toy-tools>button[aria-pressed=true]{background:#dce7cf;color:#465f43;border-color:#a5b795}
 .room-hand-video{position:absolute;width:1px;height:1px;opacity:0;pointer-events:none}
 .room-hand-aim{position:absolute;z-index:3;pointer-events:none;box-sizing:border-box;width:16px;height:16px;border:2px solid #fff9ed;border-radius:50%;box-shadow:0 0 0 1px #657959;background:#9aae8277;transform:translate(-50%,-50%)}
 .room-hand-aim.grabbed{background:#647f55}
 .room-hand-notice{position:absolute;top:59px;left:14px;right:auto;z-index:3;max-width:calc(100% - 28px);padding:6px 10px;border-radius:9px;background:#fffaf0f2;color:#574b3d;font:12px/1.5 system-ui,sans-serif;pointer-events:none}
 .room-hand-notice:empty,.room-hand-aim[hidden]{display:none}
 .room-toy-tools svg{display:block;width:19px;height:19px;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}`;
 const svg=paths=>'<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">'+paths+'</svg>';
 reset.type='button';reset.removeAttribute('class');
 reset.setAttribute('aria-label',resetLabel);reset.title=resetLabel;
 reset.innerHTML=svg('<path d="M4 4v5h5"/><path d="M4.5 9a8 8 0 1 1-.3 5"/>');
 bar.append(style,reset);parent.append(bar);
 if(!handPlayer)return;
 const camera=document.createElement('button');camera.type='button';
 camera.innerHTML=svg('<path d="M3 8a2 2 0 0 1 2-2h3l1.5-2h5L16 6h3a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/><circle cx="12" cy="12.5" r="3.5"/>');
 bar.append(camera);
 const video=document.createElement('video');video.className='room-hand-video';video.muted=true;video.playsInline=true;video.setAttribute('aria-hidden','true');
 const notice=document.createElement('span');notice.className='room-hand-notice';notice.setAttribute('role','status');
 parent.append(video,notice);
 const cursors=new Map();
 let state='off',noticeTimer;
 function announce(message){
  clearTimeout(noticeTimer);notice.textContent=message;
  if(message)noticeTimer=setTimeout(()=>{notice.textContent=''},4200);
 }
 function paint(value){
  state=value;camera.dataset.cameraState=value;camera.setAttribute('aria-pressed',String(value!=='off'));
  camera.title=value==='off'?'开启摄像头，隔空捏捏':value==='running'?'关闭摄像头':'取消开启摄像头';
  camera.setAttribute('aria-label',camera.title);
 }
 const session=createHandSession(video,handPlayer,{
  onState({camera:next,message}){
   const changed=next!==state;paint(next);
   if(message)announce(message);
   else if(changed)announce(next==='requesting'?'正在开启摄像头…':next==='running'?'张开拇指和食指，瞄准后捏合。':'');
  },
  onPoint(side,p){
   let cursor=cursors.get(side);
   if(!p){if(cursor)cursor.hidden=true;return}
   if(!cursor){cursor=document.createElement('span');cursor.className='room-hand-aim';cursor.setAttribute('aria-hidden','true');cursors.set(side,cursor);parent.append(cursor)}
   const r=handPlayer.inputRect(),origin=parent.getBoundingClientRect();
   cursor.style.left=(r.left-origin.left+p.x*r.width)+'px';cursor.style.top=(r.top-origin.top+p.y*r.height)+'px';
   cursor.classList.toggle('grabbed',p.grabbing);cursor.hidden=false;
  }
 });
 paint('off');
 camera.onclick=()=>{if(state==='off'){handPlayer.primeAudio?.();session.start()}else session.stop()};
 return {camera,resetInput:session.resetInput,destroy(){
  session.destroy();clearTimeout(noticeTimer);camera.remove();video.remove();notice.remove();for(const c of cursors.values())c.remove();
 }};
}
