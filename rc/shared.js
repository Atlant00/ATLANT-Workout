(function shared(){
 'use strict';
 const app=document.documentElement.dataset.atlant;
 const title='ATLANT '+app;
 function ui(heading){
   const el=document.createElement('dialog');
   el.className='rc-dialog';
   const h=document.createElement('h2');h.textContent=heading;el.append(h);
   document.body.append(el);
   el.addEventListener('close',()=>el.remove(),{once:true});
   return el;
 }
 function password(create){
   return new Promise(resolve=>{
     const el=ui(create?'Защитить резервную копию':'Открыть резервную копию');
     el.insertAdjacentHTML('beforeend',`<form><p>${create?'Придумай отдельный пароль от 12 символов и сохрани его. Без пароля копию открыть не получится.':'Введи пароль этой копии.'}</p><label>Пароль копии<input name="secret" type="password" minlength="12" required autocomplete="new-password"></label>${create?'<label>Повтори пароль<input name="repeat" type="password" required autocomplete="new-password"></label>':''}<p role="alert"></p><div><button type="button">Отмена</button><button type="submit" class="primary">${create?'Зашифровать':'Открыть'}</button></div></form>`);
     const form=el.querySelector('form');
     el.querySelector('button').onclick=()=>el.close();
     el.onclose=()=>resolve(null);
     form.onsubmit=e=>{
       e.preventDefault();
       const fields=new FormData(form),value=fields.get('secret');
       if(Array.from(value).length<12||create&&fields.get('repeat')!==value){
         el.querySelector('[role=alert]').textContent='Минимум 12 символов. Оба пароля должны совпадать.';return;
       }
       form.reset();resolve(value);el.close();
     };
     el.showModal();
   });
 }
 function work(op,value,secret){
   return new Promise((resolve,reject)=>{
     const w=new Worker('./backup-worker.js');
     w.onerror=()=>{w.terminate();reject(Error('worker'))};
     w.onmessage=({data})=>{w.terminate();data.failed?reject(Error('file')):resolve(data)};
     try{w.postMessage({app,op,value,password:secret})}catch(err){w.terminate();reject(err)}
   });
 }
 async function download(value,label='backup'){
   try{
     const snapshot=structuredClone(value),secret=await password(true);
     if(!secret)return;
     const {result}=await work('export',snapshot,secret);
     const url=URL.createObjectURL(result);
     const el=ui('Копия зашифрована');
     const link=document.createElement('a');
     link.href=url;link.download=`ATLANT-${app}-${label}-${new Date().toISOString().slice(0,10)}.json`;
     link.textContent='Сохранить файл';link.className='primary';
     const close=document.createElement('button');close.textContent='Закрыть';close.onclick=()=>el.close();
     el.onclose=()=>setTimeout(()=>URL.revokeObjectURL(url),60000);
     el.append(link,close);el.showModal();
   }catch{alert('Не удалось создать копию. Проверь доступ к хранилищу и шифрованию.')}
 }
 async function unpack(file){
   if(!file||!file.size||file.size>(app==='Finance'?16:128)*1024*1024)throw Error('file');
   let response=await work('import',file);
   if(response.ask){
     const key=await password(false);if(!key)return;
     response=await work('import',file,key);
   }
   if(!response.result||typeof response.result!=='object'||Array.isArray(response.result))throw Error('file');
   return response.result;
 }
 function date(s){
   if(typeof s!=='string'||!/^\d{4}-\d\d-\d\d$/.test(s))return false;
   const d=new Date(s+'T12:00:00Z');
   return !Number.isNaN(+d)&&d.toISOString().slice(0,10)===s;
 }
 function moveGuestBackup(store,guestKey,id){
  if(!id||id==='guest')throw Error('missing owner');
  const source='preimport:'+guestKey;
  const read=store.get(source);
  read.onsuccess=()=>{
    if(read.result===undefined)return;
    const dest='pretransfer:'+id+':'+Date.now()+':'+crypto.randomUUID();
    store.add(read.result,dest);
    store.delete(source);
  };
}
function transferredCopies(db,table,id,panel,active){
  if(!id||id==='guest'||!panel||!active())return;
  const prefix='pretransfer:'+id+':';
  const keys=db.transaction(table).objectStore(table).getAllKeys(IDBKeyRange.bound(prefix,prefix+'\uffff'));
  keys.onsuccess=()=>{
    if(!panel.isConnected||!active())return;
    keys.result.forEach((key,i)=>{
      const button=document.createElement('button');
      button.type='button';button.className='secondary';
      button.textContent='Копия до переноса'+(keys.result.length>1?' · '+(i+1):'');
      button.onclick=()=>{
        if(!active()||!panel.isConnected)return;
        const read=db.transaction(table).objectStore(table).get(key);
        read.onsuccess=()=>{
          if(!active()||!panel.isConnected||!read.result)return;
          const state=table==='accounts'?read.result.state:read.result;
          if(state)AtlantBackup.download(state,'previous');
        };
      };
      panel.append(button);
    });
  };
}
 window.AtlantBackup=Object.freeze({download,unpack,date,moveGuestBackup,transferredCopies});
 if('serviceWorker' in navigator&&window.isSecureContext)
   navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'}).catch(()=>console.warn(title+' · offline cache unavailable'));
})();
