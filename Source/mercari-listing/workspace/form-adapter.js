  const runtimeVersion='@MRL_VERSION@';
  async function getTab(forDraft=false,{fresh=false}={}) {
    const owner=(await chrome.storage.local.get(ENGINE_KEY))[ENGINE_KEY];
    const owned=owner?.tabId;
    const tabs=await chrome.tabs.query({});
    const matches=tabs.filter(t=>Number.isInteger(t.id)&&t.id!==owned&& /^https:\/\/www\.mercari\.com\/sell(?:\/|$)/.test(t.url||''));
    if(forDraft){const found=matches.find(t=>/^https:\/\/www\.mercari\.com\/sell\/draft\//.test(t.url||''));
      if(!found)throw new Error('Chưa mở trang /sell/draft/... của bản nháp.');return found;}
    // Prepare always opens a fresh, independent form. The manual navigation
    // button can still focus a non-engine-owned /sell/ tab.
    const existing=!fresh&&matches.find(t=>globalThis.ERFB_CREATE_PAGE.isSell(t.url)&&(!t.pendingUrl||globalThis.ERFB_CREATE_PAGE.isSell(t.pendingUrl)));
    if(existing)return existing;
    const newTab=await globalThis.ERFB_MERCARI_TABS.open({create:params=>chrome.tabs.create(params)});
    await log('MERCARI_TAB_OPENED',{tabId:newTab.id});
    return newTab;
  }
  async function send(tab,message) {
    try {return await chrome.tabs.sendMessage(tab.id,message);} catch(error) {
      if(message.type==='MLT_ACTION'&&message.action==='saveDraft')throw error;
      const current=await chrome.tabs.get(tab.id);
      if(!/^https:\/\/www\.mercari\.com\/sell(?:\/|$)/.test(current.url||'')||current.pendingUrl) throw error;
      await chrome.scripting.executeScript({target:{tabId:tab.id},files:['product-source.js','niche-fields.js','mercari-listing/strategies/direct-contract.js','mercari-content.js']});
      await sleep(550);
      return chrome.tabs.sendMessage(tab.id,message);
    }
  }
  async function ensurePreflight(tab,expected,{allowFilled=false}={}) {
    const state=await globalThis.ERFB_MERCARI_TABS.ready({tabId:tab.id,getTab:id=>chrome.tabs.get(id),
      send:(id,message)=>send({id},message),reload:id=>chrome.tabs.reload(id),zip:expected,version:runtimeVersion,
      allowFilled,allowReload:!allowFilled,sleep,
      report:async(code,data,level)=>{
        await log(code,{tabId:tab.id,...data,source:'manual-prepare'},level);
        if(code==='ENGINE_CREATE_PAGE_RELOAD')status('Mercari chưa sẵn sàng. Reload '+data.attempt+'/'+data.maxReloads+'...', 'warn');
      }
    });
    await log('SHIPS_FROM_PREFLIGHT_PASS',{zip:state.zip,tabId:tab.id},'SUCCESS');
    return state;
  }
