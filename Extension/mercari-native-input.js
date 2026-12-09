/* v3.1.4: Restricted, short-lived CDP mouse input for Mercari Size & Shipping Payer. */
(() => {
  'use strict';
  const TYPE='MLT_SIZE_NATIVE_CLICK'; // Preserve v3.1.3 message compatibility
  const activeTabs=new Set();
  const isMercariSell=url=>{
    try {const u=new URL(url);return u.protocol==='https:' &&
      u.hostname==='www.mercari.com' && /^\/sell\/?$/.test(u.pathname);}
    catch{return false;}
  };
  async function clickSize(msg,sender) {
    if(!sender?.tab?.id || !isMercariSell(sender.url||''))
      throw new Error('Native Size click requires a Mercari /sell/ content script.');
    const tabId=sender.tab.id;
    const current=await chrome.tabs.get(tabId);
    if(!isMercariSell(current.url||''))throw new Error('Tab URL changed before Size click.');
    const kind=String(msg.kind||'');
    if(!['input','option','shipping-payer','shipping-payer-option'].includes(kind))
      throw new Error('Only verified Mercari Size/Shipping payer controls are allowed.');
    if(kind==='option' && !globalThis.ERFB_NICHE_FIELDS.resolve(msg.label))
      throw new Error('Size label not in verified allowlist.');
    if(kind==='shipping-payer-option' && msg.label!=='Yes (Recommended)')
      throw new Error('Shipping payer option must be exact Yes (Recommended).');
    if(['input','shipping-payer'].includes(kind) && msg.label)
      throw new Error('Unexpected label on dropdown trigger.');
    const x=Number(msg.x),y=Number(msg.y);
    if(!Number.isFinite(x)||!Number.isFinite(y)||x<0||y<0||x>10000||y>10000)
      throw new Error('Invalid browser viewport click coordinates.');
    if(activeTabs.has(tabId))throw new Error('Native Size click already in progress for this tab.');
    activeTabs.add(tabId);
    let attached=false;
    const target={tabId};
    try {
      // This can fail when DevTools/another debugging client is attached.
      await chrome.debugger.attach(target,'1.3');
      attached=true;
      await chrome.debugger.sendCommand(target,'Input.dispatchMouseEvent',
        {type:'mouseMoved',x,y,modifiers:0,pointerType:'mouse'});
      await chrome.debugger.sendCommand(target,'Input.dispatchMouseEvent',
        {type:'mousePressed',x,y,button:'left',buttons:1,clickCount:1,pointerType:'mouse'});
      await chrome.debugger.sendCommand(target,'Input.dispatchMouseEvent',
        {type:'mouseReleased',x,y,button:'left',buttons:0,clickCount:1,pointerType:'mouse'});
      return {ok:true,kind,label:kind==='option'?msg.label:null};
    } finally {
      if(attached) {
        try {await chrome.debugger.detach(target);}catch(_e){}
      }
      activeTabs.delete(tabId);
    }
  }

  // Mirrors the proven Mimic test: keep one debugger attachment alive for
  // native dropdown opening, DOM option click and React verification.
  // This avoids detaching the debugger between opening and selecting Size.
  async function cdpPickExactSize(message,sender) {
    if(!sender?.tab?.id || !isMercariSell(sender.url||''))
      throw new Error('Size CDP pick must originate in Mercari /sell/ content script.');
    const tabId=sender.tab.id;
    const tab=await chrome.tabs.get(tabId);
    if(!isMercariSell(tab.url||''))throw new Error('Tab URL changed during Size CDP pick.');
    const allowed=globalThis.ERFB_NICHE_FIELDS.resolve(message.label);
    if(!allowed || allowed.value!==message.expected || allowed.group!==message.group)
      throw new Error('Size label/value/group not in verified allowlist.');
    if(activeTabs.has(tabId))throw new Error('CDP already active for this Mercari tab.');

    // This function is serialized into the tab by chrome.scripting.executeScript.
    // It captures only DOM state from the exact Size field, no page secrets.
    function inspectSizeDom(scroll) {
      const field=document.querySelector('#sellSizeId input[data-testid="Size"]');
      if(scroll)field?.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});
      const list=document.querySelector('#sellSizeId ul[data-testid="itemSizeId"][role="listbox"]');
      const r=field?.getBoundingClientRect();
      const x=r?r.left+r.width/2:null, y=r?r.top+r.height/2:null;
      const hit=Number.isFinite(x)&&Number.isFinite(y)?document.elementFromPoint(x,y):null;
      return {found:!!field,value:field?.value||'',dropdownOpen:!!list,
        options:list?.querySelectorAll('li[data-testid="Size-option"][role="option"]').length||0,
        visible:!!r&&r.width>0&&r.height>0&&x>=0&&y>=0&&x<innerWidth&&y<innerHeight&&
          !!hit&&(hit===field||field.contains(hit)),x,y};
    }
    function selectSizeOption(label,value,group) {
      const list=document.querySelector('#sellSizeId ul[data-testid="itemSizeId"][role="listbox"]');
      if(!list)return {sent:false,reason:'LISTBOX_MISSING'};
      const rows=[...list.querySelectorAll('li[data-testid="Size-option"][role="option"]')];
      const matches=rows.filter(el=>group==='Shoes'
        ? !el.getAttribute('aria-label')&&el.textContent.trim()===value
        : (el.getAttribute('aria-label')||'').trim()===label&&el.textContent.trim()===value);
      if(matches.length!==1)return {sent:false,reason:'OPTION_NOT_UNIQUE',count:matches.length};
      const id=matches[0].id;
      matches[0].click();
      return {sent:true,id,label};
    }
    async function run(func,args=[]) {
      const result=await chrome.scripting.executeScript({target:{tabId},func,args});
      return result?.[0]?.result;
    }
    const sleep=ms=>new Promise(r=>setTimeout(r,ms));
    const logs=[];
    activeTabs.add(tabId);
    let attached=false;
    try {
      const initial=await run(inspectSizeDom,[true]);
      if(!initial?.found||!initial?.visible)throw new Error('SIZE_INPUT_NOT_VISIBLE_OR_OBSCURED');
      const target={tabId};
      await chrome.debugger.attach(target,'1.3');
      attached=true;
      logs.push({step:'CDP_ATTACHED'});
      if(!initial.dropdownOpen) {
        const x=initial.x,y=initial.y;
        await chrome.debugger.sendCommand(target,'Input.dispatchMouseEvent',
          {type:'mouseMoved',x,y,modifiers:0,pointerType:'mouse'});
        await chrome.debugger.sendCommand(target,'Input.dispatchMouseEvent',
          {type:'mousePressed',x,y,button:'left',buttons:1,clickCount:1,pointerType:'mouse'});
        await chrome.debugger.sendCommand(target,'Input.dispatchMouseEvent',
          {type:'mouseReleased',x,y,button:'left',buttons:0,clickCount:1,pointerType:'mouse'});
        logs.push({step:'CDP_INPUT_CLICK_SENT'});
      }
      let opened=false;
      for(let i=0;i<25;i++) {
        const state=await run(inspectSizeDom,[false]);
        if(state?.dropdownOpen&&state.options>0){opened=true;logs.push({step:'OPEN_PASS',count:state.options});break;}
        await sleep(100);
      }
      if(!opened)return {ok:false,reason:'SIZE_CDP_OPEN_FAILED',logs};
      await sleep(140);
      const selected=await run(selectSizeOption,[message.label,message.expected,message.group]);
      logs.push({step:'OPTION_DOM_CLICK',...selected});
      if(!selected?.sent)return {ok:false,reason:selected?.reason||'SIZE_OPTION_CLICK_FAILED',logs};
      for(let i=0;i<26;i++){
        const state=await run(inspectSizeDom,[false]);
        if(state?.value===message.expected&&!state.dropdownOpen) {
          logs.push({step:'CDP_DOM_PICK_PASS',value:state.value});
          return {ok:true,reason:'CDP_DOM_PICK_PASS',value:state.value,logs};
        }
        await sleep(100);
      }
      return {ok:false,reason:'SIZE_REACT_VERIFY_FAILED',logs};
    } finally {
      if(attached) {
        try{await chrome.debugger.detach({tabId});}catch(_e){}
      }
      activeTabs.delete(tabId);
    }
  }

  chrome.runtime.onMessage.addListener((message,sender,respond)=>{
    if(message?.type==='MLT_SIZE_CDP_PICK'){
      cdpPickExactSize(message,sender)
        .then(result=>respond(result))
        .catch(error=>respond({ok:false,reason:'SIZE_CDP_ERROR',error:String(error?.message||error).slice(0,280)}));
      return true;
    }
    if(message?.type!==TYPE)return false;
    clickSize(message,sender)
      .then(result=>respond(result))
      .catch(error=>respond({ok:false,error:String(error?.message||error).slice(0,280)}));
    return true;
  });
})();
