/* Runs solely as an isolated eBay search-tab content script. Does not scrape on load.
   Same-origin fetch proved viable in the previous standalone scanner's real logs. */
(() => {
  'use strict';
  if (globalThis.__erfbBridgeLoaded) return;
  globalThis.__erfbBridgeLoaded=true;
  const LOCATION=globalThis.ERFB_BULK_LOCATION;
  const CARD='.srp-results > li.s-card,.srp-results > li.s-item';
  const GOODID=/^\d{9,15}$/;
  const trim=x=>String(x??'').replace(/\s+/g,' ').trim();
  const safeImage=x=>{try{const u=new URL(x);return u.protocol==='https:'&&/(^|\.)ebayimg\.com$/i.test(u.hostname)?u.href:null;}catch(_){return null;}};
  const validTab=()=>location.origin==='https://www.ebay.com'&&location.pathname.startsWith('/sch/');
  const validSender=sender=>sender.id===chrome.runtime.id && String(sender.url||'').startsWith(chrome.runtime.getURL('dashboard.html'));
  const validSearchUrl=u=>u.origin==='https://www.ebay.com'&&u.pathname==='/sch/i.html';
  const now=()=>Date.now();
  const parseResponse=html=>globalThis.ERFB_INERT_HTML.parse(html);
  function searchCards(html) {
    const doc=parseResponse(html);
    const cards=[...doc.querySelectorAll(CARD)];
    const seen=new Set(),products=[];
    for(let cardIndex=0;cardIndex<cards.length;cardIndex++){
      const card=cards[cardIndex];
      const id=card.getAttribute('data-listingid');
      if(!GOODID.test(String(id||''))||seen.has(id))continue;
      const a=card.querySelector('a[href*="/itm/"]');
      if(a){try{const u=new URL(a.getAttribute('href'),'https://www.ebay.com');if(u.origin!=='https://www.ebay.com'||!u.pathname.includes(id))continue;}catch(_){continue;}}
      seen.add(id);
      const img=card.querySelector('img');
      const title=trim(card.querySelector('.s-card__title,.s-item__title,h3')?.textContent||'')
        .replace(/Opens in a new window(?: or tab)?/ig,'').trim().slice(0,300);
      const price=trim(card.querySelector('.s-card__price,.s-item__price')?.textContent||'').slice(0,100);
      const dateText=trim(card.querySelector('.su-styled-text.secondary.bold.large')?.textContent||'').slice(0,70);
      products.push({id,title:title||`Listing ${id}`,url:`https://www.ebay.com/itm/${id}`,price:price||null,
        image:safeImage(img?.getAttribute('src'))||safeImage(img?.getAttribute('data-src')),dateText:dateText||null,
        position:cardIndex+1,rank:null});
    }
    return {cards:cards.length,products,firstDate:products[0]?.dateText||null,lastDate:products.at(-1)?.dateText||null};
  }
  function strictSold(doc,fallback){
    const main=doc.querySelector('#mainContent');
    if(!main)return {value:null,isMinimum:false,ambiguous:false,source:null};
    const exclude='script,style,noscript,template,[class*="recommend" i],[id*="recommend" i],[class*="similar" i],[class*="seller-feedback" i],footer,nav';
    const found=new Map();
    for(const node of main.querySelectorAll('span,button,div,p,li')){
      if(node.children.length||node.closest(exclude))continue;
      const m=trim(node.textContent).match(/^([\d,]+)(\+?)\s+sold$/i);
      if(!m)continue;
      const n=Number(m[1].replace(/,/g,''));if(!Number.isSafeInteger(n))continue;
      found.set(`${n}:${m[2]}`,{value:n,isMinimum:m[2]==='+',source:'EXACT_MAIN_TEXT'});
    }
    if(found.size>1)return {value:null,isMinimum:false,ambiguous:true,source:null};
    if(found.size===1)return {...[...found.values()][0],ambiguous:false};
    if(Number.isSafeInteger(fallback?.sold))return {value:fallback.sold,isMinimum:!!fallback.soldIsMinimum,ambiguous:false,source:'ITEM_QUANTITY'};
    return {value:null,isMinimum:false,ambiguous:false,source:null};
  }
  function strictCart(doc,fallback){
    // Exclude recommendations; only exact item-local signal is accepted.
    if(Number.isSafeInteger(fallback?.inCart))return fallback.inCart;
    const found=new Set();
    for(const node of doc.querySelectorAll('#mainContent .signal,.x-purchase-options .signal,.x-quantity .signal,[data-testid="item-signal"]')){
      if(node.closest('[class*="recommend" i], [id*="recommend" i], [class*="similar" i]'))continue;
      const match=trim(node.textContent).match(/^in\s+([\d,]+)\s+carts?$/i);
      if(match){const n=Number(match[1].replace(/,/g,''));if(Number.isSafeInteger(n))found.add(n);}
    }
    return found.size===1?[...found][0]:null;
  }
  function readItem(html,id){
    const doc=parseResponse(html);
    if(!doc.querySelector('#mainContent')||/captcha|robot check|verify you are human|access denied/i.test(doc.title))return {error:'Missing #mainContent, challenge, or unsupported item markup',errorType:'PARSE_BLOCKED',hasMain:!!doc.querySelector('#mainContent')};
    const locationResult=LOCATION.readItem(doc);
    if(!LOCATION.isUS(locationResult))return locationResult;
    const parser=globalThis.EbayRequestFirstParser;
    const parsed=parser?.parseDocument(doc,id,html);
    if(!parsed||parsed.blocked)return {error:'Missing #mainContent, challenge, or unsupported item markup',errorType:'PARSE_BLOCKED',hasMain:!!doc.querySelector('#mainContent')};
    const v=parsed.values;
    const sold=strictSold(doc,v);
    const date=Date.parse(v.startDate||'');
    const dateOK=Number.isFinite(date)&&date>=Date.UTC(1995,0,1)&&date<=Date.now()+86400000;
    const mainText=doc.querySelector('#mainContent')?.textContent||'';
    let missingSold='';
    if(sold.value===null)missingSold=sold.ambiguous?'SOLD_AMBIGUOUS':(/[\d,]+\+?\s+sold\b/i.test(mainText)?'SOLD_IN_MAIN_UNPARSED':/[\d,]+\+?\s+sold\b/i.test(html)?'SOLD_OUTSIDE_MAIN':'NO_SOLD_SIGNAL');
    const gallery=globalThis.ERFB_GALLERY?.extract(html,id,doc) || {images:[],source:'unavailable',discovered:0};
    return {galleryImages:gallery.images||[],gallerySource:gallery.source,galleryDiscovered:gallery.discovered||0,galleryTruncated:!!gallery.truncated,galleryPartial:!!gallery.partial,
      sold:sold.value,soldIsMinimum:sold.isMinimum,soldSource:sold.source,soldAmbiguous:sold.ambiguous,
      soldMissingKind:missingSold||null,watch:Number.isSafeInteger(v.watchers)?v.watchers:null,
      watchIsMinimum:!!v.watchIsMinimum,cart:strictCart(doc,v),listedUTC:dateOK?new Date(date).toISOString():null,
      ...locationResult,parserDiagnostic:{mainContent:true,semanticData:html.includes('SEMANTIC_DATA'),
        soldTextInMain:/[\d,]+\+?\s+sold\b/i.test(mainText),soldTextInHtml:/[\d,]+\+?\s+sold\b/i.test(html),soldMissingKind:missingSold||null}};
  }
  async function fetchOne(message) {
    const isSearch=message.type==='ERFB_FETCH_SEARCH';
    const page=Number(message.page);
    const id=String(message.id||'');
    const keyword=trim(message.keyword).slice(0,150);
    const searchMode=message.searchMode==='best'?'best':'new';
    if(isSearch&&(!keyword||!Number.isInteger(page)||page<1||page>500))return {ok:false,error:'Invalid keyword or page',errorType:'INPUT'};
    if(!isSearch&&!GOODID.test(id))return {ok:false,error:'Invalid listing ID',errorType:'INPUT'};
    const url=isSearch?new URL('https://www.ebay.com/sch/i.html'):new URL(`https://www.ebay.com/itm/${id}`);
    if(isSearch){url.searchParams.set('_nkw',keyword);url.searchParams.set('_sacat',String(message.category||'0'));url.searchParams.set('_sop',searchMode==='best'?'12':'10');url.searchParams.set('_ipg','240');url.searchParams.set('_pgn',String(page));LOCATION.applySearch(url);}
    const started=now(), controller=new AbortController(), timeout=setTimeout(()=>controller.abort(),isSearch?30000:24000);
    try{
      const response=await fetch(url.href,{method:'GET',credentials:'same-origin',cache:'no-store',redirect:'follow',signal:controller.signal});
      const ms=now()-started;
      if(!response.ok)return {ok:false,status:response.status,ms,error:`HTTP ${response.status}`,errorType:'HTTP'};
      const final=new URL(response.url);
      if(isSearch?!validSearchUrl(final):!(final.origin==='https://www.ebay.com'&&final.pathname.startsWith('/itm/')&&final.pathname.split('/').includes(id)))
        return {ok:false,status:response.status,ms,error:'Unexpected redirect',errorType:'REDIRECT',finalPath:final.pathname};
      const html=await response.text();
      if(isSearch){
        const d=searchCards(html);
        if(!d.cards||!d.products.length)return {ok:false,status:200,ms,htmlLength:html.length,error:'No recognizable cards or challenge page',errorType:'LAYOUT'};
        const finalLocation=final.searchParams.get('LH_PrefLoc');
        if(finalLocation!==null&&finalLocation!=='1')return {ok:false,status:200,page,ms,error:'Search location filter changed unexpectedly',errorType:'LOCATION_MISMATCH'};
        const finalSort=final.searchParams.get('_sop');
        // eBay may drop the explicit sort parameter on a canonical redirect. Do not infer ordering from the cards.
        if(finalSort&&finalSort!==(searchMode==='best'?'12':'10'))return {ok:false,status:200,page,ms,error:'Search sort changed unexpectedly',errorType:'SORT_MISMATCH',requestedMode:searchMode,actualSort:finalSort};
        return {ok:true,status:200,page,searchMode,sortCode:searchMode==='best'?'12':'10',finalSort:finalSort||null,ms,htmlLength:html.length,...d};
      }
      const data=readItem(html,id);
      if(data.error)return {ok:false,status:200,id,ms,htmlLength:html.length,...data};
      return {ok:true,status:200,id,ms,htmlLength:html.length,...data,observedUTC:new Date().toISOString()};
    }catch(e){return {ok:false,status:null,ms:now()-started,error:e?.name==='AbortError'?'Request timeout':String(e.message||e),errorType:e?.name==='AbortError'?'TIMEOUT':'NETWORK'};}
    finally{clearTimeout(timeout);}
  }
  chrome.runtime.onMessage.addListener((message,sender,sendResponse)=>{
    if(!validTab()||!validSender(sender))return false;
    if(message?.type==='ERFB_PING'){
      sendResponse({ok:true,version:'2.2.1',locationPolicyVersion:LOCATION.VERSION,origin:location.origin,tabUrl:location.href});return false;
    }
    if(message?.type!=='ERFB_FETCH_SEARCH'&&message?.type!=='ERFB_FETCH_ITEM')return false;
    fetchOne(message).then(sendResponse).catch(error=>sendResponse({ok:false,error:String(error),errorType:'BRIDGE_EXCEPTION'}));
    return true;
  });
})();
