/* Source module: makeEbayReader. Rebuild with node tools/build.mjs. */
function makeEbayReader(core) {
  const {clean,visible,money,uniquePrice,priceRange,fail}=core;
  function ebay(doc,identity) {
    const main=doc.querySelector('#mainContent');if(!main)fail('Không tìm thấy khu vực sản phẩm eBay.');
    const title=clean(main.querySelector('h1.x-item-title__mainTitle .ux-textspans')?.textContent||main.querySelector('h1.x-item-title__mainTitle,#itemTitle')?.textContent).replace(/^Details about\s*/i,'');
    const allowed=el=>visible(el)&&!el.closest('s,del,[class*="strikethrough" i]');
    const currentPrice=el=>money(clean(el.textContent).replace(/\s*(?:\/\s*(?:ea\.?|each)|\s+each)\s*$/i,''));
    // eBay multi-variation/volume pricing: use only the current primary USD price,
    // never the bulk-savings tiers, struck-through prices, or a price range.
    const primary=[...main.querySelectorAll('.x-price-primary')].filter(allowed);
    let price=null;
    if(primary.length){
      if(primary.some(el=>priceRange(clean(el.textContent))))fail('Hãy chọn biến thể eBay có giá cụ thể rồi bấm GET PRODUCT lại.');
      price=uniquePrice(primary.flatMap(el=>{
        const whole=currentPrice(el);return whole!==null?[whole]:[...el.querySelectorAll('.ux-textspans')].filter(allowed).map(currentPrice);
      }));
    }else{
      price=uniquePrice([...main.querySelectorAll('#prcIsum,#mm-saleDscPrc')].filter(allowed).map(currentPrice));
    }
    const gallery=globalThis.ERFB_GALLERY?.extract('',identity.id,doc);
    if(!gallery?.images?.length)fail(gallery?.error||'Không xác minh được gallery eBay.');
    return {...identity,title,price,images:gallery.images,warning:gallery.partial||gallery.truncated?'Gallery eBay có thể chưa đầy đủ; hãy kiểm tra JSON.':null};
  }
  return Object.freeze({ebay});
}
