(() => {
"use strict";
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const uid=()=>Math.random().toString(36).slice(2,10);
const iso=d=>{const x=new Date(d);return `${x.getFullYear()}-${String(x.getMonth()+1).padStart(2,"0")}-${String(x.getDate()).padStart(2,"0")}`};
const today=()=>iso(new Date());
const fmt=d=>d?new Date(d+"T12:00:00").toLocaleDateString("ru-RU",{day:"numeric",month:"short",year:"numeric"}):"—";
const num=v=>Math.max(0,Number(v)||0);
const days=["ПН","ВТ","СР","ЧТ","ПТ","СБ","ВС"];
const blank=()=>({version:2,profile:{name:"Atlant",initialWeight:"",avatar:"",theme:"dark",language:"ru"},programs:[],workouts:[],records:[],tournaments:[],weights:[],foods:[],waters:[],goals:{kcal:"",protein:"",fat:"",carbs:"",water:"",weight:""},completedGoals:[],settings:{quickWater:250}});
let data=blank();
let tab="dashboard",calDate=new Date(),selectedDate=today(),period="MONTH",weightRange=30,customStart=today(),customEnd=today(),toastTimer;
const PROJECT="https://oxincivuxcponxqissca.supabase.co",PUBLIC_KEY="sb_publishable_PjA_QsX7_b1NrXcQlOgjmw_brR5m_ZL",SDK='./supabase.js',AUTH_KEY='sb-oxincivuxcponxqissca-auth-token';

function sanitize(raw,blank) {
  if (!raw || typeof raw!=='object' || Array.isArray(raw) || !['workouts','profile','programs','records','weights','foods','waters','tournaments'].some(k=>Object.hasOwn(raw,k))) throw Error('bad-data');
  const defaults=blank(), out={...defaults};
  // Keep the app's fields only. Never copy session data from an import.
  for (const key of Object.keys(defaults)) {
    const val=raw[key];
    if (val==null) continue;
    if (Array.isArray(defaults[key])) {
      if (!Array.isArray(val)) throw Error('bad-data');
      out[key]=val;
    } else if (typeof defaults[key]==='object') {
      if (typeof val!=='object' || Array.isArray(val)) throw Error('bad-data');
      out[key]={...defaults[key],...val};
    } else out[key]=val;
  }
  if(typeof out.profile.name!=='string') throw Error('bad-data');
  out.profile.name=out.profile.name.trim().slice(0,100)||'Atlant';
  if(out.profile.avatar && !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/.test(out.profile.avatar)) throw Error('bad-data');
  const check=(v,depth=0)=>{
    if (depth>18) throw Error('bad-data');
    if (typeof v==='string' && /[<>"`]/.test(v)) throw Error('bad-data');
    if (v && typeof v==='object') for(const [k,t] of Object.entries(v)) {
      if (['__proto__','prototype','constructor'].includes(k)) throw Error('bad-data');
      if(['name','muscle','note','notes','city','discipline','title','comment','description'].includes(k) && typeof t==='string') continue;
      check(t,depth+1);
    }
  };
  check(out);
  if (!out.settings.goalsConfigured) {
    for(const [k,v] of Object.entries({kcal:2500,protein:140,fat:70,carbs:300,water:2500})) {
      if(Number(out.goals[k])===v) out.goals[k]='';
    }
  }
  for(const field of ['workouts','programs','records','tournaments','weights','foods','waters','completedGoals']){
    for(const item of out[field]){
      if(!item||typeof item!=='object'||Array.isArray(item)) throw Error('bad-data');
      if(!item.id) item.id=crypto.randomUUID();
      if(typeof item.id!=='string' || /[<>"'\s]/.test(item.id))throw Error('bad-data');
      if(field==='records' && typeof item.unit!=='string') item.unit='кг';
      if(field==='programs' && !Array.isArray(item.days)) throw Error('bad-data');
      if((field==='programs'||field==='workouts')&&!Array.isArray(item.exercises)) throw Error('bad-data');
    }
  }
  return out;
}
function checkWorkout(raw){
  const requireValue=v=>{if(!v)throw Error('bad-data')};
  const obj=v=>v&&typeof v==='object'&&!Array.isArray(v);
  const number=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0;
  const optionalNumber=v=>v===''||number(v)||typeof v==='string'&&v.trim()!==''&&number(+v);
  const shape=blank();
  requireValue(obj(raw)&&[1,2].includes(raw.version)&&Object.keys(shape).every(k=>Object.hasOwn(raw,k)));
  for(const key of ['profile','goals','settings'])requireValue(obj(raw[key]));
  requireValue(typeof raw.profile.name==='string'&&typeof raw.profile.avatar==='string'&&optionalNumber(raw.profile.initialWeight));
  requireValue(Object.keys(shape.goals).every(k=>optionalNumber(raw.goals[k])));
  requireValue(number(raw.settings.quickWater));
  for(const field of Object.keys(shape).filter(k=>Array.isArray(shape[k]))){
    const ids=new Set();
    requireValue(Array.isArray(raw[field]));
    for(const entry of raw[field]){
      requireValue(obj(entry)&&typeof entry.id==='string'&&/^[\w.-]+$/.test(entry.id)&&!ids.has(entry.id));
      ids.add(entry.id);
      if(field!=='programs')requireValue(AtlantBackup.date(entry.date));
      if(['records','programs','workouts','tournaments','foods'].includes(field))requireValue(typeof entry.name==='string');
      if(['weights','records'].includes(field))requireValue(number(entry.value));
      if(field==='records')requireValue(typeof entry.unit==='string');
      if(field==='tournaments')requireValue(Number.isInteger(entry.place)&&entry.place>=0&&entry.place<=3);
      if(field==='completedGoals')requireValue(typeof entry.type==='string'&&entry.type);
      if(field==='foods')requireValue(['kcal','fat','carbs','protein'].every(k=>number(entry[k])));
      if(field==='waters')requireValue(number(entry.ml)&&entry.ml>0);
      if(field==='programs')requireValue(Array.isArray(entry.days)&&entry.days.every(n=>Number.isInteger(n)&&n>=0&&n<=6));
      if(field==='workouts')requireValue(typeof entry.completed==='boolean');
      if(field==='workouts'||field==='programs'){
        requireValue(Array.isArray(entry.exercises));
        for(const ex of entry.exercises){
          requireValue(obj(ex)&&typeof ex.name==='string');
          for(const k of ['sets','reps','weight'])if(k in ex)requireValue(optionalNumber(ex[k]));
          if('sets' in ex)requireValue(Number.isInteger(+ex.sets)&&+ex.sets<=10000);
          if('setsData' in ex)requireValue(Array.isArray(ex.setsData)&&ex.setsData.every(s=>obj(s)&&optionalNumber(s.weight)&&optionalNumber(s.reps)&&typeof s.done==='boolean'));
        }
      }
    }
  }
  const clean=sanitize({...raw,version:2,settings:{...raw.settings,goalsConfigured:true}},blank);
  return clean;
}

async function importWorkout(file){
  const initial=generation,forOwner=owner;
  let next;
  try{
    const raw=await AtlantBackup.unpack(file);if(!raw)return;
    next=checkWorkout(raw);
  }catch{toast('Проверь пароль и полноту копии Workout. Данные не изменены.');return}
  if(busy||loading||conflict||forOwner!==owner||initial!==generation){toast('Дождись сохранения и повтори импорт.');return}
  const count=x=>Object.values(x).reduce((n,v)=>n+(Array.isArray(v)?v.length:0),0);
  const message=`Заменить текущие данные Workout? Записей сейчас — ${count(data)}, в копии — ${count(next)}. Тренировок в копии — ${next.workouts.length}. Предыдущая версия останется на устройстве.`;
  if(!confirm(message))return;
  const shell=document.getElementById('appShell');
  loading=true;shell.inert=true;clearTimeout(syncTimer);
  try{
    if(!(await cache.ready())||busy||initial!==generation||forOwner!==owner)throw Error();
    const update={...record,state:next,dirty:!!signed};
    if(!await cache.replace(owner,update))throw Error();
    record=update;data=record.state;generation++;
    render();toast('Импорт завершён. Предыдущая версия доступна в профиле.');
  }catch{toast('Не удалось сохранить обе версии. Импорт отменён.')}
  finally{loading=false;shell.inert=false;if(signed&&record?.dirty)syncTimer=setTimeout(()=>sync(),700)}
}

function chartData(start,end){
  const begin=Date.parse(start+'T00:00:00Z'),last=Date.parse(end+'T00:00:00Z');
  const days=Math.round((last-begin)/86400000)+1;
  if(!Number.isFinite(days)||days<=0)return null;
  const size=Math.ceil(days/366),n=Math.ceil(days/size);
  const buckets=Array.from({length:n},()=>({workouts:0,tournaments:0,gold:0,silver:0,bronze:0,records:0,goals:0}));
  function put(row,key){
    if(row.date<start||row.date>end)return;
    const i=Math.floor((Date.parse(row.date+'T00:00:00Z')-begin)/86400000/size);
    if(buckets[i])buckets[i][key]++;
  }
  for(const x of data.workouts)if(x.completed)put(x,'workouts');
  for(const x of data.records)put(x,'records');
  for(const x of data.completedGoals)put(x,'goals');
  for(const x of data.tournaments){put(x,'tournaments');if([1,2,3].includes(x.place))put(x,['','gold','silver','bronze'][x.place])}
  return {buckets,size};
}
function makeUpload(uid,local) {
  const {name,avatar,...rest}=local.state.profile;
  return {p_owner:uid, p_revision:local.rev, p_profile_revision:local.pr,
    p_payload:{...local.state,profile:rest}, p_name:(name||'').trim()||'Atlant', p_avatar:avatar||''};
}
function pullState(remote,blank,user) {
  const d=remote.payload||blank();
  const profile={...d.profile,name:remote.display_name||user.user_metadata?.display_name||'Atlant',avatar:remote.avatar||''};
  return {state:sanitize({...d,profile},blank),rev:remote.revision,pr:remote.profile_revision,stamp:remote.updated_at,dirty:false};
}
function compare(local,remote) {
  if (!local) return 'pull';
  if (local.rev===remote.revision && local.pr===remote.profile_revision) return local.dirty ? 'push' : 'same';
  return local.dirty || local.rev>remote.revision || local.pr>remote.profile_revision ? 'conflict' : 'pull';
}
function hasData(value,blank){
  if(!value) return false;
  const empty=blank();
  return Object.values(value).some(v=>Array.isArray(v)&&v.length) ||
    value.profile.name!==empty.profile.name || !!(value.profile.avatar||value.profile.initialWeight) ||
    Object.values(value.goals).some(Boolean) || !!value.settings.goalsConfigured;
}

function openStore() {
  return new Promise((resolve,reject)=>{
    const req=indexedDB.open('atlant.core.workout',1);
    req.onupgradeneeded=()=>req.result.createObjectStore('accounts');
    req.onerror=()=>reject(req.error);
    req.onblocked=()=>reject(Error('blocked'));
    req.onsuccess=()=>resolve(req.result);
  });
}
function localRead(db,key) {
  return new Promise((resolve,reject)=>{
    const r=db.transaction('accounts').objectStore('accounts').get(key);
    r.onsuccess=()=>resolve(r.result);
    r.onerror=()=>reject(r.error);
  });
}
function localWrite(db,key,record,check,backup=false) {
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('accounts','readwrite');
    const store=tx.objectStore('accounts');
    tx.oncomplete=()=>resolve();
    tx.onabort=()=>reject(tx.error||Error('another-tab'));
    if(check===undefined){store.put(record,key);return}
    const read=store.get(key);
    read.onsuccess=()=>{
      if ((read.result?.counter||0)!==check) { tx.abort(); return; }
      if(backup&&read.result)store.put(read.result,'preimport:'+key);
      if(key!=='guest'&&Object.hasOwn(record,'transfer')){
        const version=record.transfer;
        const guest=store.get('guest');
        guest.onsuccess=()=>{
          if((guest.result?.counter||0)!==version){tx.abort();return}
          AtlantBackup.moveGuestBackup(store,'guest',key);
          store.put({state:blank(),rev:0,pr:0,dirty:false,counter:version+1},'guest');
          delete record.transfer;
          store.put(record,key);
        };
        return;
      }
      store.put(record,key);
    };
  });
}
function localRemove(db,key) {
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('accounts','readwrite');
    tx.oncomplete=()=>resolve();
    tx.onabort=()=>reject(tx.error);
    tx.objectStore('accounts').delete(key);
  });
}
function makeCache(db, notify) {
  let writeChain=Promise.resolve(),counter=0,broken=false;
  return {
    async read(key){
      const record=await localRead(db,key);
      counter=record?.counter||0;
      return record;
    },
    put(key,record){
      const check=counter++;
      const copy=structuredClone({...record,counter});
      writeChain=writeChain.then(async()=>{
        if (broken) return;
        try {
          const moving=Object.hasOwn(copy,'transfer')&&key!=='guest';
          await localWrite(db,key,copy,check);
          if(moving){
            delete record.transfer;
            try{localStorage.setItem('atlant.core.migrated','1');localStorage.setItem('atlant.workout.guestMoved',crypto.randomUUID())}catch{}
          }
        }
        catch(e) {broken=true;notify(e.message==='another-tab'?'Другая вкладка изменила данные. Экспортируй копию и обнови страницу.':'Не удалось сохранить на устройстве. Экспортируй данные.')}
      });
      return writeChain;
    },
    async replace(key,record){
      if(broken)return false;
      const check=counter;
      await localWrite(db,key,structuredClone({...record,counter:check+1}),check,true);
      counter++;
      return true;
    },
    async ready(){await writeChain;return !broken},
    get broken(){return broken}
  };
}

const one=selector=>document.querySelector(selector);
let sheet=null, recover=false, signed=null, client=null, owner='guest', record=null, db=null, cache=null;
let lastMessage='', level='', busy=false, conflict=null, generation=0, syncTimer, retryTimer, loading=true, initializing=false;
const baseURL=location.origin+location.pathname;
function notify(msg,mode='warning'){
  lastMessage=msg;level=mode;
  const panel=one('.atl-account');
  if(panel){
    panel.querySelector('[data-status]').textContent=msg;
    panel.querySelector('.atl-dot').style.color=mode==='ok'?'var(--green)':mode==='warning'?'var(--gold)':'var(--muted)';
    const sync=panel.querySelector('[data-sync]');
    if(sync)sync.textContent=conflict?'Сравнить версии':'Синхронизировать';
  }
  let alertBar=one('#atlNotice');
  if (!alertBar) {
    alertBar=document.createElement('button');alertBar.type='button';alertBar.id='atlNotice';alertBar.className='atl-alert';
    alertBar.onclick=()=>{tab='profile';render();if(conflict)resolveConflict();else one('.atl-account')?.scrollIntoView({block:'center'})};
    one('#view').before(alertBar);
  }
  alertBar.hidden=mode!=='warning'||tab==='profile';
  alertBar.textContent=msg;
}
function accountPanel(view){
  const card=document.createElement('section');
  card.className='card wide atl-account';
  card.innerHTML='<div class="atl-kicker"><span class="atl-dot"></span>Аккаунт ATLANT</div><div class="atl-email"></div><p data-status role="status"></p><div class="atl-row"></div>';
  card.querySelector('.atl-email').textContent=signed?signed.email:'На этом устройстве';
  const actions=card.querySelector('.atl-row');
  function add(label,fn,primary=false){
    const button=document.createElement('button');button.type='button';
    button.className=primary?'primary':'secondary';button.textContent=label;
    button.onclick=fn;actions.append(button);return button;
  }
  if(signed){
    const id=owner;
    AtlantBackup.transferredCopies(db,'accounts',id,actions,()=>owner===id&&signed?.id===id&&!loading);
    add('Синхронизировать',()=>conflict?resolveConflict():sync(true),true).setAttribute('data-sync','');
    add('Выйти',signOut);
    localRead(db,'backup:'+owner).then(copy=>{
      if(!copy?.state||!card.isConnected)return;
      add('Скачать вторую версию',()=>AtlantBackup.download(copy.state,'alternate'));
    }).catch(()=>{});
  }else{
    add('Войти',()=>authForm('login'),true);
    add('Регистрация',()=>authForm('signup'));
  }
  const currentOwner=owner;
  const previousKey='preimport:'+currentOwner;
  localRead(db,previousKey).then(copy=>{
    if(copy?.state&&card.isConnected)add('Копия до импорта',async()=>{
      const latest=await localRead(db,previousKey);
      if(!loading&&owner===currentOwner&&card.isConnected&&latest?.state)AtlantBackup.download(latest.state,'previous');
    });
  }).catch(()=>{});
  const first=view.querySelector('.card');
  if(first) first.after(card);else view.append(card);
}
function closeSheet(){ if(sheet){ sheet.close();sheet.remove();sheet=null; } }
function dialog(title,description,dismiss=true){
  closeSheet();
  const box=document.createElement('dialog');sheet=box;box.className='atl-dialog';
  box.setAttribute('aria-labelledby','atlTitle');
  box.innerHTML='<div class="atl-kicker">ATLANT<span></span></div><h2 id="atlTitle"></h2><p class="atl-desc"></p><div class="atl-body"></div><div role="alert"></div>';
  box.querySelector('h2').textContent=title;
  box.querySelector('p').textContent=description;
  if(dismiss){
    const cross=document.createElement('button');cross.type='button';cross.className='atl-close';
    cross.setAttribute('aria-label','Закрыть');cross.textContent='×';cross.onclick=closeSheet;
    box.querySelector('.atl-kicker').append(cross);
  }
  box.oncancel=e=>{e.preventDefault();if(dismiss)closeSheet()};
  document.body.append(box);box.showModal();
  return box;
}
function choice(box,label,fn,style='primary'){
  const b=document.createElement('button');b.type='button';b.className=style;b.textContent=label;b.onclick=fn;
  box.querySelector('.atl-body').append(b);return b;
}
function explain(e){
  const code=e?.code || e?.message || '';
  if (code==='cache') return 'Сначала экспортируй данные и обнови страницу.';
  if (code==='invalid_credentials') return 'Проверь почту и пароль.';
  if (code==='email_not_confirmed') return 'Сначала подтверди почту по ссылке из письма.';
  if (code==='same_password') return 'Новый пароль должен отличаться от предыдущего.';
  if (code==='weak_password') return 'Выбери более сложный пароль.';
  if (code==='email_address_not_authorized'||code==='unexpected_failure'&&/email/i.test(e?.message)) return 'Отправка писем на этот адрес пока не настроена.';
  if (/rate_limit/.test(code)||e?.status===429) return 'Слишком много попыток. Попробуй позже.';
  if (code==='bad-data'||code==='23514') return 'Проверь данные профиля, размер фото и резервной копии.';
  if (code==='user_already_exists') return 'Попробуй войти или восстановить пароль.';
  if (code==='account_changed'||code==='42501'||e?.status===401) return 'Войди в аккаунт заново.';
  return 'Не удалось подключиться. Проверь интернет и повтори попытку.';
}
function authForm(mode,previous=''){
  const reset=mode==='reset',signup=mode==='signup',change=mode==='change',login=mode==='login';
  const titles={login:'Вход',signup:'Создать аккаунт',reset:'Восстановить пароль',change:'Новый пароль'};
  const hints={login:'Войди, чтобы открыть свои тренировки на этом устройстве.',signup:'Имя и почта будут общими для приложений ATLANT.',reset:'Отправим ссылку для смены пароля.',change:'Придумай пароль для следующего входа.'};
  const box=dialog(titles[mode],hints[mode],!change);
  const form=document.createElement('form');box.querySelector('.atl-body').append(form);
  function input(label,name,type,autocomplete){
    const id='atl-'+name;
    const caption=document.createElement('label');caption.htmlFor=id;caption.textContent=label;
    const field=document.createElement('input');field.id=id;field.name=name;field.type=type;
    field.autocomplete=autocomplete;field.required=true;field.autocapitalize='none';
    form.append(caption,field);return field;
  }
  const name=signup&&input('Имя','display_name','text','name');
  if(name) name.maxLength=100;
  const mail=!change&&input('Почта','email','email','username');
  if(mail) mail.value=previous;
  const pw=!reset&&input(change?'Новый пароль':'Пароль','password','password',login?'current-password':'new-password');
  if (pw&&!login){pw.minLength=8;pw.placeholder='Минимум 8 символов'}
  if(login) form.append(choice(box,'Забыл пароль?',()=>authForm('reset',mail.value),'atl-link atl-right'));
  const submit=choice(box,({login:'Войти',signup:'Зарегистрироваться',reset:'Отправить ссылку',change:'Сохранить пароль'})[mode],null);
  submit.type='submit';form.append(submit);
  if(!change)choice(box,login?'Создать аккаунт':'Вернуться ко входу',()=>authForm(login?'signup':'login',mail.value),'atl-link');
  if(change)choice(box,'Выйти',signOut,'atl-link');
  form.onsubmit=async event=>{
    event.preventDefault();
    const errorEl=box.querySelector('[role=alert]');
    if(signup&&!name.value.trim()){errorEl.textContent='Введи имя.';return}
    const email=mail?mail.value.trim():'',password=pw?pw.value:'';
    const old=submit.textContent;
    box.querySelectorAll('button').forEach(el=>el.disabled=true);submit.textContent='Подожди…';errorEl.textContent='';
    try{
      if(cache && !(await cache.ready()))throw Error('cache');
      initializing=true;
      if(!client)await connect();
      const request=login?client.auth.signInWithPassword({email,password}):
        signup?client.auth.signUp({email,password,options:{emailRedirectTo:baseURL,data:{display_name:name.value.trim()}}}):
        reset?client.auth.resetPasswordForEmail(email,{redirectTo:baseURL}):
        client.auth.updateUser({password});
      const {data:result,error}=await request;
      if(error)throw error;
      if(pw)pw.value='';
      if(reset||signup&&!result.session){
        const note=dialog('Проверь почту',reset?'Если аккаунт существует, ссылка придёт на указанную почту.':'Для завершения регистрации открой ссылку из письма. Проверь также папку «Спам».');
        choice(note,'Ко входу',()=>authForm('login',email));return;
      }
      recover=false;closeSheet();location.replace(baseURL);
    }catch(e){errorEl.textContent=explain(e)}
    finally{initializing=false;submit.textContent=old;box.querySelectorAll('button').forEach(b=>b.disabled=false)}
  };
}

const phrases={
  "training": [
    "Начни. Настрой придёт по ходу.",
    "Сегодня работаем на себя.",
    "Не каждый подход должен быть рекордом.",
    "Сильнее становятся постепенно.",
    "Уверенность строится повторениями.",
    "План есть. Начинай с первого.",
    "Держи темп, который контролируешь.",
    "Закончил? Зафиксируй результат."
  ],
  "rest": [
    "Отдых — тоже часть плана.",
    "Выспаться — достойный план на вечер.",
    "Не каждый день должен быть тяжёлым.",
    "Спокойный день тоже имеет смысл.",
    "Сила нужна и за пределами зала.",
    "Пауза — не поражение.",
    "Боль — не медаль.",
    "Закрыть приложение и лечь спать — тоже вариант.",
    "Умей не только давить, но и отпускать."
  ],
  "food": [
    "Разнообразие вкуснее вечных правил.",
    "Любимая еда тоже имеет место.",
    "Цифры помогают ориентироваться, а не судят.",
    "Простой обед тоже считается."
  ],
  "water": [
    "Вода рядом?",
    "Небольшая пауза. Пара глотков.",
    "Не нужно закрывать цель залпом.",
    "Допил? Отметь, пока помнишь."
  ],
  "progress": [
    "Тихая работа тоже даёт результат.",
    "Сравни с собой вчерашним.",
    "Результат не обязан впечатлять всех.",
    "Заметь то, что стало легче.",
    "Повторить хороший результат — тоже достижение.",
    "Сегодня увереннее. Это тоже прогресс.",
    "Запиши. Потом будет с чем сравнить."
  ]
};
const lastTip = {};
function chooseTip(group, storage, rng = Math.random) {
  const values = phrases[group];
  const key = 'atlant.tip.' + group;
  let previous = lastTip[group];
  try { previous = JSON.parse(storage.getItem(key)) ?? previous; } catch {}
  const others = values.filter(item => item !== previous);
  const next = others[Math.floor(rng()*others.length)];
  lastTip[group] = next;
  try { storage.setItem(key,JSON.stringify(next)); } catch {}
  return next;
}
let shownPage='', pagePhrase='';
function showTip(target, text, before) {
  const line=document.createElement('p');
  line.className='atl-tip';
  line.textContent=text;
  target.insertBefore(line,before||null);
}
function decorate(tab,data) {
  const view=document.getElementById('view');
  if (!view) return;
  const day=(new Date().getDay()+6)%7;
  const scheduled=data.programs.some(p=>p.repeat!==false && p.days?.includes(day));
  const group=({dashboard:scheduled?'training':'rest',training:'training',records:'progress',tournaments:'progress',calendar:'rest',statistics:'progress',profile:'rest'})[tab];
  if (!group || view.querySelector('.atl-tip')) return;
  if (shownPage!==tab+group) {
    shownPage=tab+group;
    pagePhrase=chooseTip(group,window.localStorage);
  }
  const heading=view.querySelector(':scope > .section-head, :scope > .eyebrow');
  showTip(view,pagePhrase,heading?heading.nextSibling:view.firstChild);
  if(tab==='profile') accountPanel(view);
}
function modalTip(action) {
  const group=({food:'food',water:'water',start:'training',repeat:'training',record:'progress',tournament:'progress'})[action];
  const form=document.querySelector('#modalForm');
  if (form && group && !form.querySelector('.atl-tip')) showTip(form,chooseTip(group,window.localStorage),form.firstChild);
}

function save() {
  if (!record || loading || !cache) {notify('Хранилище недоступно. Экспортируй данные перед выходом.');return}
  generation++;
  record.state=data;
  record.dirty=!!signed;
  cache.put(owner,record);
  if (!signed || cache.broken) return;
  if (conflict){notify('Есть две версии. Выбери нужную в профиле.');return}
  if (!navigator.onLine){notify('Без сети · изменения ждут отправки','idle');return}
  notify('Сохраняем изменения…','idle');
  clearTimeout(syncTimer);syncTimer=setTimeout(()=>sync(),700);
}
function ok() {
  const stamp=record?.stamp?new Date(record.stamp).toLocaleString('ru-RU',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}):'';
  notify('Синхронизировано'+(stamp?' · '+stamp:''),'ok');
}
async function request(fn,params){
  if (!client||!signed) throw Error('offline');
  const {data:result,error}=await client.rpc(fn,{p_owner:owner,...params});
  if(error)throw error;
  if(!result)throw Error('account_changed');
  return result;
}
async function remoteCopy(){return request('load_workout',{})}
function markConflict(snapshot){
  conflict=snapshot;
  notify('Данные изменились на другом устройстве. Сравни версии в профиле.');
}
async function sync(manual=false){
  if (!signed||busy||!record||!cache||cache.broken||loading||recover) return;
  if (conflict){if(manual)resolveConflict();return}
  if(!navigator.onLine){notify(record.dirty?'Без сети · изменения ждут отправки':'Без сети · локальная копия','idle');return}
  clearTimeout(syncTimer);clearTimeout(retryTimer);busy=true;
  const start=generation;
  notify('Синхронизация…','idle');
  try {
    if(!(await cache.ready()))return;
    if(!record.dirty){
      const remote=await remoteCopy();
      if(generation!==start)return;
      const direction=compare(record,remote);
      if(direction==='conflict'){markConflict(remote);return}
      if(direction==='pull'){
        if(one('#modalForm')||one('.atl-dialog')||one('#view input:focus')) {
          notify('Есть обновление · открой профиль после редактирования','idle');return;
        }
        record=pullState(remote,blank,signed);
        data=record.state;
        await cache.put(owner,record);render();
      }
    } else {
      const current=generation;
      const result=await request('save_workout',makeUpload(owner,record));
      record.rev=result.revision;record.pr=result.profile_revision;record.stamp=result.updated_at;
      record.dirty=current!==generation;
      await cache.put(owner,record);
    }
    if(!record.dirty&&!cache.broken)ok()
  } catch(e) {
    if (e.code==='PT409'||e.message==='version_conflict'){
      try{markConflict(await remoteCopy());if(manual)queueMicrotask(resolveConflict)}
      catch{notify('Нужно сравнить версии. Подключись к сети и повтори.')}
    }else{
      notify((record.dirty?'Изменения на устройстве. ':'')+explain(e));
      if(!['42501','23514'].includes(e.code)) retryTimer=setTimeout(()=>sync(),45000);
    }
  } finally{
    busy=false;
    if(generation!==start&&record.dirty&&!conflict&&!cache.broken){
      clearTimeout(syncTimer);syncTimer=setTimeout(()=>sync(),500);
    }
  }
}
function resolveConflict(){
  if(!conflict||busy)return;
  const other=pullState(conflict,blank,signed);
  const stats=s=>'Тренировки · '+s.workouts.length+'   Рекорды · '+s.records.length+'   Турниры · '+s.tournaments.length;
  const box=dialog('Две версии','Есть изменения и здесь, и в облаке. Выбери основную копию. Сохрани текущую через экспорт, если хочешь оставить её отдельно.');
  for(const [name,value] of [['Здесь',record],['В облаке',other]]){
    const row=document.createElement('p');row.className='atl-desc';row.textContent=name+' — '+stats(value.state);
    box.querySelector('.atl-body').append(row);
  }
  async function pick(useLocal){
    if (!confirm(useLocal?'Заменить облачную версию данными устройства?':'Заменить данные устройства версией из облака?'))return;
    try {
      const copy=useLocal?other:record;
      await localWrite(db,'backup:'+owner,copy);
      conflict=null;closeSheet();
      record.rev=other.rev;record.pr=other.pr;
      if(useLocal){save();await sync(true)}
      else{record=other;data=record.state;generation++;await cache.put(owner,record);render();if(!cache.broken)ok()}
    }catch{notify('Не удалось сохранить запасную копию. Версии не изменены.')}
  }
  choice(box,'Оставить облачную',()=>pick(false));
  choice(box,'Оставить с устройства',()=>pick(true),'secondary');
  choice(box,'Экспорт с устройства',()=>openAction('export'),'atl-link');
}
async function signOut(){
  if(!client)return;
  if(busy){notify('Дождись завершения синхронизации.','idle');return}
  if(record?.dirty||conflict||cache?.broken){
    const info=dialog('Есть несохранённые изменения','Сначала заверши синхронизацию или сохрани копию. При выходе без синхронизации изменения останутся на этом устройстве до повторного входа.');
    choice(info,'Остаться',closeSheet);
    choice(info,'Экспорт данных',()=>openAction('export'),'secondary');
    choice(info,'Выйти с локальной копией',()=>exitSession(false),'atl-link');return;
  }
  if(confirm('Выйти из аккаунта на этом устройстве?')) await exitSession(true);
}
async function exitSession(clear){
  if (busy){notify('Дождись завершения синхронизации.');return}
  clearTimeout(syncTimer);clearTimeout(retryTimer);
  const key=owner;
  if(cache)await cache.ready();
  loading=true;
  try {
    const {error}=await client.auth.signOut({scope:'local'});
    if(error)throw error;
    if(clear&&db&&key!=='guest') await Promise.all([localRemove(db,key),localRemove(db,'backup:'+key),localRemove(db,'preimport:'+key)]);
    location.replace(baseURL);
  }catch{loading=false;notify('Не удалось выйти. Проверь подключение.')}
}

let pending=null, subscribed=false;
async function connect(){
  if(client)return client;
  if(pending)return pending;
  pending=(async()=>{
    if(!window.supabase?.createClient){
      await new Promise((resolve,reject)=>{
        const tag=document.createElement('script');
        const timer=setTimeout(()=>{tag.remove();reject(Error('timeout'))},12000);
        tag.src=SDK;tag.crossOrigin='anonymous';tag.referrerPolicy='no-referrer';
        tag.onload=()=>{clearTimeout(timer);resolve()};
        tag.onerror=()=>{clearTimeout(timer);tag.remove();reject(Error('offline'))};
        document.head.append(tag);
      });
    }
    client=window.supabase.createClient(PROJECT,PUBLIC_KEY,{auth:{storageKey:AUTH_KEY,persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
    if(!subscribed){
      subscribed=true;
      client.auth.onAuthStateChange((event,session)=>{
        if(event==='PASSWORD_RECOVERY') {
          recover=true;
          if(!loading)setTimeout(()=>authForm('change'),0);
        }
        if(!loading && event==='SIGNED_OUT'&&signed) {
          loading=true;document.getElementById('appShell').hidden=true;
          setTimeout(()=>location.replace(baseURL),0);
        }
        if(!loading && !initializing && event==='SIGNED_IN' && session?.user?.id!==signed?.id && !recover){
          document.getElementById('appShell').hidden=true;
          setTimeout(()=>location.replace(baseURL),0);
        }
      });
    }
    return client;
  })().finally(()=>{pending=null});
  return pending;
}
function showBlocked(text){
  const box=dialog('Не удалось загрузить данные',text,false);
  choice(box,'Повторить',()=>location.reload());
  if(signed&&client)choice(box,'Выйти',()=>exitSession(false),'secondary');
}

function readLegacy(){
  if(localStorage.getItem('atlant.core.migrated'))return null;
  const raw=localStorage.getItem('atlantWorkout');
  if(!raw)return null;
  return {state:sanitize(JSON.parse(raw),blank),dirty:false,rev:0,pr:0};
}
async function offerTransfer(){
  const box=dialog('Записи с этого устройства','Нашлись локальные тренировки или настройки. Перенести их в '+signed.email+'? Имя и фото существующего аккаунта сохранятся.',false);
  return new Promise(resolve=>{
    choice(box,'Перенести в аккаунт',()=>{closeSheet();resolve(true)});
    choice(box,'Оставить отдельно',()=>{closeSheet();resolve(false)},'secondary');
  });
}
async function restore(){
  db=await openStore();
  cache=makeCache(db,notify);
  const marker=localStorage.getItem(AUTH_KEY);
  const link=/(?:^#|&)(?:access_token|error|type)=/.test(location.hash);
  recover=/(?:^#|&)type=recovery(?:&|$)/.test(location.hash);
  if(marker||link) {
    await connect();
    const session=await client.auth.getSession();
    if(session.error)throw session.error;
    signed=session.data.session?.user||null;
    if(signed&&navigator.onLine){
      const verified=await client.auth.getUser();
      if(verified.error||verified.data.user?.id!==signed.id)throw Error('account_changed');
      signed=verified.data.user;
    }else if(signed&&!(session.data.session.expires_at>Date.now()/1000)){
      throw Error('offline');
    }
    if(link && (/(?:^#|&)error=/.test(location.hash)||!signed)){recover=false;history.replaceState({},'',baseURL);setTimeout(()=>{
      const note=dialog('Ссылка недействительна','Запроси новое письмо и открой самую свежую ссылку.');
      choice(note,'Восстановить пароль',()=>authForm('reset'));choice(note,'Войти',()=>authForm('login'),'secondary')
    },100)}
  }
  owner=signed?.id||'guest';
  record=await cache.read(owner);
  if(!signed){
    if(!record){
      record=readLegacy()||{state:blank(),rev:0,pr:0,dirty:false};
      await cache.put(owner,record);
    }
    data=sanitize(record.state,blank);record.state=data;
    if(!cache.broken)notify('Тренировки сохранены здесь. Войди для синхронизации.','idle');
    return;
  }
  if(record){
    if(Object.hasOwn(record,'transfer')){
      const guest=await localRead(db,'guest');
      if((guest?.counter||0)!==record.transfer)delete record.transfer;
      await cache.put(owner,record);
      if(cache.broken)throw Error('cache');
    }
    data=sanitize(record.state,blank);record.state=data;
    notify('Открыта локальная копия','idle');return;
  }
  const remote=await remoteCopy();
  record=pullState(remote,blank,signed);
  if(!record.rev){
    const guest=(await localRead(db,'guest'))||readLegacy();
    if(!recover&&hasData(guest?.state,blank)&&await offerTransfer()){
      const imported=sanitize(guest.state,blank);
      imported.profile.name=record.state.profile.name;
      if(record.pr)imported.profile.avatar=record.state.profile.avatar;
      record.state=imported;
      record.transfer=guest.counter||0;
    }
    record.dirty=true;
  }
  data=record.state;
  await cache.put(owner,record);
  if(cache.broken&&Object.hasOwn(record,'transfer'))throw Error('cache');
  if(!cache.broken)notify('Загружаем профиль…','idle');
}
window.addEventListener('storage',e=>{
  if(e.key==='atlant.workout.guestMoved'&&owner==='guest'){
    document.getElementById('appShell').hidden=true;
    location.reload();
  }
});
async function startCloud(){
  try{
    await restore();loading=false;render();
    if(recover){one('#splash')?.remove();one('#appShell').classList.add('ready');authForm('change');return}
    if(signed)await sync();
  }catch(e){
    loading=true;
    showBlocked(e.message==='bad-data'?'Не удалось прочитать старые записи. Исходная копия сохранена.':explain(e));
    return;
  }
  window.addEventListener('online',()=>sync());
  window.addEventListener('offline',()=>{if(signed)notify('Без сети · изменения сохраняются здесь','idle')});
  document.addEventListener('visibilitychange',()=>{
    if(!document.hidden||record?.dirty)sync();
  });
  window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
  setInterval(()=>{if(!document.hidden&&navigator.onLine&&signed&&!one('dialog[open]')&&!one('#modalForm'))sync()},90000);
}
const sum=(arr,key,date=today())=>arr.filter(x=>x.date===date).reduce((a,x)=>a+num(x[key]),0);
const foodTotals=(date=today())=>({kcal:sum(data.foods,"kcal",date),protein:sum(data.foods,"protein",date),fat:sum(data.foods,"fat",date),carbs:sum(data.foods,"carbs",date)});
const pct=(v,g)=>g>0?Math.round(v/g*100):0;
const clamp=v=>Math.max(0,Math.min(100,v));
const card=(title,body,wide=false)=>`<section class="card ${wide?"wide":""}"><div class="card-title">${title}</div>${body}</section>`;
const empty=s=>`<div class="empty">${s}</div>`;
const btn=(label,action,cls="secondary")=>`<button type="button" class="${cls}" data-action="${action}">${label}</button>`;
const bar=(v,g,color="white",overRed=false)=>{const p=pct(v,g),c=overRed&&g>0&&v>g?"red":color;return `<div class="progress ${c}"><i style="width:${clamp(p)}%"></i></div>`};
const metricGoal=(label,v,g,unit,color="green",overRed=false)=>{let p=overRed&&g>0&&v>g&&pct(v,g)===100?">100":pct(v,g);return `<div class="goal-line"><div class="split"><span class="tiny">${label}</span><strong>${v.toFixed(v%1?1:0)} / ${g||"—"} ${unit}</strong></div>${bar(v,g,color,overRed)}<div class="split tiny"><span>${p}%</span><span>${g?`${Math.max(0,g-v).toFixed(0)} ${unit} осталось`:"Цель не задана"}</span></div></div>`};
const latestWeight=()=>data.weights.slice().sort((a,b)=>a.date.localeCompare(b.date)).at(-1)?.value??"—";
function weightGoalProgress(){const initial=Number(data.profile.initialWeight),current=Number(latestWeight()),goal=Number(data.goals.weight);if(!initial||!current||!goal||initial===goal)return null;const raw=initial>goal?(initial-current)/(initial-goal)*100:(current-initial)/(goal-initial)*100;return Math.max(0,Math.min(100,Math.round(raw)))}
const activeWorkoutCount=()=>data.workouts.filter(w=>w.completed).length;
function planOccurrences(start,end){let out=[];let a=new Date(start+"T12:00:00"),b=new Date(end+"T12:00:00");for(let d=new Date(a);d<=b;d.setDate(d.getDate()+1)){let dow=(d.getDay()+6)%7;data.programs.filter(p=>p.repeat!==false&&p.days.includes(dow)).forEach(p=>out.push({date:iso(d),program:p}))}return out}
function planProgress(){let end=today(),start=iso(new Date(Date.now()-6*86400000)),occ=planOccurrences(start,end),done=occ.filter(o=>data.workouts.some(w=>w.programId===o.program.id&&w.date===o.date&&w.completed));return {done:done.length,total:occ.length,pct:pct(done.length,occ.length)}}
function streak(){let done=new Set(data.workouts.filter(w=>w.completed).map(w=>w.date));let count=0,d=new Date();for(let i=0;i<370;i++){let key=iso(d),dow=(d.getDay()+6)%7,scheduled=data.programs.some(p=>p.days.includes(dow)&&p.repeat!==false);if(done.has(key)){count++;d.setDate(d.getDate()-1);continue}if(key===today()){d.setDate(d.getDate()-1);continue}if(scheduled)break;d.setDate(d.getDate()-1)}return count}
function goalMilestones(){return data.completedGoals.length}
function dashboardWeightChart(){let allVals=data.weights.slice().sort((a,b)=>a.date.localeCompare(b.date)),goal=Number(data.goals.weight)||0;if(!allVals.length)return `<div class="dashboard-weight-empty">Добавь измерение, чтобы увидеть динамику веса.</div><div class="weight-legend dashboard-weight-legend"><span><i class="weight-key-current"></i>Измерения</span><span><i class="weight-key-start"></i>Старт</span><span><i class="weight-key-goal"></i>Цель</span></div>`;let current=Number(allVals.at(-1).value),previous=allVals.length>1?Number(allVals.at(-2).value):null,first=Number(allVals[0].value),change=previous===null?null:current-previous,totalChange=current-first,latestDate=new Date(allVals.at(-1).date+"T12:00:00"),cutoff=new Date(latestDate);cutoff.setDate(cutoff.getDate()-(weightRange-1));let vals=allVals.filter(x=>new Date(x.date+"T12:00:00")>=cutoff);if(!vals.length)vals=[allVals.at(-1)];let initial=Number(data.profile.initialWeight)||first,all=[...vals.map(x=>Number(x.value)),...(initial?[initial]:[]),...(goal?[goal]:[])],min=Math.min(...all)-1,max=Math.max(...all)+1,range=max-min||1,X=i=>24+(vals.length===1?276:i*552/(vals.length-1)),Y=v=>94-(v-min)/range*70,points=vals.map((v,i)=>`${X(i)},${Y(Number(v.value))}`).join(" "),dots=vals.map((v,i)=>`<circle cx="${X(i)}" cy="${Y(Number(v.value))}" r="${i===vals.length-1?4.5:3}" fill="${i===vals.length-1?"#fff":"#b9bec7"}"><title>${fmt(v.date)} · ${v.value} кг</title></circle>`).join(""),start=initial?`<line x1="14" x2="586" y1="${Y(initial)}" y2="${Y(initial)}" stroke="#e8a34b" stroke-dasharray="4 5" opacity=".9"/>`:"",target=goal?`<line x1="14" x2="586" y1="${Y(goal)}" y2="${Y(goal)}" stroke="#69baff" stroke-dasharray="6 5" opacity=".95"/>`:"",delta=v=>v===null?"—":`${v>0?"+":""}${v.toFixed(2)} кг`;return `<div class="weight-insights"><div><span>Предыдущее</span><strong>${previous===null?"—":previous.toFixed(2)+" кг"}</strong></div><div><span>Изменение</span><strong class="${change===null?"":change>0?"weight-up":change<0?"weight-down":""}">${delta(change)}</strong></div><div><span>Всего изменений</span><strong>${delta(totalChange)}</strong></div></div><div class="weight-range-switch"><span>Период наблюдения</span><div><button type="button" data-weight-range="7" class="${weightRange===7?"active":""}">7 дней</button><button type="button" data-weight-range="30" class="${weightRange===30?"active":""}">30 дней</button></div></div><svg class="dashboard-weight-svg" viewBox="0 0 600 112" role="img" aria-label="График изменения веса за ${weightRange} дней">${[0,1,2].map(i=>`<line x1="14" x2="586" y1="${16+i*38}" y2="${16+i*38}" stroke="#292929"/>`).join("")}${start}${target}${vals.length>1?`<polyline points="${points}" fill="none" stroke="#f5f5f5" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>`:""}${dots}<text x="586" y="12" text-anchor="end" fill="#fff" font-size="12" font-weight="700">${current} кг</text></svg><div class="split tiny dashboard-weight-dates"><span>${fmt(vals[0].date)}</span><span>${fmt(vals.at(-1).date)}</span></div><div class="weight-legend dashboard-weight-legend"><span><i class="weight-key-current"></i>Измерения</span><span><i class="weight-key-start"></i>Стартовый вес</span><span><i class="weight-key-goal"></i>Цель</span></div>`}
function workoutToday() {
  const date=today();
  const tomorrow=new Date(date+'T12:00:00');tomorrow.setDate(tomorrow.getDate()+1);
  const planned=planOccurrences(date,date).map(o=>o.program);
  const logged=data.workouts.filter(w=>w.date===date);
  const entries=planned.map(p=>{
    const same=logged.filter(w=>w.programId===p.id);
    return {p,w:same.find(w=>w.completed)||same[0]};
  });
  for (const w of logged){
    if(!entries.some(item=>item.w===w))entries.push({w});
  }
  const done=entries.filter(item=>item.w?.completed).length;
  const next=entries.find(item=>!item.w?.completed);
  const total=entries.length;
  const finished=total>0&&done===total;
  let title='Тренировка сегодня', label='',action='',meta='';
  if (next) {
    label=next.w?.name||next.p?.name;
    action=next.w?'manage:'+next.w.id:'start:'+next.p.id;
  } else if (finished) label=total===1?'Тренировка выполнена':'Тренировки выполнены';
  else{
    title='Сегодня отдых';
    const later=planOccurrences(iso(tomorrow),iso(tomorrow));
    label=later.length?later[0].program.name:'День восстановления';
    meta=later.length?'Завтра':'';
    if(later.length>1)meta+=' · '+later.length+' по плану';
  }
  if(total>1)meta='Выполнено '+done+' из '+total;
  return '<section class="card today-session'+(finished?' session-done':'')+'">'+
    '<div class="card-title">'+title+'</div>'+
    (meta?'<div class="tiny">'+meta+'</div>':'')+
    '<strong class="white-glow session-title">'+esc(label)+'</strong>'+
    (action?btn('Открыть тренировку',action,'session-go'):'')+'</section>';
}
function dashboard(){let f=foodTotals(),water=sum(data.waters,"ml"),up=data.tournaments.filter(t=>t.date>=today()).sort((a,b)=>a.date.localeCompare(b.date))[0],p=planProgress(),w=latestWeight();return `<div class="eyebrow">ТВОЯ СИСТЕМА ПРОГРЕССА</div><div class="grid">
${card("Серия тренировок",`<div class="streak"><div class="streak-icon">✦</div><div><div class="metric white-glow">${streak()} <small>дней</small></div><div class="tiny">Активная серия</div></div></div>`)}
${card("Текущий вес",`<div class="metric white-glow">${w} <small>${w==="—"?"":"кг"}</small></div><div class="tiny">Последнее измерение</div>${data.goals.weight&&w!=="—"?`<div class="tiny" style="margin-top:8px">Цель: ${data.goals.weight} кг</div>${weightGoalProgress()!==null?`<div class="goal-line"><div class="split tiny"><span>Прогресс к цели</span><strong>${weightGoalProgress()}%</strong></div>${bar(weightGoalProgress(),100,"white")}</div>`:""}`:""}`)}
${card("Личные рекорды",`<div class="metric white-glow">${data.records.length}</div><div class="tiny">Сохранённых результатов</div>`)}
${card("Ближайший турнир",up?`<strong>${esc(up.name)}</strong><div class="tiny">${fmt(up.date)} · ${esc(up.discipline||"")} · ${esc(up.weight||"")}</div>`:`<div class="tiny">Нет предстоящих турниров</div>`)}
${card("Выполнение плана",`<div class="metric">${p.pct}%</div>${bar(p.done,p.total)}<div class="tiny">${p.done} из ${p.total} запланированных тренировок за 7 дней</div>`)}
${workoutToday()}
${card("Питание сегодня",metricGoal("Калории",f.kcal,data.goals.kcal,"ккал","green",true)+["protein","fat","carbs"].map(k=>metricGoal({protein:"Белки",fat:"Жиры",carbs:"Углеводы"}[k],f[k],data.goals[k],"г","green",true)).join(""),true)}
${card("Вода сегодня",metricGoal("Выпито",water,data.goals.water,"мл","blue"),true)}
</div><div class="actions dashboard-actions">${btn("+ Добавить еду","food","primary")}${btn("+ Добавить воду","water")}${btn("+ Записать вес","weight")}</div><section class="card wide dashboard-weight-card"><div class="card-title">Изменение веса</div>${dashboardWeightChart()}</section>`}
function training(){return `<div class="section-head"><div><div class="eyebrow">ПЛАН И ВЫПОЛНЕНИЕ</div><h1>Тренировки</h1></div><button class="plus" data-action="program">+</button></div>${data.programs.length?`<div class="list">${data.programs.map(p=>{let last=data.workouts.filter(w=>w.programId===p.id).sort((a,b)=>b.date.localeCompare(a.date))[0];return `<section class="card program-card"><div class="split"><div><strong>${esc(p.name)}</strong><div class="tiny">${esc(p.muscle||"")} · ${p.exercises.length} упражнений</div></div><button class="pill" data-action="editprogram:${p.id}">•••</button></div><div class="weekday-display">${days.map((d,i)=>`<span class="${p.days.includes(i)?"on":""}">${d}</span>`).join("")}</div><div class="split tiny"><span>${p.repeat===false?"Без повтора":"Повторяется еженедельно"}</span><span>${last?`Последняя: ${fmt(last.date)}`:"Ещё не выполнялась"}</span></div>${p.exercises.length?`<div class="program-exercises">${p.exercises.map(x=>`<div class="program-exercise"><span>${esc(x.name)}</span><small>${x.sets||3} × ${x.reps||"—"}${x.weight?` · ${x.weight} кг`:""}</small></div>`).join("")}</div>`:`<div class="tiny program-empty">Добавь упражнения через меню программы</div>`}<div class="actions">${btn("Начать тренировку","start:"+p.id,"primary")}${btn("Повторить","repeat:"+p.id)}</div></section>`}).join("")}</div>`:empty("Создай первую программу тренировок.")}` }
function records(){return `<div class="section-head"><div><div class="eyebrow">ЛИЧНЫЕ ДОСТИЖЕНИЯ</div><h1>Рекорды</h1></div><button class="plus" data-action="record">+</button></div>${data.records.length?`<div class="list">${data.records.slice().sort((a,b)=>b.date.localeCompare(a.date)).map(r=>`<div class="list-row"><div><strong>${esc(r.name)}</strong><p>${fmt(r.date)} · ${esc(r.note||"Без заметки")}</p></div><div class="split" style="gap:8px"><div class="metric" style="font-size:20px">${r.value} <small>${esc(r.unit.toUpperCase())}</small></div><button class="pill" data-action="editrecord:${r.id}" aria-label="Изменить рекорд">•••</button></div></div>`).join("")}</div>`:empty("Добавь свой первый личный рекорд.")}`}
function tournamentStats(){return {total:data.tournaments.length,gold:data.tournaments.filter(t=>t.place===1).length,silver:data.tournaments.filter(t=>t.place===2).length,bronze:data.tournaments.filter(t=>t.place===3).length}}
function tournaments(){let s=tournamentStats(),q=window.tournamentQuery||"",filtered=data.tournaments.filter(t=>[t.name,t.discipline,t.city,t.weight,t.place].join(" ").toLowerCase().includes(q.toLowerCase())),up=filtered.filter(t=>t.date>=today()).sort((a,b)=>a.date.localeCompare(b.date)),past=filtered.filter(t=>t.date<today()).sort((a,b)=>b.date.localeCompare(a.date));return `<div class="section-head"><div><div class="eyebrow">СОРЕВНОВАТЕЛЬНЫЙ ПУТЬ</div><h1>Турниры</h1></div><button class="plus" data-action="tournament">+</button></div><div class="grid">${card("Всего турниров",`<div class="metric">${s.total}</div>`)}${card("1-е места",`<div class="metric medal-gold">${s.gold}</div>`)}${card("2-е места",`<div class="metric medal-silver">${s.silver}</div>`)}${card("3-и места",`<div class="metric medal-bronze">${s.bronze}</div>`)}</div><div class="field"><label>Поиск турниров</label><input id="tournamentSearch" placeholder="Название, дисциплина, город..." value="${esc(q)}"></div><h2 class="subhead">Предстоящие</h2>${up.length?`<div class="list">${up.map(tournamentRow).join("")}</div>`:empty("Предстоящих турниров нет.")}<h2 class="subhead">Завершённые</h2>${past.length?`<div class="list">${past.map(tournamentRow).join("")}</div>`:empty("Завершённых турниров пока нет.")}`}
function tournamentRow(t){return `<div class="list-row"><div><strong>${esc(t.name)}</strong><p>${fmt(t.date)} · ${esc(t.discipline||"")} · ${esc(t.city||"")}</p><p>${esc(t.weight||"")} · ${t.place?["","1 место · золото","2 место · серебро","3 место · бронза"][t.place]:"Без места"}</p></div><button class="pill" data-action="edittournament:${t.id}">•••</button></div>`}
function calendar(){let y=calDate.getFullYear(),m=calDate.getMonth(),first=new Date(y,m,1),offset=(first.getDay()+6)%7,daysCount=new Date(y,m+1,0).getDate(),events={};data.workouts.forEach(w=>{if(w.completed)(events[w.date]??=[]).push("workout")});data.tournaments.forEach(t=>(events[t.date]??=[]).push("tournament"));data.weights.forEach(w=>(events[w.date]??=[]).push("weight"));return `<div class="section-head"><div><div class="eyebrow">ТВОЯ АКТИВНОСТЬ</div><h1>Календарь</h1></div><div class="actions" style="margin:0">${btn("‹","prevmonth")}${btn("›","nextmonth")}</div></div><section class="card"><div class="split" style="margin-bottom:16px"><strong>${first.toLocaleDateString("ru-RU",{month:"long",year:"numeric"})}</strong>${btn("Сегодня","today")}</div><div class="weekdays">${["ПН","ВТ","СР","ЧТ","ПТ","СБ","ВС"].map(x=>`<span>${x}</span>`).join("")}</div><div class="day-grid">${Array.from({length:offset},()=>"<div></div>").join("")}${Array.from({length:daysCount},(_,i)=>{let d=i+1,key=`${y}-${String(m+1).padStart(2,"0")}-${String(d).padStart(2,"0")}`,ev=events[key]||[];return `<button class="day-cell ${key===today()?"today":""} ${key===selectedDate?"selected":""}" data-date="${key}">${d}<span class="dots">${ev.includes("workout")?'<i class="dot"></i>':""}${ev.includes("tournament")?'<i class="dot gold"></i>':""}${ev.includes("weight")?'<i class="dot blue"></i>':""}</span></button>`}).join("")}</div><div class="calendar-legend"><span><i class="dot"></i>Тренировка</span><span><i class="dot gold"></i>Турнир</span><span><i class="dot blue"></i>Измерение веса</span></div></section><div class="section-head" style="margin-top:20px"><h2>${fmt(selectedDate)}</h2></div>${dayHistory(selectedDate)}`}
function dayHistory(d){let items=[];data.workouts.filter(x=>x.date===d).forEach(x=>items.push({workout:x.id,title:x.name,desc:`Тренировка · ${x.doneCount||0}/${x.total||x.exercises?.length||0} сетов · ${x.completed?"Завершена":"Не завершена"}`}));data.tournaments.filter(x=>x.date===d).forEach(x=>items.push({title:x.name,desc:"Турнир · "+x.discipline}));data.weights.filter(x=>x.date===d).forEach(x=>items.push({title:x.value+" кг",desc:"Измерение веса"}));data.foods.filter(x=>x.date===d).forEach(x=>items.push({title:x.name,desc:`${x.kcal} ккал · Б ${x.protein} Ж ${x.fat} У ${x.carbs}`}));data.waters.filter(x=>x.date===d).forEach(x=>items.push({title:x.ml+" мл",desc:"Вода"}));return items.length?`<div class="list">${items.map(x=>`<div class="list-row"><div><strong>${esc(x.title)}</strong><p>${esc(x.desc)}</p></div>${x.workout?btn("•••","manage:"+x.workout,"pill"):""}</div>`).join("")}</div>`:empty("На эту дату записей нет.")}
function dateRange(){let end=today(),start;if(period==="WEEK")start=iso(new Date(Date.now()-6*86400000));else if(period==="MONTH"){let d=new Date();d.setDate(1);start=iso(d)}else if(period==="YEAR"){let d=new Date();d.setMonth(0,1);start=iso(d)}else{start=customStart;end=customEnd}return {start,end}}
const seriesDefs=[["workouts","Тренировки","#69f0a3"],["tournaments","Турниры","#f5f5f5"],["gold","Золото","#ffca68"],["silver","Серебро","#c9d0d8"],["bronze","Бронза","#bd8055"],["records","Рекорды","#e8a34b"],["goals","Цели","#68b8ff"]];

let chartVisible=new Set(seriesDefs.map(x=>x[0]));
function activityChart(){let {start,end}=dateRange();if(!start||!end||start>end)return empty("Проверь даты периода.");const series=chartData(start,end);if(!series)return empty("Проверь даты периода.");const dates=series.buckets;let active=seriesDefs.filter(s=>chartVisible.has(s[0])),max=Math.max(1,...active.flatMap(s=>dates.map(day=>day[s[0]])));let w=600,h=210,pad=24;let lines=active.map(s=>{let pts=dates.map((day,i)=>`${pad+(dates.length===1?0:i*(w-pad*2)/(dates.length-1))},${h-pad-(day[s[0]]/max)*(h-pad*2)}`).join(" ");return `<polyline points="${pts}" fill="none" stroke="${s[2]}" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>`}).join("");let grid=[0,1,2,3].map(i=>`<line x1="${pad}" x2="${w-pad}" y1="${pad+i*(h-pad*2)/3}" y2="${pad+i*(h-pad*2)/3}" stroke="#282828" stroke-width="1"/>`).join("");return `<div class="chart-wrap">${series.size>1?`<div class="tiny">Сумма за ${series.size} дн.</div>`:""}<svg class="chart multi-chart" viewBox="0 0 ${w} ${h}" role="img" aria-label="График активности">${grid}${lines}</svg><div class="split tiny"><span>${fmt(start)}</span><span>${fmt(end)}</span></div></div><div class="legend">${seriesDefs.map(s=>`<button class="legend-item ${chartVisible.has(s[0])?"":"off"}" data-series="${s[0]}"><i style="--series:${s[2]}"></i>${s[1]}</button>`).join("")}</div>`}
function statistics(){let s=tournamentStats(),done=activeWorkoutCount(),goals=goalMilestones(),foodDone=data.completedGoals.filter(x=>x.type==="food").length,waterDone=data.completedGoals.filter(x=>x.type==="water").length;let r=dateRange();return `<div class="section-head"><div><div class="eyebrow">ДАННЫЕ И ДИНАМИКА</div><h1>Статистика</h1></div></div><div class="grid">${card("Тренировки",`<div class="metric green">${done}</div><div class="tiny">Завершено</div>`)}${card("Личные рекорды",`<div class="metric gold">${data.records.length}</div><div class="tiny">Записей</div>`)}${card("Выполненные цели",`<div class="metric blue">${goals}</div><div class="tiny">Достигнуто</div>`)}${card("Турниры",`<div class="metric">${s.total}</div><div class="tiny">Всего участий</div>`)}</div><section class="card wide" style="margin-top:12px"><div class="card-title">Активность · показатели на одном графике</div><div class="segmented">${["WEEK","MONTH","YEAR","PERIOD"].map(x=>`<button data-period="${x}" class="${period===x?"active":""}">${x==="WEEK"?"НЕДЕЛЯ":x==="MONTH"?"МЕСЯЦ":x==="YEAR"?"ГОД":"ПЕРИОД"}</button>`).join("")}</div>${period==="PERIOD"?`<div class="period-fields"><div class="field"><label>С</label><input type="date" id="startDate" value="${r.start}"></div><div class="field"><label>ПО</label><input type="date" id="endDate" value="${r.end}"></div></div><button type="button" class="primary period-apply" data-action="applyperiod">Применить период</button>`:""}${activityChart()}</section><div class="grid" style="margin-top:12px">${card("Цели питания и воды",`<div class="split"><span class="tiny">Питание</span><strong>${foodDone}</strong></div><div class="split"><span class="tiny">Вода</span><strong>${waterDone}</strong></div>`)}${card("Водный баланс",`<div class="metric blue">${sum(data.waters,"ml")} <small>мл сегодня</small></div>${bar(sum(data.waters,"ml"),data.goals.water,"blue")}${btn("Добавить воду","water")}${btn("История воды","waterhistory")}`)}${card("Питание",metricGoal("Калории",foodTotals().kcal,data.goals.kcal,"ккал","green",true)+["protein","fat","carbs"].map(k=>metricGoal({protein:"Белки",fat:"Жиры",carbs:"Углеводы"}[k],foodTotals()[k],data.goals[k],"г","green",true)).join("")+`<div class="actions">${btn("Добавить еду","food","primary")}${btn("История питания","foodhistory")}</div>`)}${card("Вес",`<div class="metric">${latestWeight()} <small>кг</small></div>${btn("Добавить измерение","weight","primary")}${btn("История веса","weighthistory")}`)}</div><section class="card wide" style="margin-top:12px"><div class="card-title">История изменений веса</div>${weightChart()}${weightHistoryRows(data.weights.slice().sort((a,b)=>b.date.localeCompare(a.date)))}</section><section class="card wide" style="margin-top:12px"><div class="card-title">История питания</div>${historyRows(data.foods.slice().sort((a,b)=>b.date.localeCompare(a.date)).map(x=>({date:x.date,title:x.name,desc:`${x.kcal} ккал · Б ${x.protein} · Ж ${x.fat} · У ${x.carbs}`})))}</section><section class="card wide" style="margin-top:12px"><div class="card-title">История воды</div>${historyRows(data.waters.slice().sort((a,b)=>b.date.localeCompare(a.date)).map(x=>({date:x.date,title:x.ml+" мл",desc:"Запись воды"})))}</section><section class="card wide" style="margin-top:12px"><div class="card-title">История тренировок</div>${historyRows(data.workouts.slice().sort((a,b)=>b.date.localeCompare(a.date)).map(x=>({date:x.date,title:x.name,desc:`${x.completed?"Завершена":"В процессе"} · ${x.percent||0}% · ${x.doneCount||0}/${x.total||x.exercises.length} упражнений`})))}</section><section class="card wide" style="margin-top:12px"><div class="card-title">История турниров и рекордов</div>${historyRows([...data.tournaments.map(x=>({date:x.date,title:x.name,desc:`Турнир · ${x.discipline||""} · ${x.place?(["","золото","серебро","бронза"][x.place]):"без места"}`})),...data.records.map(x=>({date:x.date,title:x.name,desc:`Рекорд · ${x.value} ${x.unit}`}))].sort((a,b)=>b.date.localeCompare(a.date)))}</section>`}
function weightChart(){let vals=data.weights.slice().sort((a,b)=>a.date.localeCompare(b.date));if(!vals.length)return `<div class="chart-empty">Добавь первое измерение веса, чтобы начать график.</div>`;let initial=Number(data.profile.initialWeight)||Number(vals[0].value),goal=Number(data.goals.weight),current=Number(vals.at(-1).value),all=[...vals.map(x=>Number(x.value)),initial,...(goal?[goal]:[])],min=Math.min(...all)-1.5,max=Math.max(...all)+1.5,range=max-min||1,X=i=>30+(vals.length===1?270:i*540/(vals.length-1)),Y=v=>174-(v-min)/range*142,points=vals.map((v,i)=>`${X(i)},${Y(Number(v.value))}`).join(" "),dots=vals.map((v,i)=>`<circle cx="${X(i)}" cy="${Y(Number(v.value))}" r="${i===vals.length-1?6:4}" fill="${i===vals.length-1?"#fff":"#b9bec7"}" stroke="#000" stroke-width="1"><title>${fmt(v.date)} · ${v.value} кг</title></circle>`).join(""),startLine=`<line x1="20" x2="580" y1="${Y(initial)}" y2="${Y(initial)}" stroke="#e8a34b" stroke-dasharray="4 5" opacity=".8"/><text x="575" y="${Y(initial)-6}" text-anchor="end" fill="#e8a34b" font-size="11">Старт ${initial} кг</text>`,goalLine=goal?`<line x1="20" x2="580" y1="${Y(goal)}" y2="${Y(goal)}" stroke="#69baff" stroke-dasharray="7 5"/><text x="575" y="${Y(goal)-6}" text-anchor="end" fill="#69baff" font-size="11">Цель ${goal} кг</text>`:"",progress=weightGoalProgress();return `<svg class="chart weight-chart" viewBox="0 0 600 205" role="img" aria-label="График изменения веса">${[0,1,2,3].map(i=>`<line x1="20" x2="580" y1="${25+i*45}" y2="${25+i*45}" stroke="#292929"/>`).join("")}${startLine}${goalLine}${vals.length>1?`<polyline points="${points}" fill="none" stroke="#f5f5f5" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`:""}${dots}<text x="${vals.length===1?300:Math.max(30,X(vals.length-1)-8)}" y="${Math.max(15,Y(current)-12)}" text-anchor="${vals.length===1?"middle":"end"}" fill="#fff" font-size="14" font-weight="700">${current} кг · сейчас</text></svg><div class="weight-legend"><span><i class="weight-key-current"></i>Измерения</span><span><i class="weight-key-start"></i>Стартовый вес</span><span><i class="weight-key-goal"></i>Цель</span></div><div class="split tiny"><span>${fmt(vals[0].date)}</span><span>${fmt(vals.at(-1).date)}</span></div>${goal?`<div class="weight-goal-summary"><div class="split"><span class="tiny">Выполнение цели</span><strong>${progress===null?"—":Math.max(0,Math.min(100,progress))+"%"}</strong></div><div class="progress blue"><i style="width:${Math.max(0,Math.min(100,progress||0))}%"></i></div><div class="split tiny"><span>Начальный: ${initial} кг</span><span>Цель: ${goal} кг</span></div></div>`:""}` }
function historyRows(items){if(!items.length)return empty("Записей пока нет.");const row=x=>`<div class="history-item"><span class="date">${fmt(x.date)}</span><strong>${esc(x.title)}</strong><p>${esc(x.desc||"")}</p></div>`;return `<div class="history-list">${row(items[0])}${items.length>1?`<details class="history-more"><summary>Показать все записи <span>${items.length-1}</span></summary><div class="history-list history-list-more">${items.slice(1).map(row).join("")}</div></details>`:""}</div>`}
function weightHistoryRows(items){if(!items.length)return empty("Записей пока нет.");const row=x=>`<div class="history-item weight-history-item"><div><span class="date">${fmt(x.date)}</span><strong>${esc(x.value)} кг</strong><p>Измерение веса</p></div><button type="button" class="weight-delete" data-action="deleteweight:${x.id}" aria-label="Удалить измерение веса" title="Удалить запись">×</button></div>`;return `<div class="history-list">${row(items[0])}${items.length>1?`<details class="history-more"><summary>Показать все записи <span>${items.length-1}</span></summary><div class="history-list history-list-more">${items.slice(1).map(row).join("")}</div></details>`:""}</div>`}
function profile(){let p=data.profile;return `<div class="section-head"><div><div class="eyebrow">ЛИЧНЫЙ КАБИНЕТ</div><h1>Профиль</h1></div></div><section class="card wide"><div class="split"><div class="split"><div class="profile-avatar">${p.avatar?`<img src="${p.avatar}" alt="">`:"◉"}</div><div><div class="metric" style="font-size:20px">${esc(p.name||"Atlant")}</div><div class="tiny">ATLANT ATHLETE</div></div></div><label class="pill">Фото<input id="avatarInput" type="file" accept="image/*" hidden></label></div><div class="grid" style="margin-top:17px"><div><div class="tiny">Начальный вес</div><strong>${p.initialWeight||"—"} кг</strong></div><div><div class="tiny">Текущий вес</div><strong>${latestWeight()} кг</strong></div><div><div class="tiny">Тренировки</div><strong class="green">${activeWorkoutCount()}</strong></div><div><div class="tiny">Серия</div><strong class="gold">${streak()} дней</strong></div><div><div class="tiny">Цели выполнены</div><strong class="blue">${goalMilestones()}</strong></div></div>${btn("Редактировать профиль","editprofile")}</section><section class="card wide" style="margin-top:12px"><div class="card-title">Цели и нормы</div>${["kcal","protein","fat","carbs","water","weight"].map(k=>`<div class="field"><label>${{kcal:"Калории, ккал",protein:"Белки, г",fat:"Жиры, г",carbs:"Углеводы, г",water:"Вода, мл",weight:"Целевой вес, кг"}[k]}</label><input type="number" step="any" data-goal="${k}" value="${data.goals[k]||""}" placeholder="Задать цель"></div>`).join("")}<button class="primary" data-action="savegoals">Сохранить цели</button></section><section class="card wide" style="margin-top:12px"><div class="card-title">Приложение</div><div class="split"><span>Тема</span><div class="segmented"><button data-theme="dark" class="${p.theme==="dark"?"active":""}">Dark</button><button data-theme="light" class="${p.theme==="light"?"active":""}">White</button></div></div><div class="card-title" style="margin-top:20px">Резервная копия</div><div class="actions">${btn("Экспорт данных","export","primary")}<label class="secondary">Импорт данных<input id="importInput" type="file" accept=".json,application/json" hidden></label></div><div class="card-title" style="margin-top:20px">О приложении</div><div class="tiny">ATLANT WORKOUT · Version 1.0.0 · Developer: Atlant</div><div class="tiny" style="margin-top:8px">Telegram: <a href="https://t.me/aatlant" target="_blank" rel="noopener" style="color:inherit">@aatlant</a></div></section>`}
function render(){document.documentElement.classList.toggle("light",data.profile.theme==="light");$("#todayLabel").textContent=new Date().toLocaleDateString("ru-RU",{day:"numeric",month:"short",year:"numeric"}).toUpperCase();let pages={dashboard,training,records,tournaments,calendar,statistics,profile};if(!pages[tab])tab="dashboard";$("#view").innerHTML=pages[tab]();decorate(tab,data);notify(lastMessage,level);const buttons=$$("#tabbar button[data-tab]");let activeIndex=0;buttons.forEach((b,i)=>{const active=b.dataset.tab===tab;b.classList.toggle("active",active);b.setAttribute("aria-current",active?"page":"false");if(active)activeIndex=i});const indicator=$(".tab-indicator");if(indicator)indicator.style.transform=`translateX(${activeIndex*100}%)`;}
function toast(s){let t=$("#toast");t.textContent=s;t.classList.add("show");clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.classList.remove("show"),2200)}
function closeModal(){$("#modalRoot").innerHTML=""}
function modal(title,body,submit="Сохранить"){let root=$("#modalRoot");root.innerHTML=`<div class="modal-backdrop"><div class="modal"><h2>${title}</h2><form id="modalForm">${body}<div class="modal-actions"><button type="button" class="secondary" data-action="close">Отмена</button><button class="primary" type="submit">${submit}</button></div></form></div></div>`;root.querySelector(".modal-backdrop").addEventListener("click",e=>{if(e.target.classList.contains("modal-backdrop"))closeModal()})}
const field=(label,name,type="text",value="",extra="")=>`<div class="field"><label>${label}</label><input name="${name}" type="${type}" value="${esc(value)}" ${extra}></div>`;
function exerciseField(x={}){return `<div class="exercise-row" data-exrow><div class="field exercise-name"><label>Упражнение</label><input name="exname" value="${esc(x.name||"")}" required placeholder="Название"></div><div class="exercise-inputs"><div class="field"><label>Сеты</label><input name="sets" type="number" min="1" value="${x.sets||3}"></div><div class="field"><label>Повт.</label><input name="reps" type="number" min="1" value="${x.reps||""}"></div><div class="field"><label>Кг</label><input name="weight" type="number" min="0" step="any" value="${x.weight||""}"></div></div></div>`}
function finishWorkout(w){
  const sets=w.exercises.flatMap(x=>x.setsData||[x]),done=sets.filter(s=>s.done).length;
  if(!done){toast('Отметь хотя бы один выполненный сет');return}
  w.total=sets.length;w.doneCount=done;w.percent=Math.max(1,Math.round(done/sets.length*100));w.completed=true;w.completedAt=new Date().toISOString();if(!data.completedGoals.some(x=>x.id==="workout-"+w.id))data.completedGoals.push({id:"workout-"+w.id,type:"workout",date:w.date});save();toast("Тренировка завершена · "+w.percent+"%");closeModal();render()}
function openAction(action){if(loading)return;queueMicrotask(()=>modalTip(action.split(":")[0]));let [act,id]=action.split(":");if(act==="close"){closeModal();return}
if(act==="program"){modal("Новая программа",field("Название программы","name")+field("Группа мышц","muscle")+`<div class="field"><label>Дни тренировок</label><div class="weekday-picks">${days.map((d,i)=>`<label><input type="checkbox" name="days" value="${i}"><span>${d}</span></label>`).join("")}</div></div><label class="checkline"><input type="checkbox" name="repeat" checked> Повторять еженедельно</label>`);$("#modalForm").onsubmit=e=>{e.preventDefault();let f=new FormData(e.target),ds=f.getAll("days").map(Number);if(!f.get("name")||!ds.length){toast("Укажи название и дни");return}data.programs.push({id:uid(),name:f.get("name"),muscle:f.get("muscle"),days:ds,repeat:f.has("repeat"),exercises:[]});save();closeModal();render()};return}
if(act==="editprogram"){let p=data.programs.find(x=>x.id===id);if(!p)return;let ex=p.exercises.length?p.exercises:[{}];modal("Изменить программу",field("Название","name","text",p.name)+field("Группа мышц","muscle","text",p.muscle)+`<div class="field"><label>Дни тренировок</label><div class="weekday-picks">${days.map((d,i)=>`<label><input type="checkbox" name="days" value="${i}" ${p.days.includes(i)?"checked":""}><span>${d}</span></label>`).join("")}</div></div><label class="checkline"><input type="checkbox" name="repeat" ${p.repeat!==false?"checked":""}> Повторять еженедельно</label><div class="field"><label>Упражнения программы</label><div id="exerciseFields">${ex.map(exerciseField).join("")}</div>${btn("+ Добавить упражнение","addexercise")}</div><button type="button" class="secondary" data-action="deleteprogram:${id}">Удалить программу</button>`);$("#modalForm").onsubmit=e=>{e.preventDefault();let f=new FormData(e.target),ds=f.getAll("days").map(Number),exercises=[...e.target.querySelectorAll("[data-exrow]")].map(row=>({name:row.querySelector('[name="exname"]').value.trim(),sets:num(row.querySelector('[name="sets"]').value),reps:num(row.querySelector('[name="reps"]').value),weight:num(row.querySelector('[name="weight"]').value)})).filter(x=>x.name);if(!ds.length){toast("Выбери хотя бы один день");return}p.name=f.get("name").trim();p.muscle=f.get("muscle");p.days=ds;p.repeat=f.has("repeat");p.exercises=exercises;save();closeModal();render();toast("Программа сохранена")};return}
if(act==="deleteprogram"){data.programs=data.programs.filter(x=>x.id!==id);save();closeModal();render();return}
if(act==="start"||act==="repeat"){let p=data.programs.find(x=>x.id===id);if(!p)return;let ex=p.exercises.length?p.exercises:[{}];modal("Тренировка · "+esc(p.name),field("Название тренировки","name","text",p.name)+field("Дата","date","date",today())+`<div class="field"><label>Упражнения</label><div id="exerciseFields">${ex.map(exerciseField).join("")}</div>${btn("+ Упражнение","addexercise")}</div>`,"Добавить тренировку");$("#modalForm").onsubmit=e=>{e.preventDefault();let f=new FormData(e.target),checks=[...e.target.querySelectorAll("[data-exrow]")].map(row=>({name:row.querySelector('[name="exname"]').value,sets:num(row.querySelector('[name="sets"]').value),reps:num(row.querySelector('[name="reps"]').value),weight:num(row.querySelector('[name="weight"]').value),done:false,setsData:Array.from({length:Math.max(1,num(row.querySelector('[name="sets"]').value)||1)},()=>({weight:num(row.querySelector('[name="weight"]').value),reps:num(row.querySelector('[name="reps"]').value),done:false}))}));if(!checks.length||checks.some(x=>!x.name.trim())){toast("Добавь название каждого упражнения");return}if(!p.exercises.length)p.exercises=checks.map(({name,sets,reps,weight})=>({name,sets,reps,weight}));let w={id:uid(),programId:p.id,name:f.get("name"),date:f.get("date")||today(),exercises:checks,total:checks.length,doneCount:0,percent:0,completed:false};data.workouts.push(w);save();closeModal();tab="training";render();openAction("manage:"+w.id)};return}
if(act==="addexercise"){let box=$("#exerciseFields");if(box)box.insertAdjacentHTML("beforeend",exerciseField({}));return}
if(act==="manage"){window.activeWorkoutId=id;let w=data.workouts.find(x=>x.id===id);if(!w)return;w.exercises.forEach(x=>{if(!Array.isArray(x.setsData))x.setsData=Array.from({length:Math.max(1,num(x.sets)||1)},()=>({weight:num(x.weight),reps:num(x.reps),done:false}))});const counts=()=>({done:w.exercises.reduce((a,x)=>a+x.setsData.filter(s=>s.done).length,0),total:w.exercises.reduce((a,x)=>a+x.setsData.length,0)});let c=counts(),pc=c.total?Math.round(c.done/c.total*100):0;const setRows=(x,i)=>`<section class="work-exercise"><div class="split"><strong>${esc(x.name)}</strong><span class="tiny">${x.setsData.filter(s=>s.done).length}/${x.setsData.length}</span></div><div class="set-table"><div class="set-head"><span>СЕТ</span><span>ПРЕД.</span><span>КГ</span><span>ПОВТ.</span><span>✓</span></div>${x.setsData.map((s,j)=>`<div class="set-row"><strong>${j+1}</strong><span class="set-prev">—</span><input aria-label="Вес" type="number" min="0" step="any" data-set-weight="${i}:${j}" value="${s.weight??""}"><input aria-label="Повторения" type="number" min="0" data-set-reps="${i}:${j}" value="${s.reps??""}"><label class="set-check"><input type="checkbox" data-set-done="${i}:${j}" ${s.done?"checked":""}></label></div>`).join("")}</div><button type="button" class="secondary add-set" data-action="addset:${i}">+ Добавить сет</button></section>`;modal("Тренировка · "+esc(w.name),`<div class="split"><strong>Выполнение</strong><strong id="workPct">${pc}%</strong></div><div class="progress"><i id="workBar" style="width:${pc}%"></i></div><div class="tiny" id="setCount">${c.done} из ${c.total} сетов выполнено</div><div class="workout-editor">${w.exercises.map(setRows).join("")}</div>${btn("Удалить тренировку","deleteworkout:"+w.id)}`,"Завершить тренировку");const refresh=()=>{let z=counts(),v=z.total?Math.round(z.done/z.total*100):0;$("#workPct").textContent=v+"%";$("#workBar").style.width=v+"%";$("#setCount").textContent=`${z.done} из ${z.total} сетов выполнено`;save()};$$("[data-set-done]").forEach(el=>el.addEventListener("change",()=>{let [i,j]=el.dataset.setDone.split(":").map(Number);w.exercises[i].setsData[j].done=el.checked;
if(w.completed&&!counts().done){w.exercises[i].setsData[j].done=true;el.checked=true;toast("Оставь хотя бы один выполненный сет");return}refresh()}));$$("[data-set-weight],[data-set-reps]").forEach(el=>el.addEventListener("change",()=>{let key=el.dataset.setWeight||el.dataset.setReps,[i,j]=key.split(":").map(Number);w.exercises[i].setsData[j][el.dataset.setWeight?"weight":"reps"]=num(el.value);save()}));$("#modalForm").onsubmit=e=>{e.preventDefault();let z=counts();if(!z.done){toast('Отметь хотя бы один выполненный сет');return}w.exercises.forEach(x=>x.done=x.setsData.every(s=>s.done));finishWorkout(w)};return}
if(act==="addset"){let i=Number(id),w=data.workouts.find(x=>x.id===window.activeWorkoutId);if(!w)return;w.exercises[i].setsData.push({weight:num(w.exercises[i].weight),reps:num(w.exercises[i].reps),done:false});save();openAction("manage:"+w.id);return}
if(act==="editrecord"){let r=data.records.find(x=>x.id===id);if(!r)return;modal("Изменить рекорд",field("Название","name","text",r.name)+field("Значение","value","number",r.value,"required step='any'")+`<div class="field"><label>Единица</label><select name="unit">${["кг","сек","мин","м"].map(v=>`<option ${r.unit===v?"selected":""}>${v}</option>`).join("")}</select></div>`+field("Дата","date","date",r.date)+`<div class="field"><label>Заметка</label><textarea name="note">${esc(r.note||"")}</textarea></div><button type="button" class="secondary" data-action="deleterecord:${id}">Удалить рекорд</button>`);$("#modalForm").onsubmit=e=>{e.preventDefault();let f=new FormData(e.target);Object.assign(r,{name:f.get("name"),value:num(f.get("value")),unit:f.get("unit"),date:f.get("date"),note:f.get("note")});save();closeModal();render()};return}
if(act==="deleterecord"){data.records=data.records.filter(x=>x.id!==id);save();closeModal();render();return}
if(act==="record"){modal("Новый рекорд",field("Название","name")+field("Значение","value","number","", "required step='any'")+`<div class="field"><label>Единица</label><select name="unit"><option>кг</option><option>сек</option><option>мин</option><option>м</option></select></div>`+field("Дата","date","date",today())+`<div class="field"><label>Заметка</label><textarea name="note"></textarea></div>`);$("#modalForm").onsubmit=e=>{e.preventDefault();let f=new FormData(e.target);data.records.push({id:uid(),name:f.get("name"),value:num(f.get("value")),unit:f.get("unit"),date:f.get("date")||today(),note:f.get("note")});save();closeModal();render()};return}
if(act==="tournament"){modal("Добавить турнир",field("Название","name")+field("Дата","date","date",today())+field("Дисциплина","discipline")+field("Год","year","number",new Date().getFullYear())+field("Весовая категория","weight")+`<div class="field"><label>Место</label><select name="place"><option value="0">Не указано</option><option value="1">1 место · золото</option><option value="2">2 место · серебро</option><option value="3">3 место · бронза</option></select></div>`+field("Город","city"));$("#modalForm").onsubmit=e=>{e.preventDefault();let f=new FormData(e.target);data.tournaments.push({id:uid(),name:f.get("name"),date:f.get("date")||today(),discipline:f.get("discipline"),year:f.get("year"),weight:f.get("weight"),place:num(f.get("place")),city:f.get("city")});save();closeModal();render()};return}
if(act==="edittournament"){let t=data.tournaments.find(x=>x.id===id);if(!t)return;modal("Изменить турнир",field("Название","name","text",t.name)+field("Дата","date","date",t.date)+field("Дисциплина","discipline","text",t.discipline)+field("Год","year","number",t.year)+field("Весовая категория","weight","text",t.weight)+`<div class="field"><label>Место</label><select name="place">${[0,1,2,3].map(v=>`<option value="${v}" ${t.place===v?"selected":""}>${["Не указано","Золото","Серебро","Бронза"][v]}</option>`).join("")}</select></div>`+field("Город","city","text",t.city)+`<button type="button" class="secondary" data-action="deletetournament:${id}">Удалить турнир</button>`);$("#modalForm").onsubmit=e=>{e.preventDefault();let f=new FormData(e.target);Object.assign(t,{name:f.get("name"),date:f.get("date"),discipline:f.get("discipline"),year:f.get("year"),weight:f.get("weight"),place:num(f.get("place")),city:f.get("city")});save();closeModal();render()};return}
if(act==="deletetournament"){data.tournaments=data.tournaments.filter(x=>x.id!==id);save();closeModal();render();return}
if(act==="food"){modal("Добавить еду",field("Название продукта / приёма пищи","name")+field("Калории, ккал","kcal","number","", "min='0'")+field("Белки, г","protein","number","", "min='0'")+field("Жиры, г","fat","number","", "min='0'")+field("Углеводы, г","carbs","number","", "min='0'")+field("Дата","date","date",today()));$("#modalForm").onsubmit=e=>{e.preventDefault();let f=new FormData(e.target);data.foods.push({id:uid(),name:f.get("name"),kcal:num(f.get("kcal")),protein:num(f.get("protein")),fat:num(f.get("fat")),carbs:num(f.get("carbs")),date:f.get("date")||today()});save();closeModal();checkGoal("food",f.get("date")||today());render()};return}
if(act==="water"){modal("Добавить воду",field("Объём, мл","ml","number",data.settings.quickWater,"required min='1'")+field("Дата","date","date",today())+`<div class="actions">${[150,250,330,500].map(v=>`<button type="button" class="pill" data-water="${v}">${v} мл</button>`).join("")}</div>`);$$("[data-water]").forEach(b=>b.onclick=()=>{$('#modalForm [name="ml"]').value=b.dataset.water});$("#modalForm").onsubmit=e=>{e.preventDefault();let f=new FormData(e.target),ml=num(f.get("ml"));if(!ml)return;data.waters.push({id:uid(),ml,date:f.get("date")||today()});data.settings.quickWater=ml;save();closeModal();checkGoal("water",f.get("date")||today());render()};return}
if(act==="weight"){modal("Добавить вес",field("Вес, кг","value","number","", "required step='any' min='1'")+field("Дата","date","date",today()));$("#modalForm").onsubmit=e=>{e.preventDefault();let f=new FormData(e.target),value=num(f.get("value"));if(!value)return;data.weights.push({id:uid(),value,date:f.get("date")||today()});if(!data.profile.initialWeight)data.profile.initialWeight=value;save();closeModal();render()};return}
if(act==="editprofile"){modal("Профиль",field("Имя","name","text",data.profile.name)+field("Начальный вес, кг","initialWeight","number",data.profile.initialWeight));$("#modalForm").onsubmit=e=>{e.preventDefault();let f=new FormData(e.target);data.profile.name=String(f.get("name")).trim().slice(0,100)||"Atlant";data.profile.initialWeight=f.get("initialWeight");save();closeModal();render()};return}
if(act==="savegoals"){ $$("[data-goal]").forEach(x=>data.goals[x.dataset.goal]=x.value.trim()===""?"":num(x.value));data.settings.goalsConfigured=true;save();toast("Цели обновлены");render();return}
if(act==="export"){AtlantBackup.download(data);return}
if(act==="foodhistory"||act==="waterhistory"||act==="weighthistory"){tab="statistics";render();let title={foodhistory:"История питания",waterhistory:"История воды",weighthistory:"История веса"}[act],arr=act==="foodhistory"?data.foods:act==="waterhistory"?data.waters:data.weights;let html=arr.slice().sort((a,b)=>b.date.localeCompare(a.date)).map(x=>({date:x.date,title:act==="foodhistory"?x.name:act==="waterhistory"?x.ml+" мл":x.value+" кг",desc:act==="foodhistory"?`${x.kcal} ккал · Б ${x.protein} · Ж ${x.fat} · У ${x.carbs}`:act==="waterhistory"?"Вода":"Измерение веса"}));$("#view").insertAdjacentHTML("beforeend",`<section class="card wide" style="margin-top:12px"><div class="card-title">${title}</div>${historyRows(html)}</section>`);return}
if(act==="deleteweight"){if(!window.confirm("Удалить это измерение веса?"))return;data.weights=data.weights.filter(x=>x.id!==id);save();render();return}
 if(act==="deleteworkout"){if(!confirm("Удалить тренировку и её отметку о выполнении?"))return;data.workouts=data.workouts.filter(x=>x.id!==id);data.completedGoals=data.completedGoals.filter(x=>x.id!=="workout-"+id);closeModal();save();render();return}
}
function checkGoal(type,date=today()){let id=type+date;let ok=type==="water"?num(data.goals.water)>0&&sum(data.waters,"ml",date)>=data.goals.water:(()=>{let f=foodTotals(date);return ["kcal","protein","fat","carbs"].every(k=>f[k]>=data.goals[k]&&data.goals[k]>0)})();if(ok&&!data.completedGoals.some(x=>x.id===id)){data.completedGoals.push({id,type,date});save();toast(type==="water"?"Цель по воде достигнута":"Цели питания достигнуты")}}
$("#tabbar").addEventListener("click",e=>{if(loading)return;let b=e.target.closest("[data-tab]");if(b){tab=b.dataset.tab;render()}});
document.addEventListener("click",e=>{let a=e.target.closest("[data-action]");if(a){let act=a.dataset.action;if(act==="prevmonth"){calDate.setMonth(calDate.getMonth()-1,1);render();return}if(act==="nextmonth"){calDate.setMonth(calDate.getMonth()+1,1);render();return}if(act==="today"){calDate=new Date();selectedDate=today();render();return}if(act==="applyperiod"){customStart=$("#startDate").value;customEnd=$("#endDate").value;render();return}openAction(act);return}let d=e.target.closest("[data-date]");if(d){selectedDate=d.dataset.date;render();return}let p=e.target.closest("[data-period]");if(p){period=p.dataset.period;render();return}let th=e.target.closest("[data-theme]");if(th){data.profile.theme=th.dataset.theme;save();render();return}let wr=e.target.closest("[data-weight-range]");if(wr){weightRange=Number(wr.dataset.weightRange)===7?7:30;render();return}let ser=e.target.closest("[data-series]");if(ser){let k=ser.dataset.series;chartVisible.has(k)?chartVisible.delete(k):chartVisible.add(k);render();return}});
document.addEventListener("input",e=>{if(e.target.id==="tournamentSearch"){let pos=e.target.selectionStart;window.tournamentQuery=e.target.value;let v=e.target.value;render();let el=$("#tournamentSearch");el.focus();el.setSelectionRange(pos,pos)}});
document.addEventListener("change",e=>{if(e.target.id==="avatarInput"&&e.target.files[0]){let file=e.target.files[0],forOwner=owner,reader=new FileReader();reader.onload=()=>{let img=new Image();img.onload=()=>{if(loading||owner!==forOwner)return;let c=document.createElement("canvas"),scale=Math.min(1,500/Math.max(img.width,img.height));c.width=img.width*scale;c.height=img.height*scale;c.getContext("2d").drawImage(img,0,0,c.width,c.height);data.profile.avatar=c.toDataURL("image/jpeg",.78);save();render()};img.src=reader.result};reader.readAsDataURL(file)}if(e.target.id==="importInput"&&e.target.files[0]){const file=e.target.files[0];e.target.value="";importWorkout(file)}});
$("#modalRoot").addEventListener("click",e=>{if(e.target.classList.contains("modal-backdrop"))closeModal()});

startCloud();
})();