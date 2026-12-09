  // Exact DOM-state preflight before an irreversible LIST action.
  // This is not an anti-bot bypass or an assertion of server-side publication.
  // Inspect only the real action for this mode; do not enable or substitute buttons.
  function submissionButton(mode='publish') {
    const id=mode==='draft'?'SaveDraftButton':'ListButton';
    const rows=qa(testid(id));
    const shown=rows.filter(visible);
    const button=shown.length===1?shown[0]:null;
    const disabled=button?Boolean(button.disabled||button.matches(':disabled')||button.getAttribute('aria-disabled')==='true'):null;
    const reason=!rows.length?'missing':!shown.length?'hidden':shown.length!==1?'ambiguous':disabled?'disabled':null;
    return {button,state:{id,found:rows.length,visible:shown.length,disabled,reason}};
  }
  // Read-only diagnostic hints, not new authority to submit or modify form fields.
  function submissionDiagnostics() {
    const invalid=[];
    for(const el of qa('input,textarea,select,[aria-invalid="true"]')) {
      if(!visible(el) || el.disabled || el.matches(':disabled') || el.type==='hidden')continue;
      const native=el.validity;
      if(el.getAttribute('aria-invalid')!=='true' && !(el.willValidate && native && !native.valid))continue;
      const field=String(el.getAttribute('data-testid')||el.id||el.getAttribute('name')||el.getAttribute('aria-label')||el.localName||'field').slice(0,100);
      const problem=native?.valueMissing?'required':native?.typeMismatch?'type mismatch':native?.patternMismatch?'pattern mismatch':native?.rangeUnderflow||native?.rangeOverflow?'range':native?.tooLong||native?.tooShort?'length':native?.badInput?'invalid input':native?.customError?'custom validation':'aria-invalid';
      if(!invalid.some(x=>x.field===field&&x.problem===problem))invalid.push({field,problem});
      if(invalid.length>=12)break;
    }
    return {invalidFields:invalid};
  }
  function checkPublishReady(config={},expectedPhotos=0,mode='publish') {
    const issues=[];
    const direct=config.listingMode==='direct';
    const snap=domSnapshot();
    const f=preflight(config.expectedShipsFrom||'');
    if (!/^\/sell\/?$/.test(location.pathname))issues.push('Not on a new Create Listing form.');
    if (!f.hydrated||!f.hasShipsFrom||!f.zipMatched)issues.push('Ships from address unavailable/mismatched.');
    if(direct){issues.push(...globalThis.MRL_DIRECT.issues(config));if(snap.templateApplied)issues.push('Direct listing must not use a template.');if(q('#sellDescription')?.value!==config.description)issues.push('Description not exact.');if(!directCategoryReady(config))issues.push('Direct Category not verified.');if(!shippingEntry())issues.push('Direct Shipping locked or missing.');if(snap.condition!==config.directCondition)issues.push('Direct Condition not verified.');}else if (!snap.templateApplied || lastTemplate!==config.template)issues.push('Template has not been selected by this run or differs.');
    if (!String(config.title||'').trim() || q('#sellName')?.value!==config.title || config.title.length>80)issues.push('Title not exact or exceeds 80 characters.');
    if (!snap.descriptionLength || !snap.category || /^select category$/i.test(snap.category))issues.push('Description or category missing.');
    if(config.noBrand && snap.noBrandChecked!==true)issues.push('No Brand checkbox not checked.');
    if(config.conditionNew && snap.condition!=='ConditionNew')issues.push('Condition New not checked.');
    if (!snap.prepaidSelected)issues.push('Mercari shipping method not selected.');
    if(config.freeShippingYes!==false &&
       (!payerIsYes() || !lastVerifiedPayer || lastVerifiedPayer.value!=='Yes (Recommended)'))
      issues.push('SHIPPING_PAYER_UNVERIFIED: expected Yes (Recommended).');
    if (!lastVerifiedShipping || lastVerifiedShipping.carrier!==config.carrier || Number(lastVerifiedShipping.weightOz)!==Number(config.weightOz)
       || !shippingShoeboxVerified(config,lastVerifiedShipping) || !snap.shippingSummary)issues.push('Shipping settings not verified in current form.');
    if(!(Number(config.price)>0) || Math.abs(Number(snap.price)-Number(config.price))>.005)issues.push('Price not exact.');
    // DOM requirement overrides an incorrectly configured/legacy niche flag.
    // Confirmed Size must match the per-item option chosen in the Queue.
    const sizeRequired=NF.requiredFields(config).includes('size') ||
      Boolean(q(NF.sizeInputSelector) && visible(q(NF.sizeInputSelector)));
    if(sizeRequired && !NF.requiredFields(config).includes('size'))
      issues.push('Mercari Size field is visible but Mapping has not enabled Size. Set exact Size in the Queue.');
    for(const key of new Set([...NF.requiredFields(config),...(sizeRequired?['size']:[])])) {
      if(key==='size') {
        const wanted=NF.resolveForMapping(config.sizeOptionLabel,config);
        if(!wanted||!lastVerifiedSize||lastVerifiedSize.label!==wanted.label||snap.sizeValue!==wanted.value)
          issues.push('Size unverified: '+String(config.sizeOptionLabel||'missing'));
      } else issues.push('Unverified niche field: '+key);
    }
    if (!direct && config.categoryPath) {
      const normalize = value=>String(value||'').toLowerCase().replace(/\s*([>›])\s*/g,'>').replace(/^category\s*/,'').replace(/\s+/g,' ').trim();
      if(!normalize(snap.category).includes(normalize(config.categoryPath)))
        issues.push('Category mismatch: expected '+String(config.categoryPath).slice(0,120));
    }
    if(!Number.isInteger(Number(expectedPhotos)) || Number(expectedPhotos)<1 || Number(expectedPhotos)>12)issues.push('Invalid expected photo count.');
    if(snap.uploadedPhotoCount!==Number(expectedPhotos)||snap.loadedPreviewCount!==Number(expectedPhotos))issues.push('Image gallery count/loaded previews differs from expected.');
    if(snap.errors.length)issues.push('Mercari form errors: '+snap.errors.join(' | '));
    if(direct){const invalid=submissionDiagnostics().invalidFields;if(invalid.length)issues.push('Direct form invalid: '+invalid.map(x=>x.field+' ('+x.problem+')').join(', '));}
    const action=submissionButton(mode);
    const actionButtonBlocked=Boolean(action.state.reason);
    if(actionButtonBlocked)issues.push('Mercari '+(mode==='draft'?'Save Draft':'List')+' button '+action.state.reason+'.');
    if(busy)issues.push('Form action is still running.');
    if(livePublishAttemptedThisTab)issues.push('Live publish already attempted in this tab; no duplicate click.');
    const state={shipsFromZip:f.zip,templateApplied:snap.templateApplied,templateMatch:lastTemplate===config.template,
      titleLength:snap.titleLength,descriptionLength:snap.descriptionLength,category:snap.category,
      size:snap.sizeValue,sizeVerified:lastVerifiedSize?.label||null,
      freeShipping:snap.freeShippingValue,freeShippingHidden:snap.freeShippingHidden,
      freeShippingVerified:lastVerifiedPayer?.value||null,
      noBrand:snap.noBrandChecked,condition:snap.condition,weightOz:lastVerifiedShipping?.weightOz||null,
      carrier:lastVerifiedShipping?.carrier||null,shippingSummary:snap.shippingSummary,price:snap.price,
      uploaded:snap.uploadedPhotoCount,loaded:snap.loadedPreviewCount,expected:Number(expectedPhotos),listDisabled:snap.listButtonDisabled,saveDraftDisabled:snap.saveDraftDisabled,
      actionButton:action.state,mode,diagnostics:actionButtonBlocked?submissionDiagnostics():null};
    return {ok:issues.length===0,issues,state,actionButtonBlocked};
  }

  // React may disable the action while validation/preview rendering settles.
  // Poll the full preflight, never change the form or click in this read-only phase.
  async function waitSubmissionReady(config,expectedPhotos,mode='publish') {
    const deadline=Date.now()+12000;
    let result=checkPublishReady(config,expectedPhotos,mode);
    const waiting=result.actionButtonBlocked||busy;
    if(waiting)emit('SUBMISSION_BUTTON_WAIT',{mode,state:result.state.actionButton});
    while(!result.ok && (result.actionButtonBlocked||busy) && Date.now()<deadline &&
      /^\/sell\/?$/.test(location.pathname) && !livePublishAttemptedThisTab){
      await delay(350);
      result=checkPublishReady(config,expectedPhotos,mode);
    }
    if(waiting)emit('SUBMISSION_BUTTON_CHECK',{mode,state:result.state,issues:result.issues},result.ok?'SUCCESS':'WARN');
    return result;
  }

  // The worker performs a fresh bounded readiness wait immediately before
  // reserving an attempt. Final synchronous checks and the actual click share
  // one JS turn: no delayed timer after the acknowledgment. Any lost response
  // or exception after acknowledgment is uncertain and must only be reconciled.
  function scheduleLivePublish(message,sendResponse) {
    if(message.consent!=='EXPLICIT_BATCH_LIVE') {sendResponse({ok:false,error:'No explicit batch authorization.'});return;}
    let test=checkPublishReady(message.config,message.expectedPhotos);
    if(test.ok){
      const action=submissionButton('publish');
      if(!action.state.reason){
        try{action.button.scrollIntoView({block:'nearest'});}catch(error){sendResponse({ok:false,error:'Unable to inspect List button: '+String(error.message||error)});return;}
      }
      test=checkPublishReady(message.config,message.expectedPhotos);
    }
    emit('PUBLISH_PREFLIGHT',test,test.ok?'SUCCESS':'ERROR');
    if(!test.ok){sendResponse(test);return;}
    const {button,state}=submissionButton('publish');
    if(state.reason){
      sendResponse({ok:false,actionButtonBlocked:true,issues:['Mercari List button '+state.reason+'.'],state:{...test.state,actionButton:state,diagnostics:submissionDiagnostics()}});return;
    }
    livePublishAttemptedThisTab=true;
    sendResponse({ok:true,initiated:true,note:'UI click authorized, NOT a publication confirmation.'});
    try {
      emit('PUBLISH_BUTTON_CLICK_SENT',{time:now(),photos:test.state.uploaded,note:'Irreversible submission; never auto retry. Navigate to item URL to verify.'},'WARN');
      button.click();
    }catch(error){emit('PUBLISH_CLICK_ERROR',{error:String(error.message||error)},'ERROR');}
  }

  function confirmationSnapshot() {
    const path=location.pathname.match(/^\/sell\/confirmation\/(m\d+)\/?$/i);
    if(!path)return {ok:false,reason:'not_confirmation_path'};
    const container=q('[data-testid="ConfirmationContainer"]');
    const header=q('[data-testid="ListingConfHeader"]');
    const link=q('[data-testid="LiveListingLink"]');
    const livePath=link?.getAttribute('href')||'';
    const headerText=(header?.textContent||'').trim();
    const linkMatches=new RegExp('^/us/item/'+path[1]+'/?$','i').test(livePath);
    return {ok:!!container&&headerText==='Listing completed'&&linkMatches,
      mercariId:path[1],headerConfirmed:headerText==='Listing completed',linkMatches,
      liveUrl:'https://www.mercari.com/us/item/'+path[1]+'/',
      reason:!container?'container_not_hydrated':!header?'header_not_hydrated':!linkMatches?'link_missing_or_mismatch':null};
  }
