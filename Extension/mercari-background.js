/* User-triggered Mercari diagnostics + eBay gallery CDN transfer. Opt-in sequential publishing uses the visible native Mercari form; no private listing API. */
(() => {
  'use strict';
  const LOG_KEY = 'mlt_events';
  const MAX_LOGS = 2200;
  const REGISTRY_KEY = 'erfb_mercari_publish_registry_v1';
  const QUEUE_KEY = 'erfb_mercari_queue_v1';
  let publishRegistryChain = Promise.resolve();
  const PS=globalThis.ERFB_PRODUCT_SOURCE;
  const MAX_BYTES = 8 * 1024 * 1024;
  let chain = Promise.resolve();

  function append(entry) {
    chain = chain.catch(() => {}).then(async () => {
      const state = await chrome.storage.local.get(LOG_KEY);
      const events = Array.isArray(state[LOG_KEY]) ? state[LOG_KEY] : [];
      events.push(entry);
      if (events.length > MAX_LOGS) events.splice(0, events.length - MAX_LOGS);
      await chrome.storage.local.set({[LOG_KEY]: events});
      return events.length;
    });
    return chain;
  }
  function info(code, data={}, level='INFO') {
    return append({timestamp:new Date().toISOString(),version:'3.1.7',sessionId:'queue',level,code,data});
  }
  function safeImage(url,source) {return !!PS.imageURL(url,source);}
  function mimeByMagic(bytes) {
    if (bytes.length>=3 && bytes[0]===0xff && bytes[1]===0xd8 && bytes[2]===0xff) return 'image/jpeg';
    if (bytes.length>=8 && [137,80,78,71,13,10,26,10].every((n,i)=>bytes[i]===n)) return 'image/png';
    if (bytes.length>=12 && String.fromCharCode(...bytes.slice(0,4))==='RIFF' && String.fromCharCode(...bytes.slice(8,12))==='WEBP') return 'image/webp';
    return null;
  }
  async function getImage(url,source,itemId) {
    const allowed=raw=>safeImage(raw,source)&&(source!=='mercari'||(PS.source(itemId)==='mercari'&&new URL(raw).pathname.split('/').pop().startsWith(PS.sourceId(itemId)+'_')));
    if (!allowed(url)) throw new Error('Invalid source image CDN URL.');
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 20000);
    try {
      const response = await fetch(url,{credentials:'omit',cache:'no-store',redirect:'follow',signal:ctrl.signal});
      if (!response.ok) throw new Error('CDN HTTP '+response.status+'; stopped, no automatic retry.');
      if (!allowed(response.url)) throw new Error('Image redirected outside expected source CDN.');
      const len = Number(response.headers.get('content-length'));
      if (len>MAX_BYTES) throw new Error('Image above 8 MB limit.');
      const buffer = await response.arrayBuffer();
      if (buffer.byteLength>MAX_BYTES || !buffer.byteLength) throw new Error('Image invalid size.');
      const bytes = new Uint8Array(buffer);
      const mime = mimeByMagic(bytes);
      if (!mime) throw new Error('Image bytes not JPEG/PNG/WebP (may be an HTML challenge).');
      let base64 = '';
      for (let p=0;p<bytes.length;p+=12288) {
        base64 += btoa(String.fromCharCode(...bytes.subarray(p,p+12288)));
      }
      return {ok:true,mime,base64,byteLength:bytes.length};
    } finally { clearTimeout(timer); }
  }
  function parseMercariResult(raw) {
    try {
      const u = new URL(raw);
      if (u.protocol!=='https:' || u.hostname!=='www.mercari.com') return null;
      let m=u.pathname.match(/^\/sell\/confirmation\/(m\d+)\/?$/i);
      if (m) return {id:m[1],confirmationUrl:'https://www.mercari.com/sell/confirmation/'+m[1]+'/',liveUrl:'https://www.mercari.com/us/item/'+m[1]+'/'};
      m=u.pathname.match(/^\/(?:us\/)?item\/(m\d+)\/?$/i);
      if (m) return {id:m[1],confirmationUrl:null,liveUrl:'https://www.mercari.com/us/item/'+m[1]+'/'};
    } catch (_error) { /* invalid URL */ }
    return null;
  }
  function withRegistry(task) {
    const next=publishRegistryChain.catch(()=>{}).then(async()=>{
      const stored=await chrome.storage.local.get(REGISTRY_KEY);
      const registry=stored[REGISTRY_KEY] && typeof stored[REGISTRY_KEY]==='object' ? stored[REGISTRY_KEY] : {version:1,entries:{}};
      if(!registry.entries || typeof registry.entries!=='object') registry.entries={};
      const result=await task(registry.entries);
      if(result.changed){registry.updatedAt=new Date().toISOString();await chrome.storage.local.set({[REGISTRY_KEY]:registry,...(Array.isArray(result.queue)?{[QUEUE_KEY]:result.queue}:{})});}
      return result.response;
    });
    publishRegistryChain=next.catch(()=>{});
    return next;
  }
  function validId(id) {return PS.validId(id);}
  function registryAction(m) {
    const run=()=>withRegistry(async entries=>{
      if(m.type==='MLT_REGISTRY_AUTHORIZE_RETRY_MANY')return globalThis.ERFB_LISTING_RECOVERY.authorizeMany(m,entries,new Date().toISOString(),parseMercariResult);
      const id=String(m.itemId||'');
      if(!validId(id)) return {changed:false,response:{ok:false,error:'Invalid source item ID.'}};
      const now=new Date().toISOString(), existing=entries[id];
      if(m.type==='MLT_REGISTRY_AUTHORIZE_RETRY')return globalThis.ERFB_LISTING_RECOVERY.authorize(m,entries,id,existing,now,parseMercariResult);
      if(m.type==='MLT_REGISTRY_RESERVE'){
        const attemptId=String(m.attemptId||'');
        if(!/^batch-[\w-]{8,100}$/.test(attemptId))return {changed:false,response:{ok:false,error:'Invalid attempt ID.'}};
        if(existing && !['aborted-before-click','retry-authorized'].includes(existing.status))return {changed:false,response:{ok:false,duplicate:true,entry:existing,error:'This source ID already has a publish record (confirmed or unresolved). No duplicate publication.'}};
        entries[id]={itemId:id,status:'pending',attemptId,tabId:Number.isSafeInteger(m.tabId)?m.tabId:null,startedAt:now,...(existing?.status==='retry-authorized'?{previousReviewedAttempt:{attemptId:existing.attemptId,startedAt:existing.startedAt,tabId:existing.tabId,reviewedAt:existing.reviewedAt,reason:existing.reason}}:existing?.previousReviewedAttempt?{previousReviewedAttempt:existing.previousReviewedAttempt}:{})};
        return {changed:true,response:{ok:true,entry:entries[id]}};
      }
      if(m.type==='MLT_REGISTRY_RELEASE'){
        if(!existing || existing.attemptId!==String(m.attemptId||'') || existing.status!=='pending')return {changed:false,response:{ok:false,error:'Reservation does not match.'}};
        // Only used after a negative pre-click commit acknowledgment (no click scheduled).
        entries[id]={...existing,status:'aborted-before-click',reason:'commit refused before List click',updatedAt:now};
        return {changed:true,response:{ok:true}};
      }
      if(m.type==='MLT_REGISTRY_CONFIRM' || m.type==='MLT_REGISTRY_IMPORT_LEGACY'){
        const result=parseMercariResult(m.confirmationUrl||m.liveUrl||'');
        if(!result)return {changed:false,response:{ok:false,error:'Mercari result URL did not match canonical confirmation/item URL.'}};
        if(existing?.status==='confirmed')return {changed:false,response:{ok:existing.mercariId===result.id,duplicate:true,entry:existing,error:existing.mercariId===result.id?null:'Different Mercari listing ID already recorded.'}};
        if(m.type==='MLT_REGISTRY_CONFIRM' && (!existing || !['pending','retry-authorized'].includes(existing.status) || existing.attemptId!==String(m.attemptId||'')))return {changed:false,response:{ok:false,error:'No matching reserved publish attempt. Do not auto retry.'}};
        if(m.type==='MLT_REGISTRY_IMPORT_LEGACY' && existing?.status==='pending')return {changed:false,response:{ok:false,error:'An unresolved newer publish attempt exists. No legacy overwrite.'}};
        entries[id]={itemId:id,status:'confirmed',mercariId:result.id,liveUrl:result.liveUrl,
          confirmationUrl:result.confirmationUrl||m.confirmationUrl||null,confirmedAt:now,
          evidence:String(m.evidence|| (m.type==='MLT_REGISTRY_IMPORT_LEGACY'?'legacy-queue-result-url':'mercari-confirmation-page')).slice(0,80),
          attemptId:existing?.attemptId||null,...(existing?.previousReviewedAttempt?{previousReviewedAttempt:existing.previousReviewedAttempt}:{})};
        return {changed:true,response:{ok:true,entry:entries[id]}};
      }
      return {changed:false,response:{ok:false,error:'Unknown registry command.'}};
    });
    // Start/Resume and Queue writes use this same outer lock. Registry writes
    // are serialized inside it; no registry task acquires the Queue lock.
    return ['MLT_REGISTRY_AUTHORIZE_RETRY','MLT_REGISTRY_AUTHORIZE_RETRY_MANY'].includes(m.type)?globalThis.ERFB_QUEUE_REPOSITORY.locked(run):run();
  }
  // Internal SW-only APIs: avoid self-messaging, which is not guaranteed to deliver to sender.
  globalThis.ERFB_REGISTRY_ACTION = registryAction;
  globalThis.ERFB_MLT_INFO = info;
  chrome.runtime.onMessage.addListener((message,sender,reply) => {
    if(['MLT_REGISTRY_AUTHORIZE_RETRY','MLT_REGISTRY_AUTHORIZE_RETRY_MANY'].includes(message?.type)){
      const source=String(sender.url||sender.tab?.url||'').split(/[?#]/)[0];
      if(source!==chrome.runtime.getURL('dashboard.html')){reply({ok:false,error:'Only Dashboard may authorize a retry.'});return false;}
      registryAction(message).then(async result=>{if(result.ok)await info(message.type==='MLT_REGISTRY_AUTHORIZE_RETRY_MANY'?'PUBLISH_BULK_RETRY_AUTHORIZED':'PUBLISH_MANUAL_RETRY_AUTHORIZED',message.type==='MLT_REGISTRY_AUTHORIZE_RETRY_MANY'?{authorized:result.authorized,skipped:result.skipped}:{itemId:message.itemId,previousAttemptId:message.expectedAttemptId},'WARN').catch(()=>{});reply(result);},e=>reply({ok:false,error:String(e.message||e)}));
      return true;
    }
    if (['MLT_REGISTRY_RESERVE','MLT_REGISTRY_RELEASE','MLT_REGISTRY_CONFIRM','MLT_REGISTRY_IMPORT_LEGACY'].includes(message?.type)) {
      registryAction(message).then(reply,e=>reply({ok:false,error:String(e.message||e)}));
      return true;
    }
    if (message?.type==='MLT_FLUSH') {
      chain.then(()=>reply({ok:true}),error=>reply({ok:false,error:String(error)}));
      return true;
    }
    if (message?.type==='MLT_LOG' || message?.type==='MLT_UI_LOG') {
      const entry = message.type==='MLT_LOG' ? {
        ...message.entry,
        sourceTabId:sender.tab?.id??null,
        sourceUrl:sender.tab?.url ? new URL(sender.tab.url).origin+new URL(sender.tab.url).pathname:null
      } : {
        timestamp:new Date().toISOString(),version:'3.1.7',sessionId:'listing-queue',level:message.level||'INFO',
        code:String(message.code||'UI_LOG').slice(0,70),data:message.data||{}
      };
      append(entry).then(total=>reply({ok:true,total}),error=>reply({ok:false,error:String(error)}));
      return true;
    }
    if (['MLT_FETCH_EBAY_IMAGE','MLT_FETCH_AMAZON_IMAGE','MLT_FETCH_MERCARI_IMAGE'].includes(message?.type)) {
      if (!sender.tab?.url?.startsWith('https://www.mercari.com/sell')) {reply({ok:false,error:'Only the Mercari sell tab can request gallery transfer.'});return false;}
      getImage(message.url,message.type==='MLT_FETCH_AMAZON_IMAGE'?'amazon':message.type==='MLT_FETCH_MERCARI_IMAGE'?'mercari':'ebay',message.itemId).then(reply,error=>{info('IMAGE_FETCH_FAILED',{error:String(error.message||error)},'WARN').catch(()=>{});reply({ok:false,error:String(error.message||error)});});
      return true;
    }
    return false;
  });
  chrome.tabs.onUpdated.addListener((tabId,change) => {
    if (typeof change.url!=='string' || !change.url.startsWith('https://www.mercari.com/')) return;
    info('MERCARI_NAVIGATED',{path:new URL(change.url).pathname,tabId}).catch(()=>{});
  });
})();
