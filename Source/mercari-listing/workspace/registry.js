  function parsePrice(s) {
    if (Number.isFinite(s) && s>0) return Number(s).toFixed(2);
    const parts=String(s||'').replace(/,/g,'').match(/(?:\d+\.?\d*|\.\d+)/g)||[];
    if(parts.length!==1) return '';
    const n=Number(parts[0]); return Number.isFinite(n)&&n>=1&&n<=2000?n.toFixed(2):'';
  }
  function parseMercariResult(raw) {
    try {
      const u=new URL(raw);
      if (u.protocol!=='https:' || u.hostname!=='www.mercari.com')return null;
      let match=u.pathname.match(/^\/sell\/confirmation\/(m\d+)\/?$/i);
      if(match)return {mercariId:match[1],confirmationUrl:'https://www.mercari.com/sell/confirmation/'+match[1]+'/',liveUrl:'https://www.mercari.com/us/item/'+match[1]+'/',level:'confirmation-url'};
      match=u.pathname.match(/^\/(?:us\/)?item\/(m\d+)\/?$/i);
      if(match)return {mercariId:match[1],confirmationUrl:null,liveUrl:'https://www.mercari.com/us/item/'+match[1]+'/',level:'item-url'};
    }catch(_e){}
    return null;
  }
  function legacyConfirmation(raw) {
    const cleaned=String(raw||'').replace(/\\([:.\/])/g,'$1');
    const m=cleaned.match(/https?:\/\/www\.mercari\.com\/sell\/confirmation\/m\d+\/?/i);
    return m?parseMercariResult(m[0]):null;
  }
  async function readRegistry() {
    const data=await chrome.storage.local.get(REGISTRY_KEY);
    return data[REGISTRY_KEY]?.entries&&typeof data[REGISTRY_KEY].entries==='object'?data[REGISTRY_KEY].entries:{};
  }
  async function refreshPublishedCount() {
    const entries=await readRegistry();registrySnapshot=entries;updateListingExportControls();updateRelistingControls();
    const confirmed=Object.values(entries).filter(x=>x?.status==='confirmed').length;
    const unresolved=Object.values(entries).filter(x=>x?.status==='pending').length;
    const el=$('mlt-published-ledger-count');
    if(el)el.textContent='Lịch sử chống trùng: '+confirmed+' đã đăng'+(unresolved?' · '+unresolved+' chưa rõ':'');
  }
  async function registryCall(type,data) {
    const response=await chrome.runtime.sendMessage({type,...data});
    if(!response?.ok)throw new Error(response?.error||'Publish registry request failed.');
    return response;
  }
  function applyConfirmation(item,record) {
    item.state='published-confirmed';item.lastError=null;
    item.mercariId=record.mercariId;item.lastResultUrl=record.liveUrl;
    item.lastConfirmationUrl=record.confirmationUrl||null;
    item.publishedAt=record.confirmedAt||new Date().toISOString();
    item.finishedAt=item.publishedAt;
    item.updatedAt=new Date().toISOString();
  }
  async function recoverLegacyAndSyncRegistry() {
    let entries=await readRegistry(),changed=false,imported=0;
    for(const item of queue){
      if(!PS.validId(item.id))continue;
      const old=entries[item.id];
      if(old?.status==='confirmed'){
        if(item.state!=='published-confirmed'||item.lastResultUrl!==old.liveUrl){applyConfirmation(item,old);changed=true;}
        continue;
      }
      if(old?.status==='pending'){
        // Recover a confirmation that was observed immediately before a dashboard crash.
        let observed=parseMercariResult(item.lastConfirmationUrl||item.lastResultUrl);
        if(!observed && Number.isSafeInteger(old.tabId) && item.publishAttemptId===old.attemptId &&
           Date.now()-Date.parse(old.startedAt)<120000){
          try{const openTab=await chrome.tabs.get(old.tabId);observed=parseMercariResult(openTab.url);}
          catch(_e){}
        }
        if(observed && old.attemptId && observed.confirmationUrl){
          try {
            const r=await registryCall('MLT_REGISTRY_CONFIRM',{itemId:item.id,attemptId:old.attemptId,confirmationUrl:observed.confirmationUrl,evidence:'pending-attempt-confirmation-recovery'});
            applyConfirmation(item,r.entry);changed=true;imported++;
            await log('PUBLISH_PENDING_CONFIRMATION_RECOVERED',{itemId:item.id,mercariId:observed.mercariId},'SUCCESS');
            continue;
          } catch(e){await log('PUBLISH_PENDING_RECOVERY_FAILED',{itemId:item.id,error:String(e.message||e)},'WARN');}
        }
        if(item.state!=='publish-unverified'){item.state='publish-unverified';changed=true;}
        continue;
      }
      const legacy=(item.state==='publish-unverified'?legacyConfirmation(item.lastError):null)||
        (item.state==='published-url-observed'?parseMercariResult(item.lastResultUrl):null);
      if(legacy){
        try {
          const r=await registryCall('MLT_REGISTRY_IMPORT_LEGACY',{itemId:item.id,
            confirmationUrl:legacy.confirmationUrl||legacy.liveUrl,evidence:'legacy-queue-navigation-observed'});
          applyConfirmation(item,r.entry);changed=true;imported++;
        }catch(e){await log('PUBLISH_LEGACY_RECOVERY_FAILED',{itemId:item.id,error:String(e.message||e)},'WARN');}
      }
    }
    if(changed){await saveQueue();await log('PUBLISH_REGISTRY_RECONCILED',{updated:true,recovered:imported},'SUCCESS');}
  }
