  async function commitQueue(next,extra={},guard={}) {
    if(queueConflict)throw new Error('Queue đã thay đổi. Reload Dashboard trước khi tiếp tục.');
    const snapshot=QR.copy(next);queueWritesPending++;
    const work=queueWriteChain.then(async()=>{
      if(queueConflict)throw new Error('Queue conflict; reload Dashboard.');
      try{queueBase=await QR.commit(queueBase,snapshot,extra,guard);}
      catch(e){queueConflict=true;status('Không lưu Queue: '+e.message+' Dữ liệu đã lưu vẫn nguyên vẹn. Reload Dashboard.','error');updateBatchStartLabel();updateClearQueueControls();document.dispatchEvent(new Event('mrl:listing-ready'));throw e;}
    });
    queueWriteChain=work.catch(()=>{});
    try{return await work;}finally{queueWritesPending--;}
  }
  async function saveQueue() {return commitQueue(queue);}
  function setQueueMutationPending(value){queueMutationPending=value;updateClearQueueControls();document.dispatchEvent(new Event('mrl:listing-ready'));}
  function updateClearQueueControls() {
    const clear=$('mlt-clear-all-queue'),undo=$('mlt-undo-clear-queue');
    if(!clear||!undo)return;
    clear.disabled=busy||batchRunning||queueMutationPending||queueConflict||queue.length===0;
    clear.textContent=queue.length?`Xóa toàn bộ Queue (${queue.length})`:'Queue đã trống';
    undo.hidden=undoQueueCount===0;
    undo.disabled=busy||batchRunning||queueMutationPending||queueConflict||undoQueueCount===0;
    undo.textContent=`↶ Hoàn tác xóa (${undoQueueCount})`;
    updateListingExportControls();updateRelistingControls();
  }
  async function clearAllQueue() {
    if(busy||batchRunning||queueMutationPending)throw new Error('Batch/tiến trình đang chạy. Hãy dừng và đợi hoàn tất trước khi xóa Queue.');
    if(!queue.length){status('Queue đã trống; có thể thêm sản phẩm mới từ Filter & Rank.','ok');return;}
    setQueueMutationPending(true);
    try {
      if(cardSaveTimer){clearTimeout(cardSaveTimer);cardSaveTimer=null;}
      const clearedItems=queue.map(item=>({...item}));
      const backup={version:1,items:clearedItems,clearedAt:new Date().toISOString()};
      // Queue + Undo snapshot are written together, after any in-flight card edits.
      await commitQueue([],{[QUEUE_UNDO_KEY]:backup});
      queue=[];checkedIds.clear();selected='';cardPage=0;lastPreparedItemId=null;
      undoQueueCount=clearedItems.length;
      showBatchProgress('Queue đã làm trống');$('mlt-batch-countdown').textContent='';
      renderQueueTable();
      status(`Đã xóa ${clearedItems.length} sản phẩm khỏi Listing Queue. Có thể thêm sản phẩm khác ngay. Lịch sử đã đăng, Mapping, dữ liệu eBay và log vẫn giữ nguyên.`, 'ok');
      await log('QUEUE_CLEAR_ALL',{removed:clearedItems.length,undoAvailable:true,publishedRegistryPreserved:true,ebayDatabasePreserved:true},'SUCCESS');
    } finally {setQueueMutationPending(false);}
  }
  async function undoClearQueue() {
    if(busy||batchRunning||queueMutationPending)throw new Error('Batch/tiến trình đang chạy. Không thể hoàn tác lúc này.');
    setQueueMutationPending(true);
    try {
      if(cardSaveTimer){clearTimeout(cardSaveTimer);cardSaveTimer=null;}
      const saved=await chrome.storage.local.get(QUEUE_UNDO_KEY);
      const backup=saved[QUEUE_UNDO_KEY];
      if(!backup||!Array.isArray(backup.items)||!backup.items.length){
        undoQueueCount=0;status('Không có Queue vừa xóa để hoàn tác.','warn');return;
      }
      const have=new Set(queue.map(a=>a.id)),restored=[];
      for(const item of backup.items){
        const id=String(item?.id||'');
        if(!PS.validId(id)||have.has(id))continue;
        have.add(id);restored.push({...item,id});
      }
      // Preserve new products added since Clear All; never replace them.
      const merged=[...restored,...queue];
      await commitQueue(merged,{[QUEUE_UNDO_KEY]:null},{undo:backup});
      queue=merged;checkedIds.clear();cardPage=0;selected=queue[0]?.id||'';
      undoQueueCount=0;renderQueueTable();
      status(`Đã khôi phục ${restored.length} sản phẩm; giữ nguyên ${merged.length-restored.length} sản phẩm thêm sau khi xóa.`, 'ok');
      await log('QUEUE_CLEAR_UNDONE',{restored:restored.length,queueCount:queue.length},'SUCCESS');
    } finally {setQueueMutationPending(false);}
  }
  async function saveMapsAndQueue() {const next=QR.copy(mappings);await commitQueue(queue,{[MAP_KEY]:next},{maps:mapsBase});mapsBase=next;}
