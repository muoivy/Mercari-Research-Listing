/* Pure DOM readers. Read only the selected shop / exact item. No network or page mutation. */
(() => {
  'use strict';
  const host='www.mercari.com', base='https://'+host;
  const q=(root,id)=>root.querySelector(`[data-testid="${id}"]`);
  const txt=node=>String(node?.textContent||'').trim();
  const tidy=s=>String(s||'').replace(/\s+/g,' ').trim();
  function pageURL(raw){try{const u=new URL(raw,base);return u.origin===base?u:null;}catch{return null;}}
  function shopKey(raw){const u=pageURL(raw);return u?.pathname.match(/^\/(?:us\/)?u\/([a-z0-9_.-]+)\/?$/i)?.[1].toLowerCase()||null;}
  function itemId(raw){const u=pageURL(raw);return u?.pathname.match(/^\/us\/item\/(m\d+)\/?$/i)?.[1].toLowerCase()||null;}
  const itemURL=id=>`${base}/us/item/${id}/`;
  const shopURL=key=>`${base}/u/${encodeURIComponent(key)}/`;
  function price(raw){const m=String(raw??'').trim().match(/^\$\s*(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d{1,2}))?$/);if(!m)return null;const n=Number(m[1].replaceAll(',','')+'.'+(m[2]||'0'));return Number.isFinite(n)&&n>0?n:null;}
  function priceFields(current,original){return {currentPrice:current,originalPrice:original,referencePrice:original??current,currency:'USD'};}
  function status(raw){const s=String(raw||'').toLowerCase();return ['on_sale','active','for_sale','1'].includes(s)?'active':['sold','sold_out','soldout','2'].includes(s)?'sold':'unknown';}
  function imageInfo(raw,id){try{const u=new URL(raw);if(u.protocol!=='https:'||u.hostname!=='u-mercari-images.mercdn.net'||u.port||u.username||u.password)return null;const m=u.pathname.match(/^\/(?:thumb\/)?photos\/(m\d+)_(\d+)\.(?:jpe?g|png|webp)$/i);if(!m||m[1].toLowerCase()!==id)return null;return {url:u.href,key:`${id}_${Number(m[2])}`,index:Number(m[2]),size:Number(u.searchParams.get('width'))||0,thumb:u.pathname.startsWith('/thumb/')};}catch{return null;}}
  function unscaledURL(raw,id){const info=imageInfo(raw,id);if(!info||info.thumb)return null;const u=new URL(info.url);for(const k of ['width','height','quality','_'])u.searchParams.delete(k);return u.href;}
  function candidates(img,id){const urls=[img.getAttribute('src'),img.getAttribute('data-src'),img.currentSrc];for(const part of String(img.getAttribute('srcset')||'').split(',')){const m=part.trim().match(/^(https:\/\/\S+)\s+\d+(?:\.\d+)?[wx]$/);if(m)urls.push(m[1]);}return urls.map(u=>imageInfo(u,id)).filter(Boolean);}
  function best(images){return images.sort((a,b)=>Number(a.thumb)-Number(b.thumb)||b.size-a.size)[0]||null;}
  function gallery(root,id){const found=new Map();const main=root.querySelectorAll('[data-testid="CarouselContainer"] [data-testid="ProductSquareImage"] img');const thumbs=root.querySelectorAll('[data-testid="FilmStrip"] [data-testid^="FilmStripImg"] img');
    for(const img of [...main,...thumbs]){const info=best(candidates(img,id));if(!info)continue;const old=found.get(info.key);if(!old||best([old,info])===info)found.set(info.key,info);}
    const entries=[...found.values()].sort((a,b)=>a.index-b.index).map(info=>({index:info.index,observedUrl:info.url,originalCandidate:unscaledURL(info.url,id),url:info.url,quality:'observed',width:null,height:null}));
    const declared=Number(q(root,'InfinitePhotoCarousel')?.getAttribute('data-photos-n'))||0;
    const slots=images=>new Set([...images].flatMap(img=>candidates(img,id).map(a=>a.key))).size;
    const expected=Math.max(declared,slots(thumbs),slots(main));
    return {assets:entries,expectedPhotos:expected,galleryComplete:expected>0&&entries.length===expected&&entries.every((e,i)=>e.index===i+1)};
  }
  function viewKey(root,url){const controls=[...root.querySelectorAll('input[id^="PublicProfileItems-"]')].map(n=>[n.id,n.checked,n.value,tidy(txt(root.querySelector('label[for="'+n.id+'"]')))]);return pageURL(url).href.split('#')[0]+'|'+JSON.stringify([controls,q(root,'PillFiltersSearchBox')?.value||'']);}
  // Loading indicators are advisory; scope to the shop's main content, not the site header.
  function shopLoading(root){
    if(root.readyState==='loading')return true;
    const area=root.querySelector('main')||root;
    const selector='[aria-busy="true"], [role="progressbar"], [data-testid*="loading" i], [data-testid*="spinner" i], [data-testid*="skeleton" i]';
    const nodes=[...area.querySelectorAll(selector)];if(area.matches?.(selector))nodes.unshift(area);
    return nodes.some(n=>{
      if(n.closest('[hidden], [aria-hidden="true"]'))return false;
      if(!n.isConnected)return false;
      const style=n.ownerDocument.defaultView?.getComputedStyle(n);
      return n.getClientRects().length>0&&style?.display!=='none'&&style?.visibility!=='hidden';
    });
  }
  function readShop(root,url){const routeKey=shopKey(url);if(!routeKey)throw Error('URL không phải trang shop Mercari.');const name=tidy(txt(q(root,'DisplayName'))),username=tidy(txt(q(root,'UserName'))).replace(/^@/,'');const totalNode=q(root,'ProfileItems');if(!name||!totalNode)throw Error('Trang shop chưa sẵn sàng hoặc không còn khả dụng.');
    const totalRaw=totalNode.getAttribute('data-items-count');const expected=totalRaw!==null&&/^\d+$/.test(totalRaw)?Number(totalRaw):null;
    const key=/^[a-z0-9_.-]+$/i.test(username)?username.toLowerCase():routeKey;const shop={key,name,username:username||key,url:shopURL(key),expected};const products=new Map();let invalid=0;
    for(const card of root.querySelectorAll('[data-testid="ProductThumbWrapper"]')){const id=itemId(card.getAttribute('href'));const row=card.closest('[data-itemprice][data-itemstatus]');const container=q(card,'ItemContainer');if(!id||container?.getAttribute('data-productid')!==id||(row?.id&&row.id!==id)){invalid++;continue;}
      const title=tidy(txt(q(card,'ItemName')));let current=null;const cents=row?.getAttribute('data-itemprice');if(cents&&/^\d+$/.test(cents)&&Number(cents)>0)current=Number(cents)/100;
      let structured=null;try{structured=JSON.parse(card.querySelector('script[type="application/ld+json"]')?.textContent||'null');}catch{}
      if(current===null&&structured?.productID===id&&structured.offers?.priceCurrency==='USD')current=price('$'+structured.offers.price);
      const original=price(txt(q(card,'ProductThumbItemDiscountedPrice')));
      const cover=best([...card.querySelectorAll('[data-testid="StyledProductThumb"] img')].flatMap(img=>candidates(img,id)));
      if(!title){invalid++;continue;}
      products.set(id,{id,shopKey:key,source:'mercari',url:itemURL(id),title,...priceFields(current,original),status:status(row?.getAttribute('data-itemstatus')),thumbnailUrl:cover?.url||'',category:card.querySelector('meta[itemprop="category"]')?.getAttribute('content')||null,condition:card.querySelector('meta[itemprop="itemCondition"]')?.getAttribute('content')||null});
    }
    return {shop,products:[...products.values()],invalid,loading:shopLoading(root),viewKey:viewKey(root,url)};
  }
  // A navigation timing entry belongs to the original document navigation, not
  // necessarily the current item route (e.g. client-side navigation). Do not
  // transfer an old missing-item status to a different item. Access-denial
  // statuses remain conservative and are never ignored by this check.
  function navigationStatus(url,entry){const code=Number(entry?.responseStatus)||0;if([404,410].includes(code)&&entry?.name&&itemId(entry.name)!==itemId(url))return 0;return code;}
  function detailStatus(root,id){
    const value=status(root.querySelector('[data-testid="CarouselContainer"] img[itemid="'+id+'"]')?.getAttribute('status'));
    if(value==='sold')return value;
    // Sold documents may expose a disabled purchase button or a gallery
    // overlay rather than an image status attribute. Scope to those controls.
    const soldButton=[...root.querySelectorAll('button[disabled], button[aria-disabled="true"]')].some(n=>/^item sold$/i.test(tidy(txt(n))));
    const carousel=q(root,'CarouselContainer');
    if(soldButton||/\bsold out\b/i.test(tidy(txt(carousel))))return 'sold';
    return value;
  }
  function readDetail(root,url,expectedId){const id=itemId(url);if(!id||id!==expectedId)throw Error('Item ID trang chi tiết không khớp.');const title=tidy(txt(root.querySelector('h1[data-testid="ItemName"]')));const seller=q(root,'ItemDetailsViewProfile');const sellerKey=shopKey(seller?.getAttribute('href'));const g=gallery(root,id);
    const missing=[];if(!title)missing.push('Title (ItemName)');if(!sellerKey)missing.push('Shop (ItemDetailsViewProfile)');if(!g.assets.length)missing.push('Gallery đúng Item ID');if(missing.length)throw Error('Thiếu '+missing.join(', ')+' trong HTML.');
    const descriptionNode=q(root,'ItemDetailsDescription');let description=null;if(descriptionNode){const copy=descriptionNode.cloneNode(true);for(const br of copy.querySelectorAll('br'))br.replaceWith('\n');description=String(copy.textContent||'').trim();}
    if(description===null){try{const data=JSON.parse(root.querySelector('script[type="application/ld+json"][data-type="Product"]')?.textContent||'null');if((data?.sku===id||data?.productID===id)&&typeof data.description==='string')description=data.description.trim();}catch{}}
    const like=txt(q(root,'ItemLikeLabel')).match(/\(([\d,]+)\)/);const current=price(txt(q(root,'ItemPrice'))),original=price(txt(q(root,'ItemPriceDrop')));
    const categoryNode=q(root,'ItemDetailsCategory');const categoryLinks=categoryNode?[...categoryNode.querySelectorAll('a')].map(a=>tidy(txt(a))).filter(Boolean):[];
    return {id,sellerKey,title,...priceFields(current,original),description,category:categoryLinks.join(' > ')||tidy(txt(categoryNode))||null,condition:tidy(txt(q(root,'ItemDetailsCondition')))||null,posted:tidy(txt(q(root,'ItemDetailsPosted')))||null,likes:like?Number(like[1].replaceAll(',','')):null,status:detailStatus(root,id),...g};
  }
  // Inspect a normal, already navigated browser document. Never change its access controls.
  function inspectDetail(root,url,product,httpStatus=0){
    const blocked=message=>({kind:'blocked',message}),missing=message=>({kind:'missing',message});
    if(itemId(url)!==product.id)return blocked('Trang chi tiết chuyển hướng hoặc Item ID không khớp.');
    // HTTP 410 may accompany a normally rendered public Sold listing. Only
    // inspect the DOM already supplied by the site; do not re-request it,
    // bypass access checks, or accept a generic error page as product data.
    const gone=httpStatus===410;
    if(httpStatus===404)return missing('HTTP 404: sản phẩm không còn khả dụng.');
    if(httpStatus>=400&&!gone)return blocked(`HTTP ${httpStatus}: dừng đọc chi tiết để kiểm tra Mercari.`);
    const title=tidy(root.title),heading=tidy(txt(root.querySelector('h1'))),hasProduct=!!root.querySelector('h1[data-testid="ItemName"]');
    const challenge=/^(?:(?:http(?: error)?\s*)?(?:401|403|429)(?:\b|$)|just a moment|attention required|access denied|forbidden|verify (?:that )?you are human|robot check|captcha|security check|too many requests|sign in|log in|login|authentication required|service unavailable)(?:\b|$)/i;
    const unavailable=/^(?:(?:http(?: error)?\s*)?(?:404|410)(?:\b|$)|page not found|item not found|this item (?:is no longer available|was deleted)|product not found)(?:\b|$)/i;
    const bodyLead=!hasProduct?tidy(root.body?.textContent||'').slice(0,350):'';
    if(challenge.test(title)||root.querySelector('form[action*="captcha" i], #challenge-form, #cf-challenge-running, [data-testid="Captcha"]')||(!hasProduct&&(challenge.test(heading)||challenge.test(bodyLead))))return blocked('Mercari từ chối truy cập hoặc yêu cầu xác minh/đăng nhập.');
    if(!hasProduct&&(unavailable.test(title)||unavailable.test(heading)||unavailable.test(bodyLead)))return missing(gone?'HTTP 410: sản phẩm không còn khả dụng.':'Trang báo không tìm thấy sản phẩm (404/410 hoặc đã bị xóa).');
    if(root.readyState==='loading')return {kind:'waiting',message:gone?'HTTP 410: đang chờ DOM trang Sold':'DOM đang tải'};
    if(gone&&!hasProduct&&root.readyState==='complete')return missing('HTTP 410: không tìm thấy nội dung sản phẩm.');
    for(const raw of [root.querySelector('link[rel="canonical"]')?.getAttribute('href'),root.querySelector('meta[property="og:url"]')?.getAttribute('content')])if(raw&&itemId(raw)!==product.id)return blocked('Canonical/OG URL không khớp Item ID.');
    let data;try{data=readDetail(root,url,product.id);}catch(e){return {kind:'waiting',message:(gone?'HTTP 410: ':'')+e.message};}
    if(data.sellerKey!==product.shopKey)return {kind:'error',message:`Shop của trang chi tiết không khớp bản ghi: @${data.sellerKey} thay vì @${product.shopKey}.`};
    if(gone){
      if(data.status!=='sold')return {kind:'waiting',message:'HTTP 410: chưa xác minh trang Sold hợp lệ.'};
      if(!data.galleryComplete||!data.description?.trim()||!(data.referencePrice>0))return {kind:'waiting',message:'HTTP 410: trang Sold chưa đủ Gallery, Description hoặc giá.'};
    }
    return {kind:'data',data};
  }
  globalThis.MRL_SHOP_READER=Object.freeze({shopKey,itemId,itemURL,shopURL,price,priceFields,imageInfo,unscaledURL,gallery,viewKey,shopLoading,readShop,readDetail,inspectDetail,navigationStatus});
})();
