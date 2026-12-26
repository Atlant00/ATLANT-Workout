import './model.mjs'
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
     await page.evaluate(()=>navigator.serviceWorker.ready.then(()=>true))
     down=true
     await page.reload({waitUntil:'domcontentloaded'})
     await page.waitForSelector('.hero')
     assert.match(await page.textContent('#view'),/75.5/)
     assert.deepEqual(errors,[])
     console.log(engine.name(),'passed')
   }finally{await browser.close()}
 }
}finally{server.close()}
