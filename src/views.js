import {day,dateOf,shift,weekday,week,weekdays,summary,tally,photo} from './model.js'
const paths=["M3 10Q3 9 4 8L10 3Q12 1.5 14 3L20 8Q21 9 21 10V19Q21 21 19 21H15V15Q15 14 14 14H10Q9 14 9 15V21H5Q3 21 3 19Z","M3 7H21L17 3M21 17H3L7 21","M6 4.5H18Q22 4.5 22 8.5V15.5Q22 19.5 18 19.5H6Q2 19.5 2 15.5V8.5Q2 4.5 6 4.5ZM2 10H22M6 15H10","M3 19V13a2 2 0 0 1 4 0v6a2 2 0 0 1-4 0ZM10 19V5a2 2 0 0 1 4 0v14a2 2 0 0 1-4 0ZM17 19V9a2 2 0 0 1 4 0v10a2 2 0 0 1-4 0Z"];

paths.push('M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M4 21a8 7 0 0 1 16 0','M4 12h16M12 4v16')
paths[1]='M3 9v6m3-9v12m12-12v12m3-9v6M6 12h12M3 12h3m12 0h3'
paths[2]='M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2M3 10h18M8 3v4m8-4v4M8 15h1m5 0h1'
export const icon=i=>'<svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[i]+'"/></svg>'
export const tabs=['Главная','Тренировки','Календарь','Профиль']
export const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;")
const symbolsUI={'‹':['Предыдущий месяц','M15 5l-7 7 7 7'],'›':['Далее','M9 5l7 7-7 7'],'×':['Закрыть','M6 6l12 12M18 6L6 18'],'↻':['Синхронизация','M20 5v6h-6M20 11a8 8 0 1 0-2 7'],'↑':['Импорт','M12 16V4m-6 6 6-6 6 6M4 16v4h16v-4'],'↓':['Экспорт','M12 4v12m-6-6 6 6 6-6M4 16v4h16v-4']}
const glyph=(s,a='')=>{
 if(!Object.hasOwn(symbolsUI,s))return s
 const [title,path]=symbolsUI[s]
 return '<svg class="glyph" role="img" aria-label="'+(a==='next'?'Следующий месяц':title)+'" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="'+path+'"/></svg>'
}
export const btn=(act,t,id='',cls='soft')=>'<button type="button" class="'+cls+'" data-act="'+act+'" data-id="'+esc(id)+'">'+glyph(t,act)+'</button>'
export const options=(pairs,v)=>pairs.map(([key,t])=>'<option value="'+esc(key)+'" '+(key===v?'selected':'')+'>'+esc(t)+'</option>').join('')
export const avatar=s=>'<span class="avatar">'+(photo(s)?'<img alt="" src="'+s+'">':icon(4))+'</span>'
const title=(t,action='')=>'<div class="section"><h2>'+t+'</h2>'+action+'</div>'
const pane=h=>'<section class="pane">'+h+'</section>'
const empty=t=>'<p class="void">'+t+'</p>'
export const row=(a,id,t,n,sub='',tail='')=>btn(a,'<span>'+t+'<small>'+sub+'</small></span><b>'+glyph(n)+'<small>'+tail+'</small></b>',id,'entry')
const progress=(v,max)=>'<progress max="'+Math.max(1,max)+'" value="'+Math.min(v,max)+'"></progress>'
const monthName=new Intl.DateTimeFormat('ru',{month:'long'})
const label=m=>monthName.format(new Date(m+'-01T12:00')).replace(/^./,w=>w.toUpperCase())+' '+m.slice(0,4)

const fmt=s=>s.split('-').reverse().join('.')
const num=v=>Math.round((Number(v)||0)*100)/100
const kg=v=>v?num(v)+' кг':'—'
const add=(k,t='Добавить')=>btn(k,t,'','link')
const panel=(t,body,a='')=>title(t,a)+pane(body)
const tag=(t,n,a,id='')=>btn(a,'<small>'+t+'</small><b>'+n+'</b>',id,'')
const group=h=>'<section class="glass summary">'+h+'</section>'
const segment=(a,list,v)=>'<div class="seg">'+list.map((t,i)=>btn(a,t,i,v===i?'on':'')).join('')+'</div>'
const stats=(w)=>{const t=tally(w);return t.doneCount+' / '+t.total+' подходов'}
const workout=w=>row('workouts',w.id,esc(w.name),w.completed?'Итог':'Продолжить',fmt(w.date)+' · '+stats(w))
const plan=(p,date)=>row('start',p.id,esc(p.name),'Начать',esc(p.muscle||'Программа')+' · '+p.exercises.length+' упр.')
const metric=(a,name,value,sub,id='')=>btn(a,'<small>'+name+'</small><strong>'+value+'</strong><small>'+sub+'</small>',id,'glass kpi')
function weekStrip(l,date){
 const mon=week(date)
 return '<div class="glass strip">'+weekdays.map((t,i)=>{
   const s=shift(mon,i)
   return btn('date','<small>'+t+'</small><b>'+Number(s.slice(-2))+'</b><i></i>',s,(date===s?'today ':'')+(l.days.has(s)?'done':''))
 }).join('')+'</div>'
}
function home(d,l){
 const date=day(),entries=l.dates.get(date)||{},s=summary(d,date,entries),active=l.active[0]
 const sessions=entries.workouts||[],today=sessions.filter(w=>w.completed)
 const started=new Set(sessions.map(w=>w.programId))
 const plans=l.schedule.plans(date).filter(p=>!started.has(p.id))
 const next=plans[0],up=l.tournaments.filter(t=>t.date>=date).at(-1)
 const w=active||today[0]
 const action=active?'workouts':next?'start':w?'workouts':d.programs.length?'tab':'programs'
 const name=active?.name||next?.name||w?.name||(d.programs.length?'Свободный день':'Первая программа')
 const label=active?'Продолжить':next?'Начать тренировку':w?'Итоги тренировки':d.programs.length?'К программам':'Создать программу'
 const start=week(date),recent=l.done.filter(x=>x.date>=start&&x.date<=date),count=recent.length
 const percent=active?tally(active).percent:next?0:w?tally(w).percent:Math.round(100*new Set(recent.map(x=>x.date)).size/7)
 const ring='<div class="meter"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="44"/><circle cx="50" cy="50" r="44" pathLength="100" stroke-dasharray="'+percent+' 100"/></svg><b>'+(active||(!next&&w)?percent+'%':next?next.exercises.length+' упр.':count+' тр.')+'</b></div>'
 const hero=btn(action,'<div class="heroInfo"><div class="eyebrow">'+(active?'Идёт тренировка':next?'Сегодня по плану':w?'Сегодня выполнено':'Тренировки за неделю')+'</div><strong>'+esc(name)+'</strong><span>'+label+' '+glyph('›')+'</span></div>'+ring,active?.id||next?.id||w?.id|| (action==='tab'?1:''),'glass hero')
 return hero+weekStrip(l,date)+(plans.length>(active?0:1)?panel('Ещё сегодня',plans.slice(active?0:1).map(plan).join('')):'')+
 '<div class="pair">'+metric('section','Серия тренировок',l.streak,'без пропусков','stats')+metric('section','Личные рекорды',l.records.length,esc(l.records[0]?.name||'Все результаты'),'records')+'</div>'+
 pane(row('tournaments',up?.id||'',up?esc(up.name):'Ближайший турнир',up?fmt(up.date):'Добавить',up?esc(up.city||'Турнир'):'Дата и место'))+
 title('Сегодня',add('quick','Добавить'))+
 '<div class="pair">'+metric('foods','Питание',num(s.kcal)+' <em>ккал</em>','Б '+num(s.protein)+' · Ж '+num(s.fat)+' · У '+num(s.carbs))+metric('waters','Вода',num(s.water)+' <em>мл</em>',d.goals.water?'из '+num(d.goals.water)+' мл':'Добавить воду')+'</div>'+
 pane(row('weights','','Вес',kg(l.weights[0]?.value||d.profile.initialWeight),'Добавить измерение'))+
 (l.done.length?panel('Последние тренировки',l.done.slice(0,3).map(workout).join(''),btn('section','Все','history','link')):'')
}
export function listing(d,l,u){
 const q=u.query.trim().toLowerCase()
 const source=u.mode?l.catalog:d.programs,items=[]
 for(let i=0;i<source.length&&items.length<=u.limit;i++){
   const x=source[i]
   if(!q||[x.name,x.muscle].join(' ').toLowerCase().includes(q))items.push(i)
 }
 const list=items.slice(0,u.limit).map(i=>{
   const x=source[i]
   if(u.mode)return row(x.id?'exercises':'copyExercise',x.id||i,esc(x.name),num(x.sets||1)+' × '+(num(x.reps)||'—'),esc(x.muscle||'Упражнение'),kg(x.weight))
   const days=x.days.map(i=>weekdays[i]).join(' · ')
   return '<div class="program">'+row('programs',x.id,esc(x.name),'Изменить',(x.muscle?esc(x.muscle)+' · ':'')+x.exercises.length+' упр.')+'<div class="inline"><small>'+(days||'Без расписания')+(x.repeat===false?' · разово':'')+'</small>'+btn('start','Начать',x.id)+'</div></div>'
 }).join('')
 return (list||empty(q?'Ничего не найдено':u.mode?'Создайте упражнение или добавьте его в программу':'Добавьте программу, чтобы начать'))+(items.length>u.limit?btn('more','Показать ещё','','wide soft'):'')
}
function training(d,l,u){
 const k=u.mode?'exercises':'programs'
 return segment('mode',['Программы','Упражнения'],u.mode)+
 (l.active.length?panel('В процессе',l.active.map(workout).join('')):'')+
 '<div class="tools"><label class="search"><input id="query" type="search" placeholder="Поиск по названию или мышцам" aria-label="Поиск" value="'+esc(u.query)+'"></label></div>'+
 panel(u.mode?'Упражнения':'Программы','<div id="list">'+listing(d,l,u)+'</div>',add(k,'Создать'))+
 (l.done.length?panel('История',l.done.slice(0,4).map(workout).join(''),btn('section','Все','history','link')):'')
}
const names={records:'Рекорды',tournaments:'Турниры',foods:'Питание',waters:'Вода',weights:'Вес',history:'Тренировки',awards:'Достижения',stats:'Статистика'}
const entry=(k,x)=> {
 const labels={tournaments:[x.name,+x.place?num(x.place)+' место':'›',x.city],records:[x.name,num(x.value)+' '+x.unit,x.note],foods:[x.name,num(x.kcal)+' ккал','Б '+num(x.protein)+' · Ж '+num(x.fat)+' · У '+num(x.carbs)],waters:['Вода',num(x.ml)+' мл'],weights:['Вес',kg(x.value)]}
 const [t,n,sub]=labels[k]
 return row(k,x.id,esc(t),esc(n),fmt(x.date)+(sub?' · '+esc(sub):''))
}
function calendar(d,l,u){
 const m=u.date.slice(0,7),first=m+'-01',offset=weekday(first),len=new Date(+m.slice(0,4),+m.slice(5),0).getDate()
 const keys=['records','tournaments','weights','foods','waters']
 const today=day(),logged=l.dates,selected=logged.get(u.date)||{},workouts=selected.workouts||[]
 let grid=weekdays.map(t=>'<small>'+t+'</small>').join('')+'<i></i>'.repeat(offset)
 for(let i=1;i<=len;i++){
   const date=m+'-'+String(i).padStart(2,'0')
   const cls=[u.date===date?'picked':'',today===date?'current':'',l.days.has(date)?'done':logged.has(date)?'logged':l.schedule.has(date)?'planned':''].join(' ')
   grid+=btn('pick',i+'<i></i>',date,cls)
 }
 
 const started=new Set(workouts.map(x=>x.programId))
 const plans=l.schedule.plans(u.date).filter(p=>!started.has(p.id))
 const items=plans.map(plan).join('')+workouts.map(workout).join('')+keys.map(k=>(selected[k]||[]).map(x=>entry(k,x)).join('')).join('')
 return pane('<div class="period">'+btn('prev','‹','','round')+btn('now',label(m),'','month')+btn('next','›','','round')+'</div><div class="cal">'+grid+'</div><small class="legend">● Тренировка　○ План　· Запись</small>')+
 panel(fmt(u.date),items||empty('Нет записей'),add('quick'))+btn('now','Сегодня','','soft wide')
}

function plot(values,line=false){
 const low=line?Math.min(...values):0,high=Math.max(...values),range=high-low||1
 const pts=values.map((v,i)=>[8+i*304/Math.max(values.length-1,1),90-(v-low)/range*76])
 return '<svg class="plot" viewBox="0 0 320 100" aria-hidden="true"><path stroke="#fff2" d="M0 14H320 M0 52H320 M0 90H320"/>'+
 (line?'<polyline points="'+pts.join(' ')+'" fill="none" stroke="#fff" stroke-width="2.4"/>'+pts.map(([x,y])=>'<circle cx="'+x+'" cy="'+y+'" r="3" fill="white"/>').join(''):
 pts.map(([x,y])=>'<rect x="'+(x-5)+'" width="10" y="'+y+'" height="'+(91-y)+'" rx="4" fill="white"/>').join(''))+'</svg>'
}
function analytics(d,l,u){
 const today=day(),period=[7,30,90,365][u.range],start=shift(today,1-period)
 const inRange=x=>x.date>=start&&x.date<=today
 const workouts=l.done.filter(inRange),weights=l.weights.filter(inRange).reverse()
 const count=period===7?7:period===30?10:13,buckets=Array(count).fill(0)
 const index=new Map()
 for(let n=0;n<period;n++)index.set(shift(start,n),Math.floor(n*count/period))
 let volume=0,sets=0
 for(const x of workouts){
   buckets[index.get(x.date)]++
   const t=tally(x);volume+=t.volume;sets+=t.doneCount
 }
 const points=weights.filter((x,i)=>i===weights.length-1||i%Math.ceil(weights.length/40)===0)
 return segment('range',['7 дней','30 дней','90 дней','Год'],u.range)+
 panel('Тренировки','<div class="period"><b>'+workouts.length+' за период</b><small>Пик · '+Math.max(...buckets)+'</small></div>'+plot(buckets)+'<div class="period"><small>'+fmt(start)+'</small><small>'+fmt(today)+'</small></div>'+
 row('section','history','Подходы',sets,'Выполнено')+row('section','history','Объём',num(volume)+' кг','Вес × повторения'))+
 panel('Динамика веса',points.length?plot(points.map(x=>+x.value),true)+row('section','weights',kg(points[0].value),kg(points.at(-1).value),fmt(points[0].date),fmt(points.at(-1).date)):empty('Нет измерений за период'),add('weights'))+
 pane(row('section','records','Рекорды',d.records.filter(inRange).length)+row('section','tournaments','Турниры',d.tournaments.filter(inRange).length)+row('section','awards','Достижения',d.completedGoals.filter(inRange).length))
}
function detail(d,l,u){
 const k=u.section
 const top=title(names[k],btn('section','К профилю','','link'))
 if(k==='stats')return top+analytics(d,l,u)
 const xs=k==='history'?l.log:k==='awards'?d.completedGoals:l[k]||d[k]
 const items=k==='history'||l[k]?xs:[...xs].sort((a,b)=>b.date.localeCompare(a.date))
 const medals=k==='tournaments'?group(['Золото','Серебро','Бронза'].map((t,i)=>tag(t,xs.filter(x=>+x.place===i+1).length,'section',k)).join('')):''
 return top+medals+(k in d?btn(k,'Добавить','','soft wide'):'')+pane(items.slice(0,u.limit).map(x=>{
   if(k==='history')return workout(x)
   if(k==='awards')return row('date',x.date,x.type==='workout'?'Тренировка завершена':x.type==='food'?'Питание':'Вода',fmt(x.date))
   return entry(k,x)
 }).join('')||empty('Пока нет записей'))+(items.length>u.limit?btn('more','Показать ещё','','soft wide'):'')
}
function profile(d,l,u){
 if(u.section)return detail(d,l,u)
 const p=d.profile
 return '<section class="pane identity">'+avatar(p.avatar)+'<h2>'+esc(p.name==='Atlant'&&!u.email?'Гость':p.name)+'</h2><small>'+esc(u.number||(u.email?'ATLANT ID':'На устройстве'))+'</small><small id="status">'+esc(u.status)+'</small>'+btn('profile','Изменить профиль')+'</section>'+
 group(tag('Сейчас',kg(l.weights[0]?.value||p.initialWeight),'weights')+tag('В начале',kg(p.initialWeight),'profile')+tag('Цель',kg(d.goals.weight),'goals'))+
 panel('Результаты',row('section','stats','Статистика','›','Графики тренировок и веса')+row('section','records','Рекорды',d.records.length)+row('section','tournaments','Турниры',d.tournaments.length)+row('section','awards','Достижения',d.completedGoals.length)+row('goals','','Цели','›'))+
 panel('Дневник',['history','weights','foods','waters'].map(k=>row('section',k,names[k],'›')).join(''))+
 panel('ATLANT ID',u.email?row('sync','','Синхронизация','↻',esc(u.email))+row('guestCopy','','Перенести гостевые записи','›','Заменит дневник аккаунта')+row('logout','','Выйти','›'):row('link','','Подключить ATLANT ID','›')+row('login','','Войти по почте','›')+row('signup','','Регистрация','›')+row('reset','','Восстановить пароль','›'))+
 panel('Настройки',row('motion','','Уменьшить движение',u.lite?'Вкл':'Выкл')+row('export','','Экспорт JSON','↓')+row('import','','Импорт JSON','↑')+row('undo','','Восстановить копию','›','До последней замены или удаления')+row('original','','До перехода на 1.0','›','Исходная копия'))+'<small class="version">ATLANT Workout 1.0</small>'
}
export function view(d,l,u){return [home,training,calendar,profile][u.tab](d,l,u)}
