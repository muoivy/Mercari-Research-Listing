  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if(message?.type==='MLT_RUNTIME_VERSION'){sendResponse({ok:true,version:VERSION,fields:NF.supportedKeys});return false;}
    if(message?.type==='MLT_CONFIRMATION_CHECK') {sendResponse(confirmationSnapshot());return false;}
    if(message?.type==='MLT_PUBLISH_CHECK') {
      if(message.mode!==undefined&&!['draft','publish'].includes(message.mode)){sendResponse({ok:false,error:'Invalid submission mode.'});return false;}
      waitSubmissionReady(message.config||{},message.expectedPhotos,message.mode||'publish').then(sendResponse,error=>sendResponse({ok:false,error:String(error.message||error)}));
      return true;
    }
    if(message?.type==='MLT_PUBLISH_COMMIT') {scheduleLivePublish(message,sendResponse);return false;}
    if (message?.type==='MLT_PREFLIGHT') {
      const state=preflight(message.expectedZip||'');
      sendResponse({ok:true,state}); return false;
    }
    if (message?.type==='MLT_IMPORT_REMOTE_GALLERY') {
      importRemoteGallery(message).then(sendResponse,err=>{emit('EBAY_GALLERY_IMPORT_FAILED',{error:String(err.message||err)},'ERROR');sendResponse({ok:false,error:String(err.message||err)});});
      return true;
    }
    if (message?.type !== 'MLT_ACTION') return false;
    perform(message.action, message.config || {}).then(sendResponse, error => sendResponse({ok:false,error:String(error)}));
    return true;
  });

  // Auto-check reopened draft after navigation and hydration, without clicks.
  if (/^\/sell\/draft\/[^/]+\/?$/.test(location.pathname)) {
    setTimeout(async () => {
      try {
        const settings=await chrome.storage.local.get(['mlt_config']);
        await verifyReopenedDraft(settings.mlt_config || {}, 'auto-on-draft-open');
      } catch (error) {
        emit('DRAFT_AUTO_VERIFY_ERROR', {error:String(error.message || error)}, 'WARN');
      }
    }, 1200);
  }

  // Useful for user-visible local DevTools logs. Never collect inputs or network data.
  emit('CONTENT_READY', {url: location.origin+location.pathname, snapshot:domSnapshot()});
