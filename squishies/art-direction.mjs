// Palette 02 selected by PM: clear, soft jelly colors.
export const ART_REVISION='house-hands-20261104-v19-ready';
export const PALETTES=Object.freeze([
 {name:'蜜桃粉',body:'#F39CB5'},
 {name:'奶芒黄',body:'#F7C96A'},
 {name:'薄荷绿',body:'#A8D8BE'},
 {name:'晴空蓝',body:'#A4CDE6'},
 {name:'葡萄紫',body:'#C2B1E2'}
].map(Object.freeze));

// The selected palette is a style reference; each character can use natural colors.
export function getPalettes(face){
 if(face==='burger')return PALETTES.map((p,i)=>i===1?{name:'烘焙橙',body:'#EC9B62'}:p);
 if(face==='pumpkin')return PALETTES.map((p,i)=>i===1?{name:'南瓜橙',body:'#EF8C36'}:p);
 return PALETTES;
}
