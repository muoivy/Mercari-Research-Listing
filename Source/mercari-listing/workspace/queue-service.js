  function galleryFor(r) {
    const arr=Array.isArray(r?.galleryImages)?r.galleryImages:[];
    const filtered=[...new Set(arr.filter(x=>typeof x==='string' && safeCDN(x)))];
    return filtered.slice(0,12);
  }
  // Manual records are copied to the existing queue, not to the Bulk database.
  // The gallery survives later deletion or recapture of the Manual Library entry.
  function queueBlockReason(){
    if(queueInitError)return 'Không thể khởi tạo Listing Queue: '+queueInitError+'. Reload Dashboard.';
    if(!queueReady)return 'Đang khởi tạo Listing Queue…';
    if(queueConflict)return 'Queue có xung đột dữ liệu. Reload Dashboard để đồng bộ.';
    if(batchRunning)return 'Engine đang chạy hoặc đang dừng. Hãy đợi checkpoint an toàn.';
    if(busy||queueMutationPending)return 'Listing Queue đang xử lý thao tác khác. Hãy đợi hoàn tất.';
    return '';
  }
  async function addManual(keys,options={}){
    const reason=queueBlockReason();if(reason)throw new Error(reason);
    setQueueMutationPending(true);
    try{
      const stored=await chrome.storage.local.get(['manual_research_products',ENGINE_KEY]);
      // Paused batches are immutable snapshots; adding local queue cards cannot resume them.
      if(['running','stopping'].includes(stored[ENGINE_KEY]?.status))throw new Error('Engine đang chạy hoặc đang dừng. Hãy đợi checkpoint an toàn.');
      await flushCardSave();
      const db=stored.manual_research_products;
      if(db?.schemaVersion!==1||!Array.isArray(db.products))throw new Error('JSON nội bộ không hợp lệ.');
      const wanted=new Set(keys),have=new Set(queue.map(a=>a.id)),published=await readRegistry();
      const next=[],result={added:0,existing:0,published:0,invalid:0};
      const mappingId=options.mappingId??($('mlt-mapping-picker').value||'poster');
      if(typeof mappingId!=='string'||!Object.hasOwn(mappings,mappingId))throw new Error('Mapping không còn tồn tại. Hãy chọn lại Mapping.');
      for(const p of db.products){
        if(!wanted.has(`${p?.source}:${p?.id}`))continue;
        const id=PS.key(p);if(!id){result.invalid++;continue;}
        if(have.has(id)){result.existing++;continue;}
        if(published[id]?.status==='confirmed'||published[id]?.status==='pending'){result.published++;continue;}
        try{
          const manualProduct=PS.snapshot(p,id);
          if(p.currency!=='USD'||typeof p.price!=='number'||!Number.isFinite(p.price)||p.price<=0||typeof p.title!=='string'||!p.title.trim())throw Error('Invalid title/price');
          const now=new Date().toISOString();
          next.push({id,manualProduct,sourceTitle:p.title,title:p.title,sourcePrice:p.price,price:p.price.toFixed(2),mappingId,photoMode:'all',thumbnailUrl:manualProduct.images[0],galleryCount:Math.min(12,manualProduct.images.length),state:'queued',addedAt:now,updatedAt:now});
          have.add(id);result.added++;
        }catch{result.invalid++;}
      }
      if(next.length){const previous=queue;queue=[...queue,...next];try{await saveQueue();}catch(e){queue=previous;throw e;}if(!selected)selected=queue[0].id;await render();await refreshPublishedCount();}
      status(`Manual: thêm ${result.added}, đã có ${result.existing}, đã đăng/chờ xác minh ${result.published}, lỗi ${result.invalid}.`,'ok');
      return result;
    }finally{setQueueMutationPending(false);}
  }
  async function addShop(rows,{mappingId,authorizedContent=false,directCondition=''}={}){
    const reason=queueBlockReason();if(reason)throw Error(reason);
    if(!authorizedContent)throw Error('Cần xác nhận hàng hóa và quyền dùng ảnh/nội dung.');
    if(!Object.hasOwn(mappings,mappingId))throw Error('Chọn Mapping vận chuyển phù hợp.');
    setQueueMutationPending(true);
    try{
      await flushCardSave();
      const have=new Set(queue.map(a=>a.id)),published=await readRegistry(),next=[];
      const result={added:0,existing:0,published:0,invalid:0};
      for(const p of rows){
        const id=PS.key({source:'mercari',id:p?.id});
        if(!id){result.invalid++;continue;}
        if(have.has(id)){result.existing++;continue;}
        if(['confirmed','pending'].includes(published[id]?.status)||Object.values(published).some(r=>r?.mercariId===p.id)){result.published++;continue;}
        try{const row=globalThis.MRL_SHOP_HANDOFF.listingRecord(p,mappingId);if(globalThis.MRL_DIRECT.conditions.includes(directCondition))row.directCondition=directCondition;next.push(row);have.add(id);result.added++;}catch{result.invalid++;}
      }
      if(next.length){const previous=queue;queue=[...queue,...next];try{await saveQueue();}catch(e){queue=previous;throw e;}if(!selected)selected=queue[0].id;await render();await refreshPublishedCount();}
      return result;
    }finally{setQueueMutationPending(false);}
  }
  globalThis.ERFB_LISTING_QUEUE=Object.freeze({addManual,addShop,
    shopQueueState:id=>{const key='mercari:'+id;return ['confirmed','pending'].includes(registrySnapshot[key]?.status)||Object.values(registrySnapshot).some(r=>r?.mercariId===id)?'registered':queue.some(a=>a.id===key)?'queued':'';},
    ready:()=>!queueBlockReason(),blockReason:queueBlockReason,
    mappingOptions:()=>Object.values(mappings).map(m=>({id:m.id,name:m.name})),
    currentMapping:()=>$('mlt-mapping-picker').value||'poster'});
  async function itemGallery(a){
    if(a.manualProduct)return PS.manualImages(a);
    if(['amazon','mercari'].includes(PS.source(a.id)))throw new Error('Manual Amazon gallery is missing.');
    return galleryFor(await DB.product(a.id));
  }
  async function addIds(ids) {
    if(busy||batchRunning||queueMutationPending)throw new Error('Đang xử lý batch; không thêm Queue cho đến khi kết thúc.');
    if (!ids.length) return status('Không có sản phẩm phù hợp để đưa vào Queue.','warn');
    const products=await DB.allProducts();
    const productsById=new Map(products.map(x=>[String(x.id),x]));
    const have=new Set(queue.map(x=>x.id));
    const published=await readRegistry();
    let added=0, skippedPublished=0;
    for (const raw of ids) {
      const id=String(raw);
      if(have.has(id))continue;
      if(published[id]?.status==='confirmed'){skippedPublished++;continue;}
      const p=productsById.get(id);if(!globalThis.ERFB_BULK_LOCATION?.isUS(p))continue;
      queue.push({id,sourceTitle:String(p.title||''),title:String(p.title||''),sourcePrice:parsePrice(p.price)?Number(parsePrice(p.price)):null,price:parsePrice(p.price),
        mappingId:$('mlt-mapping-picker').value||'poster',photoMode:'all',thumbnailUrl:safeThumb(p.image)||safeThumb(galleryFor(p)[0]),galleryCount:galleryFor(p).length,state:'queued',addedAt:new Date().toISOString(),updatedAt:new Date().toISOString()});
      have.add(id);added++;
    }
    await saveQueue();
    await refreshPublishedCount();
    if(!selected&&queue.length)selected=queue[0].id;
    await render();
    status(`Đã thêm ${added} sản phẩm; bỏ qua ${skippedPublished} eBay ID đã đăng; ${queue.length} trong Queue.`, 'ok');
    await log('QUEUE_ITEMS_ADDED',{added,skippedPublished,count:queue.length});
  }
