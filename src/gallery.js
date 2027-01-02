import {tags} from "./reference-tags.js";
import {mealKind} from "./food.js";
const glyphs={oats:"wheat",egg:"egg-fried",dairy:"milk",bread:"sandwich",rice:"drumstick",salad:"salad",soup:"soup",fish:"fish",beef:"beef",veg:"bean",fruit:"banana",shake:"cup-soda"};
// Package the whole collection in one request. No URL discloses what the user
// ate, the selected training location, category or any other private choice.
let imageBook;
export const galleryReady=fetch('./gallery.json',{credentials:"omit"}).then(r=>{if(!r.ok)throw Error();return r.json()}).then(book=>{
 imageBook=book;
 for (const [key,data] of Object.entries(book)) {
   if(!/^[a-z0-9]+$/.test(key)||typeof data!=="string")continue;
   document.documentElement.style.setProperty("--shot-"+key,'url("data:image/webp;base64,'+data+'")');
 }
 document.documentElement.classList.add('gallery-ready');
 return true;
}).catch(()=>false);
export async function picture(key) {
 if(!await galleryReady||!imageBook[key])throw Error("missing image");
 const im=new Image();
 im.src="data:image/webp;base64,"+imageBook[key];
 await im.decode();
 return im;
}
export const platePic=(i)=>mealKind(i)?`<span aria-hidden="true" class="platePic glyph"><svg class="icon"><use href="#i-${glyphs[mealKind(i)]}"/></svg></span>`:`<span aria-hidden="true" class="platePic" style="--plate:var(--shot-menu${Math.floor(i/4)});--x:${i%2*100}%;--y:${Math.floor(i%4/2)*100}%"></span>`;
export const shot=(key,style="")=>`<div class="shot ${style}" aria-hidden="true" style="--pic:var(--shot-${key})"></div>`
export function cover(kind,place,week){
 if(kind==="R")return "rest";
 if(kind==="C")return "basketball";
 if(kind==="W"||kind==="N")return "walk";
 if(kind==="Y")return "rest";
 if(kind==="M")return "mobility";
 if(place==="home"&&kind==="A")return week%2?"home":"upper";
 if(kind==="A")return week%2?"drive":"press";
 if(kind==="L")return "squat";
 if(kind==="U")return week%2?"upper":"pull";
 return week%2?"squat":"core";
}
export const referenceIds={squat:"squat",pull:"assisted",press:"press",upper:"curl",core:"deadbug",mobility:"ankle",basketball:"step"};
const equipment={db:"ดัมบ์เบล",bar:"บาร์โหน",none:"ไม่ได้ถืออุปกรณ์",ball:"ลูกบาส"};
const angles={front:"ด้านหน้า",side:"ด้านข้าง",oblique:"แนวเฉียง",back:"ด้านหลัง"};
const moves={squat:"Goblet squat",pull:"Pull-up",press:"Shoulder press",upper:"Dumbbell curl",core:"Plank",mobility:"Kneeling stretch",basketball:"Dribbling"};
export function example(key){
 const v=tags[key];
 if(!v||v.human<.75||!moves[key]||v.movement?.[0]!==key||v.movement[1]<.65)return null;
 const region=v.object;
 const box=region?`<span class="detected" style="left:${region[0]*100}%;top:${region[1]*100}%;width:${(region[2]-region[0])*100}%;height:${(region[3]-region[1])*100}%"></span>`:"";
 return {name:moves[key],angle:angles[v.view[0]]||"มุมไม่ชัด",equipment:equipment[v.load[0]]||"ยังไม่ชัด",feet:v.feet>.75?"เห็นเท้าทั้งสองข้าง":"ภาพไม่ยืนยันว่าเห็นเท้าครบ",box};
}
