// Visual-only presets. Colors are interpolated in linear light, independent of game state.
const rgb=hex=>hex.replace('#','').match(/../g).map(v=>{const s=parseInt(v,16)/255;return s<=.04045?s/12.92:((s+.055)/1.055)**2.4});
const preset=(p)=>Object.freeze({...p,position:Object.freeze(p.position),target:Object.freeze(p.target),...Object.fromEntries(['background','skyTop','skyBottom','keyColor','fillColor','rimColor','hemiColor','groundColor'].map(k=>[k,Object.freeze(rgb(p[k]))]))});
export const ATMOSPHERES=Object.freeze({
 day:preset({background:'#F8F5F0',skyTop:'#C8E3DF',skyBottom:'#F9F8E8',keyColor:'#FFF5E3',fillColor:'#DBEFFF',rimColor:'#FFF4E8',hemiColor:'#F3FAFF',groundColor:'#C5B5AA',key:3.3,fill:.38,rim:.45,hemi:.70,environment:.55,exposure:.96,position:[8,6.3,1],target:[0,0,0],rain:0,snow:0,night:0,cloud:.35,lamp:0}),
 rain:preset({background:'#DBE2EC',skyTop:'#7F92A9',skyBottom:'#C6D1DC',keyColor:'#D6E7F5',fillColor:'#D1E1F4',rimColor:'#DDE6FA',hemiColor:'#DCE8F5',groundColor:'#A8A5AE',key:.65,fill:.34,rim:.20,hemi:.72,environment:.36,exposure:.94,position:[8,8,2],target:[0,0,0],rain:1,snow:0,night:0,cloud:1,lamp:1.4}),
 snow:preset({background:'#E6ECF4',skyTop:'#A8BFD8',skyBottom:'#EFF4F9',keyColor:'#EFF5FF',fillColor:'#DBE9FF',rimColor:'#E5EFFF',hemiColor:'#ECF4FF',groundColor:'#CAD5E2',key:1.35,fill:.44,rim:.32,hemi:.85,environment:.50,exposure:1,position:[8,7,1],target:[0,0,0],rain:0,snow:1,night:0,cloud:.72,lamp:1.2}),
 sunset:preset({background:'#EDDBD5',skyTop:'#C3A4CC',skyBottom:'#FFCF9F',keyColor:'#FFC18C',fillColor:'#B9C6ED',rimColor:'#FFE2BF',hemiColor:'#E9CFDA',groundColor:'#BCA0A4',key:3.7,fill:.19,rim:.25,hemi:.43,environment:.35,exposure:.96,position:[9,4,-1],target:[-2,.2,2],rain:0,snow:0,night:0,cloud:.30,lamp:1.3}),
 night:preset({background:'#343C59',skyTop:'#18243F',skyBottom:'#56658A',keyColor:'#A7C7FF',fillColor:'#9BACDA',rimColor:'#C0D5FF',hemiColor:'#B7C6EC',groundColor:'#727692',key:.38,fill:.11,rim:.20,hemi:.28,environment:.14,exposure:.94,position:[8,6,1],target:[0,0,0],rain:0,snow:0,night:1,cloud:.08,lamp:4.8})
});
function clone(t){return Object.fromEntries(Object.entries(t).map(([k,v])=>[k,Array.isArray(v)?[...v]:v]))}
export function createAtmosphereTransition(initial='day',duration=1.8){
 if(!ATMOSPHERES[initial])throw Error('Unknown atmosphere');
 let from=clone(ATMOSPHERES[initial]),to=from,started=-duration;
 function sample(now){const u=Math.max(0,Math.min(1,(now-started)/duration)),w=u*u*(3-2*u);if(u===1)return clone(to);return Object.fromEntries(Object.entries(to).map(([k,v])=>[k,Array.isArray(v)?v.map((n,i)=>from[k][i]+(n-from[k][i])*w):from[k]+(v-from[k])*w]))}
 return{sample,select(id,now,immediate=false){if(!ATMOSPHERES[id])throw Error('Unknown atmosphere');from=sample(now);to=ATMOSPHERES[id];started=immediate?-Infinity:now}};
}
