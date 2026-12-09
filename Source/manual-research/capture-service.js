/* One writer for the internal JSON collection. Only the extension popup may initiate capture.
 * The service worker completes persistence even if the popup closes after the click. */
(() => {
  'use strict';
  const repo=globalThis.ERFB_MANUAL_REPOSITORY;
  function supported(raw){
    try{const u=new URL(raw);return u.protocol==='https:'&&!u.port&&(['www.amazon.com','amazon.com'].includes(u.hostname)?/\/(?:dp|gp\/product|gp\/aw\/d)\/[A-Z0-9]{10}(?:\/|$)/i.test(u.pathname):['www.ebay.com','ebay.com'].includes(u.hostname)&&/^\/itm\/(?:[^/]+\/)?\d{9,15}\/?$/.test(u.pathname));}catch{return false;}
  }
  async function capture(message){
    if(!Number.isInteger(message.tabId)||message.tabId<0)throw new Error('Không tìm thấy tab đang mở.');
    const tab=await chrome.tabs.get(message.tabId);
    if(!tab.active||!supported(tab.url)||tab.url!==message.url)throw new Error('Hãy mở đúng trang chi tiết sản phẩm Amazon US hoặc eBay US.');
    const files=['ebay.com','www.ebay.com'].includes(new URL(tab.url).hostname)?['inert-html.js','gallery.js','manual-research/product-reader.js']:['manual-research/product-reader.js'];
    await chrome.scripting.executeScript({target:{tabId:tab.id,frameIds:[0]},files});
    const [response]=await chrome.scripting.executeScript({target:{tabId:tab.id,frameIds:[0]},func:async expected=>{
      if(location.href!==expected)return {error:'Trang sản phẩm đã thay đổi, hãy thử lại.'};
      try{return {data:await globalThis.ERFB_MANUAL_READER.captureForPopup(),readerVersion:globalThis.ERFB_MANUAL_READER.version};}catch(e){return {error:String(e?.message||e)};}
    },args:[tab.url]});
    if(!response?.result?.data)throw new Error(response?.result?.error||'Không đọc được dữ liệu trang sản phẩm.');
    const raw=response.result.data;
    const product=repo.normalized(raw);
    if(product.source==='amazon'&&response.result.readerVersion!==chrome.runtime.getManifest().version)throw new Error('Phiên bản bộ đọc ảnh không khớp extension. Hãy chép đè đầy đủ mã nguồn, Reload và thử lại.');
    const current=await chrome.tabs.get(tab.id);
    if(current.url!==tab.url||!current.active)throw new Error('Tab sản phẩm đã thay đổi; không lưu dữ liệu chưa xác nhận.');
    const expectedHost=new URL(tab.url).hostname;
    if((product.source==='amazon')!==expectedHost.endsWith('amazon.com'))throw new Error('Nguồn dữ liệu không khớp tab.');
    // Only accept the same ID as the clicked URL, not just a valid ID from another product.
    const clickedPath=new URL(tab.url).pathname;
    if(!clickedPath.split('/').includes(product.id)&&!clickedPath.split('/').includes(product.id.toLowerCase()))throw new Error('ID dữ liệu không khớp tab.');
    return repo.upsert(product,raw.warning);
  }
  chrome.runtime.onMessage.addListener((message,sender,reply)=>{
    if(!['ERFB_MANUAL_CAPTURE','ERFB_MANUAL_STATS','ERFB_MANUAL_EXPORT','ERFB_MANUAL_DELETE'].includes(message?.type))return false;
    const origin=message.type==='ERFB_MANUAL_DELETE'?'dashboard.html':'popup.html';
    if(sender.id!==chrome.runtime.id||sender.url!==chrome.runtime.getURL(origin)){reply({ok:false,error:'Yêu cầu không đến từ giao diện extension hợp lệ.'});return false;}
    const task=message.type==='ERFB_MANUAL_CAPTURE'?capture(message):message.type==='ERFB_MANUAL_DELETE'?repo.remove(message):repo.statsOrExport(message.type==='ERFB_MANUAL_EXPORT');
    task.then(result=>reply({ok:true,...result}),error=>reply({ok:false,error:String(error?.message||error)}));
    return true;
  });
})();
