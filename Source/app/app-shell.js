/* Dashboard navigation only. Never reads or writes product data. */
(() => {
  'use strict';
  const KEY='mrl.activeView',views=['bulk','manual','shop','listing'];
  const $=id=>document.getElementById(id);
  function setView(view){
    if(!views.includes(view))view='bulk';
    for(const el of document.querySelectorAll('[data-bre-view]'))el.hidden=el.dataset.breView!==view;
    for(const el of document.querySelectorAll('[data-bre-tab]'))el.setAttribute('aria-pressed',String(el.dataset.breTab===view));
    if(view!=='manual'&&$('manual-gallery')?.open)$('manual-gallery').close();
    try{localStorage.setItem(KEY,view);}catch{/* Preference storage may be unavailable. */}
    document.dispatchEvent(new CustomEvent('mrl:view-change',{detail:{view}}));
  }
  for(const el of document.querySelectorAll('[data-bre-tab]'))el.addEventListener('click',()=>setView(el.dataset.breTab));
  // Mirror existing UI totals only. Keep titles/descriptions static and own navigation counters here.
  function bindCount(sourceId,targetId,format){
    const source=$(sourceId),target=$(targetId);
    if(!source||!target)return;
    function update(){
      const value=format(source.textContent.trim());
      if(target.textContent!==value)target.textContent=value;
      target.hidden=!value;
    }
    new MutationObserver(update).observe(source,{childList:true,characterData:true,subtree:true});
    update();
  }
  bindCount('manual-total','manual-nav-count',value=>/^\d[\d,]*$/.test(value)?value+' sản phẩm':'');
  bindCount('shop-total','shop-nav-count',value=>/^\d[\d,]*$/.test(value)?value+' sản phẩm':'');
  bindCount('mlt-queue-count','manual-nav-queue',value=>/^\d[\d,]* sản phẩm$/.test(value)?value:'');
  let initial='bulk';try{initial=localStorage.getItem(KEY)||initial;}catch{}
  setView(initial);
})();
