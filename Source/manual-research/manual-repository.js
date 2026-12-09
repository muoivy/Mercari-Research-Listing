/* Manual JSON repository: sole writer, schemaVersion 1, serialized mutations. */
(() => {
  'use strict';
  const KEY='manual_research_products';
  const DIAG_KEY='manual_research_last_diagnostic';
  async function clearLegacyDiagnostic(){await chrome.storage.local.remove(DIAG_KEY);}
  const ID={amazon:/^[A-Z0-9]{10}$/,ebay:/^\d{9,15}$/};
  const PS=globalThis.ERFB_PRODUCT_SOURCE;
  let queue=Promise.resolve();
  function serialized(fn){const task=queue.then(fn);queue=task.catch(()=>{});return task;}
  function normalized(raw){
    if(!raw||!Object.hasOwn(ID,raw.source)||!ID[raw.source].test(String(raw.id||'')))throw new Error('Nguồn hoặc ID sản phẩm không hợp lệ.');
    const source=raw.source,id=String(raw.id);
    const title=String(raw.title||'').trim();
    if(!title||title.length>2000||typeof raw.price!=='number'||!Number.isFinite(raw.price)||raw.price<=0||raw.price>1000000||raw.currency!=='USD')throw new Error('Title/Price không hợp lệ.');
    const images=Array.isArray(raw.images)?[...new Set(raw.images)]:[];
    if(!images.length||images.length>40||!images.every(u=>typeof u==='string'&&u.length<=4096&&PS.imageURL(u,source)))throw new Error('Gallery URL không hợp lệ.');
    const u=new URL(raw.url);
    const expected=source==='amazon'?`https://www.amazon.com/dp/${id}`:`https://www.ebay.com/itm/${id}`;
    if(u.origin+u.pathname!==expected||u.username||u.password)throw new Error('URL không khớp ID.');
    // Store only the requested product data plus minimal identity/provenance metadata.
    const variant=source==='ebay'?u.searchParams.get('var'):null;
    return {source,id,url:expected+(/^\d{9,15}$/.test(variant||'')?'?var='+variant:''),title,price:Math.round(raw.price*100)/100,currency:'USD',images,capturedAt:new Date().toISOString()};
  }
  async function read(){
    const obj=(await chrome.storage.local.get(KEY))[KEY];
    if(obj===undefined)return {schemaVersion:1,products:[]};
    if(obj?.schemaVersion!==1||!Array.isArray(obj.products))throw new Error('JSON nội bộ không đúng định dạng; dữ liệu cũ được giữ nguyên.');
    return obj;
  }
  const count=products=>({total:products.length,amazon:products.filter(p=>p.source==='amazon').length,ebay:products.filter(p=>p.source==='ebay').length});
  function upsert(product,warning){
    return serialized(async()=>{
      const db=await read();const products=db.products.slice();
      const index=products.findIndex(p=>p.source===product.source&&p.id===product.id);
      const updated=index>=0;
      // Protect previously saved galleries against lazy or incomplete recaptures.
      // Amazon refuses any smaller gallery (even if the reader could not detect
      // incompleteness). eBay retains its original partial-warning rule.
      if(updated&&(warning||product.source==='amazon')&&products[index].images?.length>product.images.length)throw new Error('Gallery mới ít ảnh hơn bản đã lưu; giữ nguyên dữ liệu cũ. Hãy tải đầy đủ gallery rồi thử lại.');
      if(updated)products[index]=product;else products.push(product);
      const next={schemaVersion:1,products};
      await chrome.storage.local.set({[KEY]:next});
      await clearLegacyDiagnostic();
      const persisted=(await chrome.storage.local.get(KEY))[KEY];
      const saved=persisted?.products?.find(p=>p.source===product.source&&p.id===product.id);
      if(!saved||JSON.stringify(saved.images)!==JSON.stringify(product.images))throw new Error('Gallery lưu trong JSON không khớp kết quả đọc.');
      return {product,updated,warning:warning||null,counts:count(products)};
    });
  }
  async function deleteSelected(message){
    if(!Array.isArray(message.keys)||!message.keys.length||!message.keys.every(k=>typeof k==='string'&&/^(?:amazon:[A-Z0-9]{10}|ebay:\d{9,15})$/.test(k)))throw new Error('ID cần xóa không hợp lệ.');
    const keys=new Set(message.keys),db=await read();
    const products=db.products.filter(p=>!keys.has(`${p?.source}:${p?.id}`));
    const removed=db.products.length-products.length;
    if(removed)await chrome.storage.local.set({[KEY]:{...db,products}});
    return {removed,counts:count(products)};
  }
  async function statsOrExport(exportAll){
    return serialized(async()=>{await clearLegacyDiagnostic();const db=await read();return exportAll?{db,counts:count(db.products)}:{counts:count(db.products)};});
  }
  globalThis.ERFB_MANUAL_REPOSITORY=Object.freeze({KEY,normalized,upsert,remove:message=>serialized(()=>deleteSelected(message)),statsOrExport});
})();
