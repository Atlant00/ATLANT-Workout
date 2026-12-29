import './model.mjs'
import './cloud.mjs'
import {chromium,webkit} from 'playwright'
import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {strict as assert} from 'node:assert'
let down=false
const server=createServer(async(req,res)=>{
 try{
   if(down){req.socket.destroy();return}
   const path=req.url==='/'?'index.html':req.url.slice(1)
   if(!/^[a-z0-9./-]+$/i.test(path)||path.includes('..'))throw Error()
   const file=await readFile(path)
   res.setHeader('content-type',({js:'text/javascript',css:'text/css',html:'text/html',svg:'image/svg+xml',webp:'image/webp',webmanifest:'application/manifest+json'})[path.split('.').pop()]||'text/plain')
   res.end(file)
 }catch{res.writeHead(404);res.end()}
})
await new Promise(r=>server.listen(8080,'127.0.0.1',r))
try{
 for(const engine of [chromium,webkit]){
   down=false
   const browser=await engine.launch()
   try{
     await checkCloudRestore(browser,'http://127.0.0.1:8080/')

     const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true})
     const errors=[]

     const url='http://127.0.0.1:8080/'
     page.setDefaultTimeout(5000)
     page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
     page.on('dialog',d=>d.accept())
     page.on('console',m=>{if(m.type()==='error')console.error(m.text())})
     const click=selector=>page.locator(selector).first().click()
     const act=k=>click('#view [data-act="'+k+'"]')
     const tab=n=>click('nav [data-id="'+n+'"]')
     const fill=(k,v)=>page.fill('dialog [name="'+k+'"]',v)
     const save=()=>click('dialog .primary')
     const closed=()=>page.waitForSelector('dialog[open]',{state:'hidden'})
     const checkWidth=async()=>{
       const w=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)
       assert(w<=1,'horizontal overflow '+w)
     }
     await page.addInitScript(()=>localStorage.setItem('atlantWorkout',JSON.stringify({profile:{name:'Legacy'},programs:[],workouts:[],records:[{id:'one',date:'2026-01-02',name:'Sprint',value:5}]})))
     await page.goto(url)
     await page.waitForSelector('.hero')
     for(const width of [320,390,768]){
       await page.setViewportSize({width,height:800})
       for(const n of [1,2,3,0]){await tab(n);await checkWidth()}
     }
     await page.setViewportSize({width:390,height:844})
     await tab(3)
     assert.equal(await page.textContent('.identity h2'),'Legacy')
     await click('[data-id=records]')
     await page.waitForSelector('text=Sprint')
     await tab(1)
     await click('#action button')
     await fill('name','Сила')
     await click('[data-act=addExercise]')
     await fill('exname','Тяга')
     await fill('sets','2')
     await fill('weight','20')
     await fill('reps','5')
     await save();await closed()
     await act('start');await save()
     await page.waitForSelector('#percent')
     await click('dialog [name=done]')
     await click('dialog [data-act=set]')
     await click('dialog [data-act=close]');await closed()
     await page.reload()
     await click('.hero')
     await page.waitForSelector('#percent')
     assert.equal(await page.textContent('#percent'),'1 / 3')
     await save();await closed()
     await tab(2)
     await page.waitForSelector('.cal .done')
     await act('prev');await act('next');await act('now')
     await tab(0)
     await act('waters')
     await click('[data-act=ml][data-id="250"]');await save();await closed()
     await page.waitForSelector('[data-act=waters] strong')
     assert.match(await page.textContent('#view'),/250/)
     await act('weights');await fill('value','75.5');await save();await closed()
     await tab(3)
     await click('#view [data-id=stats]')
     await page.waitForSelector('.plot')
     await act('range')
     await tab(1)
     await click('#view [data-act=mode][data-id="1"]')
     await page.fill('#query','Тяга')
     await click('#list [data-act=copyExercise]')
     await save();await closed()
     await page.waitForSelector('#list [data-act=exercises]')
     await tab(0)
     await click('#action button')
     await click('dialog [data-act=records]')
     await click('dialog .next')
     await fill('name','Подтягивания')
     await fill('value','10')
     await click('dialog .next');await save();await closed()
     await tab(3)
     await click('#view [data-id=records]')
     await page.waitForSelector('text=Подтягивания')
     await click('#view [data-act=records].entry')
     await click('dialog [data-act=delete]');await closed()
     await tab(3);await act('undo')
     await click('#view [data-id=records]')
     await page.waitForSelector('text=Подтягивания')
     const migration=await page.evaluate(async()=>{
       const request=r=>new Promise((resolve,reject)=>{
         r.onsuccess=()=>resolve(r.result)
         r.onerror=()=>reject(r.error)
       })
       const old=await request(indexedDB.open('atlant.core.workout'))
       const key='synthetic'
       const record={rev:4,pr:7,dirty:true,state:{profile:{name:'Old'},workouts:[],records:[{date:'2025-11-01',id:'old',name:'Old record'}]}}
       await request(old.transaction('accounts','readwrite').objectStore('accounts').put(record,key))
       const {restore,commit,backup}=await import('/src/store.js')
       const saved=await restore(key)
       const original=await backup(key,'original')
       const fresh=await commit(key,saved,{...saved,data:{...saved.data,records:[]}},'Удаление')
       let staleRejected=false
       try{await commit(key,saved,saved)}catch{staleRejected=true}
       const intact=await request(old.transaction('accounts').objectStore('accounts').get(key))
       old.close()
       return saved.rev===4&&saved.pr===7&&saved.dirty&&original.data.records[0].name==='Old record'&&
         saved.data.version===2&&!fresh.data.records.length&&staleRejected&&
         (await backup(key,'undo')).data.records.length===1&&intact.state.records.length===1
     })
     assert.ok(migration)
     const ms=await page.evaluate(async()=>{
       const js=[],layout=[]
       const tabs=[...document.querySelectorAll('nav button')]
       document.body.getBoundingClientRect()
       for(let i=0;i<120;i++){
         await new Promise(resolve=>requestAnimationFrame(resolve))
         const b=tabs[(i+1)%tabs.length],t=performance.now()
         b.click()
         js.push(performance.now()-t)
         document.body.getBoundingClientRect()
         layout.push(performance.now()-t)
       }
       const stats=values=>{
         const ordered=values.slice().sort((a,b)=>a-b)
         return {p95:ordered[Math.ceil(.95*ordered.length)-1],max:ordered.at(-1),over10:values.filter(x=>x>10).length,n:values.length}
       }
       return {js:stats(js),throughLayout:stats(layout)}
     })
     console.log('ATLANT_TIMING',engine.name(),JSON.stringify(ms))
     await page.waitForFunction(()=>!!navigator.serviceWorker.controller)

     down=true
     await page.reload({waitUntil:'domcontentloaded'})
     await page.waitForSelector('.hero')
     assert.match(await page.textContent('#view'),/75.5/)
     assert.deepEqual(errors,[])
     console.log(engine.name(),'passed')
   }finally{await browser.close()}
 }
}finally{server.close()}

// Fresh browser profile with no app data. Only the ID session survives on the mock server.
async function checkCloudRestore(browser,base){
 const ctx=await browser.newContext({serviceWorkers:'block'})
 try{
   const page=await ctx.newPage()
   const id='00000000-0000-4000-8000-000000000057'
   const taskId='00000000-0000-4000-8000-000000000058'
   const {blank}=await import('../src/model.js')
   const payload=blank()
   let refreshes=0,unexpectedWrites=0
   await page.addInitScript(({id,key})=>{
     const user={id,email:'restore@example.invalid'}
     localStorage.setItem('atlant-id-auth-v2',JSON.stringify({user,expires_at:1,access_token:'expired',refresh_token:'mock-refresh'}))
     localStorage.setItem(key,JSON.stringify({user,linked:true,access_token:'expired'}))
   },{id,key:'sb-oxincivuxcponxqissca-auth-token'})
   await page.route('https://*.supabase.co/**',async route=>{
     const req=route.request(),path=new URL(req.url()).pathname
     const send=json=>route.fulfill({json,headers:{'access-control-allow-origin':'*'}})
     if(path==='/auth/v1/token'){
       refreshes++
       return send({user:{id},access_token:'fresh',refresh_token:'rotated',expires_at:4000000000})
     }
     if(path==='/rest/v1/rpc/load_workout'){
       if(req.headers().authorization!=='Bearer fresh')return route.abort()
       if(req.method()!=='POST')unexpectedWrites++
       return send({revision:7,payload,profile_revision:3,display_name:'Restored',avatar:''})
     }
     if(path==='/rest/v1/rpc/save_workout')unexpectedWrites++
     return send([])
   })
   const reading=page.waitForResponse(r=>new URL(r.url()).pathname==='/rest/v1/rpc/load_workout',{timeout:12000})
   await Promise.all([reading,page.goto(base)])
   await page.waitForFunction(async ({id,taskId})=>{
     const store=await import('./src/store.js')
     const s=await store.restore(id)
     return s.rev===7&&s.data.profile.name==='Restored'
   },{id,taskId},{timeout:12000,polling:200})
   assert.equal(refreshes,1)
   assert.equal(unexpectedWrites,0)
   console.log(browser.browserType().name(),'fresh storage, session rotation and cloud restore OK')
 }finally{await ctx.close()}
}
