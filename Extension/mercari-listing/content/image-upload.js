  async function uploadSelected() {
    if (!chosenFiles.length) throw new Error('Chưa chọn ảnh trong Photo Panel.');
    if (chosenFiles.length>12) throw new Error('Mercari tối đa 12 ảnh.');
    const invalid=chosenFiles.filter(f => !f.type.startsWith('image/'));
    if (invalid.length) throw new Error('Có '+invalid.length+' file không phải ảnh.');
    const chosen = chosenMode==='cover' ? [chosenFiles[chosenCover] || chosenFiles[0]] :
      [chosenFiles[chosenCover] || chosenFiles[0], ...chosenFiles.filter((f,i) => i!==chosenCover)];
    if (chosenMode === 'all' && chosen.length < 2) {
      emit('PHOTO_MULTI_NOT_TESTED', {mode:'all', selectedCount:chosen.length,
        note:'All Images with only one file confirms single-file upload, not multi-file handling. Select 2-3 photos for multi test.'}, 'WARN');
    }
    const existing = qa(testid('UploadedPhoto')).length;
    if (existing) throw new Error('Mercari đã có '+existing+' ảnh. Hãy xóa ảnh trên form hoặc mở listing mới trước khi test để không đè ảnh.');
    const checkInput=()=>{
      if (qa(testid('UploadedPhoto')).length) throw new Error('Mercari form already contains photos. Will not overwrite.');
      const input=requireElement('input'+testid('SellPhotoInput'), 'Mercari SellPhotoInput');
      if (input.disabled) throw new Error('Mercari photo input disabled.');
      if (!input.multiple && chosen.length > 1) throw new Error('Mercari input hiện không hỗ trợ multiple.');
      return input;
    };
    checkInput();
    // Prepare the complete batch in its existing cover-first order. If one
    // image fails, do not dispatch a partial gallery or fall back to cropping.
    const prepared=[];
    for (let i=0;i<chosen.length;i++) {
      try {prepared.push(await preparePhotoForMercari(chosen[i]));}
      catch(error) {
        emit('PHOTO_NORMALIZE_FAILED',{index:i+1,total:chosen.length,error:String(error.message||error)},'ERROR');
        throw new Error('Image '+(i+1)+'/'+chosen.length+' square preparation failed: '+String(error.message||error));
      }
    }
    emit('PHOTO_SQUARE_READY',{mode:chosenMode,files:prepared.map((r,i)=>({index:i+1,
      original:[r.width,r.height],output:[r.outputWidth,r.outputHeight],padded:r.padded,bytes:r.file.size}))},'SUCCESS');
    // React may replace the input or a user may have added photos while the
    // canvas was encoding. Recheck immediately before touching the form.
    const siteInput=checkInput();
    const uploadFiles=prepared.map(r=>r.file);
    const sizes=uploadFiles.map(f=>Math.round(f.size/1024));
    emit('PHOTO_UPLOAD_BEGIN', {mode:chosenMode,expected:chosen.length,siteInputAccept:siteInput.accept,siteInputMultiple:siteInput.multiple,files:uploadFiles.map((f,i)=>({index:i+1,type:f.type,sizeKB:sizes[i]})),before:domSnapshot()});
    const transfer = new DataTransfer();
    for (const f of uploadFiles) transfer.items.add(f);
    try { siteInput.files=transfer.files; }
    catch(error) { throw new Error('DataTransfer assignment rejected by Mercari/Chrome: '+error.message); }
    if (siteInput.files.length !== chosen.length) throw new Error('input.files count mismatch before input event.');
    siteInput.dispatchEvent(new Event('input',{bubbles:true}));
    siteInput.dispatchEvent(new Event('change',{bubbles:true}));
    emit('PHOTO_INPUT_EVENT_DISPATCHED',{expected:chosen.length,immediateFileCount:siteInput.files?.length||0});
    await waitFor(() => qa(testid('UploadedPhoto')).length >= chosen.length,
      'Mercari UploadedPhoto thumbnails (expected '+chosen.length+')', 24000);
    await waitFor(() => qa('img'+testid('PreviewThumbnail')).filter(img=>img.complete && img.naturalWidth>0).length >= chosen.length,
      'Mercari preview loaded ('+chosen.length+')', 13000);
    // Verify stability after Mercari has had time to update its UI.
    await delay(1300);
    const after=domSnapshot();
    if (after.uploadedPhotoCount < chosen.length || after.loadedPreviewCount < chosen.length) {
      emit('PHOTO_PREVIEW_NOT_STABLE', {expected:chosen.length,after}, 'ERROR');
      throw new Error('Photo previews disappeared or became unready after 1.3 seconds.');
    }
    emit('PHOTO_PREVIEW_STABLE', {expected:chosen.length, uploaded:after.uploadedPhotoCount, loaded:after.loadedPreviewCount}, 'SUCCESS');
    emit('PHOTO_UPLOAD_DOM_SUCCESS', {expected:chosen.length,uploadedPhotoCount:after.uploadedPhotoCount,loadedPreviewCount:after.loadedPreviewCount,siteInputFileCountAfter:after.photoInputFileCount,after,note:'DOM success only; not proof of server persistence. Verify Save Draft and reopen.'},'SUCCESS');
    return 'PASS DOM: '+after.uploadedPhotoCount+'/'+chosen.length+' thumbnails; '+after.loadedPreviewCount+' preview loaded. Cần Save Draft và mở lại để xác nhận.';
  }

  async function importRemoteGallery(message) {
    if (!/^\/sell\/?$/.test(location.pathname)) throw new Error('Only create listing supports media import.');
    const urls=message.urls;
    const id=String(message.itemId||'');
    if (!PS.validId(id) || !Array.isArray(urls) || urls.length<1 || urls.length>12) throw new Error('Invalid item ID or image URL list.');
    if (!message.rightsConfirmed) throw new Error('User must confirm image rights before remote import.');
    if (qa('[data-testid="UploadedPhoto"]').length) throw new Error("Mercari form already contains photos. Will not overwrite.");
    const files=[];
    for(let i=0;i<urls.length;i++) {
      const source=PS.source(id),url=PS.imageURL(urls[i],source);
      if(!url||(source==='mercari'&&!new URL(url).pathname.split('/').pop().startsWith(PS.sourceId(id)+'_')))throw new Error('Image URL outside allowed source CDN or item identity.');
      const response=await chrome.runtime.sendMessage({type:source==='amazon'?'MLT_FETCH_AMAZON_IMAGE':source==='mercari'?'MLT_FETCH_MERCARI_IMAGE':'MLT_FETCH_EBAY_IMAGE',url,itemId:id});
      if (!response?.ok) throw new Error('Image '+(i+1)+': '+(response?.error||'fetch failure'));
      const raw=atob(response.base64);
      const bytes=new Uint8Array(raw.length);
      for(let n=0;n<raw.length;n++) bytes[n]=raw.charCodeAt(n);
      const ext=response.mime==='image/png'?'png':response.mime==='image/webp'?'webp':'jpg';
      files.push(new File([bytes],PS.sourceId(id)+'-'+String(i+1).padStart(2,'0')+'.'+ext,{type:response.mime}));
      emit('EBAY_GALLERY_IMAGE_READY',{itemId:id,index:i+1,total:urls.length,bytes:bytes.length});
      await pause(280,720,'image load gap');
    }
    chosenFiles=files;
    chosenMode=message.mode==='cover'?'cover':'all';
    chosenCover=0;
    emit('EBAY_GALLERY_IMPORTED',{itemId:id,selected:files.length,mode:chosenMode},'SUCCESS');
    return {ok:true,selected:files.length,message:'Imported '+files.length+' verified gallery image file(s) into the local listing session.'};
  }

