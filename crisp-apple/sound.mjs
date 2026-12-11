const types=['press','crack','cluster','peel','land','core'];

export function createAudio() {
  let ctx, master, enabled=true, lastCrack=-Infinity,lastPeel=-Infinity;
  const pcm=new Map();
  const bank=new Map();
  const voices=new Set();
  const prepare=Promise.all(types.flatMap(type=>Array.from({length:4},async (_,i)=>{
    try {
      const url=new URL(`./sound/${type}-${i}.wav`,import.meta.url);
      const response=await fetch(url);
      if(!response.ok) return;
      pcm.set(`${type}-${i}`,new DataView(await response.arrayBuffer()));
    } catch (err) {
      console.warn('Apple sample unavailable',type,i,err.message);
    }
  })));

  function unlock() {
    if (!enabled) return;
    try {
      const Ctor=window.AudioContext||window.webkitAudioContext;
      if(!Ctor) return;
      if(!ctx) {
        ctx=new Ctor();
        master=ctx.createGain();
        master.gain.value=.76;
        master.connect(ctx.destination);
      }
      if(ctx.state!=='running') ctx.resume().catch(()=>{});
    } catch (err) {
      console.warn('Apple audio unavailable',err.message);
    }
  }

  function silence() {
    for (const voice of voices) {
      try {voice.stop();} catch {}
    }
    voices.clear();
    lastCrack=lastPeel=-Infinity;
  }

  // The sample generator writes mono PCM16 with a 44-byte WAV header.
  function getBuffer(key) {
    if (bank.has(key)) return bank.get(key);
    const wave=pcm.get(key);
    if (!wave || wave.byteLength<=44) return null;
    const count=(wave.byteLength-44)/2;
    const buffer=ctx.createBuffer(1,count,wave.getUint32(24,true));
    const channel=buffer.getChannelData(0);
    for(let i=0;i<count;i++) channel[i]=wave.getInt16(44+2*i,true)/32768;
    bank.set(key,buffer);
    return buffer;
  }

  function play(type,amount=1,delay=0) {
    if (!enabled || !ctx || ctx.state==='closed' || voices.size>=9) return;
    const index=Math.floor(Math.random()*4);
    const buffer=getBuffer(`${type}-${index}`) || getBuffer(`${type}-0`);
    if(!buffer) return;
    const source=ctx.createBufferSource(), gain=ctx.createGain();
    source.buffer=buffer;
    source.playbackRate.value=.94+Math.random()*.12;
    gain.gain.value=amount*(.88+Math.random()*.18);
    source.connect(gain);
    gain.connect(master);
    voices.add(source);
    source.onended=()=>{voices.delete(source);source.disconnect();gain.disconnect();};
    source.start(ctx.currentTime+delay);
  }

  function fracture(cracked,peeled,impact=false) {
    if (!enabled || !ctx) return;
    const time=ctx.currentTime;
    if (cracked && (impact || time-lastCrack>.043)) {
      play(cracked>=3 && !impact?'cluster':'crack',impact?1:Math.min(.92,.68+cracked*.085));
      if (cracked===2) play('crack',.43,.036);
      lastCrack=time;
    }
    if (peeled && (impact || time-lastPeel>.063)) {
      play('peel',Math.min(.70,.48+peeled*.09));
      lastPeel=time;
    }
  }

  return {prepare,unlock,play,fracture,silence,toggle(){
    enabled=!enabled;
    if (!enabled) silence();
    return enabled;
  }};
}
