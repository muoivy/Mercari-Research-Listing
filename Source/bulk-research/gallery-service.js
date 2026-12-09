  // Save each listing gallery into its own Downloads subfolder; keep a durable checkpoint.
  // Gallery uses extension-page fetch and chrome.downloads: it never creates an item tab.
  async function runGallery(resume=false,selectedIds=null){
    if(!GALLERY)throw new Error('Chưa tải module Gallery Downloader');
    await checkHold();
    let ids,scope='manual',checkpoint=null;
    if(resume){
      checkpoint=await DB.readMeta('galleryCheckpoint');
      if(!checkpoint?.remainingIds?.length)throw new Error('Không có danh sách ảnh cần tiếp tục.');
      ids=[...checkpoint.remainingIds];scope=checkpoint.scope||'resume';
    }else if(selectedIds?.length){ids=[...selectedIds];}
    else{
      const filtered=filteredRows();
      const selection=by('gallery-scope').value==='filtered'?filtered:filtered.slice(tablePage*100,(tablePage+1)*100);
      const downloadAgain=by('gallery-mode').value==='all';
      ids=selection.filter(r=>downloadAgain||r.galleryDownloadFormat!=='folder'||!r.galleryFolderLastDownloadAt||r.galleryPartial||r.galleryStatus==='error').map(r=>r.id);
      scope=by('gallery-scope').value;
      if(ids.length>20&&!confirm(`Bạn sẽ tải ${fmt(ids.length)} thư mục ảnh vào Downloads/eBay-Galleries. Tiếp tục?`))return;
    }
    ids=[...new Set(ids)].filter(id=>/^\d{9,15}$/.test(id));
    const verifiedIds=new Set((await DB.allProducts()).filter(LOCATION.isUS).map(r=>String(r.id)));
    ids=ids.filter(id=>verifiedIds.has(String(id)));
    if(!ids.length)throw new Error('Không có item nào cần tải ảnh theo bộ lọc hiện tại.');
    const t=taskInit('gallery',ids.length);const state={initial:ids.length,done:0,remainingIds:[...ids],scope,state:'running',updatedUTC:stamp()};
    try{
      await DB.writeMeta('galleryCheckpoint',state);log('INFO','GALLERY_QUEUE_START',{total:ids.length,scope});
      for(const id of ids){
        if(!await waitIfPaused(t))break;
        const item=await DB.product(id);if(!LOCATION.isUS(item)){
          state.remainingIds=state.remainingIds.filter(x=>x!==id);t.done++;continue;
        }
        // Per-product stop cancels HTTP/images, but does not delete saved progress.
        const ctrl=new AbortController();t.galleryAbort=ctrl;
        by('gallery-status').textContent=`Đang tải #${id} · ${t.done+1}/${t.total} sản phẩm`;
        progressText('Đang tải gallery',`Item ${id}: dò gallery và lưu vào thư mục...`,t.done,t.total);
        let completed=false;
        try{
          const result=await GALLERY.album(id,item.title||id,{
            signal:ctrl.signal,
            cached:{images:item.galleryImages||[],source:item.gallerySource||null,discovered:item.galleryDiscovered||0,
              truncated:!!item.galleryTruncated,partial:!!item.galleryPartial},
            onProgress:p=>{progressText('Đang tải gallery',`Item ${id}: ${p.finished||0}/${p.total||0} ảnh · ${p.failures||0} ảnh lỗi`,t.done,t.total);}
          });
          const partial=!!result.partial;
          await DB.updateItem(id,{galleryDownloadFormat:'folder',galleryFolderLastDownloadAt:Date.now(),galleryStatus:partial?'partial':'downloaded',galleryLastDownloadAt:Date.now(),
            galleryFiles:result.downloaded,galleryImages:result.images?.length?result.images:(item.galleryImages||[]),galleryDiscovered:result.found,gallerySource:result.source,
            galleryPartial:partial,galleryError:result.failures.length?result.failures.map(x=>x.error).join('; ').slice(0,300):null});
          completed=true;
          log('INFO','GALLERY_FOLDER_SAVED',{id,images:result.downloaded,discovered:result.found,partial,
            source:result.source,folder:result.folder,files:result.files.map(f=>f.filename)});
        }catch(e){
          if(t.stop || e?.name==='AbortError')break;
          if(e?.status===429){await setHold(429,'GALLERY');break;}
          if(e?.status===403){
            // Gallery 403 stops only this download run; it never holds future actions for 5 minutes.
            log('WARN','GALLERY_403_NO_GLOBAL_HOLD',{id,status:403});
            markStopped(`GALLERY HTTP 403 ở item ${id}`);
            break;
          }
          await DB.updateItem(id,{galleryStatus:'error',galleryError:String(e.message||e).slice(0,300),galleryLastAttemptAt:Date.now()});
          completed=true;
          log('WARN','GALLERY_ITEM_FAILED',{id,status:e?.status||null,error:String(e.message||e)});
        }finally{t.galleryAbort=null;}
        if(!completed)break;
        t.done++;state.remainingIds=state.remainingIds.filter(x=>x!==id);state.done=t.done;
        state.updatedUTC=stamp();await DB.writeMeta('galleryCheckpoint',state);
        by('gallery-status').textContent=`${t.done}/${t.total} bộ ảnh đã xử lý · còn ${state.remainingIds.length} item`;
        progressText('Gallery Downloader đang chạy',`Đã xử lý #${id}`,t.done,t.total);
        if(t.done%5===0||t.done===t.total)await refreshDB();
        if(!t.stop&&state.remainingIds.length)await sleep(600);
      }
      state.state=t.stop?'stopped':'completed';state.updatedUTC=stamp();state.stopReason=t.stopReason;
      await DB.writeMeta('galleryCheckpoint',state);
      if(!t.stop)message(`Đã xử lý ${t.done}/${t.total} bộ ảnh; xem icon tải ảnh để biết sản phẩm nào thiếu ảnh.`,'ok');
    }catch(e){markStopped(String(e.message||e));state.state='stopped';state.stopReason=t.stopReason;await DB.writeMeta('galleryCheckpoint',state);
      log('ERROR','GALLERY_QUEUE_EXCEPTION',{error:String(e.message||e)});
    }finally{await taskFinish(t,`${t.done}/${t.total} sản phẩm · ${state.remainingIds.length} còn trong hàng đợi ảnh`);}
  }
