/* Browser adapter: only explicit user-initiated reads; no private APIs, no bypass. */
(() => {
  'use strict';
  const R=globalThis.MRL_SHOP_READER;
  const sleep=ms=>new Promise(r=>setTimeout(r,ms));
  async function tabs(){return (await chrome.tabs.query({url:'https://www.mercari.com/*'})).filter(t=>R.shopKey(t.url)).map(t=>({id:t.id,windowId:t.windowId,url:t.url,key:R.shopKey(t.url),title:t.title||R.shopKey(t.url)}));}
  async function execute(tabId,func,args=[]){const result=await chrome.scripting.executeScript({target:{tabId},func,args});if(!result?.length)throw Error('Không đọc được tab Mercari.');return result[0].result;}
  async function install(tabId){await chrome.scripting.executeScript({target:{tabId},files:['shop-research/readers/dom-reader.js']});}
  async function shopRead(tabId,key){const tab=await chrome.tabs.get(tabId);if(R.shopKey(tab.url)!==key)throw Error('Tab shop đã chuyển trang.');await install(tabId);return execute(tabId,(key)=>{const R=globalThis.MRL_SHOP_READER;if(R.shopKey(location.href)!==key)throw Error('Shop đã thay đổi.');const error=document.querySelector('h1');if(/captcha|access denied|verify you are human|page not found|^404$/i.test((document.title||'')+' '+(error?.textContent||'')))throw Error('Trang lỗi hoặc cần xác minh; dừng để kiểm tra.');const data=R.readShop(document,location.href);const sc=document.scrollingElement;return {...data,scroll:{top:sc.scrollTop,height:sc.scrollHeight,viewport:innerHeight}};},[key]);}
  async function scroll(tabId,key,viewKey,mode,top=0){return execute(tabId,(key,viewKey,mode,top)=>{const R=globalThis.MRL_SHOP_READER;if(!R||R.shopKey(location.href)!==key||R.viewKey(document,location.href)!==viewKey)throw Error('Shop hoặc bộ lọc đã thay đổi.');const sc=document.scrollingElement;const y=mode==='next'?sc.scrollTop+Math.max(100,Math.floor(innerHeight*.65)):top;window.scrollTo({top:y,behavior:'instant'});return true;},[key,viewKey,mode,top]);}
  globalThis.MRL_SHOP_TABS=Object.freeze({tabs,shopRead,scroll,sleep});
})();
