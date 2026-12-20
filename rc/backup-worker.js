(function backupWorker(){
 'use strict';
 const encoder=new TextEncoder(), iterations=600000, decoder=new TextDecoder('utf-8',{fatal:true});
 function encode(arr){
   let str='';
   for(let i=0;i<arr.length;i+=16384)str+=String.fromCharCode(...arr.subarray(i,i+16384));
   return btoa(str);
 }
 function decode(value){
   if(typeof value!=='string')throw Error();
   return Uint8Array.from(atob(value),ch=>ch.charCodeAt(0));
 }
 async function derive(password,salt){
   if(typeof password!=='string'||Array.from(password).length<12)throw Error();
   const key=await crypto.subtle.importKey('raw',encoder.encode(password),'PBKDF2',false,['deriveKey']);
   return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations,hash:'SHA-256'},key,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
 }
 self.onmessage=async({data:{app,op,value,password}})=>{
   try{
     if(!['Workout','Finance'].includes(app))throw Error();
     const format='ATLANT-1',additionalData=encoder.encode(format+'/'+app);
     if(op==='export'){
       const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));
       const key=await derive(password,salt);
       const encrypted=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData},key,encoder.encode(JSON.stringify(value)));
       const envelope={format,app,kdf:'PBKDF2-SHA256',iterations,cipher:'AES-256-GCM',salt:encode(salt),iv:encode(iv),ciphertext:encode(new Uint8Array(encrypted))};
       self.postMessage({result:new Blob([JSON.stringify(envelope)],{type:'application/json'})});
     }else{
       const obj=JSON.parse(await value.text());
       if(obj&&typeof obj==='object'&&!('format' in obj)&&!('ciphertext' in obj)&&!('cipher' in obj)){
         self.postMessage({result:obj});return;
       }
       if(obj?.format!==format||obj.app!==app||obj.iterations!==iterations||obj.kdf!=='PBKDF2-SHA256'||obj.cipher!=='AES-256-GCM')throw Error();
       if(!password){self.postMessage({ask:true});return}
       const salt=decode(obj.salt),iv=decode(obj.iv);
       if(salt.length!==16||iv.length!==12)throw Error();
       const key=await derive(password,salt);
       const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv,additionalData},key,decode(obj.ciphertext));
       self.postMessage({result:JSON.parse(decoder.decode(plain))});
     }
   }catch{self.postMessage({failed:true})}
 };
})();
