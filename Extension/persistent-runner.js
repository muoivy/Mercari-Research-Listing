/* Mercari durable queue engine v3.0.0 - Chrome MV3 service worker, user-started jobs only.
   The Dashboard is a client, not a worker. Every irreversible attempt is fenced by
   the independent published registry. Nothing bypasses login, CAPTCHAs, or site limits. */
(() => {
  'use strict';
  const KEY='erfb_mercari_engine_v300';
  const LEGACY='erfb_mercari_batch_v240';
  const QUEUE='erfb_mercari_queue_v1';
  const REGISTRY='erfb_mercari_publish_registry_v1';
  const ALARM='erfb_mercari_engine_watchdog';
  const NEXT_ALARM='erfb_mercari_engine_next_step';
  const TABS=globalThis.ERFB_MERCARI_TABS;
  const PS=globalThis.ERFB_PRODUCT_SOURCE;
  const MAX_PRECLICK_RETRIES=2;
  const MAX_UNVERIFIED_SUBMISSIONS=3;
  const CONFIRM_TIMEOUT=115000;
  let running=null;
  const now=()=>new Date().toISOString();
  const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  const validId=x=>PS.validId(x);
  const sanitizeError=e=>String(e?.message||e).slice(0,500);
  const activeStatus=s=>s==='running'||s==='stopping';
  const randomGap=sec=>Math.ceil((sec+Math.random()*Math.min(sec*.4,22))*1000);
  const mercariUrl=url=>{try {const u=new URL(url);return u.protocol==='https:'&&u.hostname==='www.mercari.com';}catch{return false;}};
  const itemUrl=url=>{if(!mercariUrl(url))return null;const m=new URL(url).pathname.match(/^\/(?:sell\/confirmation|(?:us\/)?item)\/(m\d+)\/?$/i);return m?{id:m[1],confirm:new URL(url).pathname.startsWith('/sell/confirmation/'),live:'https://www.mercari.com/us/item/'+m[1]+'/',confirmation:'https://www.mercari.com/sell/confirmation/'+m[1]+'/'}:null;};
  const isDraftUrl=url=>{if(!mercariUrl(url))return false;return /^\/(?:sell\/draft\/[^/]+|mypage\/listings\/draft\/[^/]+)\/?$/.test(new URL(url).pathname);};
  const log=(code,data={},level='INFO')=>globalThis.ERFB_MLT_INFO(code,data,level).catch(()=>{});
  async function read(){return (await chrome.storage.local.get(KEY))[KEY]||null;}
  async function persist(s){
    const previous=(await chrome.storage.local.get(KEY))[KEY];
    // A Stop request can arrive while an asynchronous DOM step is in flight.
    // Do not overwrite it with a stale local object.
    if(previous?.id===s.id && previous.stopRequested && s.status==='running'){s.stopRequested=true;s.status='stopping';}
    s.updatedAt=now();await chrome.storage.local.set({[KEY]:s,[LEGACY]:{
    id:s.id,status:s.status,mode:s.mode,items:s.items.map(x=>x.id),total:s.items.length,completed:s.completed,
    skipped:s.skipped,needsReview:s.needsReview,currentIndex:s.index,currentItemId:s.items[s.index]?.id||null,
    phase:s.phase,tabId:s.tabId,nextAt:s.nextAt||null,error:s.lastError||null,startedAt:s.startedAt,updatedAt:s.updatedAt}});}
  async function queueItem(id,fields){
    await globalThis.ERFB_QUEUE_REPOSITORY.patch(id,{...fields,updatedAt:now()});
  }
  async function registryEntry(id){return (await chrome.storage.local.get(REGISTRY))[REGISTRY]?.entries?.[id]||null;}
  async function registry(type,args){const res=await globalThis.ERFB_REGISTRY_ACTION({type,...args});if(!res?.ok)throw new Error(res?.error||type+' failed');return res.entry||res;}
  async function ensureAlarm(){
    const state=await read();
    if(!state||!activeStatus(state.status)){await chrome.alarms.clear(ALARM);await chrome.alarms.clear(NEXT_ALARM);return;}
    const alarm=await chrome.alarms.get(ALARM);
    if(!alarm)await chrome.alarms.create(ALARM,{periodInMinutes:0.5});
  }
  async function arm(){await ensureAlarm();kick();}
  async function nextStep(s){
    if(!s||!activeStatus(s.status))return;
    const due=Math.max(Date.now()+1200,s.nextAt||0);
    await chrome.alarms.create(NEXT_ALARM,{when:due});
  }
  function kick(){if(!running)running=drive().catch(e=>log('ENGINE_UNCAUGHT',{error:sanitizeError(e)},'ERROR')).finally(()=>{running=null;});return running;}
  async function send(tabId,data){
    try{return await chrome.tabs.sendMessage(tabId,data);}
    catch(e){
      // A lost port can mean the click already reached Mercari. Never resend
      // either irreversible submission via the content-injection fallback.
      if(data.type==='MLT_PUBLISH_COMMIT'||(data.type==='MLT_ACTION'&&data.action==='saveDraft'))throw e;
      const tab=await chrome.tabs.get(tabId);
      if(!mercariUrl(tab.url)||!/^\/sell(?:\/|$)/.test(new URL(tab.url).pathname)||tab.pendingUrl)throw e;
      await chrome.scripting.executeScript({target:{tabId},files:['product-source.js','niche-fields.js','mercari-listing/strategies/direct-contract.js','mercari-content.js']});
      await sleep(500);
      return chrome.tabs.sendMessage(tabId,data);
    }
  }
  const CONTENT_VERSION='3.4.10';
  async function verifySizeRuntime(tabId,zip) {
    const r=await send(tabId,{type:'MLT_RUNTIME_VERSION'});
    if(r?.version!==CONTENT_VERSION||!Array.isArray(r.fields)||!r.fields.includes('size'))
      throw new Error('Mercari tab uses older Size handler. Cannot continue until a fresh form loads v3.4.10.');
  }
  async function stage(s,phase,fields={}){s.phase=phase;Object.assign(s,fields);await persist(s);}
  async function checkAbort(s){
    const saved=await read();
    if(!saved||saved.id!==s.id)throw new Error('Engine was replaced.');
    if(saved.stopRequested){s.stopRequested=true;throw new Error('STOP_REQUESTED');}
  }
  async function waitShipsFrom(s,tabId,zip){
    return TABS.ready({tabId,getTab:id=>chrome.tabs.get(id),send,
      reload:id=>chrome.tabs.reload(id),checkAbort:()=>checkAbort(s),
      recordReload:async n=>{s.pageReloads=n;s.phaseDetail='Reload Create Listing '+n+'/'+globalThis.ERFB_CREATE_PAGE.MAX_RELOADS;await persist(s);},
      report:(code,data,level)=>log(code,{tabId,itemId:s.items[s.index]?.id,...data},level),
      zip,version:CONTENT_VERSION,reloads:s.pageReloads||0,sleep
    });
  }
  async function waitResult(tabId,mode,timeout,stopOnCancel=false){
    const end=Date.now()+timeout;let url='';
    while(Date.now()<end){
      try{url=(await chrome.tabs.get(tabId)).url||'';}catch{return {ok:false,url:'[tab closed]'};}
      if(mode==='publish'){
        const parsed=itemUrl(url);
        if(parsed){
          if(parsed.confirm){
            // The canonical confirmation URL is sufficient to resume the queue;
            // the React DOM is a second, diagnostic signal when available.
            let dom=null;
            try{dom=await send(tabId,{type:'MLT_CONFIRMATION_CHECK'});}catch(_e){}
            if(dom?.mercariId&&dom.mercariId!==parsed.id)throw new Error('Confirmation DOM item ID mismatch.');
            return {ok:true,...parsed,domVerified:!!dom?.ok};
          }
          return {ok:true,...parsed,domVerified:false};
        }
      }else if(isDraftUrl(url))return {ok:true,url};
      if(stopOnCancel){const saved=await read();if(saved?.stopRequested)return {ok:false,url,stopped:true};}
      await sleep(900);
    }
    return {ok:false,url};
  }
  async function skip(s,item,reason,status='needs-review'){
    const oldTab=s.tabId,preClick=!['submission-pending','draft-pending'].includes(s.phase);
    s.needsReview+=(status==='needs-review'?1:0);s.skipped+=(status==='duplicate'?1:0);
    await queueItem(item.id,{state:status==='duplicate'?'published-confirmed':status,lastError:reason});
    await log('ENGINE_ITEM_SKIPPED',{itemId:item.id,reason,status,index:s.index},status==='needs-review'?'ERROR':'WARN');
    s.index++;s.phase='idle';s.phaseDetail='Waiting for next item';s.attempt=0;s.tabId=null;delete s.awaitingActionButton;delete s.awaitingDirectForm;s.nextAt=s.index<s.items.length?Date.now()+randomGap(s.gapSeconds):null;s.lastError=reason;
    await persist(s);
    if(preClick && Number.isInteger(oldTab))await chrome.tabs.get(oldTab).then(t=>mercariUrl(t.url)?chrome.tabs.remove(oldTab):null).catch(()=>{});
  }
  function submissionReason(prefix,response){
    const text=prefix+(response?.issues?.length?response.issues.join('; '):response?.error||'unknown');
    const invalid=response?.state?.diagnostics?.invalidFields;
    return sanitizeError(text+(Array.isArray(invalid)&&invalid.length?' | Fields: '+invalid.map(x=>x.field+' ('+x.problem+')').join(', '):''));
  }
  async function pauseForAction(s,item,reason,details=null){
    // No click was sent: park the same filled form for inspection, without
    // advancing counters or scheduling any retry/submission.
    s.status='paused-attention';s.phase='form-filled';s.phaseDetail='Submission button requires inspection';
    s.awaitingActionButton=true;s.nextAt=null;s.stopRequested=false;s.lastError=reason;
    delete s.attemptId;delete s.submissionAt;
    await queueItem(item.id,{state:'needs-review',lastError:reason});
    await persist(s);await chrome.alarms.clear(ALARM);await chrome.alarms.clear(NEXT_ALARM);
    await log('ENGINE_PAUSED_SUBMISSION_BUTTON',{itemId:item.id,tabId:s.tabId,mode:s.mode,error:reason,diagnostics:details?.state||null},'WARN');
  }
  async function completed(s,item,fields){
    const oldTab=s.tabId;
    await queueItem(item.id,{...fields,lastError:null,finishedAt:now()});
    s.completed++;s.index++;s.phase='idle';s.phaseDetail='Waiting for next item';s.attempt=0;s.tabId=null;delete s.awaitingActionButton;delete s.awaitingDirectForm;s.nextAt=s.index<s.items.length?Date.now()+randomGap(s.gapSeconds):null;s.lastError=null;
    await persist(s);
    if(Number.isInteger(oldTab)){
      // Close ONLY our successfully finished tab; limit tabs during long batches.
      await chrome.tabs.get(oldTab).then(t=>mercariUrl(t.url)?chrome.tabs.remove(oldTab):null).catch(()=>{});
    }
    await log('ENGINE_ITEM_COMPLETE',{itemId:item.id,mode:s.mode,completed:s.completed,total:s.items.length,...fields},'SUCCESS');
  }
  async function resultAfterSubmission(s,item){
    const registryRecord=await registryEntry(item.id);
    if(s.mode==='publish' && registryRecord?.status==='confirmed'){
      await completed(s,item,{state:'published-confirmed',mercariId:registryRecord.mercariId,lastResultUrl:registryRecord.liveUrl,lastConfirmationUrl:registryRecord.confirmationUrl||null,publishedAt:registryRecord.confirmedAt});
      return;
    }
    const tabId=s.tabId;
    // Reconcile what is already on the tab FIRST, even after the nominal timeout.
    // A confirmation that arrived during service worker sleep must not be missed.
    const currentUrl=Number.isInteger(tabId)?await chrome.tabs.get(tabId).then(t=>t.url||'').catch(()=>''):'';
    const observed=s.mode==='publish'?itemUrl(currentUrl):null;
    if(s.mode==='publish'&&observed){
      const entry=await registry('MLT_REGISTRY_CONFIRM',{itemId:item.id,attemptId:s.attemptId,confirmationUrl:observed.confirmation,evidence:'recovered-tab-url'});
      await completed(s,item,{state:'published-confirmed',mercariId:entry.mercariId,lastResultUrl:entry.liveUrl,lastConfirmationUrl:entry.confirmationUrl,publishedAt:entry.confirmedAt});
      return;
    }
    if(s.mode==='draft'&&isDraftUrl(currentUrl)){
      await completed(s,item,{state:'draft-navigation-observed',lastResultUrl:currentUrl});return;
    }
    const elapsed=Date.now()-(s.submissionAt||Date.now());
    if(elapsed<CONFIRM_TIMEOUT && Number.isInteger(tabId)){
      const res=await waitResult(tabId,s.mode,Math.min(15000,CONFIRM_TIMEOUT-elapsed));
      if(res.ok){
        if(s.mode==='publish'){
          const entry=await registry('MLT_REGISTRY_CONFIRM',{itemId:item.id,attemptId:s.attemptId,confirmationUrl:res.confirmation,evidence:res.domVerified?'confirmation-dom':'confirmation-url'});
          await completed(s,item,{state:'published-confirmed',mercariId:entry.mercariId,lastResultUrl:entry.liveUrl,lastConfirmationUrl:entry.confirmationUrl,publishedAt:entry.confirmedAt});
        }else await completed(s,item,{state:'draft-navigation-observed',lastResultUrl:res.url});
        return;
      }
      s.nextAt=Date.now()+3500;await persist(s);return;
    }
    // Never retry an irreversible submit. A parked Mercari tab preserves evidence.
    await log('ENGINE_SUBMISSION_UNKNOWN',{itemId:item.id,tabId,phase:s.phase,lastUrl:tabId?await chrome.tabs.get(tabId).then(t=>t.url).catch(()=>null):null},'ERROR');
    s.pendingUnverified=(s.pendingUnverified||0)+1;
    await skip(s,item,'Submission not confirmed within '+Math.ceil(CONFIRM_TIMEOUT/1000)+'s; registry remains pending. Check this item manually.');
    if(s.pendingUnverified>=MAX_UNVERIFIED_SUBMISSIONS){
      s.status='paused-attention';s.lastError='Too many unresolved submissions; inspect parked tabs before resuming.';
      await persist(s);await chrome.alarms.clear(ALARM);await chrome.alarms.clear(NEXT_ALARM);
      await log('ENGINE_PAUSED_TOO_MANY_UNVERIFIED',{count:s.pendingUnverified},'ERROR');
    }
  }
  async function galleryFor(item){
    if(item.manualProduct){if(!item.rightsConfirmed)throw new Error('Image rights not confirmed.');const urls=PS.manualImages(item);return item.photoMode==='cover'?urls.slice(0,1):urls;}
    if(PS.source(item.id)==='amazon')throw new Error('Invalid manual Amazon gallery.');
    const product=await globalThis.ERFB_DB.product(item.id);
    const raw=Array.isArray(product?.galleryImages)?product.galleryImages:[];
    const links=[...new Set(raw.filter(x=>{
      if(typeof x!=='string')return false;
      try{const u=new URL(x);return u.protocol==='https:'&&/(^|\.)ebayimg\.com$/i.test(u.hostname)&&/\/images\/[gi]\//.test(u.pathname);}catch{return false;}
    }))].slice(0,12);
    return item.photoMode==='cover'?links.slice(0,1):links;
  }
  function withTimeout(promise,ms,label){
    let timer;
    return Promise.race([promise,new Promise((_,reject)=>{
      timer=setTimeout(()=>reject(new Error(label+' timed out after '+Math.ceil(ms/1000)+' seconds')),ms);
    })]).finally(()=>clearTimeout(timer));
  }
  async function runCurrent(s,item){
    await checkAbort(s);
    const record=await registryEntry(item.id);
    if(PS.source(item.id)==='mercari'&&!['submission-pending','draft-pending'].includes(s.phase)){const ledger=(await chrome.storage.local.get(REGISTRY))[REGISTRY]?.entries||{};const own=Object.values(ledger).find(r=>r?.status==='confirmed'&&r.mercariId===PS.sourceId(item.id));if(own){await queueItem(item.id,{mercariId:own.mercariId,lastResultUrl:own.liveUrl,lastConfirmationUrl:own.confirmationUrl||null});await skip(s,item,'Mercari source is already a confirmed listing in this registry.','duplicate');return;}}
    if(s.mode==='publish' && record?.status==='confirmed'){
      await queueItem(item.id,{state:'published-confirmed',mercariId:record.mercariId,lastResultUrl:record.liveUrl,
        lastConfirmationUrl:record.confirmationUrl,publishedAt:record.confirmedAt});
      s.skipped++;s.index++;s.phase='idle';s.attempt=0;s.tabId=null;delete s.awaitingActionButton;delete s.awaitingDirectForm;
      s.nextAt=s.index<s.items.length?Date.now()+randomGap(s.gapSeconds):null;
      await persist(s);return;
    }
    if(s.mode==='publish' && record?.status==='pending' && s.phase!=='submission-pending'){
      // A registry lock is stronger than the editable Queue; reconcile, never re-submit.
      await stage(s,'submission-pending',{attemptId:record.attemptId,tabId:record.tabId,
        submissionAt:Date.parse(record.startedAt)||Date.now()});
    }
    if(s.phase==='submission-pending'||s.phase==='draft-pending')return resultAfterSubmission(s,item);
    if(s.awaitingDirectForm){
      const tab=Number.isInteger(s.tabId)?await chrome.tabs.get(s.tabId).catch(()=>null):null;
      if(!mercariUrl(tab?.url)||!/^\/sell\/?$/.test(new URL(tab.url).pathname)){s.status='paused-attention';s.lastError='DIRECT_FORM_REVIEW: Tab gốc đã đóng; cần kiểm tra trước khi bắt đầu batch mới.';await persist(s);await chrome.alarms.clear(ALARM);await chrome.alarms.clear(NEXT_ALARM);return;}
    }
    if(s.awaitingActionButton){
      const tab=Number.isInteger(s.tabId)?await chrome.tabs.get(s.tabId).catch(()=>null):null;
      if(!mercariUrl(tab?.url)||!/^\/sell\/?$/.test(new URL(tab.url).pathname))
        return pauseForAction(s,item,'Original filled Mercari tab is closed or navigated. Inspect Mercari for any saved/posted result before starting a new batch; no automatic restart.');
    }
    // A worker interrupted during tabs.create may have opened a blank tab
    // without saving its ID. Do not adopt an arbitrary tab or silently retry.
    if(s.phase==='create-inflight'){
      s.tabId=null;
      await stage(s,'open-pending',{phaseDetail:'Create Listing tab creation interrupted'});
      throw globalThis.ERFB_CREATE_PAGE.fail('Tab creation was interrupted. Inspect open Mercari tabs, then resume to open a fresh one.');
    }
    if(s.phase.endsWith('-inflight')){
      await log('ENGINE_RECOVER_PRECLICK_STAGE',{itemId:item.id,interrupted:s.phase,attempt:s.attempt},'WARN');
      s.phase=s.awaitingDirectForm&&s.phase==='fill-inflight'?'gallery-ready':s.awaitingActionButton&&s.phase==='verify-inflight'?'form-filled':'idle'; // parked preflight resumes in place; other interrupted stages use a new blank form
      await persist(s);
    }
    if(s.phase==='idle'){
      if(s.attempt>=MAX_PRECLICK_RETRIES){await skip(s,item,'Pre-submit retries exhausted.');return;}
      s.attempt=(s.attempt||0)+1;
      const oldTab=s.tabId;
      await stage(s,'open-pending',{phaseDetail:'Opening Create Listing',phaseStartedAt:Date.now(),nextAt:null,tabId:null,pageReloads:0});
      if(Number.isInteger(oldTab)){
        try{const t=await chrome.tabs.get(oldTab);if(mercariUrl(t.url))await chrome.tabs.remove(oldTab);}catch(_e){}
      }
    }
    if(s.phase==='open-pending'){
      await checkAbort(s);
      await stage(s,'create-inflight',{phaseDetail:'Opening Create Listing',tabId:null});
      const tab=await TABS.open({create:params=>chrome.tabs.create(params)});
      await stage(s,'page-loading',{tabId:tab.id,pageReloads:0,phaseDetail:'Checking Mercari Create Listing'});
      await log('ENGINE_ITEM_START',{itemId:item.id,position:s.index+1,total:s.items.length,attempt:s.attempt,tabId:tab.id});
    }
    if(s.phase==='page-loading'){
      const gallery=await galleryFor(item);
      if(!gallery.length)throw new Error('No verified gallery URL for '+item.id);
      if(!Number.isInteger(s.tabId))throw new Error('PAGE_LOAD_GUARD: Worker-owned Mercari tab missing.');
      await waitShipsFrom(s,s.tabId,item.config.expectedShipsFrom);
      await stage(s,'tab-ready',{phaseDetail:'Ready for gallery',expectedPhotos:gallery.length});
      return;
    }
    const tabId=s.tabId;
    if(!Number.isInteger(tabId))throw new Error('Worker-owned Mercari tab missing at '+s.phase);
    if(s.phase==='tab-ready'){
      await waitShipsFrom(s,tabId,item.config.expectedShipsFrom);
      await checkAbort(s);
      await stage(s,'gallery-inflight',{phaseDetail:'Import source gallery'});
      const photos=await galleryFor(item);
      if(!photos.length)throw new Error('No verified gallery URL for '+item.id);
      const result=await withTimeout(send(tabId,{type:'MLT_IMPORT_REMOTE_GALLERY',itemId:item.id,
        mode:item.photoMode,urls:photos,rightsConfirmed:true}),245000,'Gallery transfer');
      if(!result?.ok)throw new Error('Gallery: '+(result?.error||'import failed'));
      await stage(s,'gallery-ready',{expectedPhotos:photos.length,phaseDetail:'Photos prepared'});
      return;
    }
    if(s.phase==='gallery-ready'){
      await verifySizeRuntime(tabId,item.config.expectedShipsFrom);
      await stage(s,'fill-inflight',{phaseDetail:'Fill Mercari fields'});
      const filled=await withTimeout(send(tabId,{type:'MLT_ACTION',action:'all',config:item.config}),140000,'Mercari form fill');
      if(!filled?.ok||filled.partial)throw new Error('Fill form: '+(filled?.error||'partial'));
      delete s.awaitingDirectForm;
      await stage(s,'form-filled',{phaseDetail:'Verify fields'});
      return;
    }
    if(s.phase==='form-filled'){
      await verifySizeRuntime(tabId,item.config.expectedShipsFrom);
      await stage(s,'verify-inflight',{phaseDetail:s.mode==='draft'?'Predraft verification':'Prepublish verification'});
      const ready=await withTimeout(send(tabId,{type:'MLT_PUBLISH_CHECK',mode:s.mode,config:item.config,expectedPhotos:s.expectedPhotos}),25000,'Submission check');
      if(!ready?.ok){
        const reason=submissionReason((s.mode==='draft'?'Predraft':'Prepublish')+' verification failed: ',ready);
        if(item.config?.listingMode==='direct'||ready?.actionButtonBlocked||s.awaitingActionButton)return pauseForAction(s,item,reason,ready);
        throw new Error(reason);
      }
      await stage(s,'verified',{phaseDetail:'Verified for submission'});
      return;
    }
    if(s.phase!=='verified')throw new Error('Unknown runner checkpoint: '+s.phase);
    await checkAbort(s);
    await verifySizeRuntime(tabId,item.config.expectedShipsFrom);
    if(s.mode==='publish'){
      // The earlier verified checkpoint may be several seconds old. Recheck
      // the live form, including the bounded button wait, BEFORE the irreversible
      // intent/registry reservation. No click or form edit during this wait.
      const fresh=await withTimeout(send(tabId,{type:'MLT_PUBLISH_CHECK',mode:'publish',config:item.config,expectedPhotos:s.expectedPhotos}),25000,'Final submission readiness');
      await checkAbort(s);
      if(!fresh?.ok)return pauseForAction(s,item,submissionReason('Final prepublish verification failed: ',fresh),fresh);
      const attemptId='batch-'+Date.now()+'-'+Math.random().toString(36).slice(2,10);
      // Irreversible-intent checkpoint persists BEFORE reserve and before UI click.
      await stage(s,'submission-pending',{attemptId,submissionAt:Date.now(),phaseDetail:'Await confirmation'});
      await registry('MLT_REGISTRY_RESERVE',{itemId:item.id,attemptId,tabId});
      await queueItem(item.id,{state:'publish-submitted-unverified',publishAttemptId:attemptId});
      await log('ENGINE_PUBLISH_REQUEST',{itemId:item.id,attemptId},'WARN');
      let response;
      try{
        response=await withTimeout(send(tabId,{type:'MLT_PUBLISH_COMMIT',config:item.config,
          expectedPhotos:s.expectedPhotos,consent:'EXPLICIT_BATCH_LIVE'}),20000,'Publish request ack');
      }catch(error){await log('ENGINE_PUBLISH_ACK_MISSING',{itemId:item.id,error:sanitizeError(error)},'ERROR');return;}
      if(response?.ok===false){
        // Explicit negative response from content script means click was refused before scheduling.
        await registry('MLT_REGISTRY_RELEASE',{itemId:item.id,attemptId});
        const reason=submissionReason('Publish declined before click: ',response);
        return pauseForAction(s,item,reason,response);
      }
      await resultAfterSubmission(s,item);
    }else{
      await stage(s,'draft-pending',{submissionAt:Date.now(),phaseDetail:'Await draft navigation'});
      const response=await withTimeout(send(tabId,{type:'MLT_ACTION',action:'saveDraft',config:item.config}),20000,'Save Draft ack');
      if(response?.ok===false&&(response.actionButtonBlocked||response.preclickRejected))return pauseForAction(s,item,'Draft declined before click: '+(response.error||'Save Draft button unavailable.'));
      if(!response?.ok)throw new Error('Save Draft result uncertain: '+(response?.error||'no acknowledgment'));
      await resultAfterSubmission(s,item);
    }
  }
  async function handleFailure(s,item,error){
    const message=sanitizeError(error);
    if(message==='STOP_REQUESTED'){
      s.status='paused';s.stopRequested=false;s.lastError='Paused by user';await persist(s);await chrome.alarms.clear(ALARM);await chrome.alarms.clear(NEXT_ALARM);return;
    }
    await log('ENGINE_ITEM_ERROR',{itemId:item.id,phase:s.phase,attempt:s.attempt,error:message},'ERROR');
    if(s.phase==='submission-pending'||s.phase==='draft-pending'){
      // Even if sendMessage failed, it may have reached the page: reconcile only.
      s.nextAt=Date.now()+3000;s.lastError=message;await persist(s);return;
    }
    if(item.config?.listingMode==='direct'&&message.includes('DIRECT_FORM_REVIEW:')&&s.phase==='fill-inflight'){
      s.status='paused-attention';s.phase='gallery-ready';s.awaitingDirectForm=true;s.phaseDetail='Direct form requires manual review';s.nextAt=null;s.stopRequested=false;s.lastError=message;await queueItem(item.id,{state:'needs-review',lastError:message});await persist(s);await chrome.alarms.clear(ALARM);await chrome.alarms.clear(NEXT_ALARM);return;
    }
    if(s.awaitingActionButton)return pauseForAction(s,item,message);
    if(message.startsWith('PAGE_LOAD_GUARD:')&&['open-pending','create-inflight','page-loading','tab-ready'].includes(s.phase)){
      s.status='paused-attention';s.phase=Number.isInteger(s.tabId)?'page-loading':'open-pending';s.phaseDetail='Create Listing page requires inspection';
      s.nextAt=null;s.stopRequested=false;s.lastError=message;
      await queueItem(item.id,{state:'needs-review',lastError:message});
      await persist(s);await chrome.alarms.clear(ALARM);await chrome.alarms.clear(NEXT_ALARM);
      await log('ENGINE_PAUSED_PAGE_LOAD',{itemId:item.id,tabId:s.tabId,reloads:s.pageReloads||0,error:message},'WARN');return;
    }
    if(/captcha|account verification|internet disconnected|network offline|ERR_INTERNET_DISCONNECTED|sign.?in|logged.?out|login required|access denied|rate.?limit|blocked|HTTP 403|HTTP 429/i.test(message)){
      s.status='paused-attention';s.lastError=message;await persist(s);await chrome.alarms.clear(ALARM);await chrome.alarms.clear(NEXT_ALARM);
      await log('ENGINE_PAUSED_PLATFORM_BLOCK',{itemId:item.id,error:message},'ERROR');return;
    }
    const permanent=/ZIP mismatch|No verified gallery|No verified eBay gallery|Invalid|not pristine|does not exist|(?:prepublish|predraft) verification failed|No Brand|Title|Price|category|rights|permission|CAPTCHA|captcha|sign.?in|logged.?out|blocked|403|429/i.test(message);
    if(!permanent && s.attempt<MAX_PRECLICK_RETRIES){
      s.nextAt=Date.now()+Math.min(30000,5000*Math.pow(2,s.attempt));s.lastError=message;await persist(s);
      await log('ENGINE_RETRY_SCHEDULED',{itemId:item.id,attempt:s.attempt,nextAt:s.nextAt},'WARN');
      return;
    }
    await skip(s,item,message);
  }
  async function drive(){
    const s=await read();
    if(!s||!activeStatus(s.status))return;
    if(s.stopRequested){
      s.status='paused';s.stopRequested=false;await persist(s);
      await chrome.alarms.clear(ALARM);await chrome.alarms.clear(NEXT_ALARM);
      await log('ENGINE_PAUSED',{index:s.index,total:s.items.length},'WARN');return;
    }
    if(s.index>=s.items.length){
      s.status=s.needsReview?'completed-with-review':'complete';s.phase='done';s.nextAt=null;
      await persist(s);await chrome.alarms.clear(ALARM);await chrome.alarms.clear(NEXT_ALARM);
      await log('ENGINE_FINISHED',{completed:s.completed,needsReview:s.needsReview,skipped:s.skipped,total:s.items.length},'SUCCESS');return;
    }
    if(s.nextAt&&s.nextAt>Date.now()){await nextStep(s);return;}
    const item=s.items[s.index];
    try{await runCurrent(s,item);}catch(error){await handleFailure(s,item,error);}
    const after=await read();
    if(after?.id===s.id && activeStatus(after.status))await nextStep(after);
    // Exactly one checkpoint stage per service-worker activation. Long galleries
    // cannot combine with form filling to exceed the MV3 ~5 minute event limit.
  }
  async function start(message){return globalThis.ERFB_QUEUE_REPOSITORY.locked(()=>startLocked(message));}
  async function startLocked(message){
    const old=await read();
    if(old&&activeStatus(old.status))throw new Error('A persistent batch is already running.');
    if(message.relisting===true&&(['paused','paused-attention'].includes(old?.status)||message.mode!=='publish'))throw new Error('Relisting requires a finished batch and Publish LIVE.');
    if(Array.isArray(message.queueExpected)){const stored=(await chrome.storage.local.get(QUEUE))[QUEUE];if(!globalThis.ERFB_QUEUE_REPOSITORY.same(Array.isArray(stored)?stored:[],message.queueExpected))throw new Error('QUEUE_CONFLICT: Queue changed before Start; reload Dashboard.');}
    if(Object.hasOwn(message,'mapsExpected')){const stored=(await chrome.storage.local.get('erfb_mercari_mappings_v1')).erfb_mercari_mappings_v1??null;if(!globalThis.ERFB_QUEUE_REPOSITORY.same(stored,message.mapsExpected))throw new Error('QUEUE_CONFLICT: Mapping changed before Start; reload Dashboard.');}
    const incoming=message.items;
    if(!Array.isArray(incoming)||!incoming.length||incoming.length>10000)throw new Error('Select 1–10000 items for one batch.');
    if(!['publish','draft'].includes(message.mode))throw new Error('Invalid mode.');
    const seen=new Set(),items=[];
    const retryRecords=message.relisting===true?(await chrome.storage.local.get(REGISTRY))[REGISTRY]?.entries||{}:null;
    for(const r of incoming){
      if(!validId(r.id)||seen.has(String(r.id)))continue;
      seen.add(String(r.id));
      if(retryRecords&&retryRecords[String(r.id)]?.status!=='retry-authorized')continue;
      const c=r.config;
      if(!c||!/^\d{5}$/.test(String(c.expectedShipsFrom))||!String(c.title||'').trim()||c.title.length>80||!Number.isFinite(Number(c.price))||Number(c.price)<1||Number(c.price)>2000||(!c.template&&c.listingMode!=='direct'))throw new Error('Invalid listing config: '+r.id);
      if(c.listingMode==='direct'){if(PS.source(r.id)!=='mercari'||!r.manualProduct||globalThis.MRL_DIRECT.issues(c).length)throw Error('Invalid Direct Listing config: '+r.id);}
      else if(PS.source(r.id)==='mercari')throw Error('Mercari source requires Direct Listing.');
      if(c.listingMode!=='direct'&&message.mode==='publish' && (!c.noBrand||!c.conditionNew))throw new Error('Live requires verifiable No Brand + New settings for '+r.id);
      if(globalThis.ERFB_NICHE_FIELDS.requiredFields(c).includes('size') && !globalThis.ERFB_NICHE_FIELDS.resolveForMapping(c.sizeOptionLabel,c))throw new Error('Missing exact Size for '+r.id);
      const id=String(r.id);let manual={};
      if(r.manualProduct){if(r.rightsConfirmed!==true)throw new Error('Image rights not confirmed for '+id);manual={manualProduct:PS.snapshot(r.manualProduct,id),rightsConfirmed:true};}
      else if(PS.source(id)==='amazon')throw new Error('Invalid manual Amazon gallery: '+id);
      items.push({id,photoMode:r.photoMode==='cover'?'cover':'all',config:c,...manual});
    }
    if(!items.length)throw new Error('No eligible unique items.');
    const s={version:3,id:'engine-'+Date.now()+'-'+Math.random().toString(36).slice(2,7),status:'running',mode:message.mode,
      items,index:0,completed:0,skipped:0,needsReview:0,pendingUnverified:0,phase:'idle',attempt:0,tabId:null,stopRequested:false,
      gapSeconds:Math.max(25,Math.min(180,Math.round(Number(message.gapSeconds)||45))),nextAt:null,startedAt:now(),updatedAt:now()};
    await persist(s);
    await log('ENGINE_STARTED',{id:s.id,mode:s.mode,total:s.items.length,source:'dashboard-one-click'});
    await arm();return {id:s.id,total:s.items.length};
  }
  async function stop(){
    const s=await read();if(!s||!activeStatus(s.status))return {status:s?.status||'idle'};
    s.stopRequested=true;s.status='stopping';await persist(s);await arm();return {status:'stopping'};
  }
  async function resume(){return globalThis.ERFB_QUEUE_REPOSITORY.locked(()=>resumeLocked());}
  async function resumeLocked(){
    const s=await read();
    if(!s||!['paused','paused-attention'].includes(s.status))throw new Error('No paused engine batch.');
    s.status='running';s.stopRequested=false;await persist(s);await arm();return {id:s.id,status:s.status};
  }
  let controlChain=Promise.resolve();
  chrome.runtime.onMessage.addListener((message,sender,reply)=>{
    if(!['MLT_ENGINE_START','MLT_ENGINE_STOP','MLT_ENGINE_RESUME','MLT_ENGINE_STATE'].includes(message?.type))return false;
    const perform=async()=>{
      if(message.type==='MLT_ENGINE_STATE')return {ok:true,state:await read()};
      const sourceUrl=String(sender.url||sender.tab?.url||'');
      if(!sourceUrl.startsWith(chrome.runtime.getURL('dashboard.html')))throw new Error('Only the extension Dashboard may control the engine.');
      if(message.type==='MLT_ENGINE_START')return {ok:true,...await start(message)};
      if(message.type==='MLT_ENGINE_STOP')return {ok:true,...await stop()};
      return {ok:true,...await resume()};
    };
    const result=controlChain.catch(()=>{}).then(perform);
    controlChain=result.catch(()=>{});
    result.then(reply,e=>reply({ok:false,error:sanitizeError(e)}));
    return true;
  });
  chrome.tabs.onUpdated.addListener((tabId,change)=>{
    const result=itemUrl(change.url||'');
    if(!result||!result.confirm)return;
    (async()=>{
      const stored=(await chrome.storage.local.get(REGISTRY))[REGISTRY]?.entries||{};
      const entry=Object.values(stored).find(x=>x?.status==='pending'&&x.tabId===tabId);
      if(!entry)return;
      const existing=(await chrome.storage.local.get(QUEUE))[QUEUE]?.find(x=>x.id===entry.itemId);
      const wasReview=existing?.state==='needs-review';
      const confirmed=await registry('MLT_REGISTRY_CONFIRM',{itemId:entry.itemId,attemptId:entry.attemptId,
        confirmationUrl:result.confirmation,evidence:'late-confirmation-tab-event'});
      await queueItem(entry.itemId,{state:'published-confirmed',lastError:null,mercariId:confirmed.mercariId,
        lastResultUrl:confirmed.liveUrl,lastConfirmationUrl:confirmed.confirmationUrl,publishedAt:confirmed.confirmedAt});
      await log('ENGINE_LATE_CONFIRMATION_RECOVERED',{itemId:entry.itemId,mercariId:confirmed.mercariId,tabId},'SUCCESS');
      const s=await read();
      // Never overwrite an active runner's checkpoint from a concurrent tabs event.
      // Update finished/paused summary only, when no stage can be in-flight.
      if(s && wasReview && ['complete','completed-with-review','paused-attention'].includes(s.status)){
        s.needsReview=Math.max(0,(s.needsReview||0)-1);s.completed++;
        s.pendingUnverified=Math.max(0,(s.pendingUnverified||0)-1);
        if(s.status==='completed-with-review'&&s.needsReview===0)s.status='complete';
        if(s.status==='paused-attention'&&String(s.lastError||'').startsWith('Too many unresolved')&&s.pendingUnverified<MAX_UNVERIFIED_SUBMISSIONS){
          s.status='running';s.lastError=null;
        }
        await persist(s);
        if(s.status==='running')arm().catch(()=>{});
      }
      if(s?.status==='running'&&s.items[s.index]?.id===entry.itemId)kick();
    })().catch(e=>log('ENGINE_LATE_CONFIRMATION_ERROR',{tabId,error:sanitizeError(e)},'ERROR'));
  });
  chrome.alarms.onAlarm.addListener(a=>{if(a.name===ALARM||a.name===NEXT_ALARM)kick();});
  chrome.runtime.onStartup.addListener(()=>{ensureAlarm().then(kick).catch(()=>{});});
  chrome.runtime.onInstalled.addListener(()=>{ensureAlarm().then(kick).catch(()=>{});});
  // When the service worker is revived by an unrelated event, pick up unfinished work.
  ensureAlarm().then(kick).catch(()=>{});
  globalThis.ERFB_ENGINE_INTERNALS={itemUrl,validId};
})();
