/* Dashboard reads the same JSON captured by the Popup; deletes via its writer and adds through the existing Listing Queue API. */
(() => {
  'use strict';
  const L=globalThis.ERFB_MANUAL_LIBRARY;
  let working=false,queueIds=new Set(),registry={},queueRevision=0,registryRevision=0,queueStateReady=false,actionNotice='',actionTone='info',noticeScope='';
  const QUEUE='erfb_mercari_queue_v1',REGISTRY='erfb_mercari_publish_registry_v1',ENGINE='erfb_mercari_engine_v300';
  let engineStatus='idle';
  const $=id=>document.getElementById(id);
  const body=$('manual-body');
  let products=[],invalid=0,ready=false,page=0,generation=0,selected=new Set(),shown=[],error=null;
  const usd=new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'});
  const num=new Intl.NumberFormat('en-US');
  const time=new Intl.DateTimeFormat('vi-VN',{dateStyle:'short',timeStyle:'short'});
  const sourceName=p=>p.source==='amazon'?'Amazon':'eBay';
  const text=(tag,value,cls)=>{const el=document.createElement(tag);if(cls)el.className=cls;el.textContent=value;return el;};
  function link(url,label,cls){const a=text('a',label,cls);a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a;}
  function image(url,label){const img=document.createElement('img');img.alt=label;img.loading='lazy';img.decoding='async';img.referrerPolicy='no-referrer';img.src=url;return img;}
  function thumbnail(p){
    const fallback=()=>{const el=text('span','Không có ảnh','thumb manual-thumb-placeholder');el.setAttribute('aria-label','Không tải được ảnh đại diện');return el;};
    if(!p.images[0])return fallback();
    const img=image(p.images[0],p.title);img.className='thumb';img.addEventListener('error',()=>{if(img.isConnected)img.replaceWith(fallback());},{once:true});return img;
  }
  // Transient UI feedback is separate from persisted product/Queue state.
  function syncFeedback(){ $('manual-feedback').hidden=$('manual-message-row').hidden&&$('manual-queue-info').hidden; }
  function message(value,tone='info',dismissible=false){
    const el=$('manual-message'),row=$('manual-message-row');
    el.hidden=row.hidden=!value;el.textContent=value||'';row.dataset.tone=tone;
    $('manual-dismiss-message').hidden=!dismissible;
    syncFeedback();
  }
  function clearActionNotice(){actionNotice='';actionTone='info';noticeScope='';}
  function setActionNotice(value,tone='info',scope=''){actionNotice=value;actionTone=tone;noticeScope=scope;}
  $('manual-dismiss-message').addEventListener('click',()=>{clearActionNotice();render();});
  function filters(){return {query:$('manual-query').value,source:$('manual-source').value,min:$('manual-min').value,max:$('manual-max').value,sort:$('manual-sort').value,status:$('manual-status-filter').value};}
  const statusNames={new:'Chưa Queue',queued:'Trong Queue',published:'Đã đăng',pending:'Chờ xác minh',invalid:'Thiếu ảnh'};
  const productStatus=p=>L.status(p,queueIds,registry);
  const filteredProducts=(f=filters())=>L.filter(products,f).filter(p=>f.status==='all'||productStatus(p)===f.status);
  const eligibleKeys=keys=>{const wanted=new Set(keys);return products.filter(p=>wanted.has(L.key(p))&&L.eligible(p,queueIds,registry)).map(L.key);};
  function syncMapping(){
    const api=globalThis.ERFB_LISTING_QUEUE,picker=$('manual-mapping'),old=picker.value;
    const options=api?.mappingOptions?.()||[];
    const current=api?.currentMapping?.();
    picker.replaceChildren(...options.map(m=>new Option(m.name+' · '+m.id,m.id)));
    if(!options.length)picker.add(new Option('Chưa có Mapping',''));
    picker.value=options.some(m=>m.id===old)?old:options.some(m=>m.id===current)?current:options[0]?.id||'';
    picker.disabled=!options.length||working;
  }
  function queueBlockReason(){
    if(error)return 'Không thể đọc JSON sản phẩm. Kiểm tra thông báo lỗi.';
    if(!ready)return 'Đang đọc dữ liệu sản phẩm…';
    if(!queueStateReady)return 'Chưa đồng bộ Queue và lịch sử đăng. Bấm Làm mới.';
    if(working)return 'Đang xử lý thao tác Manual Research…';
    if(['running','stopping'].includes(engineStatus))return 'Engine đang '+(engineStatus==='stopping'?'dừng tại checkpoint':'chạy listing')+'. Hãy đợi dừng an toàn hoặc hoàn tất.';
    const api=globalThis.ERFB_LISTING_QUEUE;
    if(!api)return 'Listing Queue chưa được khởi tạo. Reload Dashboard.';
    const reason=api.blockReason?.();if(reason)return reason;
    if(!api.ready())return 'Listing Queue chưa sẵn sàng. Kiểm tra tab Mercari Listing.';
    const mappingId=$('manual-mapping').value;
    if(!mappingId||!api.mappingOptions?.().some(m=>m.id===mappingId))return 'Chọn Mapping hợp lệ trước khi thêm Queue.';
    return '';
  }
  const canQueue=()=>!queueBlockReason();
  function renderQueueAvailability(eligible){
    const reason=queueBlockReason(),button=$('manual-queue-selected'),note=$('manual-queue-info');
    button.disabled=!!reason||!eligible;
    button.title=reason||(!eligible?'Chọn ít nhất một sản phẩm chưa có trong Queue hoặc lịch sử đăng.':'Thêm sản phẩm đã chọn vào Queue');
    const paused=['paused','paused-attention'].includes(engineStatus);
    note.textContent=reason?'Queue: '+reason:paused?'Batch cũ đang tạm dừng · Có thể thêm Queue, không tự chạy lại batch.':'';
    note.hidden=!note.textContent;
    note.dataset.state=working?'busy':reason?'blocked':'info';
    syncFeedback();
  }
  function size(){return Number($('manual-page-size').value)||50;}
  function showGallery(p){
    $('manual-gallery-title').textContent=p.title;
    $('manual-gallery-meta').textContent=`${sourceName(p)} · ${p.id} · ${p.images.length} ảnh`;
    const grid=$('manual-gallery-grid');grid.replaceChildren();
    for(const [i,url] of p.images.entries()){
      const a=link(url,'','manual-gallery-item');a.append(image(url,`Ảnh ${i+1}`),text('span',i===0?'01 · Cover':String(i+1).padStart(2,'0')));grid.append(a);
    }
    if(!p.images.length)grid.append(text('p','Chưa có URL ảnh hợp lệ.'));
    const dialog=$('manual-gallery');if(!dialog.open)dialog.showModal();
  }
  $('manual-gallery-close').addEventListener('click',()=>$('manual-gallery').close());
  $('manual-gallery').addEventListener('close',()=>$('manual-gallery-grid').replaceChildren());
  function updateSelection(){
    const keys=shown.map(L.key),visible=keys.filter(k=>selected.has(k)).length;
    const cb=$('manual-select-page');cb.disabled=!keys.length;cb.checked=!!keys.length&&visible===keys.length;cb.indeterminate=visible>0&&visible<keys.length;
    for(const row of body.querySelectorAll('tr[data-manual-key]'))row.dataset.selected=String(selected.has(row.dataset.manualKey));
    $('manual-selected').textContent=`${num.format(selected.size)} đã chọn`;
    $('manual-deselect').disabled=!selected.size;
    $('manual-export-selected').disabled=!selected.size||!ready||!!error;
    const eligible=eligibleKeys(selected);$('manual-eligible').textContent=`${num.format(eligible.length)} ${canQueue()?'có thể thêm':'đủ điều kiện'}`;
    renderQueueAvailability(eligible.length);
    $('manual-mapping').disabled=working||!globalThis.ERFB_LISTING_QUEUE?.mappingOptions?.().length;
    $('manual-delete-selected').disabled=working||!selected.size||!ready||!!error;
    $('manual-export-all').disabled=!products.length||!ready||!!error;
  }
  function render(){
    const f=filters(),filtered=error?[]:filteredProducts(f),pages=Math.max(1,Math.ceil(filtered.length/size()));
    page=Math.min(Math.max(page,0),pages-1);shown=filtered.slice(page*size(),(page+1)*size());
    const st=L.stats(products);
    for(const k of ['total','amazon','ebay','images'])$('manual-'+k).textContent=ready&&!error?num.format(st[k]):'—';
    const statusCounts={new:0,queued:0,published:0,pending:0,invalid:0};
    for(const p of products)statusCounts[productStatus(p)]++;
    for(const k of ['new','queued','published'])$('manual-'+k).textContent=ready&&!error&&queueStateReady?num.format(statusCounts[k]):'—';
    $('manual-match').textContent=`${num.format(filtered.length)} / ${num.format(products.length)} sản phẩm`;
    $('manual-page').textContent=`Trang ${page+1}/${pages}`;
    $('manual-prev').disabled=page===0;$('manual-next').disabled=page+1>=pages;
    $('manual-select-filtered').disabled=!filtered.length;
    const fragment=document.createDocumentFragment();
    if(!shown.length){const tr=document.createElement('tr'),td=text('td',error?'Không thể đọc dữ liệu.':!ready?'Đang đọc dữ liệu…':products.length?'Không có sản phẩm khớp bộ lọc.':'Chưa có sản phẩm. Mở Amazon/eBay và bấm GET PRODUCT trên Popup.','empty');td.colSpan=8;tr.append(td);fragment.append(tr);}
    for(const p of shown){
      const tr=document.createElement('tr'),k=L.key(p);tr.dataset.manualKey=k;
      const check=document.createElement('input');check.type='checkbox';check.checked=selected.has(k);check.setAttribute('aria-label','Chọn '+p.id);check.addEventListener('change',()=>{if(check.checked)selected.add(k);else selected.delete(k);updateSelection();});
      const checkCell=document.createElement('td');checkCell.append(check);tr.append(checkCell);
      const productCell=document.createElement('td'),product=text('div','','product'),copy=text('div','','manual-product-copy');
      product.append(thumbnail(p));
      const titleLink=link(p.url,p.title);titleLink.title=p.title;
      copy.append(titleLink,text('small',p.id));product.append(copy);productCell.append(product);tr.append(productCell);
      const s=document.createElement('td'),sourceLink=link(p.url,sourceName(p)+' ↗','manual-source manual-open '+p.source);sourceLink.title='Mở '+sourceName(p);sourceLink.setAttribute('aria-label','Mở '+sourceName(p)+' · '+p.id);s.append(sourceLink);tr.append(s,text('td',usd.format(p.price),'manual-price'));
      const photos=document.createElement('td'),gallery=text('button',`${p.images.length} ảnh`,'light manual-photo-button');gallery.type='button';gallery.disabled=!p.images.length;gallery.addEventListener('click',()=>showGallery(p));photos.append(gallery);tr.append(photos,text('td',p.capturedAt?time.format(new Date(p.capturedAt)):'—','manual-date'));
      const state=productStatus(p),stateCell=document.createElement('td');stateCell.append(text('span',queueStateReady?statusNames[state]:'Đang tải…','manual-state '+state));tr.append(stateCell);
      const actions=document.createElement('td'),actionButtons=text('div','','manual-row-buttons');actions.className='manual-row-actions';
      const add=text('button',state==='published'?'Đã đăng':state==='pending'?'Chờ xác minh':state==='queued'?'✓ Queue':'+ Queue','light manual-add');add.type='button';add.disabled=!canQueue()||state!=='new';add.title=state==='new'?(queueBlockReason()||'Thêm vào Mercari Listing'):statusNames[state];add.addEventListener('click',()=>mutate('queue',[k]));
      const del=text('button','Xóa','light manual-delete');del.type='button';del.disabled=working;del.addEventListener('click',()=>mutate('delete',[k]));actionButtons.append(add,del);actions.append(actionButtons);tr.append(actions);fragment.append(tr);
    }
    body.replaceChildren(fragment);updateSelection();
    const invalidRange=f.min!==''&&f.max!==''&&Number(f.min)>Number(f.max);
    if(error)message(error,'error');
    else if(invalidRange)message('Giá từ không được lớn hơn giá đến.','warning');
    else if(invalid)message(`${invalid} bản ghi trùng hoặc không hợp lệ không hiển thị. Dữ liệu gốc vẫn giữ nguyên.`,'warning');
    else message(actionNotice,actionTone,!!actionNotice);
  }
  function receive(value){
    try{const result=L.parse(value);products=result.products;invalid=result.invalid;error=null;ready=true;const keys=new Set(products.map(L.key));selected=new Set([...selected].filter(k=>keys.has(k)));$('manual-sync').textContent='Đã đồng bộ · '+time.format(new Date());$('manual-sync').dataset.state='ok';}
    catch(e){error=String(e.message||e);ready=true;products=[];selected.clear();$('manual-sync').textContent='Lỗi đọc JSON';$('manual-sync').dataset.state='error';}
    render();
  }
  async function refresh(){
    const id=++generation;
    try{const result=await chrome.storage.local.get(L.KEY);if(id===generation)receive(result[L.KEY]);}
    catch(e){if(id===generation){error='Không thể đọc JSON: '+String(e.message||e);products=[];selected.clear();ready=true;$('manual-sync').textContent='Lỗi đọc JSON';$('manual-sync').dataset.state='error';render();}}
  }
  // The event payload is the authoritative new snapshot. Ignore stale pending reads.
  chrome.storage.onChanged.addListener((changes,area)=>{if(area==='local'&&Object.hasOwn(changes,L.KEY)){generation++;receive(changes[L.KEY].newValue);}});
  $('manual-refresh').addEventListener('click',()=>{clearActionNotice();refresh();refreshQueueSafely();});
  for(const id of ['manual-query','manual-source','manual-min','manual-max','manual-sort','manual-page-size','manual-status-filter'])$(id).addEventListener(['manual-query','manual-min','manual-max'].includes(id)?'input':'change',()=>{page=0;render();});
  $('manual-reset').addEventListener('click',()=>{for(const id of ['manual-query','manual-min','manual-max'])$(id).value='';$('manual-source').value='all';$('manual-sort').value='newest';$('manual-status-filter').value='all';page=0;render();});
  $('manual-prev').addEventListener('click',()=>{page--;render();});$('manual-next').addEventListener('click',()=>{page++;render();});
  $('manual-select-page').addEventListener('change',e=>{for(const p of shown)if(e.target.checked)selected.add(L.key(p));else selected.delete(L.key(p));render();});
  $('manual-select-filtered').addEventListener('click',()=>{for(const p of filteredProducts())selected.add(L.key(p));render();});
  $('manual-deselect').addEventListener('click',()=>{selected.clear();render();});
  async function download(onlySelected){
    let url;const selection=new Set(selected);
    try{
      // Export exact records from the latest persisted JSON, not the display model.
      const db=(await chrome.storage.local.get(L.KEY))[L.KEY];
      L.parse(db);const rows=(db?.products||[]).filter(p=>!onlySelected||selection.has(L.key(p||{})));
      if(!rows.length)throw new Error('Không có sản phẩm để xuất.');
      const data={schemaVersion:1,products:rows};url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)+'\n'],{type:'application/json;charset=utf-8'}));
      const stamp=new Date().toISOString().replace(/[:.]/g,'-');
      await chrome.downloads.download({url,filename:`manual-research-${onlySelected?'selected':'products'}-${stamp}.json`,saveAs:false,conflictAction:'uniquify'});
      setActionNotice(`Đã bắt đầu tải JSON (${rows.length} sản phẩm).`,'success','export');render();
    }catch(e){setActionNotice(String(e.message||e),'error','export');render();}finally{if(url)setTimeout(()=>URL.revokeObjectURL(url),60000);}
  }
  let engineRevision=0;
  function applyQueue(value){
    const next=new Set((Array.isArray(value)?value:[]).map(x=>x.id));
    const changed=queueIds.size!==next.size||[...queueIds].some(id=>!next.has(id));
    queueIds=next;
    // Never show a stale successful-add notice after Clear/Undo or an external change.
    if(changed&&!working&&noticeScope==='queue')clearActionNotice();
  }
  function applyRegistry(value){registry=value?.entries||{};}
  function applyEngine(value){engineStatus=value?.status||'idle';}
  async function refreshQueue(){
    const q=++queueRevision,r=++registryRevision,e=++engineRevision;
    const [qs,rs,es]=await Promise.all([chrome.storage.local.get(QUEUE),chrome.storage.local.get(REGISTRY),chrome.storage.local.get(ENGINE)]);
    if(q===queueRevision)applyQueue(qs[QUEUE]);
    if(r===registryRevision)applyRegistry(rs[REGISTRY]);
    if(e===engineRevision)applyEngine(es[ENGINE]);
    queueStateReady=true;render();
  }
  async function mutate(action,keys){
    if(working||!keys.length)return;
    const mappingId=$('manual-mapping').value;
    if(action==='queue'){if(!canQueue())return;keys=eligibleKeys(keys);if(!keys.length)return;}
    if(action==='delete'&&!confirm(`Xóa ${keys.length} sản phẩm khỏi Manual Library? Queue và lịch sử đăng vẫn được giữ.`))return;
    clearActionNotice();working=true;render();
    try{
      if(action==='delete'){
        const result=await chrome.runtime.sendMessage({type:'ERFB_MANUAL_DELETE',keys});if(!result?.ok)throw new Error(result?.error||'Không xóa được sản phẩm.');
        await refresh();setActionNotice(`Đã xóa ${result.removed} sản phẩm khỏi Manual Library.`,'success','delete');
      }else{
        const api=globalThis.ERFB_LISTING_QUEUE;if(!api?.ready())throw new Error('Listing Queue chưa sẵn sàng hoặc batch đang chạy.');
        const result=await api.addManual(keys,{mappingId});await refreshQueue();
        const parts=[`Đã thêm ${result.added} vào Queue`];
        if(result.existing)parts.push(`${result.existing} đã có`);
        if(result.published)parts.push(`${result.published} đã đăng/chờ xác minh`);
        if(result.invalid)parts.push(`${result.invalid} không hợp lệ`);
        setActionNotice(parts.join(' · ')+'.',result.invalid?'warning':result.added?'success':'info','queue');
      }
    }catch(e){setActionNotice(String(e.message||e),'error',action);}finally{working=false;render();}
  }
  $('manual-queue-selected').addEventListener('click',()=>mutate('queue',[...selected]));
  $('manual-delete-selected').addEventListener('click',()=>mutate('delete',[...selected]));
  chrome.storage.onChanged.addListener((changes,area)=>{
    if(area!=='local')return;
    let changed=false;
    if(changes[QUEUE]){queueRevision++;applyQueue(changes[QUEUE].newValue);changed=true;}
    if(changes[REGISTRY]){registryRevision++;applyRegistry(changes[REGISTRY].newValue);changed=true;}
    if(changes[ENGINE]){engineRevision++;applyEngine(changes[ENGINE].newValue);changed=true;}
    if(changed)render();
  });
  function refreshQueueSafely(){return refreshQueue().catch(e=>{queueStateReady=false;setActionNotice('Không thể đọc trạng thái Queue: '+String(e.message||e),'error');render();});}
  refreshQueueSafely();
  $('manual-mapping').addEventListener('change',render);
  $('manual-export-all').addEventListener('click',()=>download(false));$('manual-export-selected').addEventListener('click',()=>download(true));
  document.addEventListener('mrl:listing-mappings',()=>{syncMapping();render();});
  document.addEventListener('mrl:listing-ready',()=>{syncMapping();render();});
  document.addEventListener('mrl:view-change',e=>{if(e.detail.view==='manual'){syncMapping();render();}});
  syncMapping();refresh();
})();
