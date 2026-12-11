// Rounded, quiet toy feedback. Jelly contains no broadband noise.
export const SOFT_SOUNDS=Object.freeze({
 squish:Object.freeze({peak:.13,attack:.025,hold:.065,end:.30,frequencies:Object.freeze([210,165,180]),noise:false}),
 release:Object.freeze({peak:.11,attack:.03,hold:.055,end:.32,frequencies:Object.freeze([185,220,165]),noise:false}),
 switch:Object.freeze({peak:.045,attack:.035,hold:.035,end:.22,frequencies:Object.freeze([230,210,195]),noise:false}),
 restore:Object.freeze({peak:.06,attack:.045,hold:.045,end:.30,frequencies:Object.freeze([190,220,190]),noise:false})
});
export function playSoftFeedback(context,type,power=1,destination=context.destination){
 const p=SOFT_SOUNDS[type]||SOFT_SOUNDS.switch,now=context.currentTime,level=Math.max(0,Math.min(1,Number.isFinite(power)?power:1));
 const filter=context.createBiquadFilter();filter.type='lowpass';filter.frequency.value=950;filter.Q.value=.45;filter.connect(destination);
 // A very faint second layer adds roundness without a noisy attack.
 for(const [ratio,mix,delay] of [[1,1,0],[2,.25,.012]]){
  const osc=context.createOscillator(),gain=context.createGain(),t=now+delay;osc.type='sine';osc.frequency.setValueAtTime(p.frequencies[0]*ratio,t);osc.frequency.exponentialRampToValueAtTime(p.frequencies[1]*ratio,t+p.end*.48);osc.frequency.exponentialRampToValueAtTime(p.frequencies[2]*ratio,t+p.end);
  gain.gain.setValueAtTime(.00001,t);gain.gain.linearRampToValueAtTime(Math.max(.00001,p.peak*mix*level),t+p.attack);gain.gain.linearRampToValueAtTime(Math.max(.00001,p.peak*mix*level*.82),t+p.attack+p.hold);gain.gain.exponentialRampToValueAtTime(.003,t+p.end-.035);gain.gain.linearRampToValueAtTime(.00001,t+p.end);osc.connect(gain).connect(filter);osc.start(t);osc.stop(t+p.end+.015);osc.onended=()=>{osc.disconnect();gain.disconnect();if(ratio===2)filter.disconnect()};
 }
}
export function playSoftCrack(context,power=1,destination=context.destination){
 const now=context.currentTime,length=.095,buffer=context.createBuffer(1,Math.ceil(context.sampleRate*length),context.sampleRate),data=buffer.getChannelData(0);for(let i=0;i<data.length;i++){const t=i/data.length;data[i]=(Math.random()*2-1)*Math.sin(Math.PI*t)**2}
 const source=context.createBufferSource(),filter=context.createBiquadFilter(),gain=context.createGain();source.buffer=buffer;filter.type='lowpass';filter.frequency.value=1400;filter.Q.value=.5;gain.gain.setValueAtTime(.00001,now);gain.gain.linearRampToValueAtTime(.075*Math.max(0,Math.min(1,power)),now+.016);gain.gain.exponentialRampToValueAtTime(.00001,now+length);source.connect(filter).connect(gain).connect(destination);source.start(now);source.onended=()=>{source.disconnect();filter.disconnect();gain.disconnect()};
}
