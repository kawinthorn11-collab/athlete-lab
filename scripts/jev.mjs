// Node-only reference builder. The web client cannot submit files or prompts.
// Only the fixed set of original illustrations in assets/photos is accepted.
import {execFileSync} from 'node:child_process'
import {writeFileSync,readFileSync,existsSync,mkdirSync,appendFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'

const pricePerMillion = .042
const model = 'jev-1.14.0'
const categories = {
  porridge:'Rice porridge or congee',
  rice:'Plate of rice served with stir-fried meat, curry, protein or vegetables',
  egg:'Fried egg or omelette on rice',
  fish:'Fish or seafood served with rice',
  broth:'Noodle soup, hot pot or clear broth',
  bread:'Bread, toast or sandwich',
  oats:'Cereal or yogurt in a bowl',
  fruit:'Fruit and/or eggs as a snack, including a drink',
  other:'None of these or not clear'
}
const movements = {
  squat:'Holding a weight at the chest and bending the knees in a squat',
  press:'Standing shoulder press with dumbbells',
  upper:'Standing biceps curl with a dumbbell',
  core:'A forearm plank',
  mobility:'One knee down in a kneeling lunge stretch',
  pull:'Pull-up or chin-up on an overhead bar',
  basketball:'Dribbling or handling a basketball',
  walk:'Walking, running or footwork',
  rest:'Sitting and resting',
  home:'Equipment only, no person exercising',
  other:'None of the above or unclear'
}
const choices = (instructions,criteria)=>({type:'choice',instructions,criteria})
const noul=instructions=>({type:'noul',instructions})
const box=instructions=>({type:'box',instructions})
export const groups = [
  ...Array.from({length:7},(_,i)=>['menu'+i]),
  ['squat','pull','press','home'],
  ['upper','core','mobility','basketball'],
  ['basil','soup','snack','rest']
]
function questionsFor(ref,kind){
  const p='`'+ref+'`'
  if(kind==='sport') return {
    human:noul('Is a person doing a visible exercise or playing a sport in '+p+'?'),
    movement:choices('What is the closest visible activity in '+p+'?',movements),
    object:box('The exercising person in '+p+'.'),
    view:choices('Which viewpoint best describes the person in '+p+'?',{side:'side profile',front:'front',back:'from behind',oblique:'diagonal angle',other:'no person visible or hard to tell'}),
    feet:noul('Can both feet be seen fully inside '+p+'?'),
    load:choices('Which piece of equipment is the athlete actually using in '+p+'?',{db:'dumbbell(s)',bar:'pull-up bar',ball:'basketball',none:'bodyweight or no equipment in use',other:'other or unclear'})
  }
  return {
    edible:noul('Does '+p+' show a meal or a ready-to-eat snack?'),
    family:choices('Which food group most closely describes the whole meal in '+p+'?',categories),
    object:box('The whole meal including any drinks, excluding the empty background, in '+p+'.'),
    rice:noul('Are visible grains of cooked rice or rice porridge present in '+p+'?'),
    egg:noul('Is a cooked egg or part of one visible in '+p+'?'),
    fruit:noul('Is fresh banana or guava fruit visible in '+p+'?')
  }
}
export function buildPayload(i) {
  const state={},assets={},questions={}, keys=[]
  const files=groups[i]
  if(!files)throw Error('Unknown reference batch')
  files.forEach((file,index)=>{
    const grid=file.startsWith('menu')
    for(let n=0;n<(grid?4:1);n++) {
      const field='view'+keys.length,key='lab-ref-89acf0d7-'+field
      // Convert the bundled WebP into independent JPEG inputs for the API.
      const vf=(grid?'crop=iw/2:ih/2:'+ (n%2?'iw/2':'0')+':'+(n>=2?'ih/2':'0')+',':'')+'scale=512:-2'
      const data=execFileSync('ffmpeg',['-v','error','-i','assets/photos/'+file+'.webp','-vf',vf,'-q:v','3','-frames:v','1','-f','image2pipe','-c:v','mjpeg','pipe:1'])
      const kind=i===7||i===8?'sport':'food'
      keys.push(grid?'dish'+(i*4+n):file)
      state[field]=key
      assets[key]={type:'image',format:'jpeg',data_base64:data.toString('base64')}
      for(const [q,def] of Object.entries(questionsFor(field,kind)))questions[field+'_'+q]=def
    }
  })
  return {body:{model,state,assets,questions},keys}
}
const prob=n=>Number.isFinite(n)&&n>=0&&n<=1
export function referenceResults({body,keys},response){
  if(response.model!==model)throw Error('Unexpected model')
  return Object.fromEntries(keys.map((k,index)=>{
    const value={}
    for(const [name,q] of Object.entries(body.questions)){
      if(!name.startsWith('view'+index+'_'))continue
      const attr=name.split('_')[1]
      const a=response.answers[name]
      if(a?.type!==q.type)throw Error('Answer shape changed: '+attr)
      if(q.type==='choice'&&Object.hasOwn(q.criteria,a.choice)&&prob(a.confidence)) value[attr]=[a.choice,+a.confidence.toFixed(3)]
      else if(q.type==='noul'&&prob(a.noul))value[attr]=+a.noul.toFixed(3)
      else if(q.type==='box'&&prob(a.confidence)) {
        const {left,top,right,bottom}=a.box
        if(![left,top,right,bottom].every(prob)||left>=right||top>=bottom)throw Error('Invalid box')
        value[attr]=[left,top,right,bottom,a.confidence].map(n=>+n.toFixed(4))
      }else throw Error('Invalid answer: '+attr)
    }
    // A box always exists even for missing targets. Never publish those.
    if((value.human??value.edible)<.75||value.object?.[4]<.45)delete value.object
    return [k,value]
  }))
}
const dir='.local/jev/'
async function run(index) {
  const token=process.env.TYPESAFE_API_KEY
  if(!token)throw Error('TYPESAFE_API_KEY required in Node process')
  if(!Number.isInteger(index)||!groups[index])throw Error('Specify a batch from 0 to 9')
  mkdirSync(dir,{recursive:true,mode:0o700})
  const journal=dir+'attempts'
  const attempts=existsSync(journal)?readFileSync(journal,'utf8').trim().split('\n').length:0
  if(attempts>=10||(attempts+1)*65536*pricePerMillion/1e6>1)throw Error('Local test cap reached')
  const path=dir+index
  if(existsSync(path+'.reply'))throw Error('Already completed')
  const request=buildPayload(index)
  const data=JSON.stringify(request.body)
  writeFileSync(path+'.request',data,{mode:0o600})
  appendFileSync(journal,index+'\n',{mode:0o600})
  const r=await fetch('https://api.typesafe.ai/v1/systemone',{method:'POST',redirect:'error',signal:AbortSignal.timeout(55000),headers:{Authorization:'Bearer '+token,'Content-Type':'application/json','TypeSafe-Danger-Zone-Images':'true'},body:data})
  console.log('JEV',attempts+1,'batch',index,'HTTP',r.status)
  if(!r.ok){
    if(r.status===400||r.status===422) {
      const err=await r.json().catch(()=>({}))
      console.log('Invalid payload',Object.keys(err),String(err.detail||err.message||'').replace(/[a-zA-Z0-9+/_.-]{18,}/g,'…').slice(0,230))
    }
    process.exitCode=1;return
  }
  const j=await r.json()
  writeFileSync(path+'.reply',JSON.stringify(j),{mode:0o600})
  console.log(j.model,j.usage?.input_tokens,JSON.stringify(referenceResults(request,j)))
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href)run(Number(process.argv[2])).catch(e=>{console.error('JEV failed',e.message);process.exitCode=1})
