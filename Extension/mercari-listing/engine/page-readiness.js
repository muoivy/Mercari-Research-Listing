/* Shared, read-only Create Listing readiness. Only pristine, verified pages
   may be reloaded; no recovery after a submission or on a restriction page. */
(() => {
  'use strict';
  const MAX_RELOADS=3;
  const initialWait=13000, reloadWait=22000, pollInterval=800;
  const SELL='https://www.mercari.com/sell/';
  function isSell(url){
    try {const u=new URL(url);return u.protocol==='https:'&&u.hostname==='www.mercari.com'&&/^\/sell\/?$/.test(u.pathname);}
    catch{return false;}
  }
  const fail=message=>new Error('PAGE_LOAD_GUARD: '+message);
  async function inspectTab(getTab){
    let tab;
    try{tab=await getTab();}catch{throw fail('Original Mercari tab is closed. Check the current item manually.');}
    if(!tab)throw fail('Original Mercari tab is closed.');
    if(tab.pendingUrl&&!isSell(tab.pendingUrl))throw fail('Mercari redirected away from Create Listing; check login or page manually.');
    if(!isSell(tab.url)){
      // A newly allocated tab can temporarily have no URL or about:blank,
      // even when Chrome has not yet populated pendingUrl/status.
      if(!tab.url||tab.url==='about:blank')return {...tab,loadingSell:true};
      throw fail('Mercari redirected away from Create Listing; check login or page manually.');
    }
    return {...tab,loadingSell:tab.status==='loading'||Boolean(tab.pendingUrl)};
  }
  function checkState(state,zip,allowFilled){
    if(!state)return false;
    if(state.path&&!/^\/sell\/?$/.test(state.path))throw fail('Not on the new Create Listing form.');
    if(state.pageProblem==='blocked')throw fail('Mercari login, verification or access restriction requires manual attention.');
    if(!allowFilled&&state.pristine!==true)throw fail('Form already contains data. No automatic reload or overwrite.');
    if(state.hydrated&&state.hasShipsFrom){
      if(state.zip!==zip)throw fail('ShipsFrom ZIP mismatch: expected '+zip+', actual '+state.zip+'.');
      return state.formReady===true;
    }
    return false;
  }
  async function ensure({getTab,probe,reload,checkAbort,recordReload,report,zip,reloads=0,clock=Date.now,sleep,checkRuntime=async()=>true,allowFilled=false,allowReload=true}){
    let count=Math.max(0,Math.min(MAX_RELOADS,Number(reloads)||0));
    for(;;){
      const until=clock()+(count?reloadWait:initialWait);
      let reason='Create Listing form did not hydrate';
      let state=null;
      const inspect=async()=>{
        await checkAbort();
        const tab=await inspectTab(getTab);
        state=null;
        if(tab.loadingSell)return {ready:false,loading:true};
        try{state=await probe();}catch{state=null;}
        if(checkState(state,zip,allowFilled)){
          let compatible=false;
          try{compatible=await checkRuntime();}catch{}
          await checkAbort();
          if(compatible){
            const current=await inspectTab(getTab);
            if(!current.loadingSell){
              await report('ENGINE_CREATE_PAGE_READY',{reloads:count,zip:state.zip},'SUCCESS');
              return {ready:true};
            }
          }
          reason='Mercari content runtime unavailable or outdated';
          return {ready:false,stale:!compatible};
        }
        if(state?.pageProblem==='not-found'||state?.pageProblem==='server-error'){
          reason=state.pageProblem==='not-found'?'Mercari page shows 404 / Not Found':'Mercari page shows a temporary server error';
          return {ready:false,pageError:true};
        }
        return {ready:false};
      };
      do {
        const result=await inspect();
        if(result.ready)return state;
        if(result.pageError||result.stale)break;
        await sleep(pollInterval);
      }while(clock()<until);
      if(!allowReload||allowFilled)throw fail(reason+'. Check the original tab manually; no automatic reload.');
      if(count>=MAX_RELOADS)throw fail(reason+' after '+MAX_RELOADS+' reloads. Check the original tab, then resume.');
      // Wait once more and inspect live state, not the previous document.
      await sleep(2000);
      const latest=await inspect();
      if(latest.ready)return state;
      if(latest.loading)throw fail('Create Listing navigation has not completed. Wait or refresh manually, then resume.');
      if(!state||state.pristine!==true)throw fail('Cannot verify an empty Create Listing form. No automatic reload; inspect tab and resume.');
      await checkAbort();
      const current=await inspectTab(getTab);
      if(current.loadingSell)throw fail('Navigation changed before reload. Inspect the original tab.');
      // Never reload based solely on the previous form snapshot.
      let finalState;
      try{finalState=await probe();}catch{throw fail('Page state unavailable before reload.');}
      if(checkState(finalState,zip,false)){
        let compatible=false;try{compatible=await checkRuntime();}catch{}
        if(compatible){await checkAbort();const t=await inspectTab(getTab);if(!t.loadingSell){
          await report('ENGINE_CREATE_PAGE_READY',{reloads:count,zip:finalState.zip},'SUCCESS');return finalState;
        }}
      }
      if(!finalState||finalState.pristine!==true)throw fail('Cannot verify empty form before reload.');
      await checkAbort();
      if((await inspectTab(getTab)).loadingSell)throw fail('Navigation changed before reload.');
      count++;
      await recordReload(count);
      await report('ENGINE_CREATE_PAGE_RELOAD',{attempt:count,maxReloads:MAX_RELOADS,reason},'WARN');
      await checkAbort();
      if((await inspectTab(getTab)).loadingSell)throw fail('Navigation changed before reload.');
      try{await reload();}catch(e){throw fail('Cannot reload original Create Listing tab: '+String(e?.message||e).slice(0,180));}
    }
  }
  globalThis.ERFB_CREATE_PAGE=Object.freeze({ensure,MAX_RELOADS,isSell,inspectTab,fail,SELL});
})();
