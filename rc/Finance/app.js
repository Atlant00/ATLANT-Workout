'use strict';
const $=s=>document.querySelector(s), app=$('#app'),modal=$('#modal');
const paths=[
'M3 10L12 3L21 10V21H15V14H9V21H3Z','M3 7H21L16 2M21 17H3L8 22','M2 5H22V19H2ZM2 10H22M6 15H10','M10 3A9 9 0 1 0 21 14H10ZM14 2V10H22A9 9 0 0 0 14 2Z','M10 2H14L14.6 4.7L17 6L19.6 5.3L21.6 8.7L19.6 10.6V13.4L21.6 15.3L19.6 18.7L17 18L14.6 19.3L14 22H10L9.4 19.3L7 18L4.4 18.7L2.4 15.3L4.4 13.4V10.6L2.4 8.7L4.4 5.3L7 6L9.4 4.7ZM15.5 12a3.5 3.5 0 1 1-7 0a3.5 3.5 0 1 1 7 0',
'M2 5H22V17H2ZM5 20H19M15 11A3 3 0 1 0 9 11A3 3 0 1 0 15 11M5 10V12M19 10V12','M5 3H19V21L15.5 19L12 21L8.5 19L5 21ZM9 8H15M9 12H13','M9 8L6 3L12 4L18 3L15 8Q28 22 12 22Q-4 22 9 8ZM8 8H16M12 12V18M14 13H10V15H14V17H10',
'M3 3H6L9 16H19L22 7H7M10 20H11M17 20H18','M3 16V10L6 4H18L21 10V18H3ZM4 10H20M7 14H8M16 14H17M6 18V21M18 18V21','M2 10V14M5 6V18M8 8V16M8 12H16M16 8V16M19 6V18M22 10V14','M2 8Q12 -1 22 8M6 12Q12 6 18 12M9 16Q12 13 15 16M12 20H12.1','M4 8H20V22H4ZM8 10V6A4 4 0 1 1 16 6V10','M3 6H21V20H3ZM8 6V3H16V6M3 12H21M12 11V14','M4 5H20V17H4ZM2 20H22','M3 12H21M12 3V21','M3 12A9 9 0 1 0 21 12A9 9 0 1 0 3 12M8 12A4 4 0 1 0 16 12A4 4 0 1 0 8 12','M3 5H21V21H3ZM7 3V7M17 3V7M3 10H21','M4 4H10V10H4ZM14 4H20V10H14ZM4 14H10V20H4ZM14 14H20V20H14Z'];
const icon=i=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[i]+'"/></svg>';
const palette=['#65efa0','#ff555d','#d1d7df','#69baff','#f8f8f8','#858585','#ffcc6b','#bd805b','#477ba8','#48ab74'];
const navPaths=["M3 10Q3 9 4 8L10 3Q12 1.5 14 3L20 8Q21 9 21 10V19Q21 21 19 21H15V15Q15 14 14 14H10Q9 14 9 15V21H5Q3 21 3 19Z","M3 7H21L17 3M21 17H3L7 21","M6 4.5H18Q22 4.5 22 8.5V15.5Q22 19.5 18 19.5H6Q2 19.5 2 15.5V8.5Q2 4.5 6 4.5ZM2 10H22M6 15H10","M3 19V13a2 2 0 0 1 4 0v6a2 2 0 0 1-4 0ZM10 19V5a2 2 0 0 1 4 0v14a2 2 0 0 1-4 0ZM17 19V9a2 2 0 0 1 4 0v10a2 2 0 0 1-4 0Z"];
const navIcon=i=>i===4?'<span class="profile-icon" aria-hidden="true">◉</span>':'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round"><path d="'+navPaths[i]+'"/></svg>';
const names=['Главная','Транзакции','Счета','Статистика','Профиль','Цели','Бюджет','Постоянные траты','Категории'];
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;");
const money=n=>(n/100).toLocaleString('ru-RU',{maximumFractionDigits:2})+' ₽',sum=(a,f)=>a.reduce((s,x)=>s+f(x),0);
const pad=n=>String(n).padStart(2,'0'),today=()=>{let d=new Date();return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())};
const date=s=>s.split('-').reverse().join('.'),uid=()=>crypto.randomUUID();
let month=today().slice(0,7),p=0,kind='out',db,D={version:1,profile:'',light:false,tx:[],accounts:[],goals:[],fixed:[],cats:[]};
const lookup=(k,id)=>D[k].find(x=>x.id===id),account=id=>lookup('accounts',id),cat=id=>lookup('cats',id);
const change=(x,id)=>x.type==='move'?(x.to===id?x.value:0)-(x.acc===id?x.value:0):x.acc===id?(x.type==='in'?1:-1)*x.value:0;
const balance=id=>(account(id)?.value||0)+sum(D.tx,x=>change(x,id));
const total=()=>sum(D.accounts,a=>balance(a.id))+balance('');
const period=()=>D.tx.filter(x=>x.date.startsWith(month)),amount=c=>sum(period().filter(x=>x.cat===c.id),x=>x.value);
const tone=r=>r>=1?'z':r>=.667?'g':r>=.333?'o':'r';
function progress(n,v,income){
let r=v?n/v:0,c=!v?'fg':income?tone(r):r>=1?'r':'g',pct=Math.round(r*1000)/10;
return `<div style="--c:var(--${c})"><div class="track"><div style="width:${v?Math.min(r*100,100):100}%"></div></div>${v?`<small class="row"><span>${income?'Цель':'Лимит'} · ${money(v)}</span><b class="lit">${income&&r>=1?'100%'+(r>1?'<sup>+'+(Math.round((r-1)*1000)/10||'&lt;0,1')+'%</sup>':''):pct+'%'}</b></small>`:''}</div>`}
const btn=(a,t,cl='row')=>`<button type="button" class="${cl}" data-a="${a}">${t}</button>`,empty=s=>'<div class="empty">'+s+'</div>',title=(i,n)=>'<span class="flex">'+icon(i)+esc(n)+'</span>',paint=(c,t)=>'<span class="lit" style="--c:var(--'+c+')">'+t+'</span>';
function listCats(type,all=false){
let cs=D.cats.filter(c=>c.type===type&&(all||c.value||amount(c)));
return cs.map(c=>btn('cats:'+c.id,`<div class="row">${title(c.icon,c.name)}<b class="amount">${money(amount(c))}</b></div>`+progress(amount(c),c.value,type==='in'),'item block')).join('')||empty('Пока нет записей')}
function dashboard(){
let inc=sum(period().filter(x=>x.type==='in'),x=>x.value),out=sum(period().filter(x=>x.type==='out'),x=>x.value);
return `<section class="hero">${btn('go:2','<small>Общий баланс</small><strong>'+money(total())+'</strong>','block')}</section><div class="pair flows"><section>${title(5,'Доходы')}<big>${paint('g',money(inc))}</big></section><section>${title(6,'Расходы')}<big>${paint('r',money(out))}</big></section></div><section class="savings">${btn('go:5',title(7,'Накопления')+'<big>'+paint('z',money(sum(D.goals,x=>x.saved)))+'</big>')}</section>`+['out','in'].map((k,i)=>`<section><details open><summary>${i?'Доходы':'Расходы'} по категориям</summary>${listCats(k)}${btn(i?'go:8':'go:6','<small>'+(i?'Настроить категории':'Открыть бюджет')+' ↗</small>')}</details></section>`).join('')}
function transactions(q=''){
let last='',s='';
for(let x of period().sort((a,b)=>b.date.localeCompare(a.date))){
let a=account(x.acc)?.name||'',m=x.type==='move',n=x.name||cat(x.cat)?.name||'Перевод';
if(![n,a,cat(x.cat)?.name,account(x.to)?.name].join(' ').toLowerCase().includes(q.toLowerCase()))continue;
if(last!==x.date)s+=(last?'</section>':'')+'<section><small>'+date(last=x.date)+'</small>';
s+=btn('tx:'+x.id,`<span class="flex">${icon(cat(x.cat)?.icon??1)}<span>${esc(n)}${a?'<small>'+esc(a+(m?' → '+account(x.to).name:''))+'</small>':''}</span></span><b class="amount">${m?money(x.value):paint(x.type==='in'?'g':'r',(x.type==='in'?'+':'−')+money(x.value))}</b>`,'row item')}
return s?s+'</section>':empty('Нет операций')}
function stats(){
let cs=D.cats.filter(c=>c.type===kind&&amount(c)).sort((a,b)=>amount(b)-amount(a)),n=sum(cs,amount),a=0;
let stops=cs.map(c=>palette[c.color]+' '+a+'% '+(a+=100*amount(c)/n)+'%');
return '<section><div class="pair">'+['out','in'].map((k,i)=>btn('kind:'+k,i?'Доходы':'Расходы',k===kind?'primary':'')).join('')+'</div>'+(n?`<div class="ring" style="background:conic-gradient(${stops})"><b>${money(n)}</b></div>`+cs.map(c=>btn('cats:'+c.id,`<span class="flex"><i class="dot" style="--c:${palette[c.color]}"></i>${esc(c.name)}</span><b class="amount">${money(amount(c))}<small>${(amount(c)*100/n).toFixed(1)}%</small></b>`,'row item')).join(''):empty('Нет операций'))+'</section>'}

const wrap=t=>'<section>'+t+'</section>';
const financeTips=[
  "Маленькие траты тоже складываются в большую сумму.",
  "Деньги любят ясность.",
  "Сегодняшний учёт облегчает завтрашний выбор.",
  "Каждая запись делает бюджет понятнее.",
  "Трать осознанно, а не по привычке.",
  "Не помнишь, куда ушли деньги? Загляни в расходы.",
  "Доходы показывают возможности. Расходы — привычки.",
  "Небольшой расход легко пропустить. Десять таких — сложнее.",
  "Категории покажут, на что уходит больше всего.",
  "Бюджет становится точнее с каждой записью.",
  "Перед покупкой спроси себя: я этого хочу или мне это нужно?",
  "Проверь подписки: всеми ли ты пользуешься?",
  "Назови цель — так проще видеть прогресс.",
  "План можно менять, когда меняются обстоятельства.",
  "Получил деньги? Запиши доход.",
  "Разовый доход не всегда стоит считать постоянным.",
  "Проверяй суммы: одна ошибка меняет всю картину.",
  "Точный баланс начинается с точных записей.",
  "Сохраняй порядок даже в мелочах.",
  "Подписки незаметны, пока не сложишь их вместе.",
  "Не нужно вести бюджет идеально. Нужно вести его честно.",
  "Ты управляешь цифрами, а не цифры тобой.",
  "Открой ATLANT Finance и проверь день.",
  "Твой бюджет. Твои правила. Твои цифры.",
  "Держи цель перед глазами, а расходы — под контролем.",
  "ATLANT Finance покажет картину. Решение за тобой.",
  "Начни с сегодняшней записи."
]
let shownPage=-1,pagePhrase=''
function chooseTip(group){
 const key='atlant.finance.tip.'+group
 let previous
 try{previous=localStorage.getItem(key)}catch{}
 const pool=financeTips.filter(t=>t!==previous&&t!==pagePhrase)
 const phrase=pool[Math.floor(Math.random()*pool.length)]
 try{localStorage.setItem(key,phrase)}catch{}
 return phrase
}
function pageTip(){
 if(shownPage!==p){pagePhrase=chooseTip('page'+p);shownPage=p}
 return '<div class="atl-tip">'+esc(pagePhrase)+'</div>'
}
function monthLabel(value){
 const label=new Date(value+'-01T12:00').toLocaleDateString('ru-RU',{month:'long',year:'numeric'})
 return label[0].toLocaleUpperCase('ru-RU')+label.slice(1)
}
function streakLabel(records,day=today()){
 const days=new Set(records.map(t=>t.date))
 const cursor=new Date(day+'T12:00:00Z')
 const back=()=>{cursor.setUTCDate(cursor.getUTCDate()-1);return cursor.toISOString().slice(0,10)}
 if(!days.has(day))day=back()
 let count=0
 while(days.has(day)){count++;day=back()}
 const n=count%10,teen=count%100
 return count+' '+(teen>=11&&teen<=14?'дней':n===1?'день':n>=2&&n<=4?'дня':'дней')
}
function preferences(){
 const option=(id,label,active)=>'<button type="button" data-a="theme:'+id+'" aria-pressed="'+active+'" class="'+(active?'active':'')+'">'+label+'</button>'
 return `<section class="preferences">
 <div class="card-title">Приложение</div>
 <div class="row"><span>Тема</span><div class="segmented" role="group" aria-label="Тема">${option('dark','Dark',!D.light)}${option('light','White',!!D.light)}</div></div>
 <div class="card-title">Резервная копия</div>
 <div class="backup-actions">${btn('export','Экспорт данных','primary')}${btn('import','Импорт данных','secondary')}</div>
 ${hasBackup?btn('previous','Копия до импорта','secondary'):''}
 </section><section class="preferences">
 <div class="card-title">Разработчик</div>
 <div class="tiny">Atlant · ATLANT FINANCE</div>
 <div class="tiny">Telegram: <a href="https://t.me/aatlant" target="_blank" rel="noopener noreferrer">@aatlant</a></div>
 </section>`
}
function profileCard(){
 const photo=isPhoto(D.avatar)
 const metric=(name,value,c)=>'<div><div class="tiny">'+name+'</div><strong>'+paint(c,value)+'</strong></div>'
 return wrap('<div class="row"><div class="profile-avatar">'+(photo?'<img alt="" src="'+D.avatar+'">':'◉')+'</div><div class="identity"><div class="metric">'+esc(D.profile||'Профиль')+'</div><div class="tiny">ATLANT FINANCE</div></div><button type="button" class="pill" data-a="photo">Фото</button></div>'+
 '<div class="profile-grid">'+metric('Серия',streakLabel(D.tx),'z')+metric('Цели выполнены',D.goals.filter(g=>g.saved>=g.value).length,'blue')+'</div>'+btn('profile','Редактировать профиль','secondary'))
}
function render(){
document.body.classList.toggle('light',D.light);
$('#todayLabel').textContent=new Date().toLocaleDateString('ru-RU',{day:'numeric',month:'short',year:'numeric'}).toUpperCase()
$('#todayLabel').hidden=p!==0
const nav=$('nav'), active=Math.min(p,4)
nav.style.setProperty('--tab',active)
nav.innerHTML=names.slice(0,5).map((n,i)=>btn('go:'+i,navIcon(i)+n,active===i?'active':'')).join('');
let key=[null,'tx','accounts',null,null,'goals','cats','fixed','cats'][p];
let h='<div class="row">'+(p>=5?btn('go:4','‹','plus'):'')+'<h1>'+names[p]+'</h1>'+(key?btn(key,'+',p===1?'plus fab':'plus'):'')+'</div>';
const context=['Главная','История операций','Мои финансы','Обзор финансов','Личный кабинет','Накопления','План расходов','Регулярные платежи','Мои финансы']
h='<div class="eyebrow">'+context[p]+'</div>'+(p?h.replace('class="row"','class="row section-head"'):'')
h+=pageTip()
const arrow=(id,d)=>btn('month:'+id,'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><title>'+(id<0?'Предыдущий':'Следующий')+' месяц</title><path d="'+d+'"/></svg>','plus');
if([0,1,3,6,7].includes(p))h+='<div class="row month-row">'+arrow(-1,'M15 5L8 12L15 19')+btn('month:0',monthLabel(month),'')+arrow(1,'M9 5L16 12L9 19')+'</div>';
if(!p)h+=dashboard();
if(p===1)h+='<input id="q" placeholder="Поиск операций"><div id="results">'+transactions()+'</div>';
if(p===2)h+=wrap('Общий баланс <big>'+money(total())+'</big>')+D.accounts.map(a=>wrap(btn('accounts:'+a.id,title(2,a.name)+'<b>'+money(balance(a.id))+'</b>'))).join('')+(balance('')?wrap('Без счёта · '+money(balance(''))):'')+(D.accounts.length>=2?btn('transfer','Перевести','primary'):'');
if(p===3)h+=stats();
if(p===4)h+=profileCard()+cloudPanel()+wrap('<div class="card-title">Финансы</div>'+[5,6,7,8].map((i,j)=>btn('go:'+i,title([16,7,17,18][j],names[i])+' ›','row item')).join(''))+preferences();
if(p===5)h+=wrap('Накопления <big>'+paint('z',money(sum(D.goals,g=>g.saved)))+'</big>')+D.goals.map(g=>wrap(btn('goals:'+g.id,'<span class="row">'+esc(g.name)+'<b>'+money(g.saved)+'</b></span>'+progress(g.saved,g.value,true)+(g.date?date(g.date):''),'block')+btn('deposit:'+g.id,'Пополнить +'))).join('');
if(p===6){let cs=D.cats.filter(c=>c.type==='out'&&c.value);h+=wrap('Потрачено в пределах категорий с лимитом <big>'+money(sum(cs,amount))+'</big>'+progress(sum(cs,amount),sum(cs,c=>c.value),false))+wrap(listCats('out',true))}
if(p===7)h+=wrap('Ежемесячно <big>'+money(sum(D.fixed,f=>f.value))+'</big>')+D.fixed.slice().sort((a,b)=>a.day-b.day).map(f=>wrap(btn('fixed:'+f.id,'<span>'+esc(f.name)+'<small>'+f.day+' числа</small></span><b>'+money(f.value)+'</b>')+(period().some(t=>t.fixedId===f.id)?paint('g','Оплачено ✓'):btn('pay:'+f.id,'Отметить оплату')))).join('');
if(p===8)h+=['out','in'].map(k=>wrap('<h2>'+(k==='out'?'Расходы':'Доходы')+'</h2>'+D.cats.filter(c=>c.type===k).map(c=>btn('cats:'+c.id,title(c.icon,c.name)+'<span>'+(c.value?money(c.value):'')+' <i class="dot" style="--c:'+palette[c.color]+'"></i></span>','row item')).join(''))).join('');
app.innerHTML=h;
if(p===4&&owner&&viewReady){
  const id=owner;
  AtlantBackup.transferredCopies(db,'state',id,app.querySelector('.atl-account .atl-row'),()=>viewReady&&owner===id);
}
if($('#q'))$('#q').oninput=e=>$('#results').innerHTML=transactions(e.target.value)
}

function save(next){
 persist(next).catch(warn)
}
function form(name,h,submit,del){
modal.innerHTML='<div class="row"><h2>'+name+'</h2>'+'<button type="button" aria-label="Закрыть" data-a="close"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M6 6L18 18M6 18L18 6"/></svg></button>'+'</div><form autocomplete="off">'+h+'<button class="primary">Сохранить</button></form>'+(del?btn('del','Удалить','danger'):'');
modal.showModal();modal.oncancel=e=>{if(locked)e.preventDefault()};$('form').onsubmit=e=>{e.preventDefault();try{submit(Object.fromEntries(new FormData(e.target)))}catch(err){alert(err.message)}};
if(del)$('.danger').onclick=()=>{if(confirm('Удалить запись?'))del()}
}
const input=(k,t,v='',type='text',extra='required')=>'<label>'+t+'<input name="'+k+'" value="'+esc(v)+'" type="'+type+'" '+extra+'></label>';
const num=(k,t,v,min=.01)=>input(k,t,v?v/100:'','number','inputmode="decimal" step=".01" min="'+min+'" '+(min>0?'required':''));
const options=(k,t,a,v)=>'<label>'+t+'<select name="'+k+'">'+a.map(([id,n])=>'<option value="'+esc(id)+'" '+(id===v?'selected':'')+'>'+esc(n)+'</option>').join('')+'</select></label>';
const cents=v=>{let n=Math.round(Number(v||0)*100);if(!Number.isSafeInteger(n))throw Error('Проверь сумму');return n};
function edit(k,id,init={}){
const x=lookup(k,id)||init,types=[['out','Расход'],['in','Доход']],a=D.accounts.map(y=>[y.id,y.name]),acc=options('acc','Счёт',[['','Без счёта'],...a],x.acc),cats=t=>options('cat','Категория',D.cats.filter(y=>y.type===t).map(y=>[y.id,y.name]),x.cat);
const used=!!id&&[...D.tx,...D.fixed].some(y=>k==='accounts'?(y.acc===id||y.to===id):k==='cats'&&y.cat===id);
let h=input('name','Название',x.name,'text',k==='tx'?'':'required');
if(k==='accounts')h+=num('value','Начальный баланс, ₽',x.value,-999999999);
if(k==='goals')h+=num('value','Цель, ₽',x.value)+num('saved','Накоплено, ₽',x.saved,0)+input('date','Срок',x.date,'date','');
if(k==='fixed')h+=num('value','Сумма, ₽',x.value)+input('day','Число месяца',x.day||1,'number','required min=1 max=31')+cats('out')+acc;
if(k==='cats'){
h+=options('type','Тип',types,x.type)+num('value','Лимит расходов или цель доходов, ₽',x.value,0);
for(let f of ['icon','color']) h+=(f==='icon'?'Иконка':'Цвет в статистике')+'<div class="grid">'+(f==='icon'?paths:palette).map((s,i)=>'<label><input type="radio" name="'+f+'" value="'+i+'" '+((x[f]??0)===i?'checked':'')+'>'+(f==='icon'?icon(i):'<i class="dot" style="--c:'+s+'"></i>')+'</label>').join('')+'</div>'
}
if(k==='tx')h=options('type','Операция',[...types,['move','Перевод']],x.type)+num('value','Сумма, ₽',x.value)+h+'<div id="cf"></div>'+acc+'<div id="dest"></div>'+input('date','Дата',x.date||(today().startsWith(month)?today():month+'-01'),'date');
h='<div class="atl-tip">'+esc(chooseTip('form.'+k))+'</div>'+h
form(({tx:'Операция',accounts:'Счёт',cats:'Категория',fixed:'Постоянная трата',goals:'Цель'})[k],h,v=>{
v.name=v.name.trim();if(k!=='tx'&&!v.name)throw Error('Введи название');
if(k==='cats'&&used&&x.type!==v.type)throw Error('Категория используется');
if(k==='tx'&&v.type==='move'&&(!v.acc||!v.to||v.acc===v.to))throw Error('Выбери два разных счёта');
if((k==='fixed'||k==='tx'&&v.type!=='move')&&!cat(v.cat))throw Error('Сначала добавь категорию');
for(let f of ['value','saved'])if(f in v)v[f]=cents(v[f]);
for(let f of ['icon','color','day'])if(f in v)v[f]=Number(v[f]);
if(x.fixedId&&v.type==='out')v.fixedId=x.fixedId;
v.id=id||uid();save({...D,[k]:id?D[k].map(y=>y.id===id?v:y):[v,...D[k]]})
},id?()=>used?alert('Сначала измени связанные записи'):save({...D,[k]:D[k].filter(y=>y.id!==id)}):null);
if(k==='tx'){let t=$('[name=type]');t.onchange=()=>{$('#cf').innerHTML=t.value==='move'?'':cats(t.value);$('#dest').innerHTML=t.value==='move'?options('to','Куда',a,x.to):''};t.onchange()}
}

document.onclick=e=>{
let action=e.target.closest('[data-a]')?.dataset.a;if(!action)return;
let [k,id]=action.split(':');
if(k==='retry')return location.reload();
if(k==='cloud')return cloudAction(id);
if(locked)return;
if(k==='go'){p=+id;window.scrollTo(0,0);render()}
if(k==='month'){let d=new Date(month+'-01T12:00');d.setMonth(d.getMonth()+Number(id));month=+id?d.getFullYear()+'-'+pad(d.getMonth()+1):today().slice(0,7);render()}
if(k==='kind'){kind=id;render()}
if(k==='close'){modal.close();modal.replaceChildren()}
if(['accounts','cats','fixed','goals','tx'].includes(k))edit(k,id);
if(k==='transfer')edit('tx','',{type:'move'});
if(k==='pay'){let f=lookup('fixed',id),[y,m]=month.split('-');edit('tx','',{...f,type:'out',fixedId:id,date:month+'-'+pad(Math.min(f.day,new Date(+y,+m,0).getDate()))})}
if(k==='deposit')form('Пополнить цель',num('value','Сумма, ₽'),v=>save({...D,goals:D.goals.map(g=>g.id===id?{...g,saved:g.saved+cents(v.value)}:g)}));
if(k==='theme'&&!!D.light!==(id==='light'))save({...D,light:id==='light'});
if(k==='photo')$('#avatarInput').click()
if(k==='profile')form('Редактировать профиль',input('name','Имя',D.profile||'','text','required maxlength="48"')+(D.avatar?'<label class="remove-photo"><input name="remove" type="checkbox">Убрать фото</label>':''),v=>{if(!v.name.trim())throw Error('Введи имя');save({...D,profile:v.name.trim(),avatar:v.remove?'':D.avatar||''})});
if(k==='export')AtlantBackup.download(D)
if(k==='previous')previousCopy()
if(k==='import')$('#backup').click()
};
function validate(b,enforceSize=true){
  const fail=()=>{throw Error('invalid')};
  if(!b||typeof b!=='object'||Array.isArray(b)||b.version!==1||typeof b.profile!=='string'||typeof b.light!=='boolean')fail();
  if(b.avatar!=null&&b.avatar!==''&&!isPhoto(b.avatar))fail();
  const collections=['tx','accounts','cats','fixed','goals'];
  const indexes={};
  for(const k of collections){
    if(!Array.isArray(b[k]))fail();
    const index=indexes[k]=new Map();
    for(const row of b[k]){
      if(!row||typeof row.id!=='string'||!/^[a-zA-Z0-9_-]+$/.test(row.id)||index.has(row.id)||typeof row.name!=='string'||!Number.isSafeInteger(row.value)||(k!=='accounts'&&row.value<0))fail();
      index.set(row.id,row);
    }
  }
  for(const c of b.cats)if(!['in','out'].includes(c.type)||!Number.isInteger(c.icon)||!paths[c.icon]||!Number.isInteger(c.color)||!palette[c.color])fail();
  for(const g of b.goals)if(g.value<=0||!Number.isSafeInteger(g.saved)||g.saved<0||(g.date!==''&&!AtlantBackup.date(g.date)))fail();
  for(const k of ['tx','fixed'])for(const x of b[k]){
    if(x.value<=0||typeof x.acc!=='string'||x.acc&&!indexes.accounts.has(x.acc))fail();
    if(k==='fixed'){
      if(!Number.isInteger(x.day)||x.day<1||x.day>31||indexes.cats.get(x.cat)?.type!=='out')fail();
    }else{
      if(!AtlantBackup.date(x.date)||!['in','out','move'].includes(x.type))fail();
      if(x.type==='move'?(!x.acc||x.acc===x.to||!indexes.accounts.has(x.to)):indexes.cats.get(x.cat)?.type!==x.type)fail();
    }
  }
  const clean={version:1,profile:b.profile,light:b.light};
  if(b.avatar!=null)clean.avatar=b.avatar;
  for(const k of collections)clean[k]=b[k];
  if(enforceSize)checkSize(clean);
  return clean;
}
function isPhoto(v){return typeof v==='string'&&/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/.test(v)}
function checkSize(v){if(new Blob([JSON.stringify(v)]).size>8*1024*1024)throw Error('size')}
function warn(e){
  alert(e?.message==='stale'?'Данные обновлены в другой вкладке. Сохранение отменено. Обнови страницу перед повтором.':e?.message==='size'?'Превышено ограничение Finance в 8 МиБ. Изменения не сохранены.':'Не удалось сохранить данные. Предыдущая версия осталась на устройстве.');
}
$('#backup').onchange=async e=>{
  const f=e.target.files[0],ticket=counter,who=owner;
  e.target.value='';if(!f||locked)return;
  try{
    const raw=await AtlantBackup.unpack(f);if(!raw)return;
    const b=validate(raw);
    if(locked||counter!==ticket||owner!==who)throw Error('stale');
    if(!confirm(`Заменить текущие данные Finance? Операций сейчас — ${D.tx.length}, в копии — ${b.tx.length}. Счетов в копии — ${b.accounts.length}. Предыдущая версия останется на устройстве.`))return;
    await persist(b,true);
  }catch(err){
    if(err.message==='size'||err.message==='stale')warn(err);
    else alert('Проверь пароль, содержимое копии Finance и свободное место. Импорт отменён.');
  }
};

let req=indexedDB.open('ATLANT_FINANCE_DEV',1);req.onupgradeneeded=()=>req.result.createObjectStore('state');req.onerror=()=>app.textContent='Не удалось открыть хранилище';
req.onsuccess=()=>{db=req.result;restore()};


$('#avatarInput').onchange=async e=>{
 const file=e.target.files[0], accountId=owner,requestCounter=counter
 e.target.value=''
 if(!file)return
 const url=URL.createObjectURL(file)
 try{
   const img=new Image()
   img.src=url
   await img.decode()
   const side=Math.min(img.naturalWidth,img.naturalHeight)
   const canvas=document.createElement('canvas')
   canvas.width=canvas.height=256
   canvas.getContext('2d').drawImage(img,(img.naturalWidth-side)/2,(img.naturalHeight-side)/2,side,side,0,0,256,256)
   if(counter===requestCounter&&owner===accountId&&!locked)save({...D,avatar:canvas.toDataURL('image/jpeg',.84)})
 }catch{alert('Не удалось открыть фото. Выбери другое изображение.')}
 finally{URL.revokeObjectURL(url)}
}



const PROJECT="https://oxincivuxcponxqissca.supabase.co",PUBLIC_KEY="sb_publishable_PjA_QsX7_b1NrXcQlOgjmw_brR5m_ZL",SDK='./supabase.js',AUTH_KEY='atlant-finance-auth-v1';
const blank=D
let client,loading,owner='',email='',rev=0,dirty=false,status='',running,locked=false
function syncText(){
 return status.startsWith('Синхронизировано')&&lastSync?'Синхронизировано · '+lastSync+' · версия '+rev:status||'Данные на этом устройстве'
}
let lastSync=''
function cloudPanel(){
 return '<section class="atl-account"><div class="atl-kicker"><span class="atl-dot" data-state="'+syncState()+'"></span>Аккаунт ATLANT</div><div class="atl-email">'+esc(owner?email:'ATLANT Core')+'</div><div id="sync" data-status role="status">'+esc(syncText())+'</div><div class="atl-row">'+
 (owner?btn('cloud:sync','Синхронизировать','primary')+btn('cloud:logout','Выйти','secondary'):btn('cloud:login','Войти по почте','primary')+btn('cloud:signup','Создать аккаунт','secondary'))+'</div>'+(!owner?btn('cloud:reset','Восстановить пароль','secondary'):'')+'</section>'
}
function syncState(){return !owner?'guest':status.startsWith('Синхронизировано')&&!dirty&&!profileDirty?'ok':'waiting'}
function report(s){
 status=s
 if(s.startsWith('Синхронизировано'))lastSync=new Date().toLocaleString('ru-RU',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})
 if($('#sync'))$('#sync').textContent=syncText()
 if($('.atl-dot'))$('.atl-dot').dataset.state=syncState()
}
async function connect(){
  if(client)return client
  if(!window.supabase){
    if(!loading)loading=new Promise((resolve,reject)=>{
      const tag=document.createElement('script')
      tag.src=SDK;tag.crossOrigin='anonymous';tag.referrerPolicy='no-referrer'
      const timer=setTimeout(()=>reject(Error()),10000)
      tag.onload=()=>{clearTimeout(timer);resolve()};tag.onerror=()=>{clearTimeout(timer);reject()};document.head.append(tag)
    }).finally(()=>loading=null)
    await loading
  }
  if(client)return client;
  client=window.supabase.createClient(PROJECT,PUBLIC_KEY,{auth:{
    storageKey:AUTH_KEY,persistSession:true,autoRefreshToken:true,detectSessionInUrl:true
  }});
  client.auth.onAuthStateChange((event,session)=>{
    if(event==='PASSWORD_RECOVERY')recovery=true;
    if(changingSession)return;
    if((event==='SIGNED_OUT'&&owner)||(event==='SIGNED_IN'&&session?.user?.id!==owner))restart();
  });
  return client;
}
function read(key){
  return new Promise((resolve,reject)=>{
    const r=db.transaction('state').objectStore('state').get(key)
    r.onsuccess=()=>resolve(r.result);r.onerror=reject
  })
}
let counter=0,profileDirty=false,baseline=null,hasBackup=false,viewReady=false,changingSession=false;
let queue=Promise.resolve(),pendingSync=false;
const root=location.origin+location.pathname;
const keyFor=id=>id?'core:'+id:'data';
const channel=typeof BroadcastChannel==='function'?new BroadcastChannel('atlant.finance.rc'):null;
const equal=(x,y)=>JSON.stringify(normalize(x))===JSON.stringify(normalize(y));
function serialize(fn){
  const task=queue.then(fn);
  queue=task.catch(()=>{});
  return task;
}
function getState(id){
  const key=keyFor(id);
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('state'),store=tx.objectStore('state');
    const value=store.get(key),stamp=store.get('rc:'+key),previous=store.getKey('preimport:'+key);
    tx.oncomplete=()=>resolve({value:value.result,counter:stamp.result||0,previous:!!previous.result});
    tx.onabort=()=>reject(tx.error);
  });
}
function commit(id,expected,record,options={}){
  const key=keyFor(id),guest=options.guest;
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('state','readwrite'),store=tx.objectStore('state');
    const previous=store.get(key),current=store.get('rc:'+key);
    const oldGuest=guest&&store.get('data'),guestCounter=guest&&store.get('rc:data');
    tx.oncomplete=()=>resolve(expected+1);
    tx.onabort=()=>reject(tx.error||Error('stale'));
    (guestCounter||current).onsuccess=()=>{
      try{
        if((current.result||0)!==expected||guest&&((guestCounter.result||0)!==guest.counter||!equal(oldGuest.result,guest.value))){tx.abort();return}
        if(options.backup)store.put((id?previous.result?.data:previous.result)||options.before,'preimport:'+key);
        store.put(record,key);store.put(expected+1,'rc:'+key);
        if(guest){
          AtlantBackup.moveGuestBackup(store,'data',id);
          store.put(oldGuest.result,'transferred:'+key);
          store.put(blank,'data');
          store.put(guest.counter+1,'rc:data');
        }
      }catch{tx.abort()}
    };
  });
}
const state=()=>({data:D,rev,dirty,profileDirty,baseline});
async function apply(next,options={}){
  const id=owner;
  const updated=await commit(id,counter,id?next:next.data,{...options,before:D});
  if(id!==owner)throw Error('stale');
  counter=updated;D=next.data;rev=next.rev;dirty=next.dirty;
  profileDirty=next.profileDirty;baseline=next.baseline;
  if(options.backup)hasBackup=true;
  if(options.guest)channel?.postMessage({moved:true});
}
async function persist(next,backup=false){
  if(locked||!viewReady)throw Error('stale');
  const seen=D,id=owner;
  locked=true;
  try{
    await serialize(async()=>{
      if(id!==owner||D!==seen)throw Error('stale');
      const clean=validate(next);
      await apply({...state(),data:clean,dirty:!!id,profileDirty:!!id&&(profileDirty||clean.profile!==D.profile||clean.avatar!==D.avatar)},{backup});
      modal.close();modal.replaceChildren();render();
    });
  }finally{locked=false}
  if(owner)sync();
}
async function previousCopy(){
  const id=owner;
  try{const before=await read('preimport:'+keyFor(id));if(before&&id===owner&&viewReady)await AtlantBackup.download(before,'previous')}
  catch{alert('Не удалось прочитать предыдущую версию.')}
}
function clearScreen(){
  viewReady=false;locked=true;app.inert=true;
  modal.close();modal.replaceChildren();app.textContent='Загрузка…';$('nav').replaceChildren();D=blank;
}
function restart(){
  clearScreen();location.replace(root);
}
if(channel)channel.onmessage=e=>{if(e.data?.moved&&!owner&&!changingSession)restart()};
window.addEventListener('pageshow',e=>{if(e.persisted)restart()});
window.addEventListener('storage',e=>{
  if(e.key!==AUTH_KEY&&e.key!==null)return;
  let id='';
  try{id=JSON.parse(localStorage.getItem(AUTH_KEY)||'null')?.user?.id||''}catch{}
  if(!changingSession&&id!==owner)restart();
});
async function verified(api){
  const auth=await api.auth.getUser();
  if(auth.error||!auth.data.user)throw Error('session');
  return auth.data.user;
}
async function showGuest(){
  const local=await getState('');
  const clean=local.value?validate(local.value,false):blank;
  owner='';email='';rev=counter=0;dirty=profileDirty=false;
  baseline=null;D=clean;counter=local.counter;hasBackup=local.previous;status=lastSync='';
  viewReady=true;render();
}

const profileOf=x=>({display_name:(x.profile||'').trim()||'Atlant',avatar:x.avatar||''});
const fields='display_name,avatar,revision';
function withProfile(value,profile){
  if(!profile)return value;
  if(typeof profile.display_name!=='string'||profile.avatar&&!isPhoto(profile.avatar))throw Error('profile');
  if(value.profile===profile.display_name&&(value.avatar||'')===(profile.avatar||''))return value;
  return {...value,profile:profile.display_name,avatar:profile.avatar||''};
}
async function pushProfile(api,id,snapshot,remote){
  const changes=profileOf(snapshot.data);
  if(remote&&remote.display_name===changes.display_name&&remote.avatar===changes.avatar)return remote;
  if((remote?.revision??0)!==(snapshot.baseline??0))throw Error('profile');
  const table=api.from('profiles');
  const op=remote?table.update(changes).eq('user_id',id).eq('revision',remote.revision):table.insert({user_id:id,...changes});
  const result=await op.select(fields).single();
  if(result.error)throw result.error;
  return result.data;
}
function hasRecords(x){return !!(x.profile||x.avatar||['tx','accounts','cats','fixed','goals'].some(k=>x[k].length))}
async function activate(user,allowTransfer){
  const id=user.id;
  const local=await getState(id),cache=local.value;
  const value=cache?validate(cache.data,false):blank;
  owner=id;email=user.email||'';D=value;counter=local.counter;hasBackup=local.previous;
  dirty=!!cache?.dirty;rev=cache?.rev||0;profileDirty=!!cache?.profileDirty;baseline=cache?.baseline??null;
  modal.close();modal.replaceChildren();status=lastSync='';viewReady=true;render();
  await sync(false,allowTransfer);
}
function sync(manual=false,offer=false){
  if(!owner||!viewReady)return;
  if(running){pendingSync=true;return running}
  running=exchange(manual,offer).catch(err=>{
    if(!owner||!viewReady)return;
    if(err.message==='stale'){report('Открыта более новая версия в другой вкладке. Обнови страницу.');return}
    if(err.message==='profile'){report('Общий профиль изменился. Сравни версии при ручной синхронизации.');return}
    if(err.message==='size'){report('Размер данных больше 8 МиБ. Сохрани копию.');return}
    report(dirty||profileDirty?'Изменения на устройстве · повтори синхронизацию':'Не удалось обновить данные из облака');
  }).finally(()=>{
    running=null;
    if(pendingSync){pendingSync=false;setTimeout(()=>{if(!locked&&!modal.open)sync()},300)}
  });
  return running;
}
async function exchange(manual,offer){
  const id=owner,api=await connect();
  report('Синхронизация…');
  const session=await api.auth.getSession();
  if(session.error||session.data.session?.user.id!==id){restart();return}
  const table=()=>api.from('finance_state');
  const [remote,profile]=await Promise.all([
    table().select('revision,payload').eq('user_id',id).maybeSingle(),
    api.from('profiles').select(fields).eq('user_id',id).maybeSingle()
  ]);
  if(remote.error)throw remote.error;
  if(profile.error)throw profile.error;
  const row=remote.data;
  let shared=profile.data;
  const guest=offer?await getState(''):null;
  const current=await serialize(async()=>{
    if(id!==owner||!viewReady)return;
    if(modal.open){report('Обновление отложено до закрытия формы');return}
    const original=state(),next={...original},options={};
    const stamp=await read('rc:'+keyFor(id));
    if((stamp||0)!==counter)throw Error('stale');
    if(!row&&next.rev){report('Облачная запись недоступна');return}
    if(row&&row.revision!==next.rev){
      const cloud=validate(row.payload,false);
      if(next.dirty&&!equal(cloud,next.data)){
        if(!manual||!confirm('В облаке другая версия. Загрузить её? Предыдущая останется на устройстве.')){
          report('Версии различаются · синхронизируй вручную');return;
        }
        options.backup=true;next.profileDirty=false;
      }
      next.data=cloud;next.dirty=false;next.rev=row.revision;
    }
    if(guest?.value&&hasRecords(guest.value)){
      const source=validate(guest.value);
      const first=!row&&!next.rev&&!next.dirty&&!hasRecords(next.data);
      const duplicate=!first&&equal(source,next.data);
      if((first||duplicate)&&confirm(first?`Перенести местные данные в аккаунт ${email}? После переноса гостевой раздел будет пуст.`:'Гостевые записи совпадают с аккаунтом. Оставить их только в аккаунте?')){
        options.guest=guest;
        if(first){next.data=source;next.dirty=true;next.profileDirty=!shared&&!!(source.profile||source.avatar)}
      }
    }
    const pr=shared?.revision??0;
    if(next.profileDirty&&(next.baseline??0)!==pr){
      if(shared&&equal(profileOf(next.data),{display_name:shared.display_name,avatar:shared.avatar})){
        next.profileDirty=false;
      }else if(!manual){throw Error('profile')}
      else if(!confirm('Общий профиль изменился. Сохранить имя и фото из Finance в обоих приложениях? При отмене загрузится общий профиль.')){
        next.profileDirty=false;options.backup=true;
      }
    }
    next.baseline=pr;
    if(!next.profileDirty)next.data=withProfile(next.data,shared);
    if(!row&&!next.rev&&!next.dirty&&hasRecords(next.data)&&!shared)next.dirty=true;
    if(!shared&&!next.profileDirty&&(next.data.profile||next.data.avatar))next.profileDirty=true;
    if(next.data!==D||next.rev!==rev||next.baseline!==baseline||next.dirty!==dirty||next.profileDirty!==profileDirty||options.guest){
      await apply(next,options);render();
    }
    return state();
  });
  if(!current||id!==owner||!viewReady)return;
  if(current.profileDirty){
    shared=await pushProfile(api,id,current,shared);
    await serialize(async()=>{
      if(id!==owner||!viewReady)return;
      await apply({...state(),baseline:shared.revision,profileDirty:!equal(profileOf(D),profileOf(current.data))});
    });
  }
  if(current.dirty&&id===owner&&viewReady){
    checkSize(current.data);
    const op=current.rev?table().update({payload:current.data}).eq('user_id',id).eq('revision',current.rev):table().insert({payload:current.data});
    const saved=await op.select('revision').single();
    if(saved.error)throw saved.error;
    await serialize(async()=>{
      if(id!==owner||!viewReady)return;
      await apply({...state(),rev:saved.data.revision,dirty:D!==current.data});
    });
  }
  if(id===owner&&viewReady){
    pendingSync=dirty||profileDirty;
    report(pendingSync?'Сохраняем изменения…':'Синхронизировано · версия '+rev);
  }
}

function normalize(obj){
  if(Array.isArray(obj))return obj.map(normalize)
  if(!obj||typeof obj!=='object')return obj
  return Object.fromEntries(Object.keys(obj).sort().map(k=>[k,normalize(obj[k])]))
}

const linkHash=new URLSearchParams(location.hash.slice(1));
let recovery=linkHash.get('type')==='recovery'&&linkHash.has('access_token');
function stopSession(){
  clearScreen();owner=email='';dirty=profileDirty=false;rev=0;
  app.innerHTML='<section><p>Не удалось подтвердить вход или открыть локальные данные. Записи остались на устройстве.</p><div class="atl-row"><button class="primary" data-a="retry">Повторить</button><button class="secondary" data-a="cloud:login">Войти</button></div></section>';
  app.inert=false;locked=false;
}
async function restore(){
  locked=true;app.inert=true;changingSession=true;
  try{
    const link=linkHash.has('access_token')||linkHash.has('error')||new URLSearchParams(location.search).has('code');
    if(!localStorage.getItem(AUTH_KEY)&&!link){await showGuest();return}
    const api=await connect();
    const session=await api.auth.getSession();
    if(link)history.replaceState(null,'',root);
    if(session.error||linkHash.has('error'))throw Error('session');
    if(!session.data.session){
      if(link||localStorage.getItem(AUTH_KEY))throw Error('session');
      await showGuest();return;
    }
    const user=await verified(api);
    if(recovery){resetForm(true);return}
    await activate(user,true);
  }catch{history.replaceState(null,'',root);stopSession()}
  finally{changingSession=false;locked=false;app.inert=false}
}
function resetForm(change=false){
  if(modal.open)modal.close();
  const label=change?'Новый пароль':'Восстановить пароль';
  const control=change?input('password','Новый пароль','','password','required minlength="8" autocomplete="new-password"'):input('email','Почта','','email','required autocomplete="email"');
  form(label,control+'<small id="authError" role="alert"></small>',async values=>{
    if(locked)return;
    locked=changingSession=true;
    try{
      const api=await connect();
      const result=change?await api.auth.updateUser({password:values.password}):await api.auth.resetPasswordForEmail(values.email.trim(),{redirectTo:root});
      if(result.error)throw result.error;
      modal.close();modal.replaceChildren();
      if(change){recovery=false;location.replace(root)}
      else alert('Если аккаунт существует, ссылка для восстановления придёт на почту.');
    }catch{if($('#authError'))$('#authError').textContent='Не удалось выполнить запрос. Проверь подключение и повтори.'}
    finally{locked=changingSession=false}
  });
  modal.querySelector('.primary').textContent=change?'Сохранить пароль':'Отправить ссылку';
  if(change){
    modal.querySelector('[data-a="close"]').dataset.a='cloud:cancelReset';
    modal.oncancel=e=>{e.preventDefault();cloudAction('cancelReset')};
  }
}
async function cloudAction(action){
  if(locked)return;
  if(action==='sync')return sync(true);
  if(action==='reset')return resetForm(false);
  if(action==='logout'||action==='cancelReset'){
    locked=changingSession=true;
    try{
      if(running)await running;
      await queue;
      if((dirty||profileDirty)&&!confirm('Изменения ещё не отправлены в облако. Они останутся в этом аккаунте на устройстве. Выйти?'))return;
      const api=await connect();
      const result=await api.auth.signOut({scope:'local'});
      if(result.error)throw result.error;
      restart();
    }catch{alert('Не удалось выйти. Проверь подключение.')}
    finally{locked=changingSession=false}
    return;
  }
  const register=action==='signup';
  const title=register?'Создать аккаунт':'Войти в ATLANT Core';
  if(modal.open)modal.close();
  form(title,input('email','Почта','','email','required autocomplete="email"')+
    input('password','Пароль','','password',register?'required minlength="8" autocomplete="new-password"':'required autocomplete="current-password"')+
    (register?'':btn('cloud:reset','Забыли пароль?','secondary'))+'<small id="authError" role="alert"></small>',async values=>{
    if(locked)return;
    locked=changingSession=true;
    const submit=modal.querySelector('.primary');
    submit.disabled=true;
    try{
      const api=await connect();
      const {data,error}=await api.auth[register?'signUp':'signInWithPassword'](register?{...values,options:{emailRedirectTo:root}}:values);
      if(error){$('#authError').textContent=error.message;return}
      if(!data.session){modal.close();modal.replaceChildren();report('Подтвердите почту и войдите в Finance');return}
      app.inert=true;await activate(await verified(api),true);
    }catch{stopSession()}
    finally{submit.disabled=false;locked=changingSession=false;app.inert=false}
  });
  modal.querySelector('.primary').textContent=title;
}
window.addEventListener('online',()=>{if(!locked&&!modal.open)sync()});
window.addEventListener('focus',()=>{if(!locked&&!modal.open)sync()});
