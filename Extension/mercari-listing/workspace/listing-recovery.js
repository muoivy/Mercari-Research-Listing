  // Explicit per-card recovery. Only the service worker may authorize a new attempt.
  async function authorizeListingRetry(id){
    if(busy||batchRunning||queueMutationPending||queueConflict)throw new Error('Queue is busy. Stop the batch safely or refresh Dashboard.');
    await setBusy(true);
    try{
      await flushCardSave();
      const item=queue.find(a=>a.id===id),entries=await readRegistry(),record=entries[id];
      if(!item||record?.status!=='pending'||!record.attemptId)throw new Error('This item is no longer pending. Refresh Dashboard.');
      if(!confirm('Retry Listing #'+PS.sourceId(id)+'?\n\n'+item.title+'\n\nX\u00e1c nh\u1eadn b\u1ea1n \u0111\u00e3 ki\u1ec3m tra Active v\u00e0 Drafts tr\u00ean Mercari: s\u1ea3n ph\u1ea9m CH\u01afA \u0110\u0102NG, kh\u00f4ng c\u00f3 b\u1ea3n nh\u00e1p v\u00e0 \u0111\u00e3 \u0111\u00f3ng tab listing c\u0169.\n\nCh\u1ec9 m\u1edf kh\u00f3a th\u1ebb n\u00e0y. B\u1ea1n s\u1ebd ph\u1ea3i b\u1ea5m Start \u0111\u1ec3 ch\u1ea1y l\u1ea1i.'))return;
      await registryCall('MLT_REGISTRY_AUTHORIZE_RETRY',{itemId:id,expectedAttemptId:record.attemptId,expectedItem:QR.copy(item),confirmedNotListed:true});
      await reloadAfterRetry([id],false);
      status('\u0110\u00e3 m\u1edf kh\u00f3a #'+PS.sourceId(id)+'. Ch\u1ecdn th\u1ebb c\u1ea7n ch\u1ea1y v\u00e0 b\u1ea5m Start batch m\u1edbi; kh\u00f4ng c\u1ea7n th\u00eam l\u1ea1i s\u1ea3n ph\u1ea9m.','ok');
    }finally{await setBusy(false);renderQueueTable();}
  }

  async function reloadAfterRetry(ids,onlyRecovered){
    const saved=await chrome.storage.local.get([QUEUE_KEY,REGISTRY_KEY]);
    queue=Array.isArray(saved[QUEUE_KEY])?QR.copy(saved[QUEUE_KEY]):[];queueBase=QR.copy(queue);
    registrySnapshot=saved[REGISTRY_KEY]?.entries||{};
    const allowed=new Set(ids.filter(id=>queue.some(a=>a.id===id)&&registrySnapshot[id]?.status==='retry-authorized'));
    checkedIds=new Set(onlyRecovered?allowed:[...checkedIds].filter(x=>queue.some(a=>a.id===x)).concat([...allowed]));
    if(allowed.has(lastPreparedItemId)){lastPreparedItemId=null;lastMercariTabId=null;}
    await refreshPublishedCount();renderQueueTable();
  }
  function selectedRetryCount(){return selectedItems().filter(a=>registrySnapshot[a.id]?.status==='pending'&&registrySnapshot[a.id]?.attemptId).length;}
  function updateRelistingControls(){
    const btn=$('mlt-batch-relist');if(!btn)return;
    const count=selectedRetryCount(),paused=['paused','paused-attention'].includes(currentEngineStatus);
    btn.textContent='↻ Relisting đã chọn ('+count+')';
    btn.disabled=busy||batchRunning||queueMutationPending||queueConflict||paused||!count;
    btn.title=paused?'Hoàn tất batch đang tạm dừng trước khi Relisting.':count?'Đăng thật lại các thẻ đã chọn đang chờ xác minh; bỏ qua sản phẩm đã đăng.':'Chọn các thẻ đang chờ xác minh để đăng lại.';
  }
  async function relistSelected(){
    if(busy||batchRunning||queueMutationPending||queueConflict||['paused','paused-attention'].includes(currentEngineStatus))throw new Error('Hoàn tất batch hiện tại trước khi Relisting.');
    await setBusy(true);
    let recovered=[],summary='';
    try{
      await flushCardSave();
      const entries=await readRegistry(),selected=selectedItems();
      const requests=selected.filter(a=>entries[a.id]?.status==='pending'&&entries[a.id]?.attemptId).map(a=>({itemId:a.id,expectedAttemptId:entries[a.id].attemptId,expectedItem:QR.copy(a)}));
      if(!requests.length){status('Không có thẻ chờ xác minh trong lựa chọn. Sản phẩm đã đăng không được Relisting.','warn');return;}
      const skippedCount=selected.length-requests.length;
      if(!confirm('Relisting — ĐĂNG THẬT '+requests.length+' thẻ chờ xác minh?\n\nXác nhận bạn đã kiểm tra Active và Drafts: các sản phẩm này CHƯA ĐĂNG, không có Draft và đã đóng các tab listing cũ.\n\nSản phẩm đã đăng, có bằng chứng đã đăng/lưu nháp hoặc còn tab cũ sẽ bị bỏ qua. Chỉ dùng ảnh/nội dung bạn có quyền đăng. Sau khi xác nhận, Engine sẽ bắt đầu batch PUBLISH LIVE mới theo giới hạn và khoảng nghỉ đang đặt.'))return;
      const result=await registryCall('MLT_REGISTRY_AUTHORIZE_RETRY_MANY',{items:requests,confirmedNotListed:true});
      recovered=result.authorized.map(x=>x.itemId);
      summary='Relisting: '+recovered.length+' được mở khóa · '+(skippedCount+result.skipped.length)+' bỏ qua.';
      if(result.skipped.length)summary+=' '+result.skipped.slice(0,3).map(x=>'#'+PS.sourceId(x.itemId)+': '+x.error).join(' | ')+(result.skipped.length>3?' …':'');
      if(!recovered.length){status(summary,'warn');return;}
      await reloadAfterRetry(recovered,true);
      $('mlt-batch-mode').value='publish';
    }finally{await setBusy(false);renderQueueTable();}
    // Explicit bulk confirmation above authorizes this publish-only batch, not any
    // other selected products. Use the existing preflight/scheduling path.
    try{await runBatch({relistingIds:recovered,relistingSummary:summary});}
    catch(error){status(summary+' Chưa thể bắt đầu batch: '+String(error.message||error)+'. Các thẻ đã mở khóa được giữ trong Queue.','error');}
  }
