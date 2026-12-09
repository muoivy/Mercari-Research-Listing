  async function runPrepare() {
    await flushCardSave();
    const cooldownStore=await chrome.storage.local.get(COOLDOWN_KEY);
    const availableAt=Number(cooldownStore[COOLDOWN_KEY]||0);
    if(availableAt>Date.now())throw new Error('Tạm nghỉ giữa hai listing còn '+Math.ceil((availableAt-Date.now())/1000)+' giây để tránh thao tác dồn dập. Sau đó bấm Prepare lại.');
    const a=active();if(!a)throw new Error('Chọn item trong Queue trước.');
    const config=buildConfig(a);
    await chrome.storage.local.set({mlt_config:config});
    await setBusy(true);
    try {
      lastPreparedItemId=null;
      const tab=await getTab(false,{fresh:true});
      lastMercariTabId=tab.id;
      await log('QUEUE_PREPARE_START',{itemId:a.id,tabId:tab.id,mappingId:a.mappingId,photoMode:a.photoMode,requiresSize:NF.requiredFields(config).includes('size'),sizeOptionLabel:config.sizeOptionLabel||null});
      status('Đang kiểm tra trang Mercari và trường Ships from (ZIP '+config.expectedShipsFrom+')...', 'warn');
      const state=await ensurePreflight(tab,config.expectedShipsFrom);
      if(!state.pristine)throw new Error('Form Mercari đang có dữ liệu/ảnh. Hãy mở Create Listing trống; không ghi đè listing chưa lưu.');
      const urls=await itemGallery(a);
      if(urls.length){
        const target=a.photoMode==='cover' ? urls.slice(0,1) : urls;
        status('Đang chuẩn bị '+target.length+' ảnh từ gallery nguồn. Không mở trang sản phẩm...', 'warn');
        const imported=await send(tab,{type:'MLT_IMPORT_REMOTE_GALLERY',itemId:a.id,mode:a.photoMode,urls:target,rightsConfirmed:true});
        if(!imported?.ok)throw new Error('Không nhập được ảnh từ gallery: '+(imported?.error||'unknown'));
      } else {
        await log('QUEUE_NO_VERIFIED_GALLERY',{itemId:a.id,note:'Không thấy URL ảnh eBay hợp lệ; cần ảnh local trước khi đăng.'},'WARN');
      }
      status('Đang chạy Auto Fill từng bước với khoảng nghỉ an toàn. Đừng sửa form trong lúc chạy...', 'warn');
      const result=await send(tab,{type:'MLT_ACTION',action:'all',config});
      if(!result?.ok)throw new Error(result?.error||'Auto Fill failed.');
      a.state=result.partial?'awaiting-photos':'prepared';a.lastError=null;a.preparedAt=new Date().toISOString();
      lastPreparedItemId=a.id;
      await saveQueue();await render(false);
      const cooldownMs=25000+Math.round(Math.random()*15000);
      await chrome.storage.local.set({[COOLDOWN_KEY]:Date.now()+cooldownMs});
      await log('QUEUE_PACED_COOLDOWN',{ms:cooldownMs,note:'Manual next item only; no unattended listing.'});
      await log('QUEUE_PREPARE_COMPLETE',{itemId:a.id,partial:!!result.partial,tabId:tab.id},result.partial?'WARN':'SUCCESS');
      status(result.message+(result.partial?' Chọn ảnh trong Mercari Photo Panel.':' Sau khi kiểm tra có thể bấm Save Draft.'),result.partial?'warn':'ok');
      await chrome.tabs.update(tab.id,{active:true});
      await chrome.windows.update(tab.windowId,{focused:true});
    } catch(error){
      a.state='needs-review';a.lastError=String(error.message||error);await saveQueue();await render(false);
      await log('QUEUE_PREPARE_FAILED',{itemId:a.id,error:a.lastError},'ERROR');
      status('Đã dừng: '+a.lastError,'error');
    } finally { await setBusy(false);await refreshLogs(); }
  }
  async function runSubAction(action) {
    await setBusy(true);
    try {
      const tab=action==='verifyDraft'?await getTab(true):(lastMercariTabId?await chrome.tabs.get(lastMercariTabId):await getTab(false));
      const a=active();
      if(action==='saveDraft' && (!a || lastPreparedItemId!==a.id))
        throw new Error('Save Draft chỉ được thao tác trên thẻ vừa Prepare trong phiên này; không lưu nháp nhầm sang thẻ khác.');
      const config=a && action!=='photoPanel'?buildConfig(a):{expectedShipsFrom:getMap(a?.mappingId)?.expectedShipsFrom||'64093'};
      if (action==='saveDraft') await ensurePreflight(tab,config.expectedShipsFrom,{allowFilled:true});
      const result=await send(tab,{type:'MLT_ACTION',action,config});
      if (!result?.ok)throw new Error(result?.error||'No response from Mercari.');
      if(a){
        if(action==='saveDraft'){a.state='draft-clicked-unverified';lastPreparedItemId=null;}
        if(action==='verifyDraft')a.state=result.partial?'draft-verify-partial':'draft-verified';
        await saveQueue();await render(false);
      }
      await log('QUEUE_SUB_ACTION',{itemId:a?.id||null,action,partial:!!result.partial},result.partial?'WARN':'SUCCESS');
      status(result.message,result.partial?'warn':'ok');
      await chrome.tabs.update(tab.id,{active:true});
    }catch(error){status('Lỗi: '+String(error.message||error),'error');await log('QUEUE_SUB_ACTION_FAILED',{action,error:String(error.message||error)},'ERROR');}
    finally{await setBusy(false);await refreshLogs();}
  }
