  async function refreshLogs() {
    try {
      const store=await chrome.storage.local.get(LOG_KEY);
      const events=Array.isArray(store[LOG_KEY])?store[LOG_KEY]:[];
      $('mlt-log-count').textContent=events.length+' events';
      $('mlt-last-log').textContent=events.slice(-13).map(e=>{
        const msg=e.data?.error||e.data?.message||'';
        return (e.timestamp||'').slice(11,19)+' ['+(e.level||'INFO')+'] '+e.code+(msg?' | '+String(msg).slice(0,140):'');
      }).join('\n')||'[Mercari] Chưa có log.';
    }catch(e){console.warn('Mercari log render',e);}
  }
  async function exportLogs() {
    try {await chrome.runtime.sendMessage({type:'MLT_FLUSH'});}catch(_){}
    const data=await chrome.storage.local.get(LOG_KEY);
    const events=data[LOG_KEY]||[];
    const report={format:'EBAY_MERCARI_QUEUE_DIAGNOSTICS_V317',version:'@MRL_VERSION@',exportedAt:new Date().toISOString(),
      notes:['One click on explicitly labelled Publish LIVE runs selected items; no extra confirmation dialogs; no retries after uncertain results.','No cookies, tokens or raw description/photo data.','ZIP guard reloads at most once and only if form is pristine.','DOM photo success alone does not prove server persistence.'],
      queueSummary:{count:queue.length,states:queue.reduce((x,a)=>(x[a.state]=(x[a.state]||0)+1,x),{}),items:queue.map(x=>({itemId:x.id,mappingId:x.mappingId,sizeOptionLabel:x.sizeOptionLabel||null,photoMode:x.photoMode,state:x.state,price:Number(x.price)||null,titleLength:x.title?.length||0,lastResultUrl:x.lastResultUrl||null,lastError:x.lastError||null}))},
      batchState:(await chrome.storage.local.get(BATCH_KEY))[BATCH_KEY]||null,
      persistentEngine:(await chrome.storage.local.get(ENGINE_KEY))[ENGINE_KEY]||null,
      publishedRegistry:(await chrome.storage.local.get(REGISTRY_KEY))[REGISTRY_KEY]||{version:1,entries:{}},events};
    const blob=new Blob([JSON.stringify(report,null,2)],{type:'application/json'});
    const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;
    a.download='eBay_Mercari_Queue_LOG_'+new Date().toISOString().replace(/[:.]/g,'-')+'.json';
    document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),8000);
    status('Đã xuất '+events.length+' log events.','ok');
  }
