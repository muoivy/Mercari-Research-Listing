/* Source module: makeAmazonPrice. Rebuild with node tools/build.mjs. */
function makeAmazonPrice(core) {
  const {clean,visible,money,uniquePrice,priceRange}=core;
  // Only the product's central selling price counts. Per-unit, other offers,
  // reference prices and card/coupon promotions must not compete with it.
  const badPrice = [
    '.a-text-price','[data-a-strike="true"]','s','del','[class*="basisprice" i]',
    '[class*="priceperunit" i]','[class*="price-per-unit" i]','[class*="ppu-price" i]',
    '[id*="priceperunit" i]','[id*="price-per-unit" i]','[class*="unit-price" i]',
    '[class*="unitPrice" i]','[id*="unitPrice" i]','[class*="apex-ppu" i]',
    '[id*="pricehistory" i]','[class*="price-history" i]','[class*="pricehistory" i]',
    '[id*="installment" i]','[class*="installment" i]','[id*="coupon" i]',
    '[class*="coupon" i]','[id*="creditcard" i]','[id*="credit-card" i]',
    '[id*="giftcard" i]','[id*="gift-card" i]',
    '#rightCol','#buybox','#desktop_buybox','#buybox_feature_div','#twister',
    '#twister_feature_div','[id^="variation_"]','[id^="inline-twister"]',
    '.a-price-range'
  ].join(',');
  const priceAllowed = el => visible(el)&&!el.closest(badPrice);
  const priceContainer = '.a-price,.priceToPay,.apex-pricetopay-value';
  // Select parts owned by this price, never those of nested per-unit prices.
  function pricePart(el, selector, rendered=false) {
    return [...el.querySelectorAll(selector)].find(n=>n.closest(priceContainer)===el &&
      !n.closest(badPrice) && (!rendered||visible(n)));
  }
  function amazonPriceNode(el,kind) {
    if(!priceAllowed(el))return null;
    const offscreen=clean(pricePart(el,'.a-offscreen')?.textContent);
    // A range is not a single purchasable price, even if it has split digits.
    if(priceRange(offscreen))return null;
    if(kind==='text')return money(offscreen);
    const symbol=clean(pricePart(el,'.a-price-symbol',true)?.textContent);
    const whole=clean(pricePart(el,'.a-price-whole',true)?.textContent).replace(/\.$/,'');
    const fraction=clean(pricePart(el,'.a-price-fraction',true)?.textContent);
    return symbol==='$' && /^\d{2}$/.test(fraction)?money(`$${whole}.${fraction}`):null;
  }
  function amazonPrice(doc) {
    const core=[...doc.querySelectorAll('#corePriceDisplay_desktop_feature_div,#corePrice_feature_div,#apex_desktop,#corePriceDisplay_mobile_feature_div')].filter(priceAllowed);
    const candidates=[...doc.querySelectorAll('.apex-core-price-identifier')].filter(el=>priceAllowed(el)&&(!core.length||core.some(r=>r.contains(el)||el.contains(r))));
    const scopes=candidates.length?candidates:core.length?core:[doc];
    const within=(roots,selector)=>[...new Set(roots.flatMap(r=>[...r.querySelectorAll(selector)]))].filter(priceAllowed);
    const primary=within(scopes,'.priceToPay,.apex-pricetopay-value');
    const nodes=[...new Set(primary.flatMap(el=>{
      if(el.matches('.a-price'))return [el];
      const inner=[...el.querySelectorAll('.a-price')].filter(priceAllowed);
      return inner.length?inner:[el];
    }))];
    // Priority is evidence-based, not a comparison of every price-like number.
    // Rendered digits win over stale accessibility labels/offer metadata.
    // Only conflicts within the same authoritative tier are treated as ambiguous.
    let price=uniquePrice(nodes.map(el=>amazonPriceNode(el,'rendered')));
    if(price!==null)return price;
    price=uniquePrice(nodes.map(el=>amazonPriceNode(el,'text')));
    if(price!==null)return price;
    if(nodes.some(el=>priceRange(clean(pricePart(el,'.a-offscreen')?.textContent))))return null;
    price=uniquePrice(within(scopes,'#apex-pricetopay-accessibility-label').map(el=>money(el.textContent)));
    if(price!==null)return price;
    // Legacy explicit selling price, not list price.
    for(const selector of ['#priceblock_dealprice,#priceblock_saleprice','#priceblock_ourprice']){
      price=uniquePrice(within(core.length?core:[doc],selector).map(el=>money(el.textContent)));
      if(price!==null)return price;
    }
    // Generic prices are accepted only inside a known central price area.
    const fallback=within(candidates.length?candidates:core,'.a-price');
    // Metadata is safer than ambiguous generic .a-price elements, but it must
    // not override an unambiguous displayed price. Do not consider unit offers.
    const generic=[...new Set(fallback.map(el=>amazonPriceNode(el,'rendered')??amazonPriceNode(el,'text')).filter(v=>v!==null))];
    if(generic.length===1)return generic[0];
    const metadata=[...new Set([...candidates,...within(scopes,'.apex-core-price-identifier[data-csa-c-price-to-pay]')])];
    price=uniquePrice(metadata.map(el=>money(el.getAttribute('data-csa-c-price-to-pay'),true)));
    if(price!==null){
      // If several generic prices exist, metadata must agree with one of them.
      if(!generic.length||generic.includes(price))return price;
    }
    return uniquePrice(generic);
  }
  return Object.freeze({amazonPrice});
}
