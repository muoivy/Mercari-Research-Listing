/* Source module: makeDomGallery. Rebuild with node tools/build.mjs. */
function makeDomGallery(core) {
  const {visible,fail,AMAZON_HOSTS,MAX_IMAGES,READER_VERSION}=core;
  // DOM fallback: read the exact data-old-hires values from the current
  // main-view UL. Thumbnails only guide validation and hydration; never save
  // a thumbnail URL or invent a larger image URL.
  // Match class tokens, not their serialization order or the optional marker.
  // Keep the explicit legacy selector for older product-page layouts.
  const explicitMainView = 'ul.desktop-media-mainView';
  const baseMainView = 'ul.a-unordered-list.a-nostyle.a-horizontal.list.maintain-height';
  const mainView = `${explicitMainView},${baseMainView}`;
  // The shared class set can also occur in thumbnail rails. Never read them.
  const thumbnailArea = '#altImages,#imageBlockThumbs,#imageBlockThumbs_feature_div,.imageThumbnail,.videoThumbnail,.desktop-media-thumbnailView,[data-csa-c-component="thumbnailView" i],[data-csa-c-media-block-entity="thumbnailView" i]';
  const nonPhoto = '[data-csa-c-media-type="VIDEO" i],[data-csa-c-media-format="VIDEO" i],[data-csa-c-media-type="360" i],[data-csa-c-media-format="360" i],.vid-slide-height,.videoThumbnail,.spin360,.template,.swatchHoverExp,.variationUnavailable';
  function amazonHires(raw) {
    const value=String(raw||'').trim();
    try {
      const u=new URL(value);
      if(u.protocol!=='https:'||u.port||u.username||u.password||!AMAZON_HOSTS.has(u.hostname))return null;
      const m=u.pathname.match(/\/images\/I\/([^/]+)$/);
      if(!m||! /\.(?:jpe?g|png|webp|avif|gif)$/i.test(m[1]))return null;
      const key=decodeURIComponent(m[1].split('.')[0]);
      if(!/^[A-Za-z0-9+_=-]{5,}$/.test(key))return null;
      return {key,url:value};
    }catch{return null;}
  }
  function photoSlot(el) {
    if(!el.matches('li')||el.matches(nonPhoto))return false;
    for(const attr of ['data-csa-c-media-type','data-csa-c-media-format']){
      const type=el.getAttribute(attr);
      if(type&&type.toUpperCase()!=='IMAGE')return false;
    }
    return el.matches('li.image,li[data-csa-c-media-type="IMAGE" i],li[data-csa-c-media-format="IMAGE" i],li[data-old-hires]')||!!el.querySelector('[data-old-hires]');
  }
  function slotHires(slot,root){
    const nodes=[...(slot.hasAttribute('data-old-hires')?[slot]:[]),...slot.querySelectorAll('[data-old-hires]')];
    return nodes.filter(el=>{
      // Exclude only video/placeholder nodes INSIDE this LI. Parent UI classes
      // must not discard the entire gallery; lazy slots need not be visible.
      const excluded=el.closest(nonPhoto);
      return el.closest(mainView)===root&&el.closest('li')===slot&&!el.closest(thumbnailArea)&&(!excluded||!slot.contains(excluded));
    }).map(el=>amazonHires(el.getAttribute('data-old-hires'))).filter(Boolean);
  }
  function orderedUnique(items){
    const out=new Map();for(const item of items)if(!out.has(item.key))out.set(item.key,item);
    return [...out.values()];
  }
  // Legacy Amazon uses 1-based posy, newer layouts use 0-based posx.
  // itemNoN independently identifies a 0-based slot. Reject conflicts rather
  // than associating a thumbnail with an unrelated image.
  function slotPosition(el){
    const values=[];
    const y=el.getAttribute('data-csa-c-posy'),x=el.getAttribute('data-csa-c-posx');
    const cls=[...el.classList].find(c=>/^itemNo\d+$/.test(c));
    if(y!==null&&/^\d+$/.test(y))values.push(Number(y));
    if(x!==null&&/^\d+$/.test(x))values.push(Number(x)+1);
    if(cls)values.push(Number(cls.slice(6))+1);
    return values.length&&values[0]>=1&&values.every(v=>v===values[0])?values[0]:null;
  }
  function inspectRoot(root){
    const slots=[...root.children].filter(photoSlot);
    const positions=slots.map(slotPosition);
    if(positions.every(p=>p!==null)&&new Set(positions).size===slots.length)slots.sort((a,b)=>slotPosition(a)-slotPosition(b));
    const results=slots.map(slot=>slotHires(slot,root));
    const images=orderedUnique(results.flat());
    return {root,slots,results,images,explicit:root.matches(explicitMainView),visible:visible(root),cover:!!root.querySelector('#landingImage'),
      visibleCover:[...root.querySelectorAll('#landingImage')].some(visible)};
  }
  // Never combine photos across different galleries. If Amazon has a duplicate
  // list or a partial clone of the same ordered image sequence, select its
  // fullest compatible list. Incompatible visible lists must not be guessed.
  function isSubsequence(a,b){let i=0;for(const item of b)if(item.key===a[i]?.key)i++;return i===a.length;}
  function chooseGallery(doc){
    const roots=[...doc.querySelectorAll(mainView)].filter(root=>!root.closest(thumbnailArea)).map(inspectRoot);
    const eligible=roots.filter(x=>x.images.length);
    if(!roots.length)fail('Không tìm thấy danh sách Gallery chính (desktop-media-mainView hoặc a-unordered-list a-nostyle a-horizontal list maintain-height). Không lấy thumbnail.');
    if(!eligible.length)fail('Không tìm thấy URL data-old-hires hợp lệ trong Gallery chính.');
    const active=eligible.filter(x=>x.visible);
    let pool=active.length?active:eligible;
    let reason=active.length?'visible-root':'only-available-root';
    const covers=pool.filter(x=>x.visibleCover);
    if(covers.length){
      // Include other compatible lists with the same first image so a short
      // cover-only clone cannot override a fuller main list.
      pool=pool.filter(x=>covers.some(c=>x.images[0].key===c.images[0].key)||covers.includes(x));
      reason='visible-cover';
    }else if(pool.length>1){
      const anchored=pool.filter(x=>x.cover);
      if(anchored.length===1){
        pool=pool.filter(x=>x.images[0].key===anchored[0].images[0].key);
        reason='cover-root';
      }else if(pool.some(x=>!x.explicit)){
        // Prefer the product image region when the broader class set matches
        // an unrelated list. If no such region is present, retain the existing
        // explicitly marked main view, plus any compatible unmarked clone.
        const explicit=pool.filter(x=>x.explicit);
        const scoped=pool.filter(x=>x.root.closest('#main-image-container,#imageBlock,#imageBlock_feature_div'));
        const anchors=scoped.length?scoped:explicit;
        if(anchors.length){
          pool=pool.filter(x=>anchors.includes(x)||anchors.some(a=>x.images[0].key===a.images[0].key&&(isSubsequence(x.images,a.images)||isSubsequence(a.images,x.images))));
          reason=scoped.length?'product-image-region':'explicit-main-view';
        }
      }
    }
    const chosen=pool.filter(x=>pool.every(y=>x.images[0].key===y.images[0].key&&isSubsequence(y.images,x.images))).sort((a,b)=>b.images.length-a.images.length||Number(b.visibleCover)-Number(a.visibleCover))[0];
    if(!chosen)fail('Có nhiều Gallery chính khác nhau; hãy đợi biến thể cập nhật rồi GET PRODUCT lại.');
    return {chosen,roots,eligible,active,reason};
  }
  function amazonGallery(doc) {
    const {chosen,roots,eligible,active,reason}=chooseGallery(doc);
    const {root,slots,results,images}=chosen;
    const missingSlots=slots.flatMap((s,i)=>results[i].length?[]:[s.getAttribute('data-csa-c-posx')||String(i)]);
    const imagesOut=images.slice(0,MAX_IMAGES).map(x=>x.url);
    const warning=images.length>MAX_IMAGES?`Chỉ lưu ${MAX_IMAGES} ảnh đầu.`:missingSlots.length?`Gallery chính còn ${missingSlots.length} vị trí chưa có data-old-hires. Không lấy ảnh thumbnail thay thế.`:null;
    return {images:imagesOut,warning,galleryDiagnostics:{readerVersion:READER_VERSION,sourceMode:'main-view/data-old-hires-only',rootReason:reason,roots:roots.length,eligibleRoots:eligible.length,visibleRoots:active.length,
      rootDetails:roots.slice(0,12).map(x=>({visible:x.visible,cover:x.cover,slots:x.slots.length,hires:x.root.querySelectorAll('[data-old-hires]').length,validImages:x.images.length})),
      imageSlots:slots.length,slotsRead:results.filter(a=>a.length).length,missingSlots:missingSlots.slice(0,40),hiresNodes:root.querySelectorAll('[data-old-hires]').length,readerImages:imagesOut.length}};
  }
  // Thumbnail-led hydration, only when the user explicitly clicks GET PRODUCT.
  // The thumbnail ID is NOT the high-resolution image ID. Never rewrite its URL.
  const railSelector='#altImages ul[aria-label="Image thumbnails" i],#altImages ul.a-button-list,#altImages ul[role="radiogroup"]';
  function thumbnailRail(doc){
    const rails=[...doc.querySelectorAll(railSelector)].filter(visible).map(root=>{
      const items=[...root.children].filter(li=>li.matches('li.imageThumbnail')&&!li.matches(nonPhoto)&&
        !li.matches('.aok-hidden,.a-hidden,[hidden]')&&!!li.querySelector('img')&&
        !li.querySelector('.videoThumbnail,[data-csa-c-media-type="VIDEO" i],[data-csa-c-media-format="VIDEO" i]'));
      const positions=items.map(slotPosition);
      const positioned=positions.every(p=>p!==null)&&new Set(positions).size===positions.length;
      const ordered=positioned?items.slice().sort((a,b)=>slotPosition(a)-slotPosition(b)):items;
      const signature=JSON.stringify(ordered.map(li=>[slotPosition(li),li.querySelector('img').getAttribute('src')]));
      return {root,items:ordered,positioned,signature};
    }).filter(r=>r.items.length);
    if(rails.length>1)fail('Có nhiều danh sách thumbnail Amazon. Hãy chờ Gallery cập nhật rồi thử lại.');
    return rails[0]||null;
  }
  function hoverThumbnail(li){
    const target=li.querySelector('img')||li;
    const view=li.ownerDocument.defaultView;
    const r=target.getBoundingClientRect();
    const options={bubbles:true,cancelable:true,view,clientX:r.left+r.width/2,clientY:r.top+r.height/2};
    // Native DOM event dispatch only; no clicks, no purchases, no debugging
    // permission, and no attempt to bypass pages that reject synthetic events.
    if(view.PointerEvent)target.dispatchEvent(new view.PointerEvent('pointerover',{...options,pointerType:'mouse',isPrimary:true}));
    target.dispatchEvent(new view.MouseEvent('mouseover',options));
    for(let el=target;el&&li.contains(el);el=el.parentElement){
      if(view.PointerEvent)el.dispatchEvent(new view.PointerEvent('pointerenter',{...options,bubbles:false,pointerType:'mouse',isPrimary:true}));
      el.dispatchEvent(new view.MouseEvent('mouseenter',{...options,bubbles:false}));
    }
  }
  function positionedImages(chosen){
    const map=new Map();
    for(let i=0;i<chosen.slots.length;i++){
      const pos=slotPosition(chosen.slots[i]);
      const urls=orderedUnique(chosen.results[i]);
      if(pos===null||!urls.length)continue;
      if(urls.length!==1||map.has(pos))fail('Vị trí ảnh Amazon không duy nhất. Hãy kiểm tra Gallery rồi thử lại.');
      map.set(pos,urls[0]);
    }
    return map;
  }
  return Object.freeze({amazonHires,orderedUnique,slotPosition,chooseGallery,amazonGallery,thumbnailArea,thumbnailRail,hoverThumbnail,positionedImages});
}
