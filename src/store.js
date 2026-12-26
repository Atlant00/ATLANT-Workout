import {blank,validate,check} from './model.js'
const open=(name,create)=>new Promise((resolve,reject)=>{
 const r=indexedDB.open(name)
 r.onupgradeneeded=()=>r.result.createObjectStore(create)
 r.onsuccess=()=>resolve(r.result)
 r.onerror=()=>reject(r.error)
})
const read=(db,table,key)=>new Promise((resolve,reject)=>{
 const r=db.transaction(table).objectStore(table).get(key)
 r.onsuccess=()=>resolve(r.result)
 r.onerror=()=>reject(r.error)
})
let db
export async function restore(id){
 db??=await open('atlant-workout:2','journals')
 const saved=await read(db,'journals',id)
 if(saved)return {...saved,data:validate(saved.data)}
 const old=await open('atlant.core.workout','accounts')
 const raw=await read(old,'accounts',id)
 old.close()
 const legacy=id==='guest'&&!raw&&!localStorage.getItem('atlant.core.migrated')&&localStorage.getItem('atlantWorkout')
 check(raw===undefined||raw?.state,'Не удалось прочитать старую базу. Исходные данные сохранены')
 const data=validate(raw?.state??(legacy?JSON.parse(legacy):blank()))
 const initial={data,rev:raw?.rev??0,pr:raw?.pr??0,dirty:!!raw?.dirty,stamp:0}
 return commit(id,initial,initial,raw||legacy?'До миграции':'')
}
// Compare and write in the same transaction, including recovery points.
export function commit(id,before,next,reason=''){
 return new Promise((resolve,reject)=>{
   const tx=db.transaction('journals','readwrite'),s=tx.objectStore('journals')
   const r=s.get(id)
   const result={...next,stamp:before.stamp+1}
   let stale=false
   r.onsuccess=()=>{
     if((r.result?.stamp??0)!==before.stamp){stale=true;tx.abort();return}
     if(reason==='Загрузка из облака'&&next.rev>0){
       const original=s.get(id+':original')
       original.onsuccess=()=>{
         if(!original.result)s.put({reason:'Первое получение из облака',data:next.data,at:new Date().toISOString()},id+':original')
       }
     }
     if(reason)s.put({reason,at:new Date().toISOString(),data:before.data},id+':'+(reason==='До миграции'?'original':'undo'))
     s.put(result,id)
   }
   tx.oncomplete=()=>resolve(result)
   tx.onabort=()=>reject(Error(stale?'Данные изменились в другой вкладке. Обновите страницу':'Не удалось сохранить. Проверьте свободное место'))
 })
}
export const backup=(id,key)=>read(db,'journals',id+':'+key)
