  function cell(text,cls=''){const d=document.createElement('td');d.textContent=String(text??'—');if(cls)d.className=cls;return d;}
  function safeImage(url){try{const u=new URL(url);return u.protocol==='https:'&&/(^|\.)ebayimg\.com$/i.test(u.hostname)?u.href:null;}catch(_){return null;}}
  function tableItem(r){
    const tr=document.createElement('tr'), product=cell(''),wrap=document.createElement('div');wrap.className='product';
    const img=document.createElement('img');img.className='thumb';img.alt='';img.loading='lazy';
    const src=safeImage(r.image);if(src)img.src=src;
    wrap.append(img);
    const text=document.createElement('div'),a=document.createElement('a');a.textContent=r.title||r.id;
    a.href=`https://www.ebay.com/itm/${encodeURIComponent(r.id)}`;a.target='_blank';a.rel='noopener noreferrer';
    const sub=document.createElement('small');sub.textContent=`#${r.id} · ${r.keywords?.join(', ')||'—'}`;
    text.append(a,sub);wrap.append(text);product.append(wrap);tr.append(product);
    const galleryCell=document.createElement('td'),galleryBtn=document.createElement('button');
    galleryCell.className='gallery-cell';galleryBtn.className='gallery-icon';galleryBtn.type='button';
    const galleryDone=r.galleryDownloadFormat==='folder'&&!!r.galleryFolderLastDownloadAt;
    if(r.galleryStatus==='error')galleryBtn.classList.add('error');
    else if(galleryDone)galleryBtn.classList.add(r.galleryPartial?'partial':'downloaded');
    galleryBtn.setAttribute('aria-label',`Tải bộ ảnh sản phẩm ${r.id} vào thư mục Downloads/eBay-Galleries/${r.id}`);
    galleryBtn.title=`Tải ảnh vào Downloads/eBay-Galleries/${r.id}/`+
      (Number.isInteger(r.galleryDiscovered)&&r.galleryDiscovered>0?` · thấy ${r.galleryDiscovered} ảnh`:'')+
      (galleryDone?(r.galleryPartial?' · đã tải một phần':' · đã tải'):'')+
      (r.galleryStatus==='error'&&r.galleryError?` · lỗi: ${r.galleryError}`:'');
    galleryBtn.innerHTML='<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/><path d="M12 15V3"/></svg>';
    galleryBtn.disabled=!!task&&!task.finished;
    galleryBtn.addEventListener('click',()=>tryAction(()=>runGallery(false,[r.id]))());
    galleryCell.append(galleryBtn);tr.append(galleryCell);
    tr.append(cell(r.price||'—'));
    const queueCell=document.createElement('td'),queueButton=document.createElement('button');
    queueButton.type='button';queueButton.className='mlt-queue-add';queueButton.textContent='+ Queue';
    queueButton.title='Thêm sản phẩm này vào Mercari Listing Queue';queueButton.dataset.itemId=r.id;
    queueCell.append(queueButton);tr.append(queueCell);
    const sourceData=sourceInfo(r,by('source-keyword').value);
    const srcCell=document.createElement('td'),badges=document.createElement('div');badges.className='source-badges';
    for(const [type,show,label] of [['new',sourceData.hasNew,'NEW'],['best',sourceData.hasBest,'BEST'],['both',sourceData.hasBoth,'BOTH']]){
      if(show){const b=document.createElement('span');b.className='src-tag '+type;b.textContent=label;badges.append(b);}
    }
    if(!badges.children.length)badges.textContent='—';srcCell.append(badges);tr.append(srcCell);
    tr.append(cell(sourceData.bestRank===null?'—':'#'+fmt(sourceData.bestRank),'rank'));
    tr.append(cell(sourceData.newRank===null?'—':'#'+fmt(sourceData.newRank),'rank'));
    const age=ageDays(r);tr.append(cell(r.listedUTC?(new Date(r.listedUTC).toISOString().replace('.000Z','Z')+` · ${age?.toFixed(1)}d`):'—'));
    const metric=(n,suffix='')=>Number.isSafeInteger(n)?fmt(n)+suffix:'—';
    tr.append(cell(metric(r.sold,r.soldIsMinimum?'+':''),Number.isSafeInteger(r.sold)&&r.sold>0?'metric pos':'metric'));
    tr.append(cell(metric(r.watch,r.watchIsMinimum?'+':''),'metric'));
    tr.append(cell(metric(r.cart),'metric'));
    tr.append(cell(pace(r)===null?'—':pace(r).toFixed(2),'metric'));
    const statusCell=document.createElement('td'),tag=document.createElement('span');
    const status=r.metricsStatus||'unfetched';tag.className='tag '+status;
    tag.textContent=({verified:'Đã xác minh',partial:'Thiếu chỉ số',error:'Request lỗi',unfetched:'Chưa đọc'})[status]||status;
    tag.title=r.fetchError||r.soldMissingKind||'';
    statusCell.append(tag);tr.append(statusCell);
    return tr;
  }
  function drawTable(){
    if(!initialized)return;
    const list=filteredRows(),size=100,maxPage=Math.max(1,Math.ceil(list.length/size));
    tablePage=Math.min(tablePage,maxPage-1);
    by('match-count').textContent=`${fmt(list.length)} / ${fmt(rows.filter(LOCATION.isUS).length)} sản phẩm US`;
    by('page-number').textContent=`Trang ${tablePage+1}/${maxPage}`;
    by('prev').disabled=tablePage<=0;by('next').disabled=tablePage+1>=maxPage;
    const body=by('table-body');body.replaceChildren();
    const slice=list.slice(tablePage*size,(tablePage+1)*size);
    if(!slice.length){const tr=document.createElement('tr'),td=cell(rows.some(LOCATION.isUS)?'Không có sản phẩm US khớp bộ lọc.':rows.length?'Chưa có sản phẩm US đã xác minh. Bấm Fetch Metrics để kiểm tra các ID đang chờ.':'Database đang trống. Bấm Collect Products để lấy danh sách ID.');td.colSpan=13;td.className='empty';tr.append(td);body.append(tr);return;}
    const fragment=document.createDocumentFragment();for(const r of slice)fragment.append(tableItem(r));body.append(fragment);
  }
  globalThis.ERFB_LISTING_FILTER_IDS=()=>filteredRows().map(r=>r.id);
