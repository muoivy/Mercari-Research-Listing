  async function checkHold(){
    const hold=await DB.readMeta('accessHold');
    // Ignore v3.0.0 legacy 403 holds; one refused ITEM must not lock subsequent jobs.
    // 429 is a rate-limit response, so its existing timed hold is kept.
    if(Number(hold?.status)!==429 || !(hold?.until>Date.now()))return;
    const mins=Math.ceil((hold.until-Date.now())/60000);
    throw new Error(`eBay đã trả HTTP 429 ở ${hold.stage}. Đang tạm ngừng do giới hạn request, còn khoảng ${mins} phút.`);
  }
  function markStopped(reason){
    if(!task)return;
    task.stop=true;task.stopReason=reason;
    if(task.kind==='gallery'&&task.galleryAbort)task.galleryAbort.abort();
    message(`Đã dừng an toàn: ${reason}. Dữ liệu đã thu thập được giữ nguyên trong IndexedDB.`, 'warn');
    log('WARN','TASK_STOP',{reason});
  }
  async function setHold(status,stage){
    // Only HTTP 429 creates a global timed hold. HTTP 403 is a per-request denial.
    if(status===429)await DB.writeMeta('accessHold',{status,stage,until:Date.now()+BLOCK_MS,observedUTC:stamp()});
    markStopped(`${stage} HTTP ${status}`);
    log('ERROR',status===429?'RATE_LIMIT_HOLD':'ACCESS_DENIED',{status,stage});
  }
  async function waitIfPaused(t){
    while(t.paused&&!t.stop){await sleep(140);}
    return !t.stop;
  }
  async function paced(t,gap){
    if(!await waitIfPaused(t))return false;
    const start=Math.max(Date.now(),lastStartAt+gap);
    lastStartAt=start;
    if(start>Date.now())await sleep(start-Date.now());
    return await waitIfPaused(t);
  }
  async function callWithRetry(t,payload,stage,gap){
    for(let attempt=1;attempt<=3;attempt++){
      if(t.stop||!await paced(t,gap))return null;
      const res=await bridge(payload);
      log(res?.ok?'DEBUG':'WARN',res?.ok?stage+'_HTTP_200':stage+'_REQUEST_FAIL',{
        page:payload.page,id:payload.id,status:res?.status||null,ms:res?.ms,error:res?.error||null,attempt});
      if(res?.ok)return res;
      if(res?.status===403){
        // Never retry the same 403 response. Let caller handle scope (ITEM vs SEARCH).
        log('WARN','HTTP_403_NO_RETRY',{id:payload.id||null,page:payload.page||null,stage,status:403});
        return res;
      }
      if(res?.status===429){await setHold(res.status,stage);return res;}
      if(res?.errorType==='BRIDGE_DISCONNECTED'){markStopped('Mất kết nối tab eBay');return res;}
      if(![null,500,502,503,504].includes(res?.status) || !['NETWORK','TIMEOUT','HTTP'].includes(res?.errorType))return res;
      if(attempt<3){log('WARN','TRANSIENT_RETRY',{status:res?.status,error:res?.error||null,attempt});await sleep(attempt*1500);}
      else return res;
    }
    return null;
  }
