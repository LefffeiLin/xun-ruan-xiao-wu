importScripts('./vendor/mediapipe/vision_bundle.js');
const {FilesetResolver,HandLandmarker}=Vision;
let detector;
self.onmessage=async({data})=>{
 if(data.type==='init')try{
  const files=await FilesetResolver.forVisionTasks(new URL('./vendor/mediapipe/wasm/',self.location.href).href);
  detector=await HandLandmarker.createFromOptions(files,{baseOptions:{modelAssetPath:new URL('./models/hand_landmarker.task',self.location.href).href,delegate:'CPU'},runningMode:'VIDEO',numHands:2,minHandDetectionConfidence:.6,minHandPresenceConfidence:.6,minTrackingConfidence:.6});
  postMessage({type:'ready'});
 }catch(error){postMessage({type:'error',message:error.message})}
 if(data.type==='frame')try{
  const result=detector.detectForVideo(data.bitmap,data.time);
  postMessage({type:'landmarks',hands:result.landmarks.map((points,i)=>({points,side:result.handedness[i]?.[0]?.categoryName||'Unknown'})),session:data.session,inputEpoch:data.inputEpoch,frameId:data.frameId});
 }catch(error){postMessage({type:'error',message:error.message,session:data.session,frameId:data.frameId})}
 finally{data.bitmap?.close()}
};
