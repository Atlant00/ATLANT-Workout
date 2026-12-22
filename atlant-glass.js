/* ATLANT • shared draggable navigation */
(() => {
  'use strict';
  const bar = document.querySelector('nav');
  if (!bar || !window.PointerEvent) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const style = document.createElement('style');
  style.textContent = `
  nav.atl-glass, nav.atl-glass button {
    touch-action:none; -webkit-touch-callout:none; -webkit-user-select:none; user-select:none;
  }
  nav.atl-glass {overflow:visible; isolation:isolate}
  nav.atl-glass > button {position:relative;z-index:1}
  nav.atl-glass::before,nav.atl-glass .tab-indicator {
    transition:transform .32s cubic-bezier(.22,1.32,.42,1),box-shadow .24s,border-radius .22s,background-color .2s;
    pointer-events:none;box-sizing:border-box;
  }
  nav.atl-glass.held {
    background:rgba(12,12,16,.73);
    -webkit-backdrop-filter:blur(20px) saturate(155%);backdrop-filter:blur(20px) saturate(155%);
  }
  .light nav.atl-glass.held {background:rgba(247,247,250,.79)}
  nav.atl-glass.held:not(.tabbar)::before,nav.atl-glass.held .tab-indicator {
    transform:translate3d(var(--lens-x),-5px,0) scale(var(--lens-size,1.12),1.18)!important;
    transition:transform .14s cubic-bezier(.18,.9,.4,1.25),border-radius .18s;
    border-radius:26px;border:1px solid #ffffffa6;
    background:radial-gradient(ellipse at var(--shine,35%) 0%,#ffffff66,transparent 58%),
      linear-gradient(150deg,#ffffff33,#ffffff09 46%,#ffffff24 90%,#ffffff56);
    box-shadow:inset 0 1px 2px #fffd,inset 0 -2px 4px #ffffff57,inset 3px 0 6px #bdeaff26,
      inset -3px 0 6px #f4dbff33,0 6px 16px #0006,0 0 19px #fff3;
    -webkit-backdrop-filter:blur(7px) saturate(170%) brightness(1.38);
    backdrop-filter:blur(7px) saturate(170%) brightness(1.38);
  }
  nav.atl-glass.moving:not(.tabbar)::before,nav.atl-glass.moving .tab-indicator {transition:none}
  .light nav.atl-glass.held:not(.tabbar)::before,.light nav.atl-glass.held .tab-indicator {
    background-color:#8792aa29;border-color:#fff;box-shadow:inset 0 2px 4px #fff,inset 0 -2px 4px #fff9,0 5px 16px #32456338;
  }
  nav.atl-glass > button > :is(svg,span){transition:transform .16s ease-out}
  nav.atl-glass.held > button.active > :is(svg,span){transform:translateY(-5px) scale(1.23)}
  nav.atl-glass.held > button.active {opacity:1;transform:translateY(-1px)}
  @media(prefers-reduced-motion:reduce){
    nav.atl-glass::before,nav.atl-glass .tab-indicator,nav.atl-glass > button > :is(svg,span){transition:none!important}
    nav.atl-glass.held > button.active > :is(svg,span){transform:none}
    nav.atl-glass.held:not(.tabbar)::before,nav.atl-glass.held .tab-indicator{transform:translateX(var(--lens-x))!important}
  }`;
  document.head.append(style);
  bar.classList.add('atl-glass');
  const buttons = () => [...bar.querySelectorAll('button')];
  let drag = null, frame = 0, blockUntil = 0;
  function paint() {
    frame = 0;
    const d = drag;
    if (!d || !d.held) return;
    const pos = Math.max(0, Math.min(d.count-1, (d.x-d.first)/d.width));
    const index = Math.round(pos);
    bar.style.setProperty('--lens-x',pos*d.width+'px');
    bar.style.setProperty('--shine', (50+(pos-index)*68)+'%');
    bar.style.setProperty('--lens-size', String(1.09+Math.abs(pos-index)*.17));
    if (index === d.current) return;
    const next = buttons()[index];
    if (!next) return;
    const direction = Math.sign(index-d.current);
    d.current = index;
    // Finance replaces the buttons on render. Capture stays on the persistent nav.
    next.click();
    const view = document.querySelector('main');
    if (!reduce.matches && view?.animate) {
      view.getAnimations?.().forEach(a=>a.cancel());
      view.animate([{opacity:.76,transform:'translateX('+direction*12+'px)'},{opacity:1,transform:'none'}],
        {duration:125,easing:'ease-out'});
    }
  }
  function hold() {
    if (!drag || drag.held) return;
    drag.held = true;
    try {bar.setPointerCapture(drag.id)} catch {}
    bar.classList.add('held');
    paint();
  }
  function finish(e,cancelled=false) {
    const d=drag;
    if (!d || (e && e.pointerId!==d.id)) return;
    clearTimeout(d.timer);
    cancelAnimationFrame(frame);frame=0;
    if(d.held) {
      if(!cancelled && e){d.x=e.clientX;paint()}
      blockUntil=performance.now()+400;
      bar.classList.remove('moving','held');
    }
    drag=null;
    if(bar.hasPointerCapture?.(d.id))bar.releasePointerCapture(d.id);
  }
  bar.addEventListener('pointerdown', e=>{
    if(!e.isPrimary || e.button!==0 || drag || document.querySelector('dialog[open]'))return;
    const list=buttons(), current=list.findIndex(b=>b.classList.contains('active'));
    if(current<0 || !e.target.closest('button'))return;
    const rect=list[0].getBoundingClientRect();
    if(!rect.width)return;
    e.stopImmediatePropagation();
    blockUntil=0;
    drag={id:e.pointerId,x:e.clientX,origin:e.clientX,first:rect.left+rect.width/2,
      width:rect.width,count:list.length,current,held:false,timer:setTimeout(hold,145)};
  },true);
  window.addEventListener('pointermove',e=>{
    if(!drag||drag.id!==e.pointerId)return;
    drag.x=e.clientX;
    if(Math.abs(drag.x-drag.origin)<6&&!drag.held)return;
    hold();
    bar.classList.add('moving');
    if(!frame)frame=requestAnimationFrame(paint);
  },true);
  window.addEventListener('pointerup',e=>finish(e),true);
  window.addEventListener('pointercancel',e=>finish(e,true),true);
  bar.addEventListener('lostpointercapture',e=>{if(e.target===bar)finish(e,true)});
  window.addEventListener('blur',()=>finish(null,true));
  document.addEventListener('visibilitychange',()=>{if(document.hidden)finish(null,true)});
  bar.addEventListener('click',e=>{
    if(e.isTrusted && e.detail && performance.now()<blockUntil){
      e.preventDefault();e.stopImmediatePropagation()
    }
  },true);
})();
