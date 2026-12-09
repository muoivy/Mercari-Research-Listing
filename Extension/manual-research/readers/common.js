/* Source module: makeReaderCore. Rebuild with node tools/build.mjs. */
function makeReaderCore(version) {

  const clean = v => String(v ?? '').replace(/\s+/g, ' ').trim();
  const ASIN = /^[A-Z0-9]{10}$/;
  const EBAY_ID = /^\d{9,15}$/;
  const AMAZON_HOSTS = new Set(['m.media-amazon.com','images-na.ssl-images-amazon.com','images-eu.ssl-images-amazon.com','images.amazon.com']);
  const MAX_IMAGES = 40;
  const READER_VERSION = version;
  const fail = text => { throw new Error(text); };
  function pageIdentity(raw) {
    let u; try { u = new URL(raw); } catch { return null; }
    if (u.protocol !== 'https:' || u.username || u.password || u.port) return null;
    if (['www.amazon.com','amazon.com'].includes(u.hostname)) {
      const id = u.pathname.match(/\/(?:dp|gp\/product|gp\/aw\/d)\/([A-Z0-9]{10})(?:\/|$)/i)?.[1]?.toUpperCase();
      return id && ASIN.test(id) ? {source:'amazon',id,url:`https://www.amazon.com/dp/${id}`} : null;
    }
    if (['www.ebay.com','ebay.com'].includes(u.hostname)) {
      const id = u.pathname.match(/^\/itm\/(?:[^/]+\/)?(\d{9,15})\/?$/)?.[1];
      if (!id || !EBAY_ID.test(id)) return null;
      const variant = u.searchParams.get('var');
      return {source:'ebay',id,url:`https://www.ebay.com/itm/${id}${/^\d{9,15}$/.test(variant || '')?'?var='+variant:''}`};
    }
    return null;
  }
  function visible(el) {
    if (!el?.isConnected) return false;
    for (let n=el;n && n.nodeType===1;n=n.parentElement) {
      if (n.hidden || n.classList.contains('aok-hidden') || n.classList.contains('a-hidden')) return false;
      const s=n.ownerDocument.defaultView?.getComputedStyle(n);
      if (s?.display==='none' || s?.visibility==='hidden' || s?.visibility==='collapse') return false;
    }
    return true;
  }
  function money(raw, numeric=false) {
    const t=clean(raw);
    const number='(?:\\d{1,3}(?:,\\d{3})+|\\d+)(?:\\.\\d{1,2})?';
    const pattern=numeric?new RegExp(`^(${number})$`):new RegExp(`^(?:US\\s*)?\\$\\s*(${number})(?:\\s+with\\s+\\d+(?:\\.\\d+)?\\s+percent\\s+savings)?$`,'i');
    const m=t.match(pattern); if(!m)return null;
    const price=Number(m[1].replace(/,/g,''));
    return Number.isFinite(price)&&price>0&&price<=1000000?Math.round(price*100)/100:null;
  }
  function uniquePrice(values) {
    const all=[...new Set(values.filter(v=>v!==null))];
    if(all.length>1)fail('Có nhiều giá hiện tại khác nhau. Hãy kiểm tra lựa chọn mua rồi bấm GET PRODUCT lại.');
    return all[0]??null;
  }
  const priceRange = text => /\$\s*[\d,.]+\s*(?:[-–—]|to)\s*\$?\s*\d/i.test(text);
  return Object.freeze({clean,ASIN,EBAY_ID,AMAZON_HOSTS,MAX_IMAGES,READER_VERSION,fail,pageIdentity,visible,money,uniquePrice,priceRange});
}
