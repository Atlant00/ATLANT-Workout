'use strict';
function cloud(){
 const state={users:new Map(),profiles:new Map(),finance:new Map(),workout:new Map(),tokens:new Map(),mail:[],changes:0,log:[],reject:false};
 const uuid=require('node:crypto').randomUUID;
 function issue(user){
   const b=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
   const token=b({typ:'JWT',alg:'HS256'})+'.'+b({sub:user.id,role:'authenticated',exp:Math.floor(Date.now()/1000)+3600,session_id:uuid()})+'.ZGVtbw';
   state.tokens.set(token,user);
   return {access_token:token,token_type:'bearer',expires_in:3600,refresh_token:uuid(),user};
 }
 state.issue=issue;
 state.route=async route=>{
   const req=route.request(),u=new URL(req.url()),p=u.pathname,method=req.method();
   if(u.origin===base||u.hostname==='127.0.0.1')return route.continue();
   if(u.hostname!=='oxincivuxcponxqissca.supabase.co')return route.abort();
   const headers={'access-control-allow-origin':base,'access-control-allow-methods':'GET,POST,OPTIONS,PATCH,PUT','access-control-allow-headers':req.headers()['access-control-request-headers']||'*','access-control-expose-headers':'Content-Range'};
   const send=(v,status=200)=>route.fulfill({status,headers,json:v});
   if(method==='OPTIONS')return route.fulfill({status:204,headers});
   const body=req.postData()?req.postDataJSON():{};
   const token=req.headers().authorization?.split(' ')[1],user=state.tokens.get(token);
   state.log.push(method+' '+p);
   if(p==='/auth/v1/signup'){
     const x={id:uuid(),email:body.email,role:'authenticated',aud:'authenticated',user_metadata:body.data||{},app_metadata:{provider:'email'},created_at:new Date().toISOString()};
     state.users.set(body.email,{user:x,password:body.password});return send(issue(x));
   }
   if(p==='/auth/v1/token'){
     const x=state.users.get(body.email);
     return x&&body.password===x.password?send(issue(x.user)):send({message:'Invalid login credentials'},400);
   }
   if(p==='/auth/v1/recover'){state.mail.push([body.email,u.searchParams.get('redirect_to')]);return send({})}
   if(!user||state.reject)return send({message:'Invalid session'},401);
   const id=user.id;
   if(p==='/auth/v1/user'){
     if(method==='PUT'){state.users.get(user.email).password=body.password;state.changes++}
     return send(user);
   }
   if(p==='/auth/v1/logout'){state.tokens.delete(token);return route.fulfill({status:204,headers})}
   const shared=state.profiles.get(id);
   if(p.includes('/rpc/')){
     if(body.p_owner!==id)return send({message:'wrong owner'},403);
     const row=state.workout.get(id)||{revision:0,payload:null};
     if(p.endsWith('save_workout')){
       if(row.revision!==body.p_revision||(shared?.revision||0)!==body.p_profile_revision)return send({code:'PT409',message:'version_conflict'},409);
       row.payload=body.p_payload;row.revision++;row.updated_at=new Date().toISOString();state.workout.set(id,row);
       state.profiles.set(id,{display_name:body.p_name,avatar:body.p_avatar,revision:(shared?.revision||0)+1});
     }
     const prof=state.profiles.get(id);
     return send({...row,display_name:prof?.display_name||'Atlant',avatar:prof?.avatar||'',profile_revision:prof?.revision||0});
   }
   const db=p.endsWith('/profiles')?state.profiles:p.endsWith('/finance_state')?state.finance:null;
   if(!db)return send({message:'unexpected path'},404);
   const current=db.get(id);
   if(method!=='POST'&&u.searchParams.get('user_id')!=='eq.'+id)return send({message:'missing filter'},403);
   if(method==='GET')return send(current?[current]:[]);
   if((method==='POST'&&current)||(method==='PATCH'&&u.searchParams.get('revision')!=='eq.'+current?.revision))return send({message:'revision conflict'},409);
   const next={...body,revision:(current?.revision||0)+1};
   db.set(id,next);return send(next);
 };
 return state;
}
const pw=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs');
 const engine=process.env.ENGINE,base='http://127.0.0.1:8765';
 let browser,passed=0,failed=0;
 const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
 const marker='Demo-Saved',secret='demo-archive-password-123',password='mock-account-123';
 const log=(...args)=>console.log('QA',engine,...args);
 const valid={
 Finance:{version:1,profile:marker,light:false,tx:[],goals:[],accounts:[{id:'one',name:'DemoAccount',value:12500}],fixed:[],cats:[]},
 Workout:{version:2,profile:{name:marker,initialWeight:'',avatar:'',theme:'dark',language:'ru'},programs:[],workouts:[],records:[],tournaments:[],weights:[],foods:[],waters:[],goals:{kcal:'',protein:'',fat:'',carbs:'',water:'',weight:''},completedGoals:[],settings:{quickWater:250}}
 };
 async function wait(fn,ms=8500){
 const t=Date.now();while(!await fn()){if(Date.now()-t>ms)throw Error('timeout '+String(fn).slice(0,115));await sleep(100)}
 }
 async function run(name,title,test){
 const server=cloud(),errors=[],dialogs=[],contexts=[];
 const w=name==='Workout';
 async function device(path=name,existing=null,w=path==="Workout"){
   const c=existing||await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce',acceptDownloads:true});
   if(!existing){contexts.push(c);if(engine==='webkit'){
       await c.exposeFunction('fixtureAPI',async x=>{
         let reply;
         await server.route({request:()=>({url:()=>x.url,method:()=>x.method,headers:()=>x.headers,postData:()=>x.body,postDataJSON:()=>JSON.parse(x.body)}),fulfill:v=>{reply=v},abort:()=>{throw Error('blocked')}});
         return reply;
       });
       await c.addInitScript(function fetchBridge(){
 const native=window.fetch.bind(window);
 window.fetch=async (input,init)=>{
   const request=new Request(input,init);
   const target=new URL(request.url);
   if(target.origin===location.origin||target.protocol==='blob:')return native(input,init);
   if(target.hostname!=='oxincivuxcponxqissca.supabase.co')throw new Error('test blocks offsite traffic');
   const reply=await window.fixtureAPI({url:target.href,method:request.method,headers:Object.fromEntries(request.headers),body:await request.text()});
   return new Response(reply.status===204?null:JSON.stringify(reply.json),{status:reply.status,headers:{'content-type':'application/json'}});
 };
});
     }
     await c.route('**/*',server.route)}
   const p=await c.newPage();p.setDefaultTimeout(9500);
     p.on('requestfailed',r=>{if(!r.url().includes('server-probe'))log('REQUEST_FAILED',name,new URL(r.url()).pathname,r.failure()?.errorText?.slice(0,100))});
     p.on('console',m=>{if(m.type()==='error')log('BROWSER',name,m.text().split('?')[0].slice(0,135))});
   p.on('pageerror',err=>errors.push(err.message.slice(0,140)));
   p.on('dialog',async d=>{dialogs.push(d.message());await d.accept()});
   const click=s=>p.locator(s).first().click(),fill=(s,v)=>p.locator(s).first().fill(v);
   const action=k=>`[data-${w?'action':'a'}="${k}"]`;
   const gotoProfile=()=>click(w?'[data-tab=profile]':'[data-a="go:4"]');
   const ready=async()=>{await p.locator('#splash').waitFor({state:'detached'});await p.locator('nav button').first().waitFor()};
   const edit=async value=>{
     await click(action(w?'editprofile':'profile'));await fill('form [name=name]',value);await click('form button.primary')
   };
   const content=()=>p.locator('main').innerText();
   const open=async(url=base+'/'+path+'/')=>{await p.goto(url);await ready()};
   const reload=async()=>{await p.reload();await ready()};
   const restore=async obj=>p.locator(w?'#importInput':'#backup').setInputFiles({name:'data.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(obj))});
   const auth=async(email,signup=true,pw=password)=>{
     await gotoProfile();
     if(w)await p.locator('.atl-account button').getByText(signup?'Регистрация':'Войти',{exact:true}).click();
     else await click(action('cloud:'+(signup?'signup':'login')));
     if(w&&signup)await fill('[name=display_name]','NewUser');
     await fill('form [name=email]',email);await fill('form [name=password]',pw);await click('form button.primary');
     await wait(()=>server.log.some(x=>x.endsWith(signup?'/signup':'/token')));
     if(w)await wait(()=>server.log.includes('POST /rest/v1/rpc/load_workout'));
     await wait(()=>server.log.some(x=>x.endsWith(w?'load_workout':'finance_state')));await sleep(500);
     await ready();await gotoProfile();await wait(async()=>(await content()).includes(email));await sleep(500);
   };
   return {w,c,p,click,fill,action,gotoProfile,edit,ready,open,reload,restore,content,auth};
 }
 try{
   const d=await device();
   await test(d,{server,device,dialogs});
   assert.equal(errors.length,0,errors.join(' '));
   passed++;log('PASS',name,title);
 }catch(e){failed++;log('FAIL',name,title,String(e.message).split('\n').slice(0,3).join(' ').slice(0,300),e.stack?.split('\n').filter(x=>x.includes('checks.cjs')).slice(0,2).join(' '),'errors',JSON.stringify(errors.slice(0,2)),'last',server.log.slice(-6).join(','))}
 finally{for(const c of contexts)await c.close()}
 }
 async function ui(d){
 const {w,p,open}=d;await open();
 assert(await p.evaluate(()=>!!navigator.serviceWorker&&!!crypto.subtle));
 for(const width of [320,390,430]){
   await p.setViewportSize({width,height:844});
   const z=await p.evaluate(w=>{
     let times=[],over=[];
     const selectors=w?['training','records','tournaments','calendar','statistics','profile','dashboard'].map(t=>`[data-tab="${t}"]`):[1,2,3,4,0].map(t=>`[data-a="go:${t}"]`);
     for(let repeat=0;repeat<3;repeat++)for(const s of selectors){
       const t=performance.now();document.querySelector(s).click();
       if(!document.querySelector('main').innerText.trim())throw Error('Empty panel '+s);
       if(document.documentElement.scrollWidth>innerWidth+1)over.push(s);
       times.push(performance.now()-t);
     }
     times.sort((a,b)=>a-b);
     return {max:times.at(-1),p95:times[Math.ceil(times.length*.95)-1],over:[...new Set(over)]};
   },w);
   log('METRIC',w?'Workout':'Finance',width,JSON.stringify(z));assert.equal(z.over.length,0);
 }
 }
 async function offline(d){
 const {p,c,w,open,edit,gotoProfile,content,reload}=d;
 await open();await gotoProfile();await edit(marker);await wait(async()=>(await content()).includes(marker));
 await p.waitForFunction(()=>!!navigator.serviceWorker.controller);
 await c.setOffline(true);
 try{await reload();await gotoProfile();assert((await content()).includes(marker));await edit('OfflineEDIT');await wait(async()=>(await content()).includes('OfflineEDIT'))}
 finally{await c.setOffline(false)}
 await reload();await gotoProfile();assert((await content()).includes('OfflineEDIT'));
 }
 async function update(d){
 const {p,w,open,edit,gotoProfile,content,reload}=d,dir='site/upgrade-'+(w?'Workout':'Finance');
 fs.mkdirSync(dir,{recursive:true});
 const copy=(from,files)=>{for(const f of files)fs.copyFileSync(from+'/'+f,dir+'/'+f)};
 copy(w?'..':'previous-finance',['app.js','index.html','atlas.webp','intro.css','atlantic.jpg','manifest.webmanifest',w?'styles.css':'icon.png']);
 await open(base+'/'+dir.slice(5)+'/');await gotoProfile();await edit(marker);
 await wait(async()=>(await content()).includes(marker));await sleep(350);
 const from=w?'site/Workout':'site/Finance';copy(from,fs.readdirSync(from));
 await p.goto(base+'/'+dir.slice(5)+'/index.html?v=rc');await d.ready();
 assert(await p.evaluate(()=>!!window.AtlantBackup));await gotoProfile();assert((await content()).includes(marker));
 }

async function backup(d,{dialogs}){
 const {w,p,open,click,action,fill,restore,gotoProfile,content,edit}=d;
 await open();await gotoProfile();await edit('Previous');await wait(async()=>(await content()).includes('Previous'));
 await restore(valid[w?'Workout':'Finance']);await wait(async()=>(await content()).includes(marker));await wait(async()=>(await content()).includes('Копия до импорта'));
 await click(action('export'));
 await fill('.rc-dialog [name=secret]',secret);await fill('.rc-dialog [name=repeat]',secret);await click('.rc-dialog button[type=submit]');
 const link=p.locator('.rc-dialog a');await link.waitFor();
 const [download]=await Promise.all([p.waitForEvent('download'),link.click()]);const encoded=fs.readFileSync(await download.path(),'utf8');
 const obj=JSON.parse(encoded);assert(!encoded.includes(marker));assert.equal(obj.cipher,'AES-256-GCM');
 await click('.rc-dialog button');await edit('Later');await wait(async()=>(await content()).includes('Later'));
 for(const pwd of ['wrong-password-here',secret]){
   const count=dialogs.length;await restore(obj);await fill('.rc-dialog [name=secret]',pwd);await click('.rc-dialog button[type=submit]');
   if(pwd!==secret){
     if(w)await p.waitForFunction(()=>document.querySelector('#toast').textContent.includes('Проверь пароль'));
     else await wait(()=>dialogs.length>count);
     assert((await content()).includes('Later'));
   }else await wait(async()=>(await content()).includes(marker));
 }
 const count=dialogs.length;await restore({version:1,profile:'Invalid'});
 if(w)await p.waitForFunction(()=>document.querySelector('#toast').textContent.includes('Проверь пароль'));
 else await wait(()=>dialogs.length>count);
 assert((await content()).includes(marker));
 }
 async function tabs(d,{device,dialogs}){
 await d.open();const b=await device('Finance',d.c);await b.open();
 await d.gotoProfile();await b.gotoProfile();
 await d.edit('FirstTab');await wait(async()=>(await d.content()).includes('FirstTab'));
 await b.edit('SecondTab');await wait(()=>dialogs.some(t=>t.includes('вкладке')));
 await b.reload();await b.gotoProfile();assert((await b.content()).includes('FirstTab'));
 }
 async function cloudFlow(d,{server,device}){
 const {w,p,open,auth,edit,content,click,action,gotoProfile}=d;
 const email='first@example.invalid',email2='second@example.invalid';
 await open();await auth(email);
 await edit('UserOne');await wait(()=>server.profiles.values().next().value?.display_name==='UserOne');
 const b=await device(w?'Workout':'Finance');await b.open();await b.auth(email,false);
 await wait(async()=>(await b.content()).includes('UserOne'));
 await b.edit('FromSecond');await wait(()=>server.profiles.values().next().value?.display_name==='FromSecond');
 await d.reload();await gotoProfile();await wait(async()=>(await content()).includes('FromSecond'));
 if(w)await p.getByRole('button',{name:'Выйти',exact:true}).click();
 else await click(action('cloud:logout'));
 await wait(()=>server.log.some(x=>x.endsWith('/logout')));await p.waitForFunction(()=>!document.querySelector('#splash')&&document.querySelector('nav button')&&!document.querySelector('.atl-email')?.innerText.includes('@'));
 await gotoProfile();assert(!(await content()).includes('FromSecond'));
 await auth(email2);assert(!(await content()).includes('FromSecond'));assert.equal(server.users.size,2);
 }
 async function recovery(d,{server}){
 const {w,p,open,auth,click,action,gotoProfile,fill}=d;
 const email='recover@example.invalid',path=base+'/'+(w?'Workout':'Finance')+'/';
 await open();await gotoProfile();
 if(w){await p.locator('.atl-account').getByText('Войти',{exact:true}).click();await p.getByText('Забыл пароль?',{exact:true}).click()}
 else await click(action('cloud:reset'));
 await fill('form [name=email]',email);await click('form button.primary');await wait(()=>server.mail.length===1);
 assert.deepEqual(server.mail[0],[email,path]);
 const user={id:require('node:crypto').randomUUID(),email,role:'authenticated',aud:'authenticated',user_metadata:{},app_metadata:{},created_at:new Date().toISOString()};
 server.users.set(email,{user,password:'old'});
 const x=server.issue(user);
 await p.goto(base+'/ready.txt');
 await p.goto(path+'#'+new URLSearchParams({access_token:x.access_token,refresh_token:x.refresh_token,expires_in:3600,token_type:'bearer',type:'recovery'}));
 await fill('form [name=password]','new-password-1234');await click('form button.primary');
 await wait(()=>server.changes===1);assert.equal(server.users.get(email).password,'new-password-1234');
 }
 async function transfer(d,{server,dialogs}){
 const {w,p,open,auth,edit,gotoProfile,restore,content,action,click}=d;
 await open();await gotoProfile();await edit('GuestBefore');await wait(async()=>(await content()).includes('GuestBefore'));
 await restore(valid[w?'Workout':'Finance']);await wait(async()=>(await content()).includes(marker));
 const login=auth('transfer@example.invalid');login.catch(()=>{});
 if(w)await p.getByText('Перенести в аккаунт',{exact:true}).click();
 await login;
 if(w){
   await wait(()=>server.workout.size===1);await sleep(600);
   await p.getByRole('button',{name:'Выйти',exact:true}).click();
 }else{
   await wait(()=>server.finance.size===1);await sleep(600);assert(dialogs.some(x=>x.includes('Перенести')));
   await click(action('cloud:logout'));
 }
 await wait(()=>server.log.includes('POST /auth/v1/logout'));await sleep(600);await d.ready();await gotoProfile();await sleep(400);
 const screen=await content();assert(!screen.includes('@example.invalid'));assert(!screen.includes('DemoAccount'));
 const old=await p.evaluate(w=>new Promise((resolve,reject)=>{
   const req=indexedDB.open(w?'atlant.core.workout':'ATLANT_FINANCE_DEV');
   req.onsuccess=()=>{const db=req.result;const q=db.transaction(w?'accounts':'state').objectStore(w?'accounts':'state').get(w?'preimport:guest':'preimport:data');q.onsuccess=()=>{resolve(w?q.result?.state?.profile?.name:q.result?.profile);db.close()};q.onerror=reject};req.onerror=reject;
 }),w);
 log('GUEST',w?'Workout':'Finance','previousButton='+screen.includes('Копия до импорта'),'oldMarker='+String(old==='GuestBefore'));
 assert(!screen.includes('Копия до импорта')&&old!=='GuestBefore','guest can still access snapshot after transfer');
 }
 async function isolated(d,{device}){
 const http=require('node:http'),path=require('node:path');
 const app=d.w?'Workout':'Finance',dir=path.resolve('site',app);
 const mime={'.webmanifest':'application/manifest+json','.js':'application/javascript','.html':'text/html','.css':'text/css','.woff2':'font/woff2','.jpg':'image/jpeg','.webp':'image/webp','.png':'image/png'};
 const srv=http.createServer((req,res)=>{
   const key=new URL(req.url,base).pathname.slice(1)||'index.html';
   if(!/^[\w.-]+$/.test(key)||key.startsWith('.')||!fs.existsSync(path.join(dir,key))){res.writeHead(404);res.end();return}
   res.writeHead(200,{'Content-Type':mime[path.extname(key)]||'application/octet-stream','Cache-Control':'no-store'});
   res.end(fs.readFileSync(path.join(dir,key)));
 });
 await new Promise(resolve=>srv.listen(0,'127.0.0.1',resolve));
 const origin='http://127.0.0.1:'+srv.address().port+'/';
 const {p,open,edit,gotoProfile,content,ready}=d;
 try{
   await open(origin);await gotoProfile();await edit(marker);await wait(async()=>(await content()).includes(marker));await sleep(600);
   await p.waitForFunction(()=>!!navigator.serviceWorker.controller);
   const assets=await p.evaluate(async()=>{const keys=await caches.keys();return (await Promise.all(keys.map(async k=>(await (await caches.open(k)).keys()).length))).reduce((a,b)=>a+b,0)});
   assert(assets>=10);log('CACHED',app,assets);
   srv.closeAllConnections();await new Promise(r=>srv.close(r));
   assert(await p.evaluate(()=>fetch('/server-probe').then(()=>false,()=>true)),'network probe reachable');
   await p.goto(origin+'?fresh=1');await ready();await gotoProfile();assert((await content()).includes(marker));
   await edit('AfterStop');await wait(async()=>(await content()).includes('AfterStop'));await sleep(600);
   await p.goto(origin+'?fresh=2');await ready();await gotoProfile();assert((await content()).includes('AfterStop'));
 }finally{if(srv.listening)srv.close()}
}
async function quickSave(d){
  const {p,w,open,edit,gotoProfile,content,reload,c}=d;
  await open();await gotoProfile();await p.waitForFunction(()=>!!navigator.serviceWorker.controller);
  let lost=[];
  for(const ms of [0,0,0,50,500]){
    const label='Save'+Math.random().toString(36).slice(3,10);
    await edit(label);await wait(async()=>(await content()).includes(label));
    if(ms)await sleep(ms);
    await reload();await gotoProfile();
    if(!(await content()).includes(label))lost.push(ms);
  }
  log('QUICK',w?'Workout':'Finance','lost',JSON.stringify(lost));
  assert.equal(lost.length,0,'reload before durable save');
}
async function between(d,{device,server}){
 const email='profile@example.invalid';await d.open();await d.auth(email);await d.edit('FirstProfile');
 await wait(()=>server.profiles.values().next().value?.display_name==='FirstProfile');
 const b=await device('Finance',null,false);await b.open();await b.auth(email,false);
 await wait(async()=>(await b.content()).includes('FirstProfile'));
 await b.edit('FromFinance');await wait(()=>server.profiles.values().next().value?.display_name==='FromFinance');
 await d.reload();await d.gotoProfile();await wait(async()=>(await d.content()).includes('FromFinance'));
}
async function main(){
 browser=await pw[engine].launch({headless:true});
 log('VERSION',browser.version());
 try{
   for(const [name,test] of [['navigation',ui],['upgrade',update],['server-stopped',isolated],['reload-timing',quickSave],['encrypted-backup',backup],['accounts',cloudFlow],['password-reset',recovery],['guest-transfer',transfer]]){
     await Promise.all(['Workout','Finance'].map(app=>run(app,name,test)));
   }
   await run('Finance','concurrent-tabs',tabs);
     await run('Workout','shared-profile',between);
     if(engine==='chromium')for(const app of ['Workout','Finance'])await run(app,'offline',offline);
 }finally{await browser.close()}
 log('TOTAL',passed,failed);
 if(failed)process.exitCode=1;
 }
 main().catch(e=>{console.error(e);process.exitCode=1});
