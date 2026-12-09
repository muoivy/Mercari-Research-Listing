  // One shared source of truth for card/export links and cover images.
  function listingProductLink(a){let url=PS.canonical(a.id);if(a.manualProduct){try{url=PS.snapshot(a.manualProduct,a.id).url;}catch{}}return url;}
  function listingProductThumb(a){return a.manualProduct?PS.imageURL(a.thumbnailUrl,PS.source(a.id)):safeThumb(a.thumbnailUrl);}
  function listingExportEligible(a,registry){
    if(!a||!PS.validId(a.id))return false;
    const registered=registry?.[a.id]?.status;
    if(registered==='pending')return false;
    return registered==='confirmed'||['draft-navigation-observed','draft-verified','published-confirmed'].includes(a.state);
  }
  function listingExportRows(items,registry){
    const seen=new Set(),rows=[];
    for(const a of items){
      if(!listingExportEligible(a,registry)||seen.has(a.id))continue;
      seen.add(a.id);
      // Both exporters use the recorded source price, never the editable selling price.
      const price=a.sourcePrice;
      rows.push({link:listingProductLink(a),imageUrl:listingProductThumb(a),title:String(a.title??''),price:Number.isFinite(price)&&price>0?price:null});
    }
    return rows;
  }
  let listingExportRunning=false;
  const listingExportBusy=()=>listingExportRunning||busy||batchRunning||queueMutationPending||queueConflict;
  function updateListingExportControls(){
    const count=queue.filter(a=>listingExportEligible(a,registrySnapshot)).length;
    for(const [id,label] of [['mlt-export-completed','↓ Export Excel'],['mlt-copy-sheets','Copy Google Sheets']]){
      const btn=$(id);if(!btn)continue;
      btn.disabled=listingExportBusy()||!count;
      if(!listingExportRunning)btn.textContent=`${label} (${count})`;
      btn.title=id==='mlt-copy-sheets'?'Sao chép 4 cột của listing hoàn thành, gồm Giá nguồn USD (không tiêu đề), để dán trực tiếp vào Google Sheets.':'Xuất toàn bộ thẻ Queue đã lưu nháp hoặc đăng thành công với Giá nguồn USD, không phụ thuộc bộ lọc hay lựa chọn.';
    }
  }
  function listingExportFeedback(message,kind=''){
    const notice=$('mlt-export-feedback');notice.textContent=message;notice.className='listing-counter '+(kind?'listing-status-'+kind:'');
  }
  async function readCompletedListingExportRows(){
    // Persist only actual pending edits; otherwise both export paths are read-only.
    if(cardSaveTimer)await flushCardSave();else await queueWriteChain;
    if(queueConflict)throw Error('Queue đã thay đổi. Reload Dashboard trước khi xuất.');
    const saved=await chrome.storage.local.get([QUEUE_KEY,REGISTRY_KEY,ENGINE_KEY]);
    if(['running','stopping'].includes(saved[ENGINE_KEY]?.status))throw Error('Engine đang chạy hoặc đang dừng.');
    return listingExportRows(Array.isArray(saved[QUEUE_KEY])?saved[QUEUE_KEY]:[],saved[REGISTRY_KEY]?.entries||{});
  }
  async function withCompletedListingExport(id,label,action){
    if(listingExportBusy())throw Error('Hãy đợi Queue/Engine sẵn sàng trước khi xuất dữ liệu.');
    listingExportRunning=true;updateListingExportControls();
    $(id).textContent=`Đang ${label}…`;
    try{
      const rows=await readCompletedListingExportRows();
      if(!rows.length){listingExportFeedback('Không có listing hoàn thành trong Queue hiện tại.','warn');return;}
      await action(rows);
    }catch(e){listingExportFeedback('Không thể '+label+': '+String(e.message||e),'error');throw e;}
    finally{listingExportRunning=false;updateListingExportControls();}
  }
  function listingExportSummary(rows){
    const missing=rows.filter(r=>!r.imageUrl).length,invalidPrice=rows.filter(r=>r.price===null).length;
    return {text:`${rows.length} sản phẩm · ${rows.length-missing} công thức IMAGE${missing?` · ${missing} ảnh thiếu URL`:''}${invalidPrice?` · ${invalidPrice} thiếu giá nguồn`:''}`,kind:missing||invalidPrice?'warn':'ok'};
  }
  async function exportCompletedListings(){
    return withCompletedListingExport('mlt-export-completed','xuất Excel',async rows=>{
      const blob=listingXlsx.workbook(rows),url=URL.createObjectURL(blob),a=document.createElement('a');
      try{a.href=url;a.download='Mercari_Completed_Listings_'+new Date().toISOString().replace(/[:.]/g,'-')+'.xlsx';document.body.append(a);a.click();}finally{a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);}
      const summary=listingExportSummary(rows);listingExportFeedback(`Đã tạo Excel: ${summary.text}.`,summary.kind);
    });
  }
  async function copyCompletedListingsToSheets(){
    return withCompletedListingExport('mlt-copy-sheets','sao chép Google Sheets',async rows=>{
      const data=listingSheets.tsv(rows),summary=listingExportSummary(rows);
      try{
        if(typeof navigator.clipboard?.writeText!=='function')throw Error('Clipboard unavailable');
        await navigator.clipboard.writeText(data);
        listingExportFeedback(`Đã copy Google Sheets: ${summary.text}. Dán (Ctrl+V) vào cột A của dòng trống.`,summary.kind);
      }catch{
        // Clipboard access can be denied by the browser. Never report success unless it resolves.
        const dialog=$('mlt-sheets-copy-dialog'),field=$('mlt-sheets-copy-text');
        field.value=data;dialog.showModal();field.focus();field.select();
        listingExportFeedback(`Đã chuẩn bị ${summary.text}. Trình duyệt yêu cầu sao chép thủ công.`, 'warn');
      }
    });
  }
