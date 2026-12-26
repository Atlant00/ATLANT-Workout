// Shared by the five ATLANT sites. Each app reads only its own session.
(()=>{
  const authKey=document.currentScript.dataset.auth;
  const endpoint='https://oxincivuxcponxqissca.supabase.co/rest/v1/atlant_activity_days';
  const apikey='sb_publishable_PjA_QsX7_b1NrXcQlOgjmw_brR5m_ZL';
  const prefix='atlant:activity:1:';
  const date=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
  const label=n=>n+' '+(n%100>=11&&n%100<=14?'дней':n%10===1?'день':[2,3,4].includes(n%10)?'дня':'дней');
  const read=k=>{try{return JSON.parse(localStorage.getItem(k))}catch{return null}};
  const session=()=>read(authKey);
  const owner=()=>session()?.user?.id||'guest';
  const cache=key=>{const v=read(key);return v?.days&&Array.isArray(v.pending)&&Array.isArray(v.days)?v:{days:[],pending:[]}};
  const save=(key,v)=>{try{localStorage.setItem(key,JSON.stringify(v))}catch{}};
  let summary='',total=0,last='',updated=0,running=false;
  function show(days){
    const calendar=new Set(days),d=new Date();d.setHours(12,0,0,0);
    let count=0;
    while(calendar.has(date(d))){count++;d.setDate(d.getDate()-1)}
    if(count===total&&summary)return;
    total=count;summary=label(count)+' подряд';
    document.querySelectorAll('atlant-streak').forEach(el=>el.paint());
  }
  customElements.define('atlant-streak',class extends HTMLElement{
    connectedCallback(){
      if(!this.counter){
        this.innerHTML='<svg width="20" height="22" viewBox="0 0 24 26" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" d="M13 1C13.9 6.9 6 8.6 7.3 14.5c-1.6-.9-2.3-2.5-2.5-4.1C2.8 12.7 2 15 2.5 17.8 3.2 22.2 7.4 25 12 25s9.5-3.1 9.5-9.2C21.5 9.7 16.8 4 13 1Zm-.1 12c.5 3.3-4 4.2-4 7.3a3.3 3.3 0 0 0 6.6 0c.1-2.7-1-4.9-2.6-7.3Z"/></svg><span></span>';
        this.counter=this.lastElementChild;
      }
      this.paint();
      const user=owner();
      if(user!=='guest'&&last!==prefix+user+date(new Date()))queueMicrotask(()=>track());
    }
    paint(){
      this.counter.textContent=summary?String(total):'—';
      this.title='Дни подряд в любом приложении ATLANT. Один день учитывается один раз.';
      this.setAttribute('role','img');this.setAttribute('aria-label','Серия ATLANT · '+summary);
    }
  });
  async function track(force=false){
    if(document.visibilityState==='hidden')return;
    const user=owner(),key=prefix+user,today=date(new Date()),stamp=key+today;
    const log=cache(key);
    if(!log.days.includes(today)){
      log.days.push(today);
      if(user!=='guest')log.pending.push(today);
      save(key,log);
    }
    show(log.days);
    const token=session()?.access_token;
    if(user==='guest'||!token||!navigator.onLine||running||(!force&&last===stamp&&Date.now()-updated<180000))return;
    running=true;last=stamp;updated=Date.now();
    const headers={apikey,Authorization:'Bearer '+token};
    const abort=new AbortController(),timer=setTimeout(()=>abort.abort(),15000);
    try{
      if(log.pending.length){
        const sent=await fetch(endpoint+'?on_conflict=user_id,day',{method:'POST',
          headers:{...headers,'Content-Type':'application/json',Prefer:'resolution=ignore-duplicates,return=minimal'},
          body:JSON.stringify(log.pending.map(day=>({user_id:user,day}))),signal:abort.signal});
        if(!sent.ok)throw Error();
        const fresh=cache(key);fresh.pending=fresh.pending.filter(d=>!log.pending.includes(d));save(key,fresh);
      }
      const remote=[];
      for(let offset=0;;offset+=500){
        const r=await fetch(endpoint+'?select=day&order=day.desc&limit=500&offset='+offset+'&user_id=eq.'+encodeURIComponent(user),{headers,signal:abort.signal,cache:'no-store'});
        if(!r.ok)throw Error();
        const rows=await r.json();remote.push(...rows.map(o=>o.day));
        if(rows.length<500)break;
      }
      const fresh=cache(key);fresh.days=[...new Set([...fresh.days,...remote,today])].sort();
      if(fresh.days.length>cache(key).days.length)save(key,fresh);
      if(user===owner())show(fresh.days);
    }catch{updated=Date.now()-120000}
    finally{clearTimeout(timer);running=false;if(user!==owner())track(true)}
  }
  addEventListener('storage',e=>{if(e.key===authKey)track(true);else if(e.key===prefix+owner())show(cache(e.key).days)});
  addEventListener('online',()=>track(true));
  document.addEventListener('visibilitychange',()=>track(true));
  addEventListener('pageshow',()=>track());
  addEventListener('atlant-session',()=>track(true));
  setInterval(()=>track(),60000);
  track();
})();
