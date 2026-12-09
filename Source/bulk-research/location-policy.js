/* US-only Bulk Research policy. Shared by search bridge, dashboard and queue intake. */
(() => {
  'use strict';
  const VERSION=1;
  const tidy=v=>String(v??'').replace(/\s+/g,' ').trim();
  const exclude='script,style,noscript,template,[class*="recommend" i],[id*="recommend" i],[class*="similar" i],[class*="seller-feedback" i],footer,nav,[role="navigation"]';
  function classify(location){
    const value=tidy(location).replace(/^Located in\s*:\s*/i,'');
    if(!value||value.length>180||/[<>{}]/.test(value)||/^(?:not specified|unknown|n\/?a|select|location)$/i.test(value))return {location:null,locationStatus:'unknown'};
    const country=value.split(',').at(-1).trim();
    // Accept only an explicit country, never a US city/state, delivery address, seller site or currency.
    return {location:value,locationStatus:/^(?:United States(?: of America)?|USA|U\.S\.A\.|U\.S\.|US)$/i.test(country)?'verified-us':'excluded'};
  }
  function readItem(doc){
    const main=doc.querySelector('#mainContent');
    const unknown=()=>({location:null,locationStatus:'unknown',locationPolicyVersion:VERSION});
    if(!main)return unknown();
    const shipping='[data-testid="d-shipping-miniview"],.d-shipping-miniview,[data-ebay-critical-module="SHIPPING_ATF_SECTION_MODULE"]';
    const values=new Map();
    function add(raw){const v=classify(raw);if(v.location)values.set(v.location.toLowerCase(),v);}
    // Match the item-local Shipping row shown in the current eBay layouts. Do not scan the whole page or unrelated scripts.
    const sections=[...main.querySelectorAll(shipping)].filter(el=>!el.closest(exclude));
    const scopes=sections.length?sections:[main];
    for(const scope of scopes){
      for(const node of scope.querySelectorAll('.ux-labels-values--shipping .ux-textspans,.ux-labels-values--shipping [class*="SECONDARY" i]')){
        if(node.closest(exclude))continue;
        const text=tidy(node.textContent);
        if(/^Located in\s*:\s*\S/i.test(text))add(text);
      }
    }
    // Older item layouts expose a dedicated Item location label rather than a Located in span.
    if(!values.size){
      for(const row of main.querySelectorAll('.ux-labels-values')){
        if(row.closest(exclude))continue;
        const label=tidy(row.querySelector('.ux-labels-values__labels')?.textContent);
        if(!/^(?:item\s*)?location\s*:?$/i.test(label))continue;
        add(row.querySelector('.ux-labels-values__values')?.textContent);
      }
    }
    if(values.size!==1)return unknown();
    return {...values.values().next().value,locationPolicyVersion:VERSION};
  }
  function status(row){
    if(row?.locationPolicyVersion!==VERSION)return 'unknown';
    const expected=classify(row.location).locationStatus;
    // A successful versioned location check must agree with the actual explicit country.
    if(row.locationStatus==='verified-us'&&expected==='verified-us')return 'verified-us';
    if(row.locationStatus==='excluded'&&expected==='excluded')return 'excluded';
    return 'unknown';
  }
  function applySearch(url){url.searchParams.set('LH_PrefLoc','1');return url;}
  globalThis.ERFB_BULK_LOCATION=Object.freeze({VERSION,classify,readItem,status,isUS:r=>status(r)==='verified-us',applySearch});
})();
