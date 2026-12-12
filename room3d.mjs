import {RectAreaLightUniformsLib} from './vendor/three/lights/RectAreaLightUniformsLib.js';
import * as T from './vendor/three/three.module.js';
import {GLTFLoader} from './vendor/three/loaders/GLTFLoader.js';
import {mergeGeometries} from './vendor/three/utils/BufferGeometryUtils.js';
import {TOYS} from './core.mjs?v=f2e21c7dda84';
import {buildRoomModel} from './room-model.mjs?v=7b4ee8834523';
import {createBedMotion,pillowDentWeight,pillowHitFromLocal,pillowBodyScore,foldedQuiltPoint} from './bed-motion.mjs?v=basket-soft-cushions-20261115-v49';
import {createAtmosphereTransition} from './room-atmospheres.mjs?v=furniture-detail-20261113-v22';
import {createRoomView,roomActionStep,ROOM_ZONES,roomFloorZone,roomDragMode} from './room-camera.mjs?v=fdad16c5f447';
// Only visible meshes contribute. This excludes hidden procedural substitutes
// but includes the transparent repeat-sweep patch after the dirt disappears.
function visibleBounds(node,relativeTo){
 const bounds=new T.Box3(),box=new T.Box3(),matrix=new T.Matrix4();
 node.updateWorldMatrix(true,true);
 node.traverseVisible(o=>{
  if(!o.isMesh||o.userData.decorativeOverlay)return;
  if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();
  matrix.copy(o.matrixWorld);if(relativeTo)matrix.premultiply(relativeTo);
  bounds.union(box.copy(o.geometry.boundingBox).applyMatrix4(matrix));
 });
 return bounds;
}
export function careHit(ray,target,padding){
 const bounds=visibleBounds(target);
 return !bounds.isEmpty()&&ray.intersectsBox(bounds.expandByScalar(padding));
}
export function carriedToolPose(node,camera,cursor,depth,orientation,bounds,height,gripOffset=null){
 // Screen-space travel on the original depth plane preserves apparent scale.
 const halfHeight=depth*Math.tan(T.MathUtils.degToRad(camera.fov/2)),halfWidth=halfHeight*camera.aspect;
 if(gripOffset){
  const x=T.MathUtils.clamp((cursor.x+gripOffset.x)*halfWidth,-halfWidth-bounds.min.x,halfWidth-bounds.max.x);
  const y=T.MathUtils.clamp((cursor.y+gripOffset.y)*halfHeight,-halfHeight-bounds.min.y,halfHeight-bounds.max.y);
  node.position.set(x,y,-depth).applyMatrix4(camera.matrixWorld);
  node.quaternion.copy(camera.quaternion).multiply(orientation);return;
 }
 const gap=10*2*halfHeight/Math.max(1,height);
 const x=cursor.x*halfWidth,y=cursor.y*halfHeight;
 const right=x+gap+bounds.max.x-bounds.min.x<=halfWidth;
 const offsetX=right?gap-bounds.min.x:-gap-bounds.max.x;
 const centerY=(bounds.min.y+bounds.max.y)/2;
 node.position.set(x+offsetX,T.MathUtils.clamp(y-centerY,-halfHeight-bounds.min.y,halfHeight-bounds.max.y),-depth).applyMatrix4(camera.matrixWorld);
 node.quaternion.copy(camera.quaternion).multiply(orientation);
}

// Rectangular area lights have no shadow map in WebGL. Intersect the light
// segment with the actual mezzanine footprint to keep the slab opaque to the
// indirect wall light; rays passing the open edge are allowed through.
const slabLightChunk=T.ShaderChunk.lights_fragment_begin.replace('rectAreaLight = rectAreaLights[ i ];',`rectAreaLight = rectAreaLights[ i ];
  {
   vec3 receiver = cameraPosition + geometryPosition * mat3(viewMatrix);
   vec3 source = cameraPosition + rectAreaLight.position * mat3(viewMatrix);
   if(receiver.y < 3.18 && source.y > 3.25){
    float crossing=(3.20-receiver.y)/(source.y-receiver.y);
    vec2 slabHit=mix(receiver.xz,source.xz,crossing);
    vec2 edge=min(slabHit-vec2(-5.75,-4.),vec2(1.35,.65)-slabHit);
    rectAreaLight.color *= 1.-smoothstep(-.08,.08,min(edge.x,edge.y));
   }
  }`);
function applySlab(shader){shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_begin>',slabLightChunk)}
const slabShaderKey=()=>'bedroom-area-with-mezzanine';
function includeMezzanineOcclusion(root){
 root.traverse(o=>{if(!o.isMesh)return;for(const m of [].concat(o.material)){
  if(!m?.isMeshStandardMaterial||m.onBeforeCompile===applySlab)continue;
  m.onBeforeCompile=applySlab;m.customProgramCacheKey=slabShaderKey;m.needsUpdate=true;
 }});

}
export function mountRoom3D(canvas,{firstFind,onObject,onToy,onBonus,onHint,onMiss,onFloor,onFocusChange,onLightsChange,onBedGesture,onDetailChange}={}){
 RectAreaLightUniformsLib.init();
 const scene=new T.Scene();scene.background=new T.Color('#F8F5F0');
 const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false});renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.8));renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.NeutralToneMapping;renderer.toneMappingExposure=1.0;
 const camera=new T.PerspectiveCamera(36,1,.1,100),controller=createRoomView();let aspect=1,state=null,frame,last=0,down=null,hover=null,disposed=false,lightSignature='',floorClickTimer=null;
 // Local studio reflections. The panels are reflected by objects, never drawn
 // over the game canvas, so highlights move across surfaces as the view changes.
 const studio=new T.Scene();studio.background=new T.Color('#767980');
 const studioGeometry=new T.PlaneGeometry(1,1),studioMaterials=[];
 function panel(position,w,h,power){const m=new T.MeshBasicMaterial({color:new T.Color().setRGB(power,power,power),toneMapped:false});studioMaterials.push(m);const p=new T.Mesh(studioGeometry,m);p.position.set(...position);p.scale.set(w,h,1);p.lookAt(0,0,0);studio.add(p)}
 panel([-4,6,6],4.5,3,4);panel([5,3,2],2,4,2.6);panel([0,7,-1],3,3,2.8);panel([-3,3,6],1.1,1.8,4.5);
 const pmrem=new T.PMREMGenerator(renderer),environment=pmrem.fromScene(studio,.035,.1,50,{size:128});pmrem.dispose();studioGeometry.dispose();for(const m of studioMaterials)m.dispose();
 scene.environment=environment.texture;scene.environmentIntensity=.6;
 const model=buildRoomModel();scene.add(model.root);includeMezzanineOcclusion(model.root);
 const gltfLoader=new GLTFLoader(),fineMaterials=new Map();
 // Refined exports share identical named surfaces. Reuse them to keep the
 // whole house within a practical GPU texture budget; lamp controls clone
 // their emissive shade later, retaining independent light switches.
 function reuseFineMaterials(asset){asset.traverse(o=>{if(!o.isMesh||!o.material?.name?.startsWith('Fine '))return;const material=o.material,key=material.name;if(fineMaterials.has(key)){o.material=fineMaterials.get(key);if(o.material!==material)material.dispose()}else fineMaterials.set(key,material)})}

 const canLayer=1; // Second camera pass shows the carried can over furniture using the room lights.
 const toolOverlay=new T.Scene();toolOverlay.environment=environment.texture;toolOverlay.environmentIntensity=.6;
 toolOverlay.add(new T.HemisphereLight('#FFFFFF','#9AA486',2.1));const toolLight=new T.DirectionalLight('#FFF8E8',2.3);toolLight.position.set(-3,6,5);toolOverlay.add(toolLight);
 const toolHomes=new Map(['watering_can','broom'].map(id=>{const node=model.actions.get(id);return[id,{node,parent:node.parent,position:node.position.clone(),rotation:node.quaternion.clone(),scale:node.scale.clone()}]}));
 let carried=null,grabCursor=null;const cursorPosition=new T.Vector2();
 function syncCarriedTool(){
  const next=state?.screen==='room'&&!state.activeToy?state?.heldTool:null;
  if(carried===next)return;
  if(carried){const h=toolHomes.get(carried);h.parent.add(h.node);h.node.position.copy(h.position);h.node.quaternion.copy(h.rotation);h.node.scale.copy(h.scale)}
  carried=next;if(carried){
   const h=toolHomes.get(carried);
   h.homeBounds=visibleBounds(h.node);
   const origin=h.node.getWorldPosition(new T.Vector3()).applyMatrix4(camera.matrixWorldInverse);
   h.depth=Math.max(camera.near,-origin.z);
   h.gripOffset=null;
   if(carried==='watering_can'&&grabCursor){const p=h.node.getWorldPosition(new T.Vector3()).project(camera);h.gripOffset=new T.Vector2(p.x,p.y).sub(grabCursor)}
   h.orientation=camera.quaternion.clone().invert().multiply(h.node.getWorldQuaternion(new T.Quaternion()));
   const local=new T.Matrix4().makeTranslation(-origin.x,-origin.y,-origin.z).multiply(camera.matrixWorldInverse);
   h.bounds=visibleBounds(h.node,local);
   if(carried==='watering_can'){
    scene.attach(h.node);
    h.node.traverse(o=>{if(o.isMesh)o.layers.enable(canLayer)});
   }else toolOverlay.attach(h.node);
   const r=canvas.getBoundingClientRect();canvas.dataset.toolPosition=`${Math.round((cursorPosition.x+1)*r.width/2)},${Math.round((1-cursorPosition.y)*r.height/2)}`}
  canvas.dataset.heldTool=carried||'';canvas.style.cursor=carried?'crosshair':'grab';
 }
 function trackTool(e){const r=canvas.getBoundingClientRect();cursorPosition.set((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2);if(carried)canvas.dataset.toolPosition=`${Math.round(e.clientX-r.left)},${Math.round(e.clientY-r.top)}`}
 function poseCarriedTool(){
  if(!carried)return;
  const h=toolHomes.get(carried);
  carriedToolPose(h.node,camera,cursorPosition,h.depth,h.orientation,h.bounds,canvas.clientHeight,h.gripOffset);
 }
 const bedMotion=createBedMotion();let cornerMeshes=[],cornerSide=1,pillowBody=null,pillowBaseline=null,pillowBounds=null,pillowMidY=0,pillowHit={x:0,z:0},previousDent=0,previousFold=0;
 const detailDrawers=Object.fromEntries([['vanity-drawer',.43]].map(([id,travel])=>[id,{node:model.root.getObjectByName(id),travel,open:false}]));
 // A group counts only once its meshes have been installed. Keep failed
 // groups queued so a retry doesn't duplicate meshes or reset the camera.
 const pendingDetails=new Map();
 let detailsInstalled=false,firstDraw;
 async function loadDetails(onProgress){
  if(detailsInstalled)return;
  const results=await Promise.allSettled([...pendingDetails].map(async ([flag,install])=>{
   canvas.dataset[flag]='loading';
   try{await install()}
   catch(error){canvas.dataset[flag]='failed';throw error}
   if(disposed)return;
   pendingDetails.delete(flag);
   onProgress(totalDetails-pendingDetails.size,totalDetails);
  }));
  const failure=results.find(result=>result.status==='rejected');
  if(failure)throw failure.reason;
  detailsInstalled=true;
  syncCarriedTool();
  await new Promise(resolve=>{firstDraw=resolve});
 }
 function placeBlenderFurniture(holderName,assetName,flag,scale=1){
  const names=Array.isArray(holderName)?holderName:[holderName],holders=[];model.root.traverse(o=>{if(names.includes(o.name))holders.push(o)});const anchored=names.every(name=>holders.some(holder=>holder.name===name));if(!anchored)throw Error('Missing room anchor: '+assetName);
  const assetVersion=assetName==='wall-shelf-styling'?'bdeb37c72d3d':assetName==='bedroom-art'?'f9eff9300e4c':assetName==='bedroom-vanity'?'ca50ee5f4e35':assetName==='entry-bench'?'5d28c447fb1d':assetName==='spiral-stair'?'48d6e913ba5d':assetName==='upper-plant'?'2bd5f3bb27df':assetName==='landing-runner'?'e6b33da2f3cc':assetName==='mezzanine-rails'?'9d9097840556':assetName==='broom'?'stair-broom-20261209-r1':['bedroom-plush-rug','headboard-cove','bedroom-arc-lamp','bedroom-coat-rack'].includes(assetName)?'short-arc-20261209-r1':'whole-house-20261206';
  const url=new URL(`./assets/blender/${assetName}.glb?v=${assetVersion}`,import.meta.url).href;
  function install({scene:asset}){
   if(disposed)return;
   reuseFineMaterials(asset);
   asset.name=`blender-${assetName}`;asset.scale.setScalar(scale);
   if(assetName==='spiral-stair'){
    // GLTFLoader sanitizes spaces in node names. Only the board is a floor target.
    const board=asset.getObjectByName('Oak_triangular_landing_infill')??asset.getObjectByName('Oak triangular landing infill');
    board?.traverse(o=>{if(o.isMesh)o.userData.floorReset=true});
    canvas.dataset.stairInfill=board?'blender-glb':'missing-infill';
    canvas.dataset.infillHandrail=asset.getObjectByName('Landing_infill_round_handrail')?'blender-glb':'missing';
   }
   asset.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=!assetName.startsWith('hanging-basket-pillow');
    if(['ground-shell','mezzanine-slab','landing-runner'].includes(assetName))o.userData.floorReset=true;
    if(assetName==='mezzanine-rails'&&o.name.toLowerCase().includes('landing')&&o.name.toLowerCase().includes('threshold'))o.userData.floorReset=true;
    if(assetName==='mezzanine-rails'&&o.material.name.includes('safety glass')){
     o.userData.decorativeOverlay=true;o.castShadow=false;o.receiveShadow=false;
     o.material=o.material.clone();o.material.transparent=true;o.material.depthWrite=false;o.material.side=T.DoubleSide;
    }
    if(assetName==='wall-shelf-styling'&&o.material.name==='Fine shelf glass')o.castShadow=false;
    if(assetName==='window-frame'&&o.material.name.includes('Window glazing')){
     o.userData.decorativeOverlay=true;o.castShadow=false;o.receiveShadow=false;
     o.material=o.material.clone();o.material.transparent=true;o.material.depthWrite=false;o.material.side=T.DoubleSide;
    }
    if(assetName==='glass-display-cabinet'&&o.material.name.includes('glass')){o.userData.decorativeOverlay=true;o.castShadow=false;o.material=o.material.clone();o.material.transparent=true;o.material.depthWrite=false;o.material.side=T.DoubleSide}
    if(['oval-rug','landing-runner','bedroom-plush-rug'].includes(assetName)){o.castShadow=false;o.material=o.material.clone();o.material.side=T.DoubleSide}
    if(assetName==='sheer-curtain-panel'){
     o.castShadow=false;o.receiveShadow=false;o.userData.curtainFabric=true;
     o.material=o.material.clone();o.material.side=T.DoubleSide;o.material.transparent=true;o.material.depthWrite=false;
     if(o.material.name.includes('gauze'))o.material.opacity=.70;
    }
   }});
   if(['headboard-cove','bedroom-arc-lamp'].includes(assetName))model.attachLampVisual('lamp',asset);
   if(assetName==='floor-lamp')model.attachLampVisual('floor_lamp',asset);
   for(const [index,holder] of holders.entries()){for(const child of holder.children)child.visible=false;holder.add(index?asset.clone(true):asset)}
   if(assetName==='oval-rug')model.attachRugVisual(asset);
   includeMezzanineOcclusion(asset);canvas.dataset[flag]='blender-glb';canvas.dataset.materialSurfaces=String(fineMaterials.size);
  }
  pendingDetails.set(flag,async()=>install(await gltfLoader.loadAsync(url)));
 }
 placeBlenderFurniture('dressing-stool','mint-stool','stool',.9);
 placeBlenderFurniture('coffee-table-structure','coffee-table','coffeeTable');
 placeBlenderFurniture('armchair','sage-armchair','armchair');
 placeBlenderFurniture('living-ottoman','living-ottoman','ottoman');
 placeBlenderFurniture('reading-bench','reading-bench','readingBench');
 placeBlenderFurniture('nook-table-structure','nook-table','nookTable');
 placeBlenderFurniture('nook-stool','nook-stool','nookStool');
 placeBlenderFurniture('entry-bench','entry-bench','entryBench');
 placeBlenderFurniture('bedroom-plush-rug','bedroom-plush-rug','bedroomPlushRug');
 placeBlenderFurniture('bedroom-coat-rack','bedroom-coat-rack','coatRack');
 placeBlenderFurniture('headboard-cove-structure','headboard-cove','headboardCove');
 placeBlenderFurniture('bedroom-arc-lamp-structure','bedroom-arc-lamp','bedroomArcLamp');
 placeBlenderFurniture('vanity-structure','bedroom-vanity','vanity');
 placeBlenderFurniture('vanity-drawer','vanity-drawer','vanityDrawer');
 placeBlenderFurniture('reading-shelf-structure','reading-shelf','readingShelf');
 placeBlenderFurniture('study-desk-drawer-structure','study-desk-drawer','studyDrawer');
 placeBlenderFurniture('hanging-basket-stand-structure','hanging-basket-stand','basketStand');
 placeBlenderFurniture('hanging-basket-shell','hanging-basket-shell','basketShell');
 placeBlenderFurniture('hanging-basket-seat','hanging-basket-seat','basketSeat');
 placeBlenderFurniture('hanging-basket-pillow-left','hanging-basket-pillow-left','basketLeftPillow');
 placeBlenderFurniture('hanging-basket-pillow-right','hanging-basket-pillow-right','basketRightPillow');
 placeBlenderFurniture('sofa-structure','sofa-structure','sofa');
 placeBlenderFurniture('sofa-movable-cushion','sofa-cushion','sofaCushion');
 placeBlenderFurniture('wardrobe-structure','wardrobe-shell','wardrobeShell');
 placeBlenderFurniture('wardrobe-door-panel','wardrobe-door','wardrobeDoor');
 placeBlenderFurniture('wardrobe-drawer-structure','wardrobe-drawer','wardrobeDrawer');
 placeBlenderFurniture('floor-lamp-structure','floor-lamp','floorLamp');
 placeBlenderFurniture('ground-architecture','ground-shell','groundArchitecture');
 placeBlenderFurniture('wall-architecture','rear-walls','wallArchitecture');
 placeBlenderFurniture('mezzanine-structure','mezzanine-slab','mezzanineArchitecture');
 placeBlenderFurniture('mezzanine-rail-structure','mezzanine-rails','mezzanineRails');
 placeBlenderFurniture('stairs','spiral-stair','spiralStair');
 placeBlenderFurniture('window-frame-structure','window-frame','windowFrame');
 placeBlenderFurniture(['left-curtain-panel','right-curtain-panel'],'sheer-curtain-panel','sheerCurtain');
 for(let i=1;i<=8;i++)placeBlenderFurniture(`wardrobe-garment-${i}`,`garment-${i}`,`garment${i}`);
 for(let i=1;i<=4;i++)placeBlenderFurniture(`shelf-book-${i}`,`shelf-book-${i}`,`shelfBook${i}`);
 for(const [holder,asset,flag] of [
  ['wardrobe-towels','towel-stack','towels'],['wardrobe-rail-structure','wardrobe-rail','wardrobeRail'],
  ['landing-rug','landing-runner','landingRug'],['living-rug','oval-rug','rug'],['coffee-table-styling','coffee-table-styling','coffeeStyling'],
  ['bedroom-wall-panel','bedroom-wall-panel','bedroomWallPanel'],
  ['reading-wall-panel','reading-wall-panel','readingWallPanel'],['bedroom-art','bedroom-art','bedroomArt'],
  ['wall-shelf-styling','wall-shelf-styling','wallShelfStyling'],
  ['upper-plant','upper-plant','upperPlant'],['floor-plant-structure','floor-plant-structure','floorPlant'],
  ['gardenia-living','gardenia-bloom','gardeniaLiving'],['watering_can','watering-can','wateringCan'],
  ['broom','broom','broom'],['dust-stain','dust','dust']
 ])placeBlenderFurniture(holder,asset,flag);
 for(const [id,toy] of Object.entries(TOYS)){
  const holder=model.toys.get(id),flag=`toy${id[0].toUpperCase()}${id.slice(1)}`;
  if(!holder)throw Error('Missing toy anchor: '+id);
  if(!toy.model){canvas.dataset[flag]='procedural';continue}
  pendingDetails.set(flag,async()=>{
   const {scene:asset}=await gltfLoader.loadAsync(new URL(toy.model,import.meta.url).href);
   if(disposed)return;
   // In the room the toy is intact. Batch shell pieces by material for the miniature view.
   asset.updateMatrixWorld(true);
   const batches=new Map(),sourceGeometries=new Set(),display=new T.Group();
   asset.traverse(o=>{
    if(!o.isMesh)return;
    sourceGeometries.add(o.geometry);
    const geometry=o.geometry.clone();geometry.morphAttributes={};geometry.applyMatrix4(o.matrixWorld);
    if(!batches.has(o.material))batches.set(o.material,[]);
    batches.get(o.material).push(geometry);
   });
   for(const [material,parts] of batches){
    const geometry=mergeGeometries(parts);
    if(geometry){for(const part of parts)part.dispose()}
    for(const part of geometry?[geometry]:parts){
     const mesh=new T.Mesh(part,material);mesh.castShadow=true;display.add(mesh);
    }
   }
   for(const geometry of sourceGeometries)geometry.dispose();
   const bounds=new T.Box3().setFromObject(display),center=bounds.getCenter(new T.Vector3());
   const size=bounds.getSize(new T.Vector3()),scale=2/Math.max(size.x,size.y,size.z);
   display.name=`blender-crisp-${toy.shape}`;display.scale.setScalar(scale);display.position.copy(center).multiplyScalar(-scale);
   holder.add(display);canvas.dataset[flag]='blender-glb';
  });
 }
 function placeInteractiveBed(){
  const bed=model.root.getObjectByName('bed'),oldPillow=model.root.getObjectByName('bed-pillow'),blanket=model.root.getObjectByName('bed-blanket'),pillow=model.root.getObjectByName('bed-pillow-model');
  if(!bed||!oldPillow||!blanket||!pillow)throw Error('Missing bed anchor');
  const assets=['upholstered-bed','bed-quilt-lower','bed-quilt-upper','bed-pillow'];
  pendingDetails.set('bed',async()=>{
   const [base,lower,upper,cushion]=await Promise.all(assets.map(name=>gltfLoader.loadAsync(new URL(`./assets/blender/${name}.glb?v=whole-house-20261206`,import.meta.url).href)));
   if(disposed)return;
   for(const glb of [base,lower,upper,cushion]){reuseFineMaterials(glb.scene);includeMezzanineOcclusion(glb.scene)}
   for(const glb of [base,lower,upper,cushion])glb.scene.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}});
   for(const child of bed.children)child.visible=false;
   for(const child of oldPillow.children)child.visible=false;
   base.scene.name='blender-bed-base';bed.add(base.scene);
   lower.scene.name='blender-bed-quilt-lower';blanket.add(lower.scene);
   lower.scene.traverse(o=>{if(o.isMesh){o.geometry=o.geometry.clone();cornerMeshes.push({mesh:o,baseline:Float32Array.from(o.geometry.attributes.position.array)})}});
   upper.scene.name='blender-bed-quilt-upper';blanket.add(upper.scene);
   cushion.scene.name='blender-bed-pillow';pillow.add(cushion.scene);
   // A thin piping seam has many more vertices than the cloth body. Select
   // the mesh with genuine volume so the click deforms the pillow surface.
   let bodyVolume=0;cushion.scene.traverse(o=>{if(!o.isMesh)return;o.geometry.computeBoundingBox();const score=pillowBodyScore(o.geometry.boundingBox);if(score>bodyVolume){bodyVolume=score;pillowBody=o}});
   if(pillowBody?.isMesh){pillowBody.geometry=pillowBody.geometry.clone();pillowBody.geometry.computeBoundingBox();pillowBounds=pillowBody.geometry.boundingBox;pillowMidY=(pillowBounds.min.y+pillowBounds.max.y)/2;pillowHit={x:(pillowBounds.min.x+pillowBounds.max.x)/2,z:(pillowBounds.min.z+pillowBounds.max.z)/2};pillowBaseline=Float32Array.from(pillowBody.geometry.attributes.position.array);canvas.dataset.pillowBodyVertices=String(pillowBody.geometry.attributes.position.count)}
   canvas.dataset.bed='blender-glb';canvas.dataset.blanket='closed';canvas.dataset.blanketCorner='right';canvas.dataset.pillow=pillowBody?'ready':'unavailable';
  });
 }
 placeInteractiveBed();
 const totalDetails=pendingDetails.size;
 function bedGesture(id,hit){
  if(!['bed-focus','bed-blanket','bed-pillow'].includes(id))return false;
  const now=performance.now()/1000,near=controller.focusKey==='bed'&&controller.sample(now).distance<5.5;
  if(!near){if(controller.focusKey!=='bed')focusObject('bed');canvas.dataset.bedStep='approaching';onBedGesture?.('bed-focus');return 'focus'}
  canvas.dataset.bedStep='ready';
  if(id==='bed-focus')return 'focus';
  if(id==='bed-blanket'){
   if(!cornerMeshes.length)return false;
   const open=bedMotion.toggleBlanket();if(open&&hit?.point){const local=model.root.getObjectByName('bed-blanket').worldToLocal(hit.point.clone());cornerSide=local.x<0?-1:1}
   canvas.dataset.blanketCorner=cornerSide<0?'left':'right';canvas.dataset.blanket=open?'opening':'closing';onBedGesture?.(id,open);return 'action';
  }
  if(id==='bed-pillow'){
   if(!pillowBody)return false;
   if(hit?.point){const local=pillowBody.worldToLocal(hit.point.clone());pillowHit=pillowHitFromLocal(local,pillowBounds)}else pillowHit={x:(pillowBounds.min.x+pillowBounds.max.x)/2,z:(pillowBounds.min.z+pillowBounds.max.z)/2};
   bedMotion.pressPillow();canvas.dataset.pillow='pressed';canvas.dataset.pillowDentPeak='0';onBedGesture?.(id);return 'action';
  }
  return false;
 }
 const hemi=new T.HemisphereLight('#FFFFFF','#B8B0C2',.5);scene.add(hemi);
 const light=new T.DirectionalLight('#FFF9F1',2.7);light.position.set(-4.5,7.5,5);light.castShadow=true;light.shadow.mapSize.set(2048,2048);Object.assign(light.shadow.camera,{left:-8,right:8,top:8,bottom:-8,near:.5,far:24});light.shadow.bias=-.00015;light.shadow.normalBias=.014;light.shadow.radius=3;scene.add(light);
 const fill=new T.DirectionalLight('#E6F0FF',.25);fill.position.set(5,3,4);scene.add(fill);
 const rim=new T.DirectionalLight('#F1F4FF',.65);rim.position.set(-1,6,-5);scene.add(rim);
 // Approximate daylight reflected back under the mezzanine. A broad source
 // models the bounce that the real-time renderer cannot get from nearby surfaces.
 const shelfAnchor=model.root.getObjectByName('wall-shelf-styling').position;
 const shelfBounce=new T.RectAreaLight('#fff5e3',0,.92,.56);
 shelfBounce.position.copy(shelfAnchor).add(new T.Vector3(.32,.61,1.04));
 shelfBounce.lookAt(shelfAnchor.x,shelfAnchor.y+.18,shelfAnchor.z);
 scene.add(shelfBounce,light.target);
 scene.traverse(o=>{if(o.isLight)o.layers.enable(canLayer)});
 function drawCarriedCan(){
  // Reuse the complete room lighting and the shadow maps just rendered. Only
  // clear depth, so furniture cannot hide the tool or stop the player watering.
  const bg=scene.background,mask=camera.layers.mask,shadows=renderer.shadowMap.autoUpdate;
  scene.background=null;camera.layers.set(canLayer);renderer.shadowMap.autoUpdate=false;renderer.autoClear=false;
  try{renderer.clearDepth();renderer.render(scene,camera)}
  finally{renderer.autoClear=true;renderer.shadowMap.autoUpdate=shadows;camera.layers.mask=mask;scene.background=bg}
 }
 const atmosphere=createAtmosphereTransition(),reduced=matchMedia('(prefers-reduced-motion: reduce)'),ray=new T.Raycaster(),pointer=new T.Vector2();
 function lighting(now){const a=atmosphere.sample(now);scene.background.fromArray(a.background);scene.environmentIntensity=a.environment;renderer.toneMappingExposure=a.exposure;
  light.color.fromArray(a.keyColor);light.intensity=a.key;light.position.fromArray(a.position);light.target.position.fromArray(a.target);
  fill.color.fromArray(a.fillColor);fill.intensity=a.fill;rim.color.fromArray(a.rimColor);rim.intensity=a.rim;hemi.color.fromArray(a.hemiColor);hemi.groundColor.fromArray(a.groundColor);hemi.intensity=a.hemi;
  shelfBounce.color.fromArray(a.keyColor);shelfBounce.intensity=(1-a.night)*(a.fill*8+a.key*1.7);
  model.updateAtmosphere(a,now,reduced.matches);const status=model.getLightStatus(),sig=JSON.stringify(status);if(sig!==lightSignature){lightSignature=sig;onLightsChange?.(status)}canvas.dataset.lights=sig;canvas.dataset.lightPower=a.key.toFixed(3);canvas.dataset.nightBlend=a.night.toFixed(3);
 }
 function view(now=performance.now()/1000){const p=controller.sample(now),d=p.distance*Math.max(1,1.30/aspect);camera.position.set(p.target[0]+Math.sin(p.yaw)*Math.cos(p.pitch)*d,p.target[1]+Math.sin(p.pitch)*d,p.target[2]+Math.cos(p.yaw)*Math.cos(p.pitch)*d);camera.lookAt(...p.target);camera.updateMatrixWorld();canvas.dataset.yaw=p.yaw.toFixed(3);canvas.dataset.pitch=p.pitch.toFixed(3);canvas.dataset.distance=p.distance.toFixed(3);canvas.dataset.target=p.target.map(v=>v.toFixed(3)).join(',');canvas.dataset.focus=controller.focusKey||'overview';canvas.dataset.bedStep=controller.focusKey==='bed'?(p.distance<5.5?'ready':'approaching'):'overview'}
 function cancelFloorClick(){if(floorClickTimer!==null){clearTimeout(floorClickTimer);floorClickTimer=null}}
 function home(){cancelFloorClick();controller.home(performance.now()/1000);canvas.dataset.zone='overview';onFocusChange?.(null);view()}
 function focusZone(id){const pose=ROOM_ZONES[id];if(!pose)return false;cancelFloorClick();controller.focus(`zone-${id}`,pose,performance.now()/1000);canvas.dataset.zone=id;onFocusChange?.(`zone-${id}`,pose.title);view();return true}
 function focusObject(id,pose=model.getFocus(id)){
  if(!pose)return false;
  cancelFloorClick();controller.focus(pose.key,pose,performance.now()/1000);
  canvas.dataset.zone='object';onFocusChange?.(pose.key,pose.title);view();return true;
 }
 function activateObject(id){
  if(state?.heldTool&&((id==='plant'&&state.heldTool==='watering_can')||(id==='dust'&&state.heldTool==='broom')||['watering_can','broom'].includes(id)))return 'action';
  const pose=model.getFocus(id);if(!pose)return false;
  const step=roomActionStep(pose.key,controller.focusKey,controller.sample(performance.now()/1000).distance,pose.distance);
  if(step==='focus'&&controller.focusKey!==pose.key)focusObject(id,pose);
  return id==='dust'?'action':step;
 }
 function activateDetailDrawer(id){const drawer=detailDrawers[id];if(!drawer?.node)return false;const parentFocus=id==='vanity-drawer'?'vanity':'bedside';const nearParent=controller.focusKey===parentFocus&&controller.sample(performance.now()/1000).distance<5;const step=nearParent?'action':activateObject(id);if(step==='action'){drawer.open=!drawer.open;canvas.dataset[id==='vanity-drawer'?'vanityDrawerOpen':'bedsideDrawerOpen']=String(drawer.open);onDetailChange?.(id,drawer.open)}return step}
 function resetScene(){const wasOpen=bedMotion.open;bedMotion.reset();canvas.dataset.blanket=wasOpen?'closing':'closed';canvas.dataset.pillow='ready';for(const [id,drawer]of Object.entries(detailDrawers)){drawer.open=false;canvas.dataset[id==='vanity-drawer'?'vanityDrawerOpen':'bedsideDrawerOpen']='false';onDetailChange?.(id,false)}home()}
 function resize(){const r=canvas.getBoundingClientRect();aspect=r.width/Math.max(1,r.height);renderer.setSize(r.width,r.height,false);camera.aspect=aspect;camera.updateProjectionMatrix();model.setViewport(r.width,r.height);view()}
 function isShown(node){for(let o=node;o;o=o.parent)if(!o.visible)return false;return true}
 function pick(e){const r=canvas.getBoundingClientRect();pointer.set((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2);ray.setFromCamera(pointer,camera);
  if(carried){
   // Plants have gaps between leaves and their pot. Resolve the intended care
   // target before decorative geometry, glass, floor helpers or flower toys.
   const target=carried==='watering_can'?'plant':'dust';
   if(careHit(ray.ray,model.actions.get(target),target==='plant'?.09:.06))return{action:target};
   if(ray.ray.intersectsBox(toolHomes.get(carried).homeBounds))return{action:carried};
  }
  const hits=ray.intersectObject(model.root,true);
  // Give the thin broom handle a small screen-space tolerance, respecting nearer furniture.
  if(!carried){
   const broom=toolHomes.get('broom').node;
   const start=broom.localToWorld(new T.Vector3(0,.20,0)),end=broom.localToWorld(new T.Vector3(0,1.38,0));
   const closest=new T.Vector3(),gapSq=ray.ray.distanceSqToSegment(start,end,closest);
   const depth=closest.distanceTo(camera.position),radius=Math.min(.18,10*depth*Math.tan(T.MathUtils.degToRad(camera.fov/2))*2/r.height);
   if(gapSq<=radius*radius){
    const front=hits.find(h=>!h.object.userData.decorativeOverlay&&isShown(h.object));
    if(!front||front.distance>=depth-radius)return{action:'broom'};
   }
  }
  for(const hit of hits){if(hit.object.userData.decorativeOverlay)continue;let o=hit.object;if(!isShown(o))continue;if(o.userData.floorReset)return{floor:true,point:hit.point};for(;o;o=o.parent){if(o.userData.toy)return{toy:o.userData.toy};if(o.userData.bonus)return{bonus:o.userData.bonus};if(o.userData.action)return{action:o.userData.action,point:hit.point,side:o.userData.pillowSide};if(o.userData.inspect)return{inspect:o.userData.inspect}}
   // The nearest solid blocks hits on things behind it.
   return null;
  }return null}
 function press(e){if(![0,1,2].includes(e.button))return;trackTool(e);e.preventDefault();cancelFloorClick();canvas.focus({preventScroll:true});down={id:e.pointerId,button:e.button,x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,moved:false,mode:roomDragMode(e.button,e.shiftKey)};canvas.setPointerCapture(e.pointerId)}
 function move(e){if(down&&down.id===e.pointerId){const dx=e.clientX-down.x,dy=e.clientY-down.y;if(Math.hypot(e.clientX-down.startX,e.clientY-down.startY)>5)down.moved=true;if(down.moved){if(hover)clearHover();const now=performance.now()/1000;if(down.mode==='pan'){const p=controller.sample(now),d=p.distance*Math.max(1,1.30/aspect),perPixel=2*d*Math.tan(T.MathUtils.degToRad(camera.fov/2))/Math.max(1,canvas.clientHeight);controller.pan(dx,dy,now,perPixel);canvas.dataset.dragMode='pan'}else{controller.orbit(-dx*.006,dy*.004,now);canvas.dataset.dragMode='orbit'}view(now)}down.x=e.clientX;down.y=e.clientY;return}const hit=pick(e),id=hit?.action||hit?.toy||hit?.bonus||hit?.inspect||(hit?.floor&&controller.focusKey?'floor':null);canvas.style.cursor=carried?(id==='plant'||id==='dust'||id===carried?'pointer':'crosshair'):id?'pointer':'grab';if(id!==hover){hover=id;onHint?.(hit)}}
 function stepBackFromFloor(){
  floorClickTimer=null;
  if(state?.screen!=='room'||state.activeToy)return;
  const zone=controller.parentZone;
  if(zone)focusZone(zone);
  else onFloor?.();
 }
 function release(e){
  if(!down||e.pointerId!==down.id)return;
  const click=!down.moved&&down.button===0&&e.type==='pointerup';
  down=null;
  if(canvas.hasPointerCapture(e.pointerId))canvas.releasePointerCapture(e.pointerId);
  if(!click)return;
  const hit=pick(e);
  if(hit?.floor&&(controller.focusKey||(!state?.heldTool&&controller.sample(performance.now()/1000).distance<14))){
   // A second press cancels this return so a double-click can choose its own region.
   floorClickTimer=setTimeout(stepBackFromFloor,320);
   return;
  }
  if(state?.heldTool){
   const target=state.heldTool==='watering_can'?'plant':'dust';
   if(hit?.action===state.heldTool)onObject?.(state.heldTool);
   else if(hit?.action===target||(target==='plant'&&hit?.toy==='gardenia'))onObject?.(target);
   else onHint?.({error:target==='plant'?'拿着花洒，点击花盆区域浇灌。':'拿着扫把，点击二楼卧室的清扫区域。'});
   return;
  }
  if(hit?.toy)onToy?.(hit.toy);
  else if(hit?.bonus)onBonus?.(hit.bonus);
  else if(['bed-focus','bed-blanket','bed-pillow'].includes(hit?.action))bedGesture(hit.action,hit);
  else if(detailDrawers[hit?.action])activateDetailDrawer(hit.action);
  else if(hit?.action){
   if(activateObject(hit.action)==='action'){
    grabCursor=hit.action==='watering_can'?pointer:null;
    try{onObject?.(hit.action,hit.side)}finally{grabCursor=null}
   }
  }else if(hit?.inspect)focusObject(hit.inspect);
  else onMiss?.();
 }
 function doubleClick(e){if(e.button!==0)return;const hit=pick(e);if(!hit?.floor||!hit.point)return;e.preventDefault();cancelFloorClick();focusZone(roomFloorZone(hit.point))}
 function wheel(e){clearHover();e.preventDefault();controller.zoom(e.deltaY*.008,performance.now()/1000);view()}
 function key(e){if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home'].includes(e.key))return;e.preventDefault();if(e.key==='Home')home();else{controller.orbit(e.key==='ArrowLeft'?.1:e.key==='ArrowRight'?-.1:0,e.key==='ArrowUp'?-.08:e.key==='ArrowDown'?.08:0,performance.now()/1000);view()}}
 function context(e){e.preventDefault()}
 window.addEventListener('pointermove',trackTool,{passive:true});
 function clearHover(){hover=null;onHint?.(null)}
 const handlers={pointerleave:clearHover,pointerdown:press,pointermove:move,pointerup:release,pointercancel:release,lostpointercapture:release,dblclick:doubleClick,wheel,keydown:key,contextmenu:context};for(const[k,fn]of Object.entries(handlers))canvas.addEventListener(k,fn,{passive:false});
 const observer=new ResizeObserver(resize);observer.observe(canvas);resize();canvas.dataset.renderer='three-webgl-room';canvas.dataset.revision=document.body.dataset.interface;canvas.dataset.lighting='cel-window-sun-practical';canvas.dataset.style='sage-ivory-pbr';canvas.dataset.atmosphere='day';
 // Project the stars through the same camera as the clickable meshes.
 const basket=model.root.getObjectByName('hanging-basket');
 const guideTargets={
  floor:[model.root,new T.Vector3(3.55,.04,2.55)],
  basket:[basket,new T.Vector3(.06,1.48,-.06)],
  pillow:[model.actions.get('basket_pillow'),new T.Vector3()],
  koi:[model.toys.get('koi'),new T.Vector3()]
 };
 const guidePoint=new T.Vector3();
 function drawGuide(){
  const step=firstFind?.step;
  if(!step)return;
  const [node,point]=guideTargets[step];
  // Replay the guide without removing a saved koi from the collection.
  if(step==='koi')node.visible=true;
  node.localToWorld(guidePoint.copy(point)).applyMatrix4(camera.matrixWorldInverse);
  const w=canvas.clientWidth,h=canvas.clientHeight;
  const pixelsPerMeter=h*camera.projectionMatrix.elements[5]/(2*Math.max(camera.near,-guidePoint.z));
  guidePoint.applyMatrix4(camera.projectionMatrix);
  const x=Math.abs(guidePoint.z)>1?-1:Math.round((1+guidePoint.x)*w/2);
  firstFind.place(x,Math.round((1-guidePoint.y)*h/2),w,h,pixelsPerMeter);
 }
 function animate(now){if(disposed)return;const dt=last?Math.min((now-last)/1000,.05):.016;last=now;if(detailsInstalled&&!document.hidden&&!renderer.getContext().isContextLost()){
  if(state)model.update(state,dt);
  for(const drawer of Object.values(detailDrawers))if(drawer.node){const target=drawer.open?drawer.travel:0;drawer.node.position.z+=(target-drawer.node.position.z)*(1-Math.exp(-12*dt));if(Math.abs(target-drawer.node.position.z)<.0002)drawer.node.position.z=target}
  const pose=bedMotion.sample(dt);
  if(cornerMeshes.length&&(pose.fold>.001||previousFold>.001)){
   for(const {mesh,baseline} of cornerMeshes){const attr=mesh.geometry.attributes.position,a=attr.array;for(let i=0;i<a.length;i+=3){const point=foldedQuiltPoint(baseline[i],baseline[i+1],baseline[i+2],pose.fold,cornerSide);a[i]=point[0];a[i+1]=point[1];a[i+2]=point[2]}attr.needsUpdate=true;mesh.geometry.computeVertexNormals();mesh.geometry.computeBoundingSphere()}
   if(Math.abs(pose.fold-Number(pose.open))<.002)canvas.dataset.blanket=pose.open?'open':'closed';
  }previousFold=pose.fold;
  if(pillowBody&&pillowBaseline&&(pose.dent>.001||previousDent>.001)){
   const attr=pillowBody.geometry.attributes.position,a=attr.array;
   for(let i=0;i<a.length;i+=3){const x=pillowBaseline[i],y=pillowBaseline[i+1],z=pillowBaseline[i+2],w=pillowDentWeight(x,z,pillowHit.x,pillowHit.z,y-pillowMidY);a[i]=x*(1+.025*pose.dent);a[i+1]=y-.135*pose.dent*w;a[i+2]=z*(1+.018*pose.dent)}
   attr.needsUpdate=true;pillowBody.geometry.computeVertexNormals();pillowBody.geometry.computeBoundingSphere();
   canvas.dataset.pillowDentAmount=pose.dent.toFixed(3);canvas.dataset.pillowDentPeak=String(Math.max(Number(canvas.dataset.pillowDentPeak||0),pose.dent));if(pose.dent<.01)canvas.dataset.pillow='ready';
  }previousDent=pose.dent;
  lighting(now/1000);view(now/1000);drawGuide();poseCarriedTool();renderer.render(scene,camera);if(carried==='watering_can')drawCarriedCan();else if(carried){renderer.autoClear=false;renderer.clearDepth();renderer.render(toolOverlay,camera);renderer.autoClear=true}
  if(firstDraw){firstDraw();firstDraw=null}
 }frame=requestAnimationFrame(animate)}frame=requestAnimationFrame(animate);
 const lose=e=>{e.preventDefault();onHint?.({error:'三维画面暂时中断，可从「怎么找？」开启键盘探索。'})};canvas.addEventListener('webglcontextlost',lose);
 return{loadDetails,update(next){if(state&&state.attemptId!==next.attemptId)resetScene();state=next;if(detailsInstalled)syncCarriedTool();Object.assign(canvas.dataset,{gardeniaBloomed:String(next.gardeniaBloomed),gardeniaPicked:String(next.toys.gardenia.found),cleaned:String(next.tasks.sweep==='done')});canvas.dataset.found=String(Object.values(next.toys).filter(t=>t.found).length)},setAtmosphere(id,immediate=false){atmosphere.select(id,performance.now()/1000,immediate);canvas.dataset.atmosphere=id},home,focusZone,focusObject,activateObject,activateDetailDrawer,resetScene,bedGesture,getLightStatus:model.getLightStatus,destroy(){disposed=true;if(carried){const h=toolHomes.get(carried);h.parent.add(h.node)}window.removeEventListener('pointermove',trackTool);cancelFloorClick();cancelAnimationFrame(frame);observer.disconnect();for(const[k,fn]of Object.entries(handlers))canvas.removeEventListener(k,fn);canvas.removeEventListener('webglcontextlost',lose);const gs=new Set(),ms=new Set();scene.traverse(o=>{if(o.geometry)gs.add(o.geometry);if(o.material)ms.add(o.material);if(o.isInstancedMesh)o.dispose();if(o.shadow)o.shadow.dispose()});for(const g of gs)g.dispose();const textures=new Set();for(const m of ms){for(const key of ['map','bumpMap','normalMap','roughnessMap','metalnessMap','aoMap','emissiveMap','gradientMap'])if(m[key])textures.add(m[key]);m.dispose()}for(const t of textures)t.dispose();scene.environment=null;environment.dispose();renderer.dispose()}};
}
