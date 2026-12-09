(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const get=$('getProduct'),download=$('downloadJson');
  let tab=null,busy=false,total=0;
  const status=(text,state='')=>{$('captureStatus').textContent=text;$('captureStatus').dataset.state=state;};
  function renderCounts(c){if(!c)return;total=c.total;for(const [id,key] of [['countAmazon','amazon'],['countEbay','ebay'],['countTotal','total']])$(id).textContent=String(c[key]);download.disabled=busy||!total;}
  const supported=raw=>{try{const u=new URL(raw);if(u.protocol!=='https:')return false;return ['amazon.com','www.amazon.com'].includes(u.hostname)?/\/(?:dp|gp\/product|gp\/aw\/d)\/[A-Z0-9]{10}(?:\/|$)/i.test(u.pathname):['ebay.com','www.ebay.com'].includes(u.hostname)&&/^\/itm\/(?:[^/]+\/)?\d{9,15}\/?$/.test(u.pathname);}catch{return false;}};
  const send=async msg=>{const r=await chrome.runtime.sendMessage(msg);if(!r?.ok)throw new Error(r?.error||'Không nhận được phản hồi từ extension.');return r;};
  async function init(){
    try{[tab]=await chrome.tabs.query({active:true,currentWindow:true});get.disabled=!supported(tab?.url);status(get.disabled?'Mở trang chi tiết Amazon US hoặc eBay US để thu thập.':`Sẵn sàng lấy sản phẩm ${new URL(tab.url).hostname.includes('amazon')?'Amazon':'eBay'}.`);const result=await send({type:'ERFB_MANUAL_STATS'});renderCounts(result.counts);}catch(e){status(String(e.message||e),'error');}
  }
  function setBusy(v){busy=v;get.disabled=v||!supported(tab?.url);download.disabled=v||!total;}
  get.addEventListener('click',async()=>{
    if(busy)return;setBusy(true);$('capturePreview').hidden=true;status('Đang đọc Title, Price và Gallery (có thể cần tải thêm ảnh)…');
    try{const result=await send({type:'ERFB_MANUAL_CAPTURE',tabId:tab.id,url:tab.url});renderCounts(result.counts);const p=result.product;$('capturedTitle').textContent=p.title;$('capturedDetails').textContent=`${p.source==='amazon'?'Amazon':'eBay'} · ${p.id} · $${p.price.toFixed(2)} · ${p.images.length} ảnh`;$('capturePreview').hidden=false;status(`${result.updated?'Đã cập nhật':'Đã lưu'} sản phẩm.${result.warning?' '+result.warning:''}`,'success');}
    catch(e){status(String(e.message||e),'error');}finally{setBusy(false);}
  });
  download.addEventListener('click',async()=>{
    if(busy)return;setBusy(true);
    let url;
    try{const result=await send({type:'ERFB_MANUAL_EXPORT'});renderCounts(result.counts);if(!result.counts.total)throw new Error('Chưa có sản phẩm để xuất.');
      // Browser-managed download of the same internal dataset; no external service.
      const blob=new Blob([JSON.stringify(result.db,null,2)+'\n'],{type:'application/json;charset=utf-8'});url=URL.createObjectURL(blob);
      const stamp=new Date().toISOString().replace(/[:.]/g,'-');
      const filename=`manual-research-products-${stamp}.json`;
      const downloadId=await chrome.downloads.download({url,filename,saveAs:false,conflictAction:'uniquify'});
      status(`Đã bắt đầu tải JSON (${result.counts.total} sản phẩm). Mã tải: ${downloadId}.`,'success');
    }catch(e){status(String(e.message||e),'error');}finally{if(url)setTimeout(()=>URL.revokeObjectURL(url),60000);setBusy(false);}
  });
  chrome.storage.onChanged.addListener((changes,area)=>{if(area==='local'&&changes.manual_research_products){const p=changes.manual_research_products.newValue?.products;if(Array.isArray(p))renderCounts({total:p.length,amazon:p.filter(x=>x.source==='amazon').length,ebay:p.filter(x=>x.source==='ebay').length});}});
  init();
})();
