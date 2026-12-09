  function updateBatchUI(){
    const unlimited=by('fetch-scope').value==='all';
    const busy=!!task&&!task.finished;
    by('batch').disabled=unlimited||busy;
    const button=by('batch-infinite');
    button.disabled=busy;
    button.setAttribute('aria-pressed',String(unlimited));
    button.textContent=unlimited?'✓ ∞':'∞';
    button.title=unlimited?'Chuyển lại sang số lượng tùy chọn':'Fetch toàn bộ ID phù hợp trong database';
    const info=by('batch-info');
    info.classList.toggle('active',unlimited);
    info.textContent=unlimited?'∞ Tất cả ID phù hợp hiện có trong DB, không phải request vô hạn mãi mãi.':'Nhập số bất kỳ, ví dụ 1000, 5000, 10000; không còn giới hạn 500.';
  }
  function readFetchSettings(){
    const mode=by('fetch-mode').value;
    const speed=by('speed').value==='FAST'?'FAST':'GENTLE';
    const keyword=escapeText(by('fetch-keyword').value).toLowerCase();
    const scope=by('fetch-scope').value==='all'?'all':'batch';
    const order=['both','best','balanced','new'].includes(by('queue-order').value)?by('queue-order').value:'both';
    // Infinity is represented by scope='all', never by a non-JSON Infinity number.
    // Any finite positive safe integer is allowed; selection is naturally bounded by IDs available in the DB.
    let batch=null;
    if(scope==='batch'){
      const value=by('batch').value.trim();
      batch=Number(value);
      if(!value||!Number.isSafeInteger(batch)||batch<1){
        throw new Error('Item mỗi đợt phải là số nguyên dương; bấm ∞ để xử lý tất cả ID hiện có.');
      }
    }
    return {mode,speed,keyword,scope,order,batch,force:by('force-refresh').checked};
  }
  function candidateForFetch(r,cfg){
    if(cfg.keyword && !(r.keywords||[]).includes(cfg.keyword))return false;
    const locationStatus=LOCATION.status(r);
    if(locationStatus==='excluded')return false;
    if(locationStatus!=='verified-us')return true;
    if(cfg.mode==='pending')return !r.lastFetchAt || r.metricsStatus==='error';
    if(cfg.mode==='missing')return !Number.isSafeInteger(r.sold)||!Number.isSafeInteger(r.watch)||!Number.isSafeInteger(r.cart)||!r.listedUTC;
    return true;
  }
  async function runFetch(resume=false){
    await checkHold();
    let checkpoint=await DB.readMeta('fetchCheckpoint');
    let cfg,remaining;
    if(resume){
      if(!checkpoint?.remainingIds?.length)throw new Error('Không có Fetch Queue chưa hoàn thành');
      cfg=checkpoint.config;
      await refreshDB();
      const eligibleIds=new Set(rows.filter(r=>LOCATION.status(r)!=='excluded').map(r=>String(r.id)));
      remaining=checkpoint.remainingIds.filter(id=>eligibleIds.has(String(id)));
    }else{
      cfg=readFetchSettings();
      await refreshDB();
      // Unknown metrics do NOT mean 0. Default pending-only avoids repeating successfully fetched items.
      const candidates=rows.filter(x=>candidateForFetch(x,cfg) && (cfg.force || !x.lastFetchAt || Date.now()-x.lastFetchAt>=TTL));
      const ordered=orderFetchCandidates(candidates,cfg);
      remaining=(cfg.scope==='all'?ordered:ordered.slice(0,cfg.batch)).map(x=>x.id);
    }
    if(!remaining.length)throw new Error('Không có ID phù hợp để request (hoặc cache dưới 10 phút). Hãy Collect thêm hoặc đổi chế độ Fetch.');
    const t=taskInit('fetch',remaining.length);
    if(cfg.scope==='all')log('INFO','UNLIMITED_BATCH_SELECTED',{actualItems:remaining.length,note:'All eligible IDs at task start; stops on empty queue, user stop, or access denial'});
    const state={config:cfg,remainingIds:remaining,initial:remaining.length,done:0,state:'running',updatedUTC:stamp()};
    const ids=[...remaining];
    const stats={success:0,denied403:0,failed:0,excluded:0,unverified:0,...(resume?checkpoint?.stats:{})};
    state.stats=stats;
    let nextIndex=0,doneSaved=Promise.resolve();
    const saveCompletion=id=>{
      // Serialized checkpoint writes: never lose completed IDs due to concurrent workers.
      doneSaved=doneSaved.then(async()=>{
        state.remainingIds=state.remainingIds.filter(x=>x!==id);
        state.done=t.done;state.stats={...stats};state.updatedUTC=stamp();
        await DB.writeMeta('fetchCheckpoint',state);
      });
      return doneSaved;
    };
    try{
      await DB.writeMeta('fetchCheckpoint',state);
      log('INFO','FETCH_SETTINGS',{config:cfg,scheduled:ids.length,scope:cfg.scope||'batch',order:cfg.order||'legacy'});
      async function worker(workerNumber){
        while(!t.stop){
          if(!await waitIfPaused(t))break;
          const idx=nextIndex++;
          if(idx>=ids.length)break;
          const id=ids[idx];
          const result=await callWithRetry(t,{type:'ERFB_FETCH_ITEM',id},'ITEM',GAP[cfg.speed]);
          if(result?.ok&&!LOCATION.isUS(result)){
            const old=await DB.product(id);
            const excluded=LOCATION.status(result)==='excluded';
            if(old)await DB.updateItem(id,{location:result.location||null,locationStatus:excluded?'excluded':'unknown',locationPolicyVersion:LOCATION.VERSION,metricsStatus:excluded?'location-excluded':'location-unverified',fetchStatus:200,fetchError:null,lastFetchAt:Date.now(),observedUTC:result.observedUTC||stamp(),attempts:(old.attempts||0)+1});
            stats[excluded?'excluded':'unverified']++;
            log('INFO',excluded?'ITEM_LOCATION_EXCLUDED':'ITEM_LOCATION_UNVERIFIED',{id,location:result.location||null,note:'Không đưa vào kết quả US, Gallery hoặc Queue.'});
          }else if(result?.ok){
            const old=await DB.product(id);
            if(old){
              const status=(Number.isSafeInteger(result.sold)&&result.listedUTC)?'verified':'partial';
              await DB.updateItem(id,{metricsStatus:status,sold:result.sold??null,soldIsMinimum:!!result.soldIsMinimum,
                soldSource:result.soldSource||null,soldMissingKind:result.soldMissingKind||null,
                watch:result.watch??null,watchIsMinimum:!!result.watchIsMinimum,
                cart:result.cart??null,listedUTC:result.listedUTC||null,location:result.location||null,locationStatus:'verified-us',locationPolicyVersion:LOCATION.VERSION,
                fetchStatus:200,fetchError:null,parserDiagnostic:result.parserDiagnostic||null,
                galleryImages:result.galleryImages?.length?result.galleryImages:(old.galleryImages||[]),
                gallerySource:result.galleryImages?.length?result.gallerySource:(old.gallerySource||null),
                galleryDiscovered:result.galleryImages?.length?result.galleryDiscovered:(old.galleryDiscovered||0),
                galleryTruncated:result.galleryImages?.length?!!result.galleryTruncated:!!old.galleryTruncated,
                galleryPartial:result.galleryImages?.length?!!result.galleryPartial:!!old.galleryPartial,
                lastFetchAt:Date.now(),observedUTC:result.observedUTC||stamp(),attempts:(old.attempts||0)+1});
              }
            stats.success++;
            log('INFO','ITEM_SAVED',{id,status:200,sold:result.sold??null,watch:result.watch??null,cart:result.cart??null,listedUTC:result.listedUTC||null,reason:result.soldMissingKind||null,ms:result.ms});
          }else if(result?.status===429){
            // HTTP 429 is rate-limiting; preserve this item in checkpoint and stop the batch.
            break;
          }else if(result?.status===403){
            // HTTP 403 is item-scoped: mark and dequeue this ID, then continue to next ID.
            // No retry for this ID in the current run, and no 4-5 minute global hold.
            const old=await DB.product(id);
            if(old)await DB.updateItem(id,{metricsStatus:'error',fetchStatus:403,fetchError:'HTTP 403 (skipped, no retry in this run)',lastFetchAt:Date.now(),attempts:(old.attempts||0)+1});
            stats.denied403++;
            log('WARN','ITEM_403_SKIPPED',{id,status:403,note:'Không retry item này trong lượt hiện tại; tiếp tục item kế.'});
          }else if(result){
            const old=await DB.product(id);
            if(old){await DB.updateItem(id,{metricsStatus:'error',fetchStatus:result.status??null,fetchError:result.error||'Unknown request error',lastFetchAt:Date.now(),attempts:(old.attempts||0)+1});}
            stats.failed++;
            log('ERROR','ITEM_FAILED',{id,status:result.status??null,error:result.error||'Unknown error'});
          }else{break;}
          t.done++;
          await saveCompletion(id);
          by('fetch-status').textContent=`${t.done}/${t.total} item đã xử lý · ${cfg.speed} · ${t.stop?'dừng':'đang chạy'}`;
          progressText('Fetch Metrics đang chạy',`Đã xử lý Item #${id} · chỉ giữ kết quả US đã xác minh`,t.done,t.total);
          by('request-state').textContent=`Item ${id} · ${result?.status||'Network error'}`;
          if(t.done%10===0 || t.done===t.total)await refreshDB();
        }
      }
      await Promise.all(Array.from({length:CONCURRENT[cfg.speed]},(_,i)=>worker(i+1)));
      await doneSaved;
      state.state=t.stop?'stopped':'completed';state.updatedUTC=stamp();
      await DB.writeMeta('fetchCheckpoint',state);
      by('fetch-status').textContent=`${t.done}/${t.total} item đã xử lý · ${cfg.speed} · ${t.stop?'đã dừng':'hoàn tất'}`;
      if(!t.stop)message(`Fetch đã xử lý ${fmt(t.done)} item: ${fmt(stats.success)} US, ${fmt(stats.excluded)} bị loại, ${fmt(stats.unverified)} chưa xác minh vị trí, ${fmt(stats.denied403)} HTTP 403, ${fmt(stats.failed)} lỗi khác.`,'ok');
    }catch(e){markStopped(String(e.message||e));log('ERROR','FETCH_EXCEPTION',{error:String(e.message||e)});}
    finally{await taskFinish(t,`${fmt(t.done)}/${fmt(t.total)} item xử lý · ${fmt(state.remainingIds.length)} ID còn lại trong queue`);}
  }
