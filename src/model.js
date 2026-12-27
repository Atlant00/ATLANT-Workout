export const day=(d=new Date())=>{const x=new Date(d);return `${x.getFullYear()}-${String(x.getMonth()+1).padStart(2,"0")}-${String(x.getDate()).padStart(2,"0")}`};

export const weekdays=['Пн','Вт','Ср','Чт','Пт','Сб','Вс']
export const dateOf=s=>new Date(s+'T12:00:00')
export function shift(s,n){
 const dt=dateOf(s)
 dt.setDate(dt.getDate()+n)
 return day(dt)
}
export const weekday=s=>(dateOf(s).getDay()+6)%7
export const week=s=>shift(s,-weekday(s))
export const scheduled=(p,s)=>p.days.includes(weekday(s))&&
 (!p.start||s>=p.start)&&(p.repeat!==false||!!p.start&&s<shift(week(p.start),7))

// Compute one-off end dates once per program, including on long streaks.
function scheduleIndex(programs){
 const slots=weekdays.map(()=>[])
 for(const p of programs){
   const until=p.repeat===false?(p.start?shift(week(p.start),7):null):''
   if(until===null)continue
   for(const i of new Set(p.days))slots[i].push({p,until})
 }
 const eligible=(entry,date)=>(!entry.p.start||entry.p.start<=date)&&(!entry.until||date<entry.until)
 return {
   has:date=>slots[weekday(date)].some(x=>eligible(x,date)),
   plans:date=>slots[weekday(date)].filter(x=>eligible(x,date)).map(x=>x.p)
 }
}
export const photo=s=>typeof s==='string'&&/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/.test(s)
export function check(value,msg='Неверный формат данных Workout'){
 if(!value)throw Error(msg)
}
export const blank=()=>({version:2,profile:{name:"Atlant",initialWeight:"",avatar:"",theme:"dark",language:"ru"},exercises:[],programs:[],workouts:[],records:[],tournaments:[],weights:[],foods:[],waters:[],goals:{kcal:"",protein:"",fat:"",carbs:"",water:"",weight:""},completedGoals:[],settings:{quickWater:""}});
const object=x=>x&&typeof x==='object'&&!Array.isArray(x)
const numeric=v=>v==null||v===''||(['string','number'].includes(typeof v)&&Number.isFinite(+v)&&+v>=0)
const validDate=s=>typeof s==='string'&&/^\d{4}-\d\d-\d\d$/.test(s)&&day(dateOf(s))===s
function validateExercise(x){
 check(object(x)&&typeof x.name==='string'&&numeric(x.weight)&&numeric(x.reps)&&numeric(x.sets)&&Number.isInteger(+(x.sets||0))&&+(x.sets||0)<=500)
 if(x.setsData!=null){
   check(Array.isArray(x.setsData))
   for(const set of x.setsData)check(object(set)&&numeric(set.weight)&&numeric(set.reps))
 }
}
export function validate(raw){
 const d=blank()
 check(object(raw)&&['workouts','programs','records','weights','foods','waters','tournaments','exercises'].some(k=>Array.isArray(raw[k])))
 for(const k of Object.keys(d)){
   const v=raw[k]
   if(v==null)continue
   if(Array.isArray(d[k])){
     check(Array.isArray(v))
     const seen=new Set()
     d[k]=v.map(x=>{
       check(object(x))
       const id=x.id||crypto.randomUUID()
       check(typeof id==='string'&&!seen.has(id))
       seen.add(id)
       if(!['programs','exercises'].includes(k))check(validDate(x.date))
       if(k==='exercises')validateExercise(x)
       if(k==='programs'||k==='workouts'){
         check(Array.isArray(x.exercises))
         x.exercises.forEach(validateExercise)
         if(k==='programs')check(Array.isArray(x.days)&&x.days.every(n=>Number.isInteger(n)&&n>=0&&n<=6)&&(!x.start||validDate(x.start)))
       }
       if(k!=='tournaments')for(const prop of ['value','ml','protein','fat','carbs','kcal'])check(numeric(x[prop]))
       if(k==='records'&&!x.unit)return {...x,id,unit:'кг'}
       return x.id?x:{...x,id}
     })
   }else if(object(d[k])){
     check(object(v))
     d[k]={...d[k],...v}
   }
 }
 check(typeof d.profile.name==='string'&&(!d.profile.avatar||photo(d.profile.avatar)))
 for(const key of Object.keys(blank().goals))check(numeric(d.goals[key]))
 return d
}
export function startWorkout(program,date){
 check(program.exercises.length,'Добавьте упражнение')
 return {id:crypto.randomUUID(),date,name:program.name,programId:program.id,completed:false,startedAt:new Date().toISOString(),
   exercises:program.exercises.map(x=>({...x,setsData:setsFor({...x,setsData:null,done:false}),done:false}))}
}
export function setsFor(x){
 return x.setsData?.length?x.setsData:Array.from({length:+x.sets||1},()=>({weight:x.weight??'',reps:x.reps??'',done:!!x.done}))
}
export function tally(w){
 let total=0,doneCount=0,volume=0
 for(const x of w.exercises)for(const set of setsFor(x)){
   total++
   if(set.done){doneCount++;volume+=(+set.weight||0)*(+set.reps||0)}
 }
 return {doneCount,total,percent:total?Math.round(doneCount*100/total):0,volume}
}
export function catalog(d){
 const map=new Map()
 for(const x of d.exercises)map.set(x.name.trim().toLowerCase(),x)
 for(const p of d.programs)for(const x of p.exercises){
   const key=x.name.trim().toLowerCase()
   if(!map.has(key))map.set(key,{...x,id:'',muscle:p.muscle})
 }
 return [...map.values()]
}
export function summary(d,date,entries){
 const rows=k=>entries?(entries[k]||[]):d[k].filter(x=>x.date===date)
 const food=rows('foods'),result={}
 for(const k of ['protein','fat','carbs','kcal'])result[k]=food.reduce((n,x)=>n+(+x[k]||0),0)
 result.water=rows('waters').reduce((n,x)=>n+(+x.ml||0),0)
 return result
}
export function achievements(d,dates){
 let entries=d.completedGoals.filter(x=>!dates.includes(x.date)||!['water','food','workout'].includes(x.type))
 for(const date of new Set(dates)){
   const s=summary(d,date)
   for(const w of d.workouts)if(w.completed&&w.date===date)entries.push({type:'workout',date,id:'workout-'+w.id})
   for(const [type,keys] of [['water',['water']],['food',['kcal','protein','fat','carbs']]]){
     if(keys.every(k=>+d.goals[k]>0&&s[k]>=+d.goals[k]))entries.push({type,date,id:type+date})
   }
 }
 return {...d,completedGoals:entries}
}
export function ledger(d,today=day()){
 const sorted=xs=>[...xs].reverse().sort((a,b)=>b.date.localeCompare(a.date))
 const log=sorted(d.workouts),done=log.filter(w=>w.completed),schedule=scheduleIndex(d.programs)
 const days=new Set(done.map(w=>w.date))
 const dates=new Map()
 for(const key of ['workouts','records','tournaments','weights','foods','waters']){
   for(const x of (key==='workouts'?log:d[key])){
     let record=dates.get(x.date)
     if(!record){record={};dates.set(x.date,record)}
     ;(record[key]??=[]).push(x)
   }
 }
 let streak=0
 const first=done.at(-1)?.date
 if(!d.programs.length)streak=[...days].filter(s=>s<=today).length
 else if(first)for(let date=today,steps=0;date>=first&&steps<3660;date=shift(date,-1),steps++){
   if(days.has(date))streak++
   else if(date!==today&&schedule.has(date))break
   if(streak===days.size||date==='0001-01-01')break
 }
 return {log,done,days,dates,schedule,streak,active:log.filter(w=>!w.completed),catalog:catalog(d),
   weights:sorted(d.weights),tournaments:sorted(d.tournaments),records:sorted(d.records)}
}
