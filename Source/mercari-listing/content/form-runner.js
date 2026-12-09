  async function perform(action, config) {
    if (busy) throw new Error('Một lần test đang chạy trong trang này. Không bắt đầu test mới.');
    busy = true;
    currentSession = 'test-' + new Date().toISOString().replace(/[:.]/g, '-') + '-' + Math.random().toString(36).slice(2,6);
    emit('RUN_BEGIN', { action, mapping:{ template:config.template, titleLength:config.title?.length ?? 0,
      price:Number(config.price), weightOz:Number(config.weightOz),carrier:config.carrier,
      noBrand:Boolean(config.noBrand),conditionNew:Boolean(config.conditionNew),fitsInShoebox:Boolean(config.fitsInShoebox),overwrite:Boolean(config.overwrite),
      requiredFields:NF.requiredFields(config),sizeOptionLabel:config.sizeOptionLabel||null,
      freeShippingYes:config.freeShippingYes!==false},snapshot:domSnapshot()});
    try {
      if (!['verifyDraft','inspect','photoPanel'].includes(action)) {
        if (!/^\/sell\/?$/.test(location.pathname)) throw new Error('Chỉ tự điền trên Create Listing /sell/; không ghi đè Draft đã lưu.');
        const f=preflight(config.expectedShipsFrom || '');
        if (!f.hydrated || !f.hasShipsFrom) { emit('SHIPS_FROM_NOT_READY',{state:f},'ERROR'); throw new Error('SHIPS_FROM_NOT_READY: trường Ships from hoặc form chưa hiển thị. Dashboard sẽ kiểm tra/reload an toàn trước khi chạy.'); }
        if (!f.zipMatched) {emit('SHIPS_FROM_MISMATCH',{expected:config.expectedShipsFrom,actual:f.zip},'ERROR');throw new Error('SHIPS_FROM_MISMATCH: ZIP thực tế '+f.zip+' khác ZIP Mapping '+config.expectedShipsFrom+'. Không tự thay địa chỉ.');}
        emit('SHIPS_FROM_VERIFIED',{zip:f.zip,expected:config.expectedShipsFrom || null},'SUCCESS');
      }
      if (action === 'verifyDraft') {
        return await verifyReopenedDraft(config, 'manual');
      }
      if (action === 'inspect') {
        const data = domSnapshot();
        const details = {
          form:data,
          templateNames:qa(testid('TemplateDialogRow')).map(el => tidy(safeText(el,360).split(/\s+Edit\s+Use template\b/)[0],100)),
          shippingChoices:qa(testid('AvailableShippingOption')).map(el => safeText(el,140))
        };
        emit('DOM_INSPECTION', details, 'SUCCESS');
        return {ok:true,message:'Đã ghi DOM inspection vào log. Export JSON để gửi.'};
      }
      if (action === 'photoPanel') {
        openPhotoPanel();
        emit('PHOTO_PANEL_OPEN', {selectedLocalPhotoCount:chosenFiles.length}, 'SUCCESS');
        return {ok:true,message:'Photo Panel đã mở trên trang Mercari. Chuyển về tab Mercari để chọn ảnh.'};
      }
      if (action === 'saveDraft') {
        if(directMode(config)){const expected=chosenFiles.length;const verified=checkPublishReady(config,expected,'draft');const issues=verified.issues.filter(i=>i!=='Form action is still running.');if(issues.length)return {ok:false,error:issues.join('; '),actionButtonBlocked:verified.actionButtonBlocked,preclickRejected:true};}
        const {button,state}=submissionButton('draft');
        if(state.reason){
          const error='Mercari Save Draft button '+state.reason+'. Kiểm tra thông tin cần thiết trước khi lưu.';
          emit('SAVE_DRAFT_BUTTON_UNAVAILABLE',{error,state},'WARN');
          // Explicit refusal before invoking clickEl, not an uncertain draft result.
          return {ok:false,actionButtonBlocked:true,error};
        }
        const before = domSnapshot();
        const evidence = { capturedAt:now(), sourcePath:location.pathname, snapshot: {
          titleLength:before.titleLength,descriptionLength:before.descriptionLength,
          category:before.category, price:before.price,
          noBrandChecked:before.noBrandChecked,condition:before.condition,
          shippingSummary:before.shippingSummary,
          uploadedPhotoCount:before.uploadedPhotoCount,
          loadedPreviewCount:before.loadedPreviewCount
        }};
        await chrome.storage.local.set({mlt_pending_draft_verification:evidence});
        emit('DRAFT_EXPECTATION_CAPTURED', {evidence, note:'Latest Save Draft attempt only; compare against the correct reopened draft.'});
        emit('SAVE_DRAFT_CLICK_BEFORE', {snapshot:domSnapshot()}, 'WARN');
        await clickEl(button, 'Save Draft (explicitly confirmed in extension popup)');
        await delay(800);
        emit('SAVE_DRAFT_CLICK_AFTER', {snapshot:domSnapshot(), note:'UNCERTAIN: click made, server persistence not verified. Reopen draft manually in Mercari.'}, 'WARN');
        return {ok:true,partial:true,message:'Đã thử bấm Save Draft. Kiểm tra Drafts trên Mercari để xác nhận lưu thành công.'};
      }
      // Always probe Size AFTER template. Mapping-only conditional steps could
      // miss a live Mercari Size field when old profiles have requiresSize=false.
      const seq = action === 'all'
        ? listingSteps(config)
        : [action];
      if(action==='all'&&directMode(config)){
        const issues=globalThis.MRL_DIRECT.issues(config);if(issues.length)throw Error(issues.join(' '));
        if(q(testid('ListingTemplatesClearButton')))throw Error('DIRECT_FORM_REVIEW: Template đã áp dụng; cần form không Template.');
        if(!qa(testid('UploadedPhoto')).length){if(!chosenFiles.length)throw Error('Direct Listing requires verified gallery.');await uploadSelected();}
        if(chosenFiles.length&&qa(testid('UploadedPhoto')).length!==chosenFiles.length)throw Error('Direct gallery count differs.');
      }
      const completed = [];
      for (const step of seq) {
        if(directMode(config)&&((step==='title'&&q('#sellName')?.value===config.title)||(step==='description'&&q('#sellDescription')?.value===config.description))){completed.push({step,message:'Already exact'});continue;}
        completed.push({step, message:await testStep(step,config)});
        if (action==='all') { const ms=await pause(1100,2400,'between steps'); emit('PACED_STEP_GAP',{afterStep:step,ms}); }
      }
      if (action === 'all') {
        const existingPhotos = qa(testid('UploadedPhoto')).length;
        const loaded = qa('img'+testid('PreviewThumbnail')).filter(img => img.complete && img.naturalWidth > 0).length;
        if (existingPhotos > 0) {
          await waitFor(() => qa('img'+testid('PreviewThumbnail'))
            .filter(img => img.complete && img.naturalWidth>0).length >= existingPhotos,
            'Existing photos finish loading before continuing', 18000);
          await pause(900,1400,'preuploaded photos stabilize');
          const count=qa(testid('UploadedPhoto')).length;
          const stable=qa('img'+testid('PreviewThumbnail')).filter(img => img.complete && img.naturalWidth>0).length;
          if(count!==existingPhotos || stable<count) throw new Error('Photos uploaded before Auto Fill are not stable; stop before draft.');
          emit('PHOTO_ALREADY_PRESENT', { uploadedPhotoCount:count,loadedPreviewCount:stable,
            note:'User confirmed photo-first listing. No duplicate upload. Reopen draft to confirm persistence.' }, 'SUCCESS');
        } else if (chosenFiles.length) {
          emit('PHOTO_STAGE', { message:'Local files available, starting upload probe.',fileCount:chosenFiles.length});
          await uploadSelected();
        } else {
          openPhotoPanel();
          emit('PHOTO_STAGE', { message:'No files selected; photo panel opened for manual file selection.', fileCount:0 },'WARN');
          emit('RUN_COMPLETE_PARTIAL', {completed:completed.map(v=>v.step),snapshot:domSnapshot(),missing:'Photo upload test pending'}, 'WARN');
          return {ok:true,partial:true,message:'Đã điền 6 bước. Chưa chọn file ảnh; Photo Panel đã mở để test upload.'};
        }
      }
      if (action === 'all') {
        // The form may temporarily disable action buttons while React/network work settles.
        await delay(1400);
        const settled = domSnapshot();
        emit('FORM_SETTLED_CHECK', {after:settled,
          note:'Action button disabled states may be transient; they do not prove a server-side save.'},
          settled.listButtonDisabled || settled.saveDraftDisabled ? 'WARN' : 'SUCCESS');
      }
      emit('RUN_COMPLETE', {completed, after:domSnapshot()}, 'SUCCESS');
      return {ok:true,message:'Hoàn tất test: '+completed.map(v=>v.step).join(' → ')+(action==='all'?' → Photo':'')+'. Chưa đăng bán.'};
    } catch (error) {
      emit('RUN_ERROR', { action, error:String(error?.message || error),snapshot:domSnapshot() },'ERROR');
      return {ok:false,error:String(error?.message || error)};
    } finally {
      busy = false;
    }
  }

