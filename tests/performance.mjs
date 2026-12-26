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

     for(const source of ['previous/','']){
       const page=await browser.newPage({viewport:{width:390,height:844},serviceWorkers:'block'})
       const issues=[]
       page.on('pageerror',err=>issues.push(err.message))
       await page.addInitScript(()=>{
         if(localStorage.getItem('seeded'))return
         const workouts=[]
         const exercises=Array.from({length:3},(_,i)=>({name:'Test '+i,sets:3,setsData:Array.from({length:3},()=>({done:true,weight:25,reps:5}))}))
         for(let i=0;i<1200;i++){
           const dt=new Date();dt.setDate(dt.getDate()-i-1)
           workouts.push({name:'Gym '+i,id:String(i),date:dt.toISOString().slice(0,10),exercises,completed:true})
         }
         workouts.push({name:'Active',id:'active',date:new Date().toISOString().slice(0,10),exercises,completed:false})
         localStorage.setItem('atlantWorkout',JSON.stringify({workouts}))
         localStorage.setItem('seeded','1')
       })
       page.setDefaultTimeout(15000)
       await page.goto('http://127.0.0.1:8080/'+source+'index.html')
       await page.waitForSelector('.hero')
       const result=await page.evaluate(async()=>{
         const click=q=>document.querySelector(q).click()
         const times=[]
         for(let i=0;i<50;i++){
           const start=performance.now()
           click('nav [data-id="2"]')
           click('#view [data-act=next]')
           times.push(performance.now()-start)
           click('nav [data-id="0"]')
         }
         const samples=[]
         for(let i=0;i<3;i++){
           click('.hero')
           const start=performance.now()
           for(const b of document.querySelectorAll('dialog [name=done]'))b.click()
           click('dialog [data-act=close]')
           while(document.querySelector('dialog').open){
             if(performance.now()-start>12000)throw Error('timeout')
             await new Promise(resolve=>setTimeout(resolve,5))
           }
           samples.push(performance.now()-start)
         }
         return {calendarP95:times.sort((a,b)=>a-b)[47],nineChangesMedian:samples.sort((a,b)=>a-b)[1]}
       })
       await page.reload()
       await page.click('.hero')
       assert.equal(await page.textContent('#percent'),'0 / 9')
       assert.deepEqual(issues,[])
       console.log(engine.name(),source||'current',JSON.stringify(result))
       await page.close()
     }
   }finally{await browser.close()}
 }
}finally{server.close()}
