  async function guarded(fn){
    try{await fn();}catch(e){status('LỖI: '+String(e.message||e),'error');console.error('[Listing Queue]',e);}
  }
  async function init(){
    await DB.open();
    const saved=await chrome.storage.local.get([QUEUE_KEY,MAP_KEY,QUEUE_UNDO_KEY]);
    undoQueueCount=Array.isArray(saved[QUEUE_UNDO_KEY]?.items)?saved[QUEUE_UNDO_KEY].items.length:0;
    queue=Array.isArray(saved[QUEUE_KEY])?saved[QUEUE_KEY]:[];queueBase=QR.copy(queue);
    {const seen=new Set();queue=queue.filter(x=>{const id=String(x?.id||'');if(!PS.validId(id)||seen.has(id))return false;seen.add(id);return true;});}
    // Migrate without losing user profiles or changing existing mapping IDs.
    // In-memory normalization only; persisted profiles remain unchanged.
    loadSavedMappings(saved[MAP_KEY]);
    const engineInitial=(await chrome.storage.local.get(ENGINE_KEY))[ENGINE_KEY];
    const engineActive=['running','stopping'].includes(engineInitial?.status);
    if(!engineActive)await recoverLegacyAndSyncRegistry();
    await refreshPublishedCount();
    fillMappingPicker();fillBulkPicker();if(!engineActive)await enrichThumbnails();await render();await refreshLogs();
    if(engineInitial)await reflectEngineState(engineInitial);
    else{const previous=await chrome.storage.local.get(BATCH_KEY);if(previous[BATCH_KEY]?.status==='running'){await chrome.storage.local.set({[BATCH_KEY]:{...previous[BATCH_KEY],status:'legacy-dashboard-interrupted',updatedAt:new Date().toISOString()}});showBatchProgress('Lượt cũ đã ngắt; hãy bắt đầu lượt Engine mới.');}}
    $('mlt-mapping-picker').addEventListener('change',()=>{if(batchRunning||busy||mappingCreateMode)return;fillMapping();mappingFeedback();});
    $('mlt-save-mapping').addEventListener('click',()=>guarded(saveMapping));
    $('mlt-add-mapping').addEventListener('click',startNewMapping);
    $('mlt-cancel-mapping').addEventListener('click',cancelNewMapping);
    for(const id of mappingFields)$(id).addEventListener('input',()=>{if(mappingCreateMode&&!$('mlt-mapping-feedback').hidden)mappingFeedback();});
    $('mlt-apply-bulk').addEventListener('click',()=>guarded(async()=>{
      if(busy||batchRunning||mappingCreateMode||queueConflict)throw new Error('Hãy kết thúc tạo Mapping hoặc batch trước khi áp dụng.');
      if(!queue.length)return;
      const id=$('mlt-mapping-picker').value;
      for(const a of queue){a.mappingId=id;a.updatedAt=new Date().toISOString();}
      await saveQueue();await render();await log('QUEUE_MAPPING_BULK_SET',{mappingId:id,count:queue.length});
      status('Đã gán Mapping '+id+' cho '+queue.length+' sản phẩm.','ok');
    }));
    $('mlt-open-mercari').addEventListener('click',()=>guarded(async()=>{const tab=await getTab(false);await chrome.tabs.update(tab.id,{active:true});}));
    $('mlt-add-page').addEventListener('click',()=>guarded(()=>addIds([...document.querySelectorAll('#table-body .mlt-queue-add')].map(el=>el.dataset.itemId))));
    $('mlt-add-filtered').addEventListener('click',()=>guarded(async()=>{
      const ids=globalThis.ERFB_LISTING_FILTER_IDS?.()||[];
      if(ids.length>100 && !confirm('Thêm '+ids.length+' sản phẩm khớp Filter vào Listing Queue?'))return;
      await addIds(ids);
    }));
    $('table-body').addEventListener('click',e=>{const btn=e.target.closest('.mlt-queue-add');if(btn)guarded(()=>addIds([btn.dataset.itemId]));});
    $('mlt-cards-prev').addEventListener('click',()=>{if(cardPage>0){cardPage--;renderQueueTable();}});
    $('mlt-cards-next').addEventListener('click',()=>{if((cardPage+1)*CARD_PAGE_SIZE<queueFiltered().length){cardPage++;renderQueueTable();}});
    $('mlt-select-all').addEventListener('click',()=>{checkedIds=new Set(queue.map(a=>a.id));renderQueueTable();});
    $('mlt-clear-selection').addEventListener('click',()=>{checkedIds.clear();renderQueueTable();});
    $('mlt-clear-all-queue').addEventListener('click',()=>guarded(clearAllQueue));
    $('mlt-undo-clear-queue').addEventListener('click',()=>guarded(undoClearQueue));
    $('mlt-queue-body').addEventListener('input',e=>{const el=e.target.closest('[data-queue-field]');if(el)syncCardChange(el).catch(console.error);});
    $('mlt-queue-body').addEventListener('change',e=>{
      const ch=e.target.closest('[data-queue-check]');if(ch){if(ch.checked)checkedIds.add(ch.dataset.queueCheck);else checkedIds.delete(ch.dataset.queueCheck);renderQueueTable();return;}
      const el=e.target.closest('[data-queue-field]');if(el)syncCardChange(el).catch(console.error);
    });
    $('mlt-queue-body').addEventListener('click',e=>{
      const retry=e.target.closest('[data-queue-retry]');
      if(retry){guarded(()=>authorizeListingRetry(retry.dataset.queueRetry));return;}
      const cardAction=e.target.closest('[data-queue-prepare],[data-queue-photo],[data-queue-draft],[data-queue-verify]');
      if(cardAction){
        selected=cardAction.dataset.queuePrepare||cardAction.dataset.queuePhoto||cardAction.dataset.queueDraft||cardAction.dataset.queueVerify;
        if(cardAction.dataset.queuePrepare)guarded(runPrepare);
        else if(cardAction.dataset.queuePhoto)guarded(()=>runSubAction('photoPanel'));
        else if(cardAction.dataset.queueDraft)guarded(()=>runSubAction('saveDraft'));
        else if(cardAction.dataset.queueVerify)guarded(()=>runSubAction('verifyDraft'));
        return;
      }
      const rm=e.target.closest('[data-queue-remove]');if(rm)guarded(async()=>{
        if(batchRunning)throw new Error('Không được xóa Queue khi batch đang chạy.');
        if(!confirm('Bỏ item #'+rm.dataset.queueRemove+' khỏi Queue? Dữ liệu eBay vẫn được giữ.'))return;
        queue=queue.filter(a=>a.id!==rm.dataset.queueRemove);checkedIds.delete(rm.dataset.queueRemove);await saveQueue();await render();
      });
      const move=e.target.closest('[data-queue-up],[data-queue-down]');if(move)guarded(async()=>{
        if(batchRunning)throw new Error('Không sắp xếp lại Queue trong khi batch đang chạy.');
        const id=move.dataset.queueUp||move.dataset.queueDown;
        const old=queue.findIndex(a=>a.id===id),dest=old+(move.dataset.queueUp?-1:1);
        if(old<0||dest<0||dest>=queue.length)return;
        [queue[old],queue[dest]]=[queue[dest],queue[old]];
        await saveQueue();renderQueueTable();
      });
    });
    setSizeGroupChoices($('mlt-bulk-size-group'),Object.keys(NF.groups),'Không đổi Size');
    $('mlt-bulk-size-group').addEventListener('change',()=>{
      const group=$('mlt-bulk-size-group').value;const target=$('mlt-bulk-size');
      setSizeChoices(target,group,group?'— Chọn Size —':'Chọn nhóm Size trước');target.disabled=!group;
    });
    for(const filterId of ['mlt-queue-search','mlt-queue-filter-map','mlt-queue-filter-state']){
      $(filterId).addEventListener(filterId==='mlt-queue-search'?'input':'change',()=>{cardPage=0;renderQueueTable();});
    }
    $('mlt-select-visible').addEventListener('click',()=>{
      if(batchRunning||busy)return;
      checkedIds=new Set(queueFiltered().map(row=>row.id));
      renderQueueTable();
    });
    $('mlt-bulk-apply').addEventListener('click',()=>guarded(()=>applyBulkWithFeedback('selected')));
    $('mlt-bulk-all').addEventListener('click',()=>guarded(()=>applyBulkWithFeedback('all')));
    $('mlt-bulk-price').addEventListener('input',()=>{
      const field=$('mlt-bulk-price');
      const mode=$('mlt-bulk-price-mode');
      if(field.value.trim() && !mode.value)mode.value='fixed';
      $('mlt-bulk-summary').textContent=field.value.trim()?`Giá sẽ được ${mode.value==='percent'?'điều chỉnh '+field.value+'%':'đặt đồng loạt $'+Number(field.value).toFixed(2)} khi bấm Áp dụng.`:'Nhập giá mới để đặt đồng giá USD cho các thẻ.';
    });
    $('mlt-batch-mode').addEventListener('change',()=>renderQueueTable());
    $('mlt-refresh-preflight').addEventListener('click',()=>guarded(async()=>{if(busy||batchRunning||queueConflict)throw new Error('Queue đang bận hoặc cần làm mới.');await setBusy(true);try{await flushCardSave();await enrichThumbnails(true);await refreshPublishedCount();renderQueueTable();status('Đã kiểm tra lại Gallery từ database cục bộ.','ok');}finally{if(!batchRunning)await setBusy(false);}}));
    $('mlt-select-ready')?.addEventListener('click',()=>{if(busy||batchRunning||queueConflict)return;checkedIds=new Set(queueFiltered().filter(a=>readiness(a).kind==='ready').map(a=>a.id));renderQueueTable();});
    $('mlt-batch-limit').addEventListener('input',updateBatchStartLabel);
    $('mlt-batch-start').addEventListener('click',()=>guarded(runBatch));
    $('mlt-batch-relist').addEventListener('click',()=>guarded(relistSelected));
    $('mlt-batch-stop').addEventListener('click',()=>guarded(stopEngine));
    $('mlt-batch-resume').addEventListener('click',()=>guarded(resumeEngine));
    $('mlt-export-log').addEventListener('click',()=>guarded(exportLogs));
    $('mlt-export-completed').addEventListener('click',()=>guarded(exportCompletedListings));
    $('mlt-copy-sheets').addEventListener('click',()=>guarded(copyCompletedListingsToSheets));
    $('mlt-sheets-copy-close').addEventListener('click',()=>$('mlt-sheets-copy-dialog').close());
    $('mlt-sheets-copy-dialog').addEventListener('close',()=>{$('mlt-sheets-copy-text').value='';});
    $('mlt-clear-log').addEventListener('click',()=>guarded(async()=>{
      if(!confirm('Xóa nhật ký Mercari?'))return;
      await chrome.storage.local.set({[LOG_KEY]:[]});await refreshLogs();
    }));
    chrome.storage.onChanged.addListener((changes,area)=>{
      if(area!=='local')return;
      if(changes[LOG_KEY])refreshLogs().catch(()=>{});
      if(changes[ENGINE_KEY])reflectEngineState(changes[ENGINE_KEY].newValue).catch(console.error);
      if(changes[MAP_KEY]&&!busy&&!queueWritesPending&&!cardSaveTimer&&!queueMutationPending&&!queueConflict){const incoming=changes[MAP_KEY].newValue??null;if(!QR.same(incoming,mapsBase)){loadSavedMappings(incoming);fillMappingPicker();fillBulkPicker();renderQueueTable();}}
      if(changes[REGISTRY_KEY]){registrySnapshot=changes[REGISTRY_KEY].newValue?.entries||{};refreshPublishedCount().catch(()=>{});}
      if(changes[QUEUE_UNDO_KEY]){undoQueueCount=Array.isArray(changes[QUEUE_UNDO_KEY].newValue?.items)?changes[QUEUE_UNDO_KEY].newValue.items.length:0;updateClearQueueControls();}
      if(changes[QUEUE_KEY]&&(batchRunning||(!busy&&!queueMutationPending&&!cardSaveTimer&&!queueWritesPending&&!queueConflict))){
        const incoming=Array.isArray(changes[QUEUE_KEY].newValue)?changes[QUEUE_KEY].newValue:[];
        if(!QR.same(incoming,queueBase)){
          queue=QR.copy(incoming);queueBase=QR.copy(incoming);checkedIds=new Set([...checkedIds].filter(id=>queue.some(a=>a.id===id)));renderQueueTable();refreshPublishedCount().catch(()=>{});
        }
      }else if(changes[REGISTRY_KEY]&&!busy&&!cardSaveTimer&&!queueWritesPending)renderQueueTable();
    });
    queueReady=true;
    document.dispatchEvent(new Event('mrl:listing-ready'));
    await log('LISTING_QUEUE_READY',{queueLength:queue.length,mappings:Object.keys(mappings).length});
  }
  init().catch(e=>{queueInitError=String(e.message||e);status('Không thể khởi tạo Listing Queue: '+queueInitError,'error');document.dispatchEvent(new Event('mrl:listing-ready'));});
