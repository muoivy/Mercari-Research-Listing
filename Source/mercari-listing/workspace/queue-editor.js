  async function syncCardChange(el) {
    if(batchRunning||busy||queueConflict){renderQueueTable();throw new Error('Không sửa thẻ lúc Engine chạy hoặc Queue cần làm mới.');}
    const a=queue.find(x=>x.id===el.dataset.itemId);if(!a)return;
    const key=el.dataset.queueField;
    if(!['title','price','mappingId','photoMode','sizeGroup','sizeOptionLabel','description','directCondition'].includes(key))return;
    if(key==='sizeGroup') {
      const group=el.value;
      a.sizeOptionLabel='';
      const sibling=el.closest('.listing-size-fields')?.querySelector('[data-queue-field="sizeOptionLabel"]');
      if(sibling){setSizeChoices(sibling,group,'— Chưa chọn Size —');sibling.classList.add('niche-size-required');}
    } else if(key==='sizeOptionLabel') {
      if(el.value && !mapAcceptsSize(a.mappingId,el.value))throw new Error('Size không thuộc nhóm sản phẩm được xác minh cho Mapping.');
      a.sizeOptionLabel=el.value;
      el.classList.toggle('niche-size-required',!el.value);
    } else if(key==='mappingId') {
      a.mappingId=el.value;
      if(!mapNeedsSize(el.value) || !mapAcceptsSize(el.value,a.sizeOptionLabel))a.sizeOptionLabel='';
      renderQueueTable();
    } else a[key]=el.value;
    a.updatedAt=new Date().toISOString();
    if(key==='title')el.style.borderColor=el.value.length>80?'#c54a38':'';
    clearTimeout(cardSaveTimer);
    updateCardValidation(el.closest('article'),a);updateReadinessSummary();
    cardSaveTimer=setTimeout(()=>{cardSaveTimer=null;saveQueue().catch(e=>status('Lỗi lưu Queue: '+e.message,'error'));},350);
  }
  async function flushCardSave() {if(cardSaveTimer){clearTimeout(cardSaveTimer);cardSaveTimer=null;}await saveQueue();}
  function selectedItems() {return queue.filter(a=>checkedIds.has(a.id));}
  function updateBatchStartLabel() {
    const btn=$('mlt-batch-start');if(!btn)return;
    const count=selectedItems().length;
    const limitRaw=Number($('mlt-batch-limit')?.value||0);
    const limit=limitRaw===0?count:Math.min(count,Math.max(1,Math.floor(limitRaw)||1));
    const mode=$('mlt-batch-mode')?.value||'draft';
    btn.textContent=mode==='publish'?`▶ ĐĂNG THẬT ${limit} LISTING`:`▶ LƯU NHÁP ${limit} LISTING`;
    btn.classList.toggle('listing-live-button',mode==='publish');
    btn.disabled=busy||batchRunning||queueConflict||!count;
    updateRelistingControls();
  }
  function showBatchProgress(text){$('mlt-batch-progress').textContent=text;}
  function fillBulkPicker() {
    const el=$('mlt-bulk-map'),old=el.value;el.replaceChildren();el.add(new Option('Không thay đổi',''));
    Object.values(mappings).forEach(m=>el.add(new Option(m.name,m.id)));
    el.value=mappings[old]?old:'';
  }
  async function enrichThumbnails(refreshAll=false) {
    const missing=queue.filter(a=>!a.manualProduct&&PS.source(a.id)==='ebay'&&(refreshAll||!safeThumb(a.thumbnailUrl)||!Number.isInteger(a.galleryCount)));
    if(!missing.length)return;
    const products=await DB.allProducts();const map=new Map(products.map(p=>[String(p.id),p]));let changed=false;
    for(const a of missing){const p=map.get(a.id);const url=safeThumb(p?.image)||safeThumb(galleryFor(p)[0]);if(url&&a.thumbnailUrl!==url){a.thumbnailUrl=url;changed=true;}const n=galleryFor(p).length;if(a.galleryCount!==n){a.galleryCount=n;changed=true;}}
    if(changed)await saveQueue();
  }
  async function render() {renderQueueTable();}
  async function setBusy(value) {
    busy=value;
    for(const id of ['mlt-add-filtered','mlt-add-page','mlt-bulk-apply','mlt-bulk-all','mlt-batch-start','mlt-select-all','mlt-clear-selection','mlt-clear-all-queue','mlt-undo-clear-queue','mlt-select-ready','mlt-refresh-preflight'])$(id).disabled=value||queueConflict;
    document.querySelectorAll('#mlt-queue-body button,#mlt-queue-body input,#mlt-queue-body select,#mlt-queue-body textarea').forEach(el=>{el.disabled=value||queueConflict;});
    syncMappingControls();
    updateBatchStartLabel();
    updateClearQueueControls();
    document.dispatchEvent(new Event('mrl:listing-ready'));
  }
