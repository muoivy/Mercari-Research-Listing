  function safeEbayTab(url){try{const u=new URL(url);return u.origin==='https://www.ebay.com'&&u.pathname.startsWith('/sch/');}catch(_){return false;}}
  async function pingTab(id){
    try{const r=await chrome.tabs.sendMessage(id,{type:'ERFB_PING'});return !!r?.ok&&r.locationPolicyVersion===LOCATION.VERSION;}
    catch(_){return false;}
  }
  async function connect(createIfMissing=true){
    let tab=null;
    if(bridgeTabId){try{const t=await chrome.tabs.get(bridgeTabId);if(safeEbayTab(t.url)&&await pingTab(t.id))tab=t;}catch(_){} }
    if(!tab){
      const tabs=(await chrome.tabs.query({})).filter(x=>x.id&&safeEbayTab(x.url));
      for(const t of tabs){if(await pingTab(t.id)){tab=t;break;}}
      if(!tab&&tabs.length){
        // Existing eBay tab predates extension installation: inject our own files only on this permitted host.
        for(const t of tabs){
          try{
            await chrome.scripting.executeScript({target:{tabId:t.id},files:['inert-html.js','bulk-research/location-policy.js','parser.js','gallery.js','bridge.js']});
            if(await pingTab(t.id)){tab=t;break;}
          }catch(_){/* Can be restricted or transient during tab navigation. */}
        }
      }
    }
    if(!tab&&createIfMissing){
      const word=escapeText(by('keyword').value)||'t shirt';
      const u=new URL('https://www.ebay.com/sch/i.html');u.searchParams.set('_nkw',word);u.searchParams.set('_sop',by('search-mode').value==='best'?'12':'10');LOCATION.applySearch(u);
      tab=await chrome.tabs.create({url:u.href,active:false});
      // Wait for content script or an access-denied page; never send automatic search here.
      for(let k=0;k<35;k++){
        if(await pingTab(tab.id))break;
        await sleep(350);
      }
      if(!await pingTab(tab.id)){
        bridgeTabId=null;by('connection').className='pill bad';by('connection').textContent='eBay chưa sẵn sàng';
        throw new Error('Tab eBay chưa có bridge. Mở tab eBay, chờ tải xong hoặc Reload rồi bấm Kết nối.');
      }
    }
    if(!tab){bridgeTabId=null;by('connection').className='pill bad';by('connection').textContent='Chưa có tab eBay';throw new Error('Mở một trang Search eBay rồi kết nối.');}
    bridgeTabId=tab.id;
    await DB.writeMeta('lastBridgeTab',bridgeTabId);
    by('connection').className='pill ok';by('connection').textContent=`eBay đã kết nối · tab ${bridgeTabId}`;
    log('INFO','BRIDGE_CONNECTED',{tabId:bridgeTabId});
    return tab.id;
  }
  async function bridge(messagePayload){
    if(!bridgeTabId)await connect();
    try{return await chrome.tabs.sendMessage(bridgeTabId,messagePayload);}
    catch(e){
      bridgeTabId=null;
      by('connection').className='pill bad';by('connection').textContent='Mất kết nối eBay';
      return {ok:false,error:'Bridge disconnected: '+String(e.message||e),errorType:'BRIDGE_DISCONNECTED',status:null};
    }
  }
