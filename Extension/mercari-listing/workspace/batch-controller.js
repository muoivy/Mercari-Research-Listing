  // v3: Dashboard only schedules work. The service worker owns the persistent run.
  async function runBatch({relistingIds=null,relistingSummary=''}={}) {
    if(busy||batchRunning||queueMutationPending||queueConflict)throw new Error('Đã có Automation Engine hoặc thao tác Queue đang hoạt động.');
    await setBusy(true);
    try{
    await flushCardSave();
    const relisting=Array.isArray(relistingIds);
    const mode=relisting?'publish':$('mlt-batch-mode').value;
    const selectedRows=relisting?queue.filter(a=>relistingIds.includes(a.id)):selectedItems();
    const limitRaw=Number($('mlt-batch-limit').value);
    const max=limitRaw===0?10000:clampInt(limitRaw,1,10000);
    const minGap=clampInt($('mlt-batch-gap').value,25,180);
    if(!selectedRows.length)throw new Error('Chọn những sản phẩm cần chạy trước.');
    const registry=await readRegistry();registrySnapshot=registry;
    const items=[],skipped=[],invalid=[];let galleryChanged=false;
    for(const a of selectedRows){
      const r=registry[a.id];
      if((relisting&&r?.status!=='retry-authorized')||r?.status==='confirmed'||r?.status==='pending'||['published-confirmed','published-url-observed','publish-unverified','publish-submitted-unverified','draft-unverified','draft-clicked-unverified'].includes(a.state)){
        skipped.push(a.id);continue;
      }
      if(mode==='draft'&&['draft-navigation-observed','draft-verified'].includes(a.state)){skipped.push(a.id);continue;}
      try{const issues=configIssues(a,mode);if(issues.length)throw new Error(issues.join(' '));const urls=await itemGallery(a);if(!a.manualProduct&&a.galleryCount!==urls.length){a.galleryCount=urls.length;galleryChanged=true;}if(!urls.length)throw new Error('Chưa có Gallery đã xác minh. Tải ảnh trước khi chạy batch.');items.push({id:a.id,photoMode:a.photoMode||'all',config:buildConfig(a),...(a.manualProduct?{manualProduct:PS.snapshot(a.manualProduct,a.id),rightsConfirmed:true}:{})});}
      catch(error){
        a.state='needs-review';a.lastError='Preflight Queue: '+String(error.message||error);
        invalid.push({itemId:a.id,error:a.lastError});
      }
      if(items.length>=max)break;
    }
    if(invalid.length||galleryChanged){await saveQueue();renderQueueTable();}if(invalid.length)await log('ENGINE_INPUT_INVALID_SKIPPED',{items:invalid},'WARN');
    if(!items.length){status((relistingSummary?relistingSummary+' ':'')+'Không còn listing đủ điều kiện; '+skipped.length+' bỏ qua, '+invalid.length+' cần sửa.','warn');return;}
    // Explicit Start is the authorization for this batch, including the image-use notice in the Listing workspace. Queue insertion is not authorization.
    const response=await chrome.runtime.sendMessage({type:'MLT_ENGINE_START',mode,items,gapSeconds:minGap,queueExpected:QR.copy(queueBase),mapsExpected:QR.copy(mapsBase),...(relisting?{relisting:true}:{})});
    if(!response?.ok)throw new Error(response?.error||'Không thể khởi động Automation Engine.');
    await log('DASHBOARD_ENGINE_START',{batchId:response.id,selected:items.length,skipped:skipped.length,invalid:invalid.length,mode},'SUCCESS');
    const live=await chrome.storage.local.get(ENGINE_KEY);
    await reflectEngineState(live[ENGINE_KEY]);
    status((relistingSummary?relistingSummary+' ':'')+'Đã giao '+(response.total??items.length)+' listing cho Automation Engine.'+(relisting&&invalid.length?' '+invalid.length+' thẻ cần sửa.':'')+' Có thể đóng Dashboard; Mimic phải luôn mở.','ok');
    }finally{if(!batchRunning)await setBusy(false);}
  }
  async function reflectEngineState(s){
    // Missing snapshot is idle, not a permanently active batch.
    s=s||{status:'idle',items:[]};
    currentEngineStatus=s.status;
    const active=['running','stopping'].includes(s.status);
    if(batchRunning!==active){batchRunning=active;await setBusy(active);}
    const resume=$('mlt-batch-resume');
    if(resume){resume.hidden=!['paused','paused-attention'].includes(s.status);resume.disabled=active;}
    $('mlt-batch-stop').disabled=!active;updateRelistingControls();
    const current=s.items?.[s.index]?.id||'—';
    const progress=(s.completed||0)+'/'+(s.items?.length||0);
    const bar=$('mlt-engine-bar'),summary=$('mlt-engine-summary');
    const total=s.items?.length||0, handled=(s.completed||0)+(s.needsReview||0)+(s.skipped||0);
    if(bar){bar.max=Math.max(1,total);bar.value=Math.min(total,handled);}
    if(summary)summary.textContent='Đã đăng/lưu: '+(s.completed||0)+' · Cần kiểm tra: '+(s.needsReview||0)+' · Bỏ qua: '+(s.skipped||0)+' · Chưa xử lý: '+Math.max(0,total-handled);
    const text=s.status==='running'||s.status==='stopping'
      ?'Đang chạy '+progress+' · #'+current+' · '+(s.phaseDetail||s.phase||'pending')
      :s.status==='paused-attention'?(s.awaitingDirectForm?'Tạm dừng tại #'+current+' · Kiểm tra form Direct · ':s.awaitingActionButton?'Tạm dừng tại #'+current+' · Kiểm tra nút lưu/đăng · ':'Cần xử lý tài khoản/trang · ')+progress
      :s.status==='paused'?'Đã tạm dừng · '+progress
      :s.status==='complete'?'Đã hoàn tất '+progress
      :s.status==='completed-with-review'?'Đã xử lý hết Queue · '+progress+' · '+(s.needsReview||0)+' cần kiểm tra'
      :s.status+' · '+progress;
    showBatchProgress(text);
    $('mlt-batch-countdown').textContent=s.nextAt&&s.nextAt>Date.now()?'Tiếp tục sau '+Math.ceil((s.nextAt-Date.now())/1000)+' giây':'';
    if(s.status==='paused-attention'&&s.lastError)status(s.awaitingActionButton?'Giữ tab Mercari hiện tại để kiểm tra form, không bấm List/Save Draft thủ công. Khi nút khả dụng, bấm Tiếp tục để xác minh lại: '+s.lastError:'Cần xử lý rồi bấm Tiếp tục: '+s.lastError,'error');
  }
  async function resumeEngine(){
    const r=await chrome.runtime.sendMessage({type:'MLT_ENGINE_RESUME'});
    if(!r?.ok)throw new Error(r?.error||'Không thể tiếp tục.');
    await reflectEngineState((await chrome.storage.local.get(ENGINE_KEY))[ENGINE_KEY]);
  }
  async function stopEngine(){
    const r=await chrome.runtime.sendMessage({type:'MLT_ENGINE_STOP'});
    if(!r?.ok)throw new Error(r?.error||'Không thể yêu cầu dừng.');
    status('Đã gửi lệnh tạm dừng. Engine dừng tại checkpoint an toàn, không bấm lại List.','warn');
  }

