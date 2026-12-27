import {day,weekdays,check,startWorkout,setsFor,tally,achievements} from './model.js'
import {btn,esc,options,row} from './views.js'
import {stepFields,fitSheet} from './glass.js'
const dialog=document.querySelector('dialog'),form=dialog.querySelector('form'),fit=fitSheet(dialog)
const titles={programs:'Программа',exercises:'Упражнение',workouts:'Тренировка',start:'Начать тренировку',quick:'Добавить',foods:'Питание',waters:'Вода',weights:'Вес',tournaments:'Турнир',records:'Рекорд',profile:'Профиль',goals:'Цели',login:'Вход',signup:'Регистрация',reset:'Восстановить пароль',password:'Новый пароль'}
const field=(key,t,v='',attr='required')=>'<label class="field">'+t+'<input name="'+key+'" value="'+esc(v)+'" '+attr+'></label>'
const select=(key,t,list,v)=>'<label class="field">'+t+'<select name="'+key+'">'+options(list,v)+'</select></label>'
async function picture(file){
 check(file.size<10000000&&/^image\/(png|jpeg|webp)$/.test(file.type),'Выберите JPEG, PNG или WebP до 10 МБ')
 const img=new Image(),url=URL.createObjectURL(file)
 try{
   img.src=url;await img.decode()
   const c=document.createElement('canvas'),s=Math.min(img.width,img.height)
   c.width=c.height=320
   c.getContext('2d').drawImage(img,(img.width-s)/2,(img.height-s)/2,s,s,0,0,320,320)
   return c.toDataURL('image/jpeg',.84)
 }finally{URL.revokeObjectURL(url)}
}

const number=(key,t,v,min=0,required=false,step='any')=>field(key,t,v??'','type="number" inputmode="'+(step===1?'numeric':'decimal')+'" min="'+min+'" step="'+step+'" '+(required?'required ':'')+(key==='sets'?'max="500"':''))
const tick=(key,t,on,value='1')=>'<label class="inline"><input name="'+key+'" value="'+value+'" type="checkbox" '+(on?'checked':'')+'>'+t+'</label>'
const prescription=x=>'<div class="triplet">'+number('sets','Подходы',x.sets||1,1,true,1)+number('reps','Повторы',x.reps,0,false,1)+number('weight','Кг',x.weight)+'</div>'
const exercise=x=>'<section class="exercise"><div class="inline">'+field('exname','Упражнение',x.name,'required maxlength="100"')+btn('remove','×','','round')+'</div>'+prescription(x)+'</section>'
const setLine=(s,i)=>'<div class="set"><b>'+i+'</b>'+number('weight','Кг',s.weight)+number('reps','Повторы',s.reps,0,false,1)+tick('done','Готово',s.done)+'</div>'
const input=(el,k)=>el.querySelector('[name="'+k+'"]')
const val=(el,k)=>input(el,k).value
const numeric=(el,k)=>val(el,k)===''?'':Number(val(el,k))
const recordFields={kcal:'Калории, ккал',protein:'Белки, г',fat:'Жиры, г',carbs:'Углеводы, г'}
const fields=(keys,x)=>Object.entries(keys).map(([k,t])=>number(k,t,x[k])).join('')
form.addEventListener('fieldchange',fit)
export function edit(k,x,d,l,u,persist,auth,act){
 const baseDate=u.tab===2?u.date:day(),id=x.id
 const date=field('date','Дата',x.date||baseDate,'type=date required')
 const name=field('name','Название',x.name,'required maxlength=100')
 const muscle=field('muscle','Группа мышц',x.muscle,'maxlength=100')
 const program=k==='programs'||k==='start',training=k==='workouts',login=['login','signup','reset','password'].includes(k)
 const simple=!program&&!training&&!['quick','exercises','waters','weights'].includes(k)
 let h='',submit='Сохранить'
 if(k==='quick'){
   const choices=[['programs','Программа'],['exercises','Упражнение'],['records','Рекорд'],['tournaments','Турнир'],['weights','Вес'],['foods','Питание'],['waters','Вода']]
   h=(d.programs.length?'<small>Начать тренировку</small>'+d.programs.map(p=>row('start',p.id,esc(p.name),'›')).join(''):'')+choices.map(([a,t])=>row(a,'',t,'›')).join('')
 }else if(program){
   h=name+(k==='start'?date:muscle+field('start','Начало расписания',x.start||baseDate,'type=date required')+
     '<div class="weekdays">'+weekdays.map((t,i)=>tick('days',t,x.days?.includes(i)??i===(new Date(baseDate+'T12:00').getDay()+6)%7,i)).join('')+'</div>'+tick('repeat','Повторять еженедельно',x.repeat!==false))+
   '<div id="rows">'+(x.exercises||[]).map(exercise).join('')+'</div>'+
   (l.catalog.length?select('library','Из упражнений',[['','Выберите упражнение'],...l.catalog.map((e,i)=>[i,e.name])]):'')+btn('addExercise','+ Добавить упражнение')
   if(k==='start')submit='Начать'
 }else if(training){
   h='<div class="period"><strong>'+esc(x.name)+'</strong><b id="percent"></b></div><progress max="100"></progress>'+
     x.exercises.map((e,i)=>'<section class="exercise"><strong>'+esc(e.name)+'</strong><div class="sets">'+setsFor(e).map((s,j)=>setLine(s,j+1)).join('')+'</div>'+btn('set','+ Подход',i)+'</section>').join('')+date
   submit=x.completed?'Сохранить':'Завершить'
 }else if(k==='exercises')h=name+muscle+prescription(x)
 else if(k==='records')h=name+number('value','Результат',x.value,0,true)+select('unit','Единица',['кг','сек','мин','м','км','раз',x.unit].filter(Boolean).filter((v,i,a)=>a.indexOf(v)===i).map(t=>[t,t]),x.unit)+date+field('note','Заметка',x.note,'maxlength=500')
 else if(k==='tournaments')h=name+date+field('discipline','Дисциплина',x.discipline,'maxlength=100')+field('city','Город',x.city,'maxlength=100')+field('weight','Категория',x.weight,'maxlength=60')+select('place','Место',[[0,'Не указано'],[1,'Золото'],[2,'Серебро'],[3,'Бронза']],+x.place)
 else if(k==='foods')h=name+date+fields(recordFields,x)
 else if(k==='waters')h=number('ml','Объём, мл',x.ml||d.settings.quickWater,1,true)+'<div class="volumes">'+[150,250,330,500].map(n=>btn('ml',n+' мл',n)).join('')+'</div>'+date
 else if(k==='weights')h=number('value','Вес, кг',x.value,1,true)+date
 else if(k==='goals')h=fields({weight:'Целевой вес, кг',water:'Вода, мл',...recordFields},d.goals)
 else if(k==='profile')h=field('name','Имя',d.profile.name,'required maxlength=100')+number('initialWeight','Начальный вес, кг',d.profile.initialWeight)+field('avatar','Фото','','type=file accept="image/jpeg,image/png,image/webp"')+select('remove','Аватар',[['','Сохранить'],['yes','Удалить']])
 else if(login){
   h=(k==='password'?'':field('email','Почта',u.email,'type=email required autocomplete=email'))+(k==='reset'?'':field('password','Пароль','','type=password required minlength=8 autocomplete='+(k==='login'?'current-password':'new-password')))
   submit=k==='reset'?'Отправить':k==='login'?'Войти':k==='signup'?'Создать':'Сохранить'
 }else return
 const del=id&&k!=='start'?btn('delete','Удалить'):''
 const error='<p role="alert"></p>'
 const actions='<div class="actions">'+del+(k==='quick'?'':'<button class="primary">'+submit+'</button>')+'</div>'
 dialog.className='editor'+(simple||k==='weights'||k==='waters'?'':' expanded')
 form.innerHTML='<header><h2 id="modalTitle">'+titles[k]+'</h2>'+btn('close','×','','round')+'</header><div class="body">'+h+(simple?'':error)+'</div>'+(simple?error:'')+actions
 const body=form.querySelector('.body')
 let busy=false,chain=Promise.resolve(),current=d,problem=null
 const showError=e=>{
   form.querySelector('[role=alert]').textContent=e.message
   body.scrollTop=body.scrollHeight;fit()
 }
 let timer,dirty=false
 const flush=()=>{
   clearTimeout(timer)
   if(!dirty||!form.checkValidity())return
   dirty=false
   const item=workout(false)
   chain=chain.then(()=>put(item)).then(()=>{problem=null}).catch(e=>{problem=e;showError(e)})
 }
 const background=()=>{if(document.hidden)flush()}
 function cleanup(){
   clearTimeout(timer)
   document.removeEventListener('visibilitychange',background)
   window.removeEventListener('pagehide',flush)
 }
 if(training){
   document.addEventListener('visibilitychange',background)
   window.addEventListener('pagehide',flush)
 }
 const run=async fn=>{
   if(busy)return
   busy=true
   clearTimeout(timer)
   form.inert=true
   try{
     await chain
     const follow=await fn()
     cleanup()
     dialog.close()
     await act('refresh','')
     if(typeof follow==='function')await follow()
   }catch(e){showError(e)}finally{busy=false;form.inert=false}
 }
 function save(data,reason=''){
   return persist(data,reason,current).then(next=>{current=next})
 }
 function put(item,reason=''){
   let next={...current,[k]:id?(item?current[k].map(y=>y.id===id?item:y):current[k].filter(y=>y.id!==id)):[...current[k],item]}
   if(k==='weights'&&item&&!next.profile.initialWeight)next.profile={...next.profile,initialWeight:item.value}
   if(k==='waters'&&item)next.settings={...next.settings,quickWater:item.ml}
   // Unfinished sets cannot affect daily achievements.
   if(k==='foods'||k==='waters'||k==='workouts'&&(item?.completed||x.completed)){
     next=achievements(next,[item?.date,current[k].find(y=>y.id===id)?.date].filter(Boolean))
   }
   return save(next,reason)
 }
 function workout(finish){
   const exercises=[...form.querySelectorAll('.exercise')].map((el,i)=>{
     const setsData=[...el.querySelectorAll('.set')].map(line=>({weight:numeric(line,'weight'),reps:numeric(line,'reps'),done:input(line,'done').checked}))
     return {...x.exercises[i],setsData,sets:setsData.length,done:setsData.every(s=>s.done)}
   })
   const w={...x,date:val(form,'date'),exercises}
   const total=tally(w)
   form.querySelector('#percent').textContent=total.doneCount+' / '+total.total
   form.querySelector('progress').value=total.percent
   if(finish&&!x.completed){w.completed=true;w.completedAt=new Date().toISOString()}
   return {...w,...total}
 }
 function autosave(event){
   if(!training||busy)return
   dirty=true
   clearTimeout(timer)
   timer=setTimeout(flush,100)
   if(event&&event.target.name!=='done')return
   const boxes=form.querySelectorAll('[name=done]')
   const checked=form.querySelectorAll('[name=done]:checked').length
   form.querySelector('#percent').textContent=checked+' / '+boxes.length
   form.querySelector('progress').value=boxes.length?100*checked/boxes.length:0
 }
 form.oninput=training?autosave:null
 form.onchange=e=>{
   if(e.target.name==='library'&&e.target.value!==''){
     form.querySelector('#rows').insertAdjacentHTML('beforeend',exercise(l.catalog[+e.target.value]))
     e.target.value=''
   }
 }
 function dismiss(){
   if(training&& !form.reportValidity())return
   flush()
   run(()=>{if(problem)throw problem})
 }
 form.onclick=e=>{
   const b=e.target.closest('button'),a=b?.dataset.act
   if(!a||busy)return
   if(a==='close')return dismiss()
   if(k==='quick'){dialog.close();return act(a,b.dataset.id||'')}
   if(a==='delete'&&confirm('Удалить запись? Будет сохранена копия.'))return run(()=>put(null,'Удаление'))
   if(a==='remove')b.closest('.exercise').remove()
   if(a==='ml')input(form,'ml').value=b.dataset.id
   if(a==='addExercise'){
     const box=form.querySelector('#rows')
     box.insertAdjacentHTML('beforeend',exercise({}))
     input(box.lastElementChild,'exname').focus()
   }
   if(a==='set'){
     const box=b.previousElementSibling
     if(box.children.length>=500)return
     box.insertAdjacentHTML('beforeend',setLine({},box.children.length+1));autosave()
     box.lastElementChild.scrollIntoView({block:'nearest'})
   }
 }
 form.onsubmit=e=>{
   e.preventDefault()
   if(k==='quick'||form.querySelector('.primary').hidden)return
   run(async()=>{
     const f=new FormData(form),v=Object.fromEntries(f)
     if(login)return auth(k,v)
     if(training)return put(workout(true))
     if('name' in v){v.name=v.name.trim();check(v.name,'Введите название')}
     for(const el of form.querySelectorAll('input[type=number]'))v[el.name]=el.value===''?'':+el.value
     if(k==='profile'){
       const avatar=v.remove?'':v.avatar?.size?await picture(v.avatar):d.profile.avatar
       return save({...d,profile:{...d.profile,name:v.name,initialWeight:v.initialWeight,avatar}})
     }
     if(k==='goals')return save(achievements({...d,goals:{...d.goals,...v},settings:{...d.settings,goalsConfigured:true}},[day()]))
     if(program){
       const exercises=[...form.querySelectorAll('.exercise')].map(el=>({name:val(el,'exname').trim(),sets:numeric(el,'sets'),weight:numeric(el,'weight'),reps:numeric(el,'reps')}))
       check(exercises.length&&exercises.every(y=>y.name),'Добавьте упражнение с названием')
       if(k==='start'){
         const item=startWorkout({...x,name:v.name,exercises},v.date)
         await save({...d,workouts:[...d.workouts,item]})
         return ()=>act('workouts',item.id)
       }
       const days=f.getAll('days').map(Number)
       check(days.length,'Выберите дни тренировок')
       check(f.has('repeat')||days.every(i=>i>=(new Date(v.start+'T12:00').getDay()+6)%7),'Разовая программа действует до конца недели. Выберите более раннюю дату начала.')
       return put({...x,id:id||crypto.randomUUID(),name:v.name,muscle:v.muscle,days,repeat:f.has('repeat'),start:v.start,exercises})
     }
     if(k==='tournaments'){v.year=v.date.slice(0,4);v.place=+v.place}
     return put({...x,...v,id:id||crypto.randomUUID()})
   })
 }
 dialog.oncancel=e=>{e.preventDefault();if(!busy)dismiss()}
 if(simple)stepFields(form)
 if(training)workout(false)
 dialog.showModal();dialog.scrollTop=0;fit()
}
