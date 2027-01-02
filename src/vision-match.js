// AI observes only the illustrated reference library. Camera frames and files
// never leave this tab. Static, normalized MobileNet vectors bridge these tasks.
import {referenceVectors} from './reference-vectors.js'
import {tags} from './reference-tags.js'
import {picture} from './gallery.js'
import {analyze,tracks,scanGuide} from './pose.js'
const extra={basil:7,soup:0,snack:23};
const family={porridge:"ข้าวต้ม / โจ๊ก",rice:"ข้าวและกับข้าว",egg:"ข้าวและไข่",fish:"ปลาและข้าว",broth:"น้ำซุป",bread:"ขนมปัง",oats:"ธัญพืชหรือโยเกิร์ต",fruit:"ของว่าง / ผลไม้",other:"อื่น ๆ"};
export const dishFamily=(i)=>tags["dish"+i]?.family[0];
export const dishTag=(i)=>family[tags["dish"+i]?.family[0]]||"";
export function hints(id){
  const ref=tags["dish"+id];
  return [["rice","ข้าว"],["egg","ไข่"],["fruit","ผลไม้"]].filter(([field])=>ref?.[field]>=.80).map(([,name])=>name).join(" · ");
}
export function rankPhotos(observations,kind){
 const scores = new Map();
 for(const [key,encoded] of Object.entries(referenceVectors)){
   const data=atob(encoded);
   const name=key.split("-")[0],tag=tags[name]
   const meal=name.startsWith("dish")?Number(name.slice(4)):extra[name]
   const id=meal==null?name:meal;
   if(typeof id==="number"&&(!(tag?.edible>=.62)||!family[tag.family[0]]))continue;
   let highest=-1;
   for(const vector of observations) {
     let dot=0,m1=0,m2=0;
     for(let i=0;i<vector.length;i++){
       const a=vector[i],b=data.charCodeAt(i)-128;
       dot+=a*b;m1+=a*a;m2+=b*b;
     }
     const cosine=dot/Math.sqrt(m1*m2);
     if(Number.isFinite(cosine))highest=Math.max(highest,cosine);
   }
   if(highest>(scores.get(id)?.score??-1))scores.set(id,{id,score:highest,name});
 }
 const sorted=[...scores.values()].sort((a,b)=>b.score-a.score);
 // Do not force a plate or exercise label for unrelated or ambiguous files.
 const relevant=({id})=>kind==="food"?typeof id==="number":tags[id]?.human>=.75&&tags[id]?.movement?.[0]===id;
 if(!sorted[0]||!relevant(sorted[0])||sorted[0].score<.48)return [];
 return sorted.filter(x=>relevant(x)&&x.score>=.43&&x.score>sorted[0].score-.20).slice(0,3);
}
export async function recognize(source,canvas,kind,progress){
 const node=canvas;
 const valid=()=>node.isConnected;
 let owned,img,model;
 try{
   if(typeof source==="string"){
     if(!["squat","basil","soup","snack","rest","basketball","press","upper"].includes(source))throw Error();
     img=await picture(source)
   }else{
     if(!source||!/^image\/(jpeg|png|webp|heic|heif)$/.test(source.type)||source.size>20000000||source.size<32)throw Error("decode");
     img=new Image();
     img.src=owned=URL.createObjectURL(source);
     try{await img.decode()}catch{throw Error("decode")}
   }
   if(!valid())return;
   const w=img.naturalWidth,h=img.naturalHeight;
   if(w<96||h<96||w*h>56000000||Math.max(w/h,h/w)>4)throw Error("decode");
   const scale=Math.min(1,800/Math.max(w,h));
   canvas.width=Math.round(scale*w);canvas.height=Math.round(scale*h);
   const ctx=canvas.getContext("2d",{willReadFrequently:true})
   ctx.drawImage(img,0,0,canvas.width,canvas.height);
   canvas.hidden=false;
   const input=document.createElement("canvas");
   input.width=input.height=256;
   const c=input.getContext("2d",{willReadFrequently:true});
   c.drawImage(img,0,0,256,256);
   const p=c.getImageData(0,0,256,256).data;
   let mean=0,variance=0;
   for(let i=0;i<p.length;i+=4){const x=(p[i]+p[i+1]+p[i+2])/3; mean+=x; variance+=x*x;}
   if(variance/65536-(mean/65536)**2<80)return {matches:[]};
   progress("กำลังเทียบกับคลังภาพในเครื่อง…");
   const {ImageEmbedder,FilesetResolver,PoseLandmarker}=await import("./vision/vision.js");
   const resolver=await FilesetResolver.forVisionTasks(new URL("./vision",document.baseURI).href);
   if(!valid())return;
   const options=(file)=>({baseOptions:{modelAssetPath:new URL("./vision/"+file,document.baseURI).href,delegate:"CPU"},runningMode:"IMAGE"});
   model=await ImageEmbedder.createFromOptions(resolver,{...options('embed.tflite'),l2Normalize:true});
   if(!valid())return;
   const embed=()=>Array.from(model.embed(input).embeddings[0].floatEmbedding);
   const vectors=[embed()];
   const size=Math.min(w,h);
   if(w!==h){c.drawImage(img,(w-size)/2,(h-size)/2,size,size,0,0,256,256);vectors.push(embed());}
   const matches=rankPhotos(vectors,kind);
   const result={matches};
   if(kind==="sport"&&matches.length) {
     model.close();model=null;
     const id={squat:"squat",upper:"curl",press:"press"}[matches[0].id];
     if(id){
       progress("กำลังอ่านแนวข้อจากรูปในเครื่อง…");
       try{
         model=await PoseLandmarker.createFromOptions(resolver,{...options("pose.task"),numPoses:1});
         if(!valid())return;
         const info=analyze(id,model.detect(canvas).landmarks[0],canvas.width,canvas.height);
         if(info) {
           result.note="มุม"+scanGuide[tracks[id]][0]+"ที่เห็นในภาพประมาณ "+info.angle+"° · "+(info.error||"เทียบแนวกับตัวอย่างอีกครั้ง");
           ctx.strokeStyle=info.error?"#ffb879":"#bffa4b";ctx.lineWidth=4;ctx.beginPath();
           for(const point of info.points)ctx.lineTo(...point);
           ctx.stroke();
         }
       }catch{result.note="ยังอ่านแนวข้อไม่ได้ ใช้ภาพอ้างอิงตรวจด้วยตนเอง"}
     }
   }
   return result;
 }finally{
   if(owned)URL.revokeObjectURL(owned);
   model?.close();
 }
}
