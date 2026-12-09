/* eBay Bulk Research Engine v2.2.1 - gallery folder downloads from existing listing IDs.
   No item tab creation, no automatic scraping. User-initiated only.
   Conservative gallery extraction: never infer images from recommendations or
   arbitrary JSON blobs; verify images belong to a product gallery/JSON-LD item.
*/
(() => {
  'use strict';
  const ROOT = 'https://www.ebay.com';
  const ID = /^\d{9,15}$/;
  const MAX_IMAGES = 24;
  const MAX_IMAGE_BYTES = 18 * 1024 * 1024;
  const MAX_ALBUM_BYTES = 200 * 1024 * 1024;
  const MAX_HTML_BYTES = 15 * 1024 * 1024;
  const tidy = value => String(value ?? '').replace(/\s+/g, ' ').trim();
  const ALLOWED_HOST = /(^|\.)ebayimg\.com$/i;
  function safeUrl(raw) {
    try {
      if (!raw || /^data:|^blob:|^javascript:/i.test(String(raw))) return null;
      const u = new URL(String(raw), ROOT);
      if (u.protocol !== 'https:' || !ALLOWED_HOST.test(u.hostname)) return null;
      // Existing eBay image routes only; no arbitrary third-party pixels.
      if (!/\/(?:images\/g\/|images\/i\/|thumbs\/images\/g\/|00\/s\/)/i.test(u.pathname)) return null;
      u.search = ''; u.hash = '';
      if (u.pathname.includes('/thumbs/images/')) u.pathname = u.pathname.replace('/thumbs/images/', '/images/');
      u.pathname = u.pathname.replace(/\/s-l\d+(?=\.(?:jpe?g|png|webp)$)/i, '/s-l1600');
      return u.href;
    } catch (_) { return null; }
  }
  function imageKey(url) {
    try {
      const u = new URL(url);
      const id = u.pathname.match(/\/images\/[gi]\/([^/]+)\//i);
      return id ? id[1] : u.pathname.replace(/s-l\d+/i, '');
    } catch (_) { return url; }
  }
  function urlsFromSrcset(s) {
    return String(s || '').split(',').map(x => x.trim().split(/\s+/)[0]).filter(Boolean);
  }
  function collectElement(el, add) {
    for (const attr of ['data-zoom-src', 'data-zoom-image', 'data-image-url', 'data-large-image', 'data-full-src',
      'data-original', 'data-src', 'data-imgurl', 'data-image', 'data-zoom-url', 'src', 'href', 'poster']) add(el.getAttribute?.(attr));
    for (const attr of ['srcset', 'data-srcset']) for (const u of urlsFromSrcset(el.getAttribute?.(attr))) add(u);
  }
  function ldProducts(node, into) {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) { for (const n of node) ldProducts(n, into); return; }
    if (Array.isArray(node['@graph'])) ldProducts(node['@graph'], into);
    const type = node['@type'];
    if (type === 'Product' || (Array.isArray(type) && type.includes('Product'))) into.push(node);
  }
  function imageList(value) {
    if (typeof value === 'string') return [value];
    if (Array.isArray(value)) return value.flatMap(imageList);
    if (value && typeof value === 'object') return imageList(value.url || value.contentUrl || value.image || []);
    return [];
  }
  function matchesItemUrl(raw,id) {
    try {
      const u=new URL(raw,ROOT);
      return u.origin===ROOT && u.pathname.startsWith('/itm/') && u.pathname.split('/').includes(String(id));
    } catch (_) { return false; }
  }
  function extract(html, id, parsedDoc) {
    if (!ID.test(String(id))) throw new Error('Item ID không hợp lệ');
    const doc = parsedDoc || globalThis.ERFB_INERT_HTML.parse(html);
    const canonical=doc.querySelector('link[rel="canonical"]')?.getAttribute('href') || doc.querySelector('meta[property="og:url"]')?.getAttribute('content');
    if(canonical && !matchesItemUrl(canonical,id))
      return {images:[],source:'identity_mismatch',error:'Canonical listing không khớp Item ID; không tải ảnh khác sản phẩm'};
    if (/captcha|robot check|verify you are human|access denied/i.test(doc.title || ''))
      return {images:[], source:'blocked', error:'Trang xác minh/chặn truy cập không chứa gallery hợp lệ'};
    const main = doc.querySelector('#mainContent');
    const seen = new Set(); const urls = [];
    const add = raw => {
      const value = safeUrl(raw);
      if (!value) return;
      const key = imageKey(value);
      if (!seen.has(key)) { seen.add(key); urls.push(value); }
    };
    const areas = [];
    // Gallery-only regions. Do not scrape arbitrary #mainContent images.
    for (const sel of ['#mainContent .x-photos', '#mainContent .ux-image-carousel', '#mainContent .ux-image-carousel-container',
      '#mainContent .ux-image-grid', '#mainContent .vim.x-photos', '#mainContent [data-testid*="image-gallery" i]',
      '#mainContent [data-testid*="image-carousel" i]', '#mainContent #PicturePanel', '#mainContent #vi_main_img_fs',
      '#mainContent #mainImgHldr', '#mainContent #icImg', '#mainContent #vi_main_img_fs_thImg']) {
      for (const el of doc.querySelectorAll(sel)) if (!areas.some(a => a.contains(el))) areas.push(el);
    }
    for (const area of areas) {
      collectElement(area, add);
      for (const el of area.querySelectorAll('img,source,a,[data-image-url],[data-zoom-image],[data-zoom-src],[data-large-image],[data-imgurl],[data-image]')) {
        if (el.closest('[class*="recommend" i], [id*="recommend" i], [class*="similar" i], [class*="sponsor" i], [class*="related" i]')) continue;
        collectElement(el, add);
      }
    }
    if (urls.length) return {images:urls.slice(0, MAX_IMAGES), source:'item_gallery', discovered:urls.length, truncated:urls.length>MAX_IMAGES, partial:false};
    // Verified Product JSON-LD only if its own identity is this exact item. Avoid generic
    // Product graph for unrelated recommendations; no global ebayimg URL scraping.
    for (const script of doc.querySelectorAll('script[type="application/ld+json"]')) {
      let json; try { json = JSON.parse(script.textContent); } catch (_) { continue; }
      const products=[]; ldProducts(json, products);
      for (const product of products) {
        const refs = [product.url, product['@id'], product.offers?.url, product.mainEntityOfPage?.['@id']].filter(x=>typeof x==='string');
        if (!refs.some(ref=>matchesItemUrl(ref,id))) continue;
        for (const u of imageList(product.image)) add(u);
      }
    }
    if (urls.length) return {images:urls.slice(0,MAX_IMAGES), source:'verified_product_jsonld',discovered:urls.length,truncated:urls.length>MAX_IMAGES,partial:false};
    // Strictly verified single-image fallback. Never call this a full gallery.
    if(main && canonical && matchesItemUrl(canonical,id)){
      const og=doc.querySelector('meta[property="og:image"]')?.getAttribute('content');
      add(og);
      if(urls.length)return {images:urls.slice(0,1),source:'verified_primary_only',discovered:1,truncated:false,partial:true};
    }
    return {images:[],source:main?'gallery_not_found':'main_missing',error:'Không xác minh được bộ ảnh trong gallery của listing; không lấy ảnh gợi ý.'};
  }
  function httpError(response, label) {
    const e = new Error(`${label}: HTTP ${response.status}`); e.status=response.status;
    return e;
  }
  async function fetchPage(id, signal) {
    if (!ID.test(String(id))) throw new Error('Item ID không hợp lệ');
    const response = await fetch(`${ROOT}/itm/${id}`, {method:'GET',credentials:'include',cache:'no-store',redirect:'follow',signal});
    if (!response.ok) throw httpError(response, 'Đọc gallery');
    const u = new URL(response.url);
    if (!matchesItemUrl(u.href,id)) throw new Error('eBay chuyển hướng sang Item ID khác hoặc khỏi trang item');
    const size = Number(response.headers.get('content-length'));
    if (size>MAX_HTML_BYTES) throw new Error('HTML item vượt giới hạn an toàn 15 MB');
    const html = await response.text();
    if (html.length>MAX_HTML_BYTES) throw new Error('HTML item quá lớn');
    return extract(html,id);
  }
  function extFromBytes(bytes) {
    // Validate actual bytes: never store an HTML challenge as an image.
    if(bytes.length>=3 && bytes[0]===0xff&&bytes[1]===0xd8&&bytes[2]===0xff)return 'jpg';
    if(bytes.length>=8 && [137,80,78,71,13,10,26,10].every((n,i)=>bytes[i]===n))return 'png';
    if(bytes.length>=12 && String.fromCharCode(...bytes.slice(0,4))==='RIFF' && String.fromCharCode(...bytes.slice(8,12))==='WEBP')return 'webp';
    if(bytes.length>=6 && ['GIF87a','GIF89a'].includes(String.fromCharCode(...bytes.slice(0,6))))return 'gif';
    return null;
  }
  async function fetchImage(url, signal) {
    const full=safeUrl(url); if(!full)throw new Error('URL ảnh không hợp lệ');
    // Only 404 from a requested 1600 variant allows a single fallback to 500.
    const low=full.replace(/\/s-l1600(?=\.(?:jpe?g|png|webp)$)/i,'/s-l500');
    const attempts=low===full?[full]:[full,low];
    for(let i=0;i<attempts.length;i++){
      const target=attempts[i];
      const response=await fetch(target,{method:'GET',credentials:'omit',cache:'no-store',redirect:'follow',signal});
      if(!response.ok){
        if(response.status===404 && i+1<attempts.length)continue;
        throw httpError(response,'Tải ảnh CDN');
      }
      if(!safeUrl(response.url))throw new Error('CDN chuyển hướng ngoài miền eBay image');
      const size=Number(response.headers.get('content-length'));
      if(size>MAX_IMAGE_BYTES)throw new Error('Ảnh vượt giới hạn 18 MB');
      const bytes=new Uint8Array(await response.arrayBuffer());
      if(bytes.length>MAX_IMAGE_BYTES)throw new Error('Ảnh vượt giới hạn 18 MB');
      const ext=extFromBytes(bytes);
      if(!ext)throw new Error('Phản hồi không phải dữ liệu ảnh JPEG/PNG/WebP/GIF');
      return {bytes,ext,lowResolution:i>0};
    }
    throw new Error('Không tìm được ảnh từ eBay CDN');
  }
  // Save individual verified images beneath Downloads/eBay-Galleries/<itemId>/.
  // Chrome creates the relative subdirectory automatically; no item tab or ZIP needed.
  // A file is never considered saved until the Chrome Downloads API reports complete.
  async function downloadImageFile(bytes, ext, filename, signal) {
    if(!globalThis.chrome?.downloads?.download || !chrome.downloads.onChanged)
      throw new Error('Chrome Downloads API chưa cấp quyền. Reload extension để cấp quyền Downloads.');
    const url=URL.createObjectURL(new Blob([bytes],{type:({jpg:'image/jpeg',png:'image/png',webp:'image/webp',gif:'image/gif'})[ext]}));
    let downloadId=null;
    try {
      await new Promise((resolve,reject)=>{
        let settled=false,timer=null;
        const cleanup=()=>{if(timer)clearTimeout(timer);chrome.downloads.onChanged.removeListener(onChanged);signal?.removeEventListener('abort',onAbort);};
        const finish=error=>{if(settled)return;settled=true;cleanup();error?reject(error):resolve();};
        const onChanged=change=>{
          if(change?.id!==downloadId)return;
          if(change.state?.current==='complete')finish();
          else if(change.state?.current==='interrupted')finish(new Error(`Chrome Downloads lỗi: ${change.error?.current||'unknown'}`));
        };
        const onAbort=()=>{
          if(Number.isInteger(downloadId))chrome.downloads.cancel(downloadId).catch(()=>{});
          finish(new DOMException('Đã dừng tải ảnh','AbortError'));
        };
        chrome.downloads.onChanged.addListener(onChanged);
        signal?.addEventListener('abort',onAbort,{once:true});
        timer=setTimeout(()=>finish(new Error('Chrome Downloads chưa hoàn thành sau 5 phút')),5*60*1000);
        (async()=>{
          try{
            if(signal?.aborted)throw new DOMException('Đã dừng tải ảnh','AbortError');
            downloadId=await chrome.downloads.download({url,filename,saveAs:false,conflictAction:'overwrite'});
            if(!Number.isInteger(downloadId))throw new Error('Chrome không trả về download ID');
            if(signal?.aborted){await chrome.downloads.cancel(downloadId).catch(()=>{});throw new DOMException('Đã dừng tải ảnh','AbortError');}
            const info=await chrome.downloads.search({id:downloadId});
            if(info?.[0]?.state==='complete')finish();
            else if(info?.[0]?.state==='interrupted')finish(new Error(`Chrome Downloads lỗi: ${info[0].error||'unknown'}`));
          }catch(e){finish(e);}
        })();
      });
      return downloadId;
    } finally {URL.revokeObjectURL(url);}
  }
  async function album(id,title,{signal,onProgress,cached}={}) {
    if(!ID.test(String(id)))throw new Error('Item ID không hợp lệ');
    let found=null;
    if(cached?.images?.length){
      const safe=[...new Map(cached.images.map(url=>safeUrl(url)).filter(Boolean).map(url=>[imageKey(url),url])).values()].slice(0,MAX_IMAGES);
      if(safe.length)found={images:safe,discovered:cached.discovered||safe.length,source:cached.source||'item_html_cache',
        truncated:!!cached.truncated,partial:!!cached.partial};
    }
    if(!found)found=await fetchPage(id,signal);
    if(!found.images.length)throw new Error(found.error||'Không xác minh được ảnh gallery');
    const folder=`eBay-Galleries/${id}`;
    const failures=[],savedFiles=[];
    let totalBytes=0,finished=0,index=0,lowResolutionCount=0,hardError=null;
    const ctrl=new AbortController();
    const onAbort=()=>ctrl.abort();signal?.addEventListener('abort',onAbort,{once:true});
    if(signal?.aborted)ctrl.abort();
    const worker=async()=>{
      while(index<found.images.length && !hardError){
        if(ctrl.signal.aborted)throw new DOMException('Đã dừng tải ảnh','AbortError');
        const i=index++;
        try{
          const result=await fetchImage(found.images[i],ctrl.signal);
          totalBytes+=result.bytes.length;
          if(totalBytes>MAX_ALBUM_BYTES)throw new Error('Tổng ảnh vượt giới hạn an toàn 200 MB');
          if(result.lowResolution)lowResolutionCount++;
          const filename=`${folder}/${String(i+1).padStart(2,'0')}.${result.ext}`;
          const downloadId=await downloadImageFile(result.bytes,result.ext,filename,ctrl.signal);
          savedFiles.push({image:i+1,filename,downloadId});
        }catch(e){
          if([403,429].includes(e?.status)||e?.name==='AbortError'||/200 MB/.test(e.message||'')){
            if(!hardError)hardError=e;ctrl.abort();throw e;
          }
          failures.push({image:i+1,error:String(e.message||e)});
        }finally{finished++;onProgress?.({finished,total:found.images.length,saved:savedFiles.length,failures:failures.length});}
      }
    };
    try{
      const settled=await Promise.allSettled(Array.from({length:Math.min(3,found.images.length)},()=>worker()));
      if(hardError)throw hardError;
      for(const result of settled)if(result.status==='rejected')throw result.reason;
      if(signal?.aborted)throw new DOMException('Đã dừng tải ảnh','AbortError');
      if(!savedFiles.length)throw new Error('Không lưu được ảnh gallery nào vào Downloads');
      const partial=!!found.partial||!!found.truncated||failures.length>0||lowResolutionCount>0;
      return {id,title,found:found.discovered,downloaded:savedFiles.length,failures,
        folder,files:savedFiles.sort((a,b)=>a.image-b.image),images:found.images.slice(0,MAX_IMAGES),source:found.source,
        truncated:!!found.truncated,partial,lowResolutionCount};
    }finally{signal?.removeEventListener('abort',onAbort);}
  }
  globalThis.ERFB_GALLERY={extract,album,safeUrl};
})();
