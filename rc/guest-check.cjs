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
 async function verifyTransfer(d,ctx){
  await transfer(d,ctx);
  const {p,w,content,auth,click,action,gotoProfile,ready}=d;
  const title='Копия до переноса';
  assert(!(await content()).includes(title));
  await auth('transfer@example.invalid',false);
  await wait(async()=>(await content()).includes(title));
  const ownerId=ctx.server.users.get('transfer@example.invalid').user.id;
  const state=await p.evaluate(({w,ownerId})=>new Promise((resolve,reject)=>{
    const req=indexedDB.open(w?'atlant.core.workout':'ATLANT_FINANCE_DEV');
    req.onsuccess=()=>{
      const db=req.result;
      const store=db.transaction(w?'accounts':'state').objectStore(w?'accounts':'state');
      const prefix='pretransfer:'+ownerId+':';
      const q=store.getAll(IDBKeyRange.bound(prefix,prefix+'\uffff'));
      q.onsuccess=()=>{resolve(q.result.map(x=>w?x.state.profile.name:x.profile));db.close()};
      q.onerror=reject;
    };req.onerror=reject;
  }),{w,ownerId});
  assert.deepEqual(state,['GuestBefore']);
  await p.getByRole('button',{name:title,exact:true}).click();
  await p.locator('.rc-dialog [name=secret]').waitFor();
  await p.locator('.rc-dialog button[type=button]').click();
  log('OWNER',w?'Workout':'Finance','preserved and export opens');
  const logins=ctx.server.log.filter(x=>x.endsWith('/logout')).length;
  if(w)await p.getByRole('button',{name:'Выйти',exact:true}).click();
  else await click(action('cloud:logout'));
  await wait(()=>ctx.server.log.filter(x=>x.endsWith('/logout')).length>logins);
  await sleep(700);await ready();await gotoProfile();
  await auth('other@example.invalid');await sleep(400);
  assert(!(await content()).includes(title));assert(!(await content()).includes('Копия до импорта'));
  log('ISOLATED',w?'Workout':'Finance','no previous copy for second account');
}
async function decline(d,{server}){
  const {w,p,open,auth,click,edit,gotoProfile,restore,content,action}=d;
  await open();await gotoProfile();await edit('KeepGuest');await wait(async()=>(await content()).includes('KeepGuest'));
  await sleep(350);await restore(valid[w?'Workout':'Finance']);await wait(async()=>(await content()).includes(marker));await wait(async()=>(await content()).includes('Копия до импорта'));
  p.removeAllListeners('dialog');
  p.on('dialog',dialog=>dialog.message().includes('Перенести')?dialog.dismiss():dialog.accept());
  const login=auth('declined@example.invalid');login.catch(()=>{});
  if(w)await p.getByText('Оставить отдельно',{exact:true}).click();
  await login;await sleep(400);
  assert(!(await content()).includes('Копия до переноса'));
  if(w)await p.getByRole('button',{name:'Выйти',exact:true}).click();
  else await click(action('cloud:logout'));
  await wait(()=>server.log.includes('POST /auth/v1/logout'));await sleep(700);await d.ready();await gotoProfile();
  await wait(async()=>(await content()).includes(marker)&&(await content()).includes('Копия до импорта'));
}
async function main(){
 browser=await pw[engine].launch({headless:true});
 try{
   for(const name of ['Workout','Finance']){
     await run(name,'move, logout, owner and second account',verifyTransfer);
     await run(name,'decline move',decline);
   }
 }finally{await browser.close()}
 log('TOTAL',passed,failed);
 if(failed)process.exitCode=1;
}
main().catch(e=>{console.error(e);process.exitCode=1});
