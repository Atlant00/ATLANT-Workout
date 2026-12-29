import {day,dateOf,check,validate,ledger} from './model.js'
import {restore,commit,backup} from './store.js'
import {view,listing,btn,avatar,icon,tabs} from './views.js'
import {edit} from './forms.js'
import {liquidDock} from './glass.js'
import * as cloud from './cloud.js'
const $=q=>document.querySelector(q),nav=$('nav'),root=$('#view'),dialog=$('dialog')
const defaults={query:'',mode:0,limit:40,section:''}
const u={...defaults,tab:0,date:day(),range:1,lite:localStorage.getItem('workout:lite')==='1'}
const session=cloud.current(),id=session?.user.id||'guest'
u.email=session?.user.email;u.number=cloud.cachedNumber(id)
let state,d,l,timer,pending=Promise.resolve(),conflict,syncing=false
const serial=fn=>{const job=pending.then(fn);pending=job.catch(()=>{});return job}
function toast(msg){
 clearTimeout(timer);$('#toast').textContent=msg
 timer=setTimeout(()=>$('#toast').textContent='',4500)
}
function status(s){
 u.status=s
 if($('#status'))$('#status').textContent=s
}
const prepared=new Map(),reduceMotion=matchMedia('(prefers-reduced-motion: reduce)')
const dateFormat=new Intl.DateTimeFormat('ru',{day:'numeric',month:'long',weekday:'long'})
const offsets=[]
let transition,lastTab=-1,previousAvatar,lastDay

function panelKey(){
 return JSON.stringify([day(),u.tab===1?[u.mode,u.query,u.limit]:u.tab===2?u.date:u.tab===3?[u.section,u.limit,u.range,u.lite,u.email,u.number,u.status]:null])
}
function index(){
 prepared.clear();d=state.data;l=ledger(d)
}
function render(){
 if(deferredIndex){index();deferredIndex=false}
 document.documentElement.classList.toggle('lite',u.lite)
 if(lastDay!==day()){
   if(lastDay){if(u.date===lastDay)u.date=day();index()}
   lastDay=day()
   $('#date').textContent=dateFormat.format(new Date()).replace(/[а-яё]+/giu,w=>w[0].toUpperCase()+w.slice(1))
 }
 const image=d.profile.avatar||''
 if(image!==previousAvatar){$('#account').innerHTML=avatar(image);previousAvatar=image}
 if(lastTab!==u.tab){
 $('#heading').textContent=tabs[u.tab]
 lastTab=u.tab
 $('#action').innerHTML=u.tab===3?'':btn(u.tab===1?'create':'quick',icon(5)+'<span class="sr">Добавить</span>','','round')
 nav.style.setProperty('--pos',u.tab)
 ;[...nav.querySelectorAll('button')].forEach((el,i)=>el.setAttribute('aria-current',i===u.tab?'page':'false'))
 }
 // Keep one dashboard per tab, invalidated on every ledger change.
 const key=panelKey()
 let entry=prepared.get(u.tab)
 if(!entry||entry.key!==key||u.tab===3&&entry.image!==image){
   const template=document.createElement('template')
   template.innerHTML=view(d,l,u)
   entry={key,image,nodes:[...template.content.childNodes]}
   prepared.set(u.tab,entry)
 }
 if(root.firstChild!==entry.nodes[0])root.replaceChildren(...entry.nodes)
}
function go(n,shortcut=false){
 if(!state||dialog.open)return
 const direction=Math.sign(+n-u.tab)
 const current=window.scrollY
 offsets[u.tab]=current
 transition?.cancel()
 if(!shortcut&&+n===3)u.section=''
 u.tab=+n;render()
 const target=direction&&!shortcut?offsets[u.tab]||0:0
 if(current!==target)window.scrollTo({top:target,behavior:!direction&&!reduceMotion.matches&&!u.lite?'smooth':'instant'})
 if(direction&&!u.lite&&!reduceMotion.matches)transition=$('#heading').animate([
   {opacity:.88,transform:'translate3d('+direction*8+'px,0,0)'},
   {opacity:1,transform:'translate3d(0,0,0)'}
 ],{duration:155,easing:'cubic-bezier(.18,.8,.24,1)'})
}
function save(data,reason='',base=d){
 return serial(async()=>{
   check(base===d,'Данные обновились. Откройте форму заново')
   const next=validate(data)
   state=await commit(id,state,{...state,data:next,dirty:!!session},reason)
   if(dialog.open&&dialog.querySelector('#percent')){
     d=state.data
     deferredIndex=true
   }else index()
   status(session?'Ожидает отправки':'На устройстве')
   if(dialog.open)redraw=true
   else render()
   if(!dialog.open||!dialog.querySelector('#percent'))toast('Сохранено на устройстве')
   queueSync()
   return d
 })
}
let redraw=false,syncTimer,deferredIndex=false
function queueSync(){
 clearTimeout(syncTimer)
 if(session)syncTimer=setTimeout(()=>sync(),450)
}
dialog.addEventListener('close',()=>{
 if(dialog.open)return
 if(redraw){redraw=false;render()}
 if(state?.dirty)queueSync()
})
function download(data){
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}))
 a.download='ATLANT-Workout-'+day()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}

async function sync(manual=false){
 if(!session||syncing||!state||(!manual&&conflict))return
 if(dialog.open&&!state.dirty)return
 syncing=true
 const snapshot=state
 try{
   status('Синхронизация…')
   const token=await cloud.tokenFor(id)
   const result=await cloud.exchange(snapshot,id,token)
   await serial(async()=>{
     if(result.conflict){
       conflict=true;status('Конфликт версий · нажмите «Синхронизация»')
       if(!manual||dialog.open||snapshot!==state)return
       const remote=result.remote
       if(confirm('На устройстве тренировок: '+d.workouts.length+'. В облаке: '+remote.data.workouts.length+'. Принять облачную копию? Текущая останется в резерве.')){
         state=await commit(id,state,remote,'Конфликт')
         index()
       }else if(confirm('Заменить облачную копию локальной, включая общий профиль ATLANT ID? Перед заменой скачаем облачную копию.')){
         download(remote.data)
         state=await commit(id,state,{...state,rev:remote.rev,pr:remote.pr,dirty:true})
         queueSync()
       }else return
     }else if(result.next){
       if(!snapshot.dirty&&(dialog.open||snapshot!==state)){status('Повторная сверка');queueSync();return}
       const next=snapshot===state?result.next:{...state,rev:result.next.rev,pr:result.next.pr}
       const changed=next.data!==d
       state=await commit(id,state,next,changed?'Загрузка из облака':'')
       if(changed)index()
       if(state.dirty)queueSync()
     }
     conflict=false
     status(state.dirty?'Ожидает отправки':'Синхронизировано · v'+state.rev)
     if(!dialog.open&&(result.next||result.conflict||u.tab===3))render()
   })
   if(manual)toast(u.status)
   if(!u.number||manual){
     u.number=await cloud.accountNumber(id,token).catch(()=>u.number)
     if(!dialog.open&&u.tab===3)render()
   }
 }catch(e){status(navigator.onLine?'Нет синхронизации · '+e.message:'Нет сети · данные на устройстве');if(manual)toast(u.status)}
 finally{syncing=false}
}
async function auth(k,v){
 if(k==='reset'){await cloud.reset(v.email.trim());toast('Проверьте почту для восстановления');return}
 if(k==='password'){await cloud.password(id,v.password);toast('Пароль изменён');return}
 if(k==='link')await cloud.connectId()
 else if(!await cloud.login(v.email.trim(),v.password,k==='signup')){toast('Подтвердите почту и войдите');return}
 location.reload()
}
async function act(a,key){
 if(a==='refresh'){if(redraw){redraw=false;render()}return}

 if(a==='tab')return go(key)
 if(a==='section'){
   u.section=key;u.limit=40
   return go(3,true)
 }
 if(a==='date'){u.date=key;return go(2,true)}
 if(a==='pick')u.date=key
 else if(a==='now')u.date=day()
 else if(a==='prev'||a==='next'){
   const dt=dateOf(u.date.slice(0,7)+'-01')
   dt.setMonth(dt.getMonth()+(a==='prev'?-1:1))
   u.date=day(dt)
 }else if(a==='more')u.limit+=40
 else if(a==='mode'){u.mode=+key;u.limit=40;u.query=''}
 else if(a==='range')u.range=+key
 else if(a==='guestCopy'){
   const base=d,guest=await restore('guest')
   check(['programs','workouts','records','foods','weights','waters','tournaments','exercises'].some(k=>guest.data[k].length),'Нет гостевых записей')
   if(confirm('Заменить дневник аккаунта гостевыми записями? Имя и фото аккаунта сохранятся.'))await save({...guest.data,profile:{...guest.data.profile,name:d.profile.name,avatar:d.profile.avatar}},'Из гостевого режима',base)
   return
 }
 else if(a==='motion'){u.lite=!u.lite;localStorage.setItem('workout:lite',u.lite?'1':'0')}
 else if(a==='export')return download(d)
 else if(a==='import')return $('#upload').click()
 else if(a==='undo'||a==='original'){
   const base=d,b=await backup(id,a)
   check(b,'Копии пока нет')
   if(confirm('Восстановить «'+b.reason+'» от '+new Date(b.at).toLocaleString('ru')+'? Текущие записи будут сохранены в копии.'))await save(b.data,'Восстановление',base)
   return
 }else if(a==='sync')return sync(true)
 else if(a==='link')return auth('link')
 else if(a==='logout'){
   if(!state.dirty||confirm('Есть неотправленные данные. Они останутся в этом браузере. Выйти?')){await pending;await cloud.logout();location.reload()}
   return
 }else{

   if(a==='create')a=u.mode?'exercises':'programs'
   let x=key?d[a]?.find?.(y=>y.id===key):null
   if(a==='copyExercise'){a='exercises';x=l.catalog[+key]}
   if(a==='start'){
     x=d.programs.find(p=>p.id===key)
     check(x,'Программа не найдена')
   }
   edit(a,x||{},d,l,u,save,auth,act)
   return
 }
 render()
}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-act]')
 if(b&&state&&!b.closest('dialog')&&!dialog.open)act(b.dataset.act,b.dataset.id||'').catch(e=>toast(e.message))
})

root.oninput=e=>{
 if(e.target.id!=='query')return
 u.query=e.target.value;u.limit=40
 $('#list').innerHTML=listing(d,l,u)
 prepared.get(1).key=panelKey()
}
$('#upload').onchange=async e=>{
 const file=e.target.files[0],base=d;e.target.value=''
 if(!file)return
 try{
   const parsed=validate(JSON.parse(await file.text()))
   if(confirm('Заменить записи данными из файла? Тренировок: '+parsed.workouts.length+'. Создадим резервную копию.'))await save(parsed,'Импорт',base)
 }catch(e){toast('Импорт отменён · '+e.message)}
}
window.addEventListener('storage',e=>{if(e.key==='sb-oxincivuxcponxqissca-auth-token'&&(cloud.current()?.user.id||'guest')!==id)location.reload()})
window.addEventListener('storage',e=>{
 if(session?.linked&&(e.key===null||e.key==='atlant-id-auth-v2')&&cloud.current()?.user.id!==id)location.reload()
})
window.addEventListener('online',()=>sync())
async function boot(){
 try{if(await cloud.receive())return}catch(e){toast(e.message)}
 state=await restore(id)
 index()
 nav.innerHTML=tabs.map((t,i)=>btn('tab',icon(i===3?4:i)+t,i,'')).join('')
 liquidDock(nav,go)
 status(session?'На устройстве · проверяем':'На устройстве')
 render()
 if(location.hash==='#password'&&session)act('password','')
 else sync()
 document.addEventListener('visibilitychange',()=>{
   if(!document.hidden&&!dialog.open){render();sync()}
 })
 setInterval(()=>{if(!document.hidden)sync()},60000)
 if('serviceWorker' in navigator){
   const reg=await navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'})
   const update=()=>{
     if(!reg.waiting)return
     $('#upgrade').hidden=false
     $('#upgrade').onclick=async()=>{await pending;reg.waiting?.postMessage('activate')}
   }
   update()
   reg.onupdatefound=()=>{const w=reg.installing;w.onstatechange=()=>{if(w.state==='installed')setTimeout(update,100)}}
   navigator.serviceWorker.oncontrollerchange=()=>{if(!$('#upgrade').hidden)location.reload()}
 }
}
boot().catch(e=>{if(!state){root.textContent=e.message;$('#retry').hidden=false}else toast(e.message)})
