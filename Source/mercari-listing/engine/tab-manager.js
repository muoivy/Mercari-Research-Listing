/* One Create Listing tab lifecycle for worker and workspace. No submit actions. */
(() => {
  'use strict';
  const P=globalThis.ERFB_CREATE_PAGE;
  const clean=e=>String(e?.message||e).slice(0,180);
  async function open({create,checkAbort=async()=>{}}){
    await checkAbort();
    let tab;
    try{tab=await create({url:P.SELL,active:true});}
    catch(e){throw P.fail('Cannot open Create Listing tab: '+clean(e));}
    if(!Number.isInteger(tab?.id)||tab.id<0)throw P.fail('Chrome did not return a valid Create Listing tab ID.');
    // The caller checkpoints the returned ID before checking Stop or probing DOM.
    return tab;
  }
  function bounded(promise,ms){
    let timer;
    return Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>reject(P.fail('Read-only tab probe timed out.')),ms);})]).finally(()=>clearTimeout(timer));
  }
  async function ready({tabId,getTab,send,reload,checkAbort=async()=>{},recordReload=async()=>{},report=async()=>{},zip,version,reloads=0,sleep,allowFilled=false,allowReload=true}){
    return P.ensure({getTab:()=>getTab(tabId),
      probe:async()=> (await bounded(send(tabId,{type:'MLT_PREFLIGHT',expectedZip:zip}),4000))?.state,
      checkRuntime:async()=>{const r=await bounded(send(tabId,{type:'MLT_RUNTIME_VERSION'}),4000);return r?.version===version&&Array.isArray(r.fields)&&r.fields.includes('size');},
      reload:()=>reload(tabId),checkAbort,recordReload,report,zip,reloads,sleep,allowFilled,allowReload});
  }
  globalThis.ERFB_MERCARI_TABS=Object.freeze({open,ready});
})();
