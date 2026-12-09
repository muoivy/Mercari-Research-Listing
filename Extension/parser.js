/* eBay item parser - works with fetched HTML and with the DOM of an opened item tab. */
(function (global) {
  'use strict';
  const blank = () => ({sold:null,soldIsMinimum:false,watchers:null,watchIsMinimum:false,inCart:null,startDate:null,location:null});
  const tidy = s => String(s ?? '').replace(/\s+/g,' ').trim();
  const number = s => { const n=Number(String(s).replace(/,/g,'')); return Number.isSafeInteger(n)&&n>=0?n:null; };
  const soldRe = /\b([\d,]+)\s+sold\b/i;
  const watchRe = /\b([\d,]+)\s+watchers?\b/i;
  const cartRe = /^in\s+([\d,]+)\s+carts?$/i;
  const exclude = '[class*="recommend" i],[id*="recommend" i],[class*="similar" i],'+
    '[class*="seller-feedback" i],footer,nav,[role="navigation"]';
  function extract(s,re) { const m=tidy(s).match(re); return m?number(m[1]):null; }
  function compactText(root,regex) {
    if (!root) return null;
    for (const el of root.querySelectorAll('span,button,div,p,li')) {
      if (el.closest('script,style,noscript,template,'+exclude)) continue;
      if (el.children.length>2) continue;
      const s=tidy(el.textContent);
      if (s.length>100) continue;
      const found=extract(s,regex);
      if (found!==null) return found;
    }
    return null;
  }
  function cleanLocation(value) {
    const s=tidy(value).replace(/^\s*(?:Located in|Item location|Location)\s*:\s*/i,'');
    if(!s || s.length>150 || /^(?:not specified|unknown|n\/?a|select|location)$/i.test(s)) return null;
    if (/[<>\r\n{}]/.test(s) || /(?:shipping|returns|payment|delivery|estimated between|see details)/i.test(s)) return null;
    return s;
  }
  function parseLocation(doc, source) {
    for (const el of doc.querySelectorAll('.ux-labels-values--shipping .ux-textspans, .ux-labels-values--shipping [class*="SECONDARY"]')) {
      const t=tidy(el.textContent);
      if (/^Located in\s*:/i.test(t)) { const v=cleanLocation(t); if(v) return v; }
    }
    for (const row of doc.querySelectorAll('.ux-labels-values')) {
      const label=tidy(row.querySelector('.ux-labels-values__labels')?.textContent);
      if(!/^(?:item\s*)?location\s*:?$/i.test(label)) continue;
      const v=cleanLocation(row.querySelector('.ux-labels-values__values')?.textContent);
      if(v) return v;
    }
    // Fallback: seller-declared location from the listing-specific embedded model.
    const marker=/"itemLocation"\s*:\s*\{\s*"_type"\s*:\s*"LabelsValues"/g;
    let m;
    while ((m=marker.exec(source)) !== null) {
      const chunk=source.slice(m.index,m.index+1800);
      const values=chunk.match(/"values"\s*:\s*\[\s*\{[\s\S]{0,450}?"text"\s*:\s*"((?:\\.|[^"\\]){1,150})"/);
      if(!values) continue;
      let raw=values[1];
      try {raw=JSON.parse('"'+raw+'"');} catch(_) {continue;}
      const v=cleanLocation(raw);
      if(v) return v;
    }
    return null;
  }
  function parseStartDate(source, id) {
    // Real eBay 2026 SemanticDataModule: listingId is followed by intermediate
    // fields (bidCount, auctionPossible, hasReservePrice) before startDate.
    // Do not require adjacent keys, and NEVER attach another listing's date.
    if (!/^\d{9,15}$/.test(String(id || ''))) return null;
    const moduleMarker = /"SEMANTIC_DATA"\s*:\s*\{\s*"_type"\s*:\s*"SemanticDataModule"/g;
    const idRe = /"listingId"\s*:\s*"(\d{9,15})"/g;
    const dateRe = /"startDate"\s*:\s*\{\s*"value"\s*:\s*"([^"\\]+)"/;
    const dates = new Set();
    let marker;
    while ((marker = moduleMarker.exec(source)) !== null) {
      // Covers the complete semantic listing block without reading unrelated
      // recommendations that appear much later in the response.
      const module = source.slice(marker.index, marker.index + 160000);
      idRe.lastIndex = 0;
      let match;
      while ((match = idRe.exec(module)) !== null) {
        if (match[1] !== String(id)) continue;
        const remaining = module.slice(match.index + match[0].length,
          match.index + match[0].length + 1100);
        const d = dateRe.exec(remaining);
        if (!d) continue;
        // A second listingId before the date means it belongs to another record.
        if (/"listingId"\s*:/.test(remaining.slice(0,d.index))) continue;
        const stamp = Date.parse(d[1]);
        if (Number.isFinite(stamp) && stamp >= Date.UTC(1995,0,1) &&
            stamp <= Date.now() + 86400000) dates.add(new Date(stamp).toISOString());
      }
    }
    // Multiple conflicting candidates are ambiguous; never fabricate a date.
    return dates.size === 1 ? [...dates][0] : null;
  }
  function parseWatchers(doc) {
    // First use item-specific watch controls (including textContent, not aria only).
    const selectors=[
      '.x-watch-heart__watcher-counter',
      '[data-testid="x-watch-heart"]',
      '.x-watch-heart',
      '.x-photos button[aria-label*="watcher" i]',
      '#mainContent button[aria-label*="watcher" i]'
    ];
    for (const selector of selectors) {
      for (const el of doc.querySelectorAll(selector)) {
        if(el.closest(exclude)) continue;
        for (const text of [el.getAttribute('aria-label'),el.getAttribute('title'),el.textContent]) {
          const n=extract(text,watchRe);
          if(n!==null) return {value:n,min:/\d\s*\+\s*watchers?/i.test(tidy(text))};
        }
      }
    }
    // New 2026 layout: e.g. <div class="mA1g"><span class="sh-bold">5 watchers</span></div>
    // Outside #mainContent and outside .x-watch-heart. Do NOT rely on obfuscated CSS classes.
    // Exact-match leaf elements only; ambiguous distinct counts return null.
    const counts=new Set();
    for (const el of doc.querySelectorAll('span,button')) {
      if(el.children.length || el.closest(exclude)) continue;
      const m=tidy(el.textContent).match(/^([\d,]+)(\+?)\s+watchers?$/i);
      if(m) { const n=number(m[1]); if(n!==null) counts.add(`${n}:${m[2]==='+'}`); }
      if(counts.size>1) return null;
    }
    if(counts.size!==1) return null;
    const [n,min]=[...counts][0].split(':');
    return {value:Number(n),min:min==='true'};
  }
  function parseDocument(doc, expectedId, source='') {
    const values=blank();
    const title=tidy(doc.title);
    if (/captcha|robot check|verify you are human|access denied/i.test(title))
      return {blocked:true,values};
    const main=doc.querySelector('#mainContent');
    if (!main) return {blocked:true,values};
    if (!source) {
      // The visible DOM may contain data injected after HTML navigation. Read embedded scripts only.
      for (const script of doc.scripts) {
        if (script.textContent.includes('SEMANTIC_DATA') || script.textContent.includes('"itemLocation"'))
          source += script.textContent + '\n';
      }
    }
    values.location=parseLocation(doc, source);
    values.startDate=parseStartDate(source, String(expectedId||''));
    const watch=parseWatchers(doc);
    values.watchers=watch?.value??null;
    values.watchIsMinimum=!!watch?.min;
    // Sold = explicit purchase/availability signal for the current item; "Last one" is not sold.
    for(const area of main.querySelectorAll('#qtyAvailability,.x-quantity__availability,[data-testid*="quantity" i],[data-testid*="availability" i],.x-quantity,.x-bin-price')) {
      values.sold=extract(area.textContent,soldRe);
      if(values.sold!==null) break;
    }
    if(values.sold===null) values.sold=compactText(main,soldRe);
    // An exact per-item cart signal may appear outside #mainContent (image overlay).
    for(const el of doc.querySelectorAll('.signal.signal--time-sensitive,.x-purchase-options .signal,.x-quantity .signal,[data-testid="item-signal"]')) {
      if(el.closest(exclude)) continue;
      const m=tidy(el.textContent).match(cartRe);
      if(m) {values.inCart=number(m[1]); if(values.inCart!==null) break;}
    }
    return {blocked:false,values};
  }
  function parseMetrics(html, expectedId) {
    return parseDocument(global.ERFB_INERT_HTML.parse(html),expectedId,html);
  }
  // Parse only the visible text within ONE search/category card. This source is
  // already available in the current page, so no HTTP request is required.
  function parseCard(card) {
    const output={sold:null,soldIsMinimum:false,watchers:null,watchIsMinimum:false,
      inCart:null,startDate:null,location:null};
    if(!card || typeof card.innerText!=='string') return output;
    const lines=card.innerText.split(/\r?\n/).map(tidy).filter(Boolean);
    const soldHits=new Map(),watchHits=new Map(),cartHits=new Set(),locations=new Set();
    for(const line of lines) {
      const s=line.match(/^([\d,]+)(\+?)\s+sold$/i);
      if(s) {const n=number(s[1]);if(n!==null)soldHits.set(`${n}:${s[2]}`,{n,min:s[2]==='+'});}
      const w=line.match(/^([\d,]+)(\+?)\s+watchers?$/i);
      if(w) {const n=number(w[1]);if(n!==null)watchHits.set(`${n}:${w[2]}`,{n,min:w[2]==='+'});}
      const c=line.match(/^In\s+([\d,]+)\s+carts?$/i);
      if(c) {const n=number(c[1]);if(n!==null)cartHits.add(n);}
      const loc=line.match(/^Located in\s*:?\s*(.+)$/i);
      if(loc) {const v=cleanLocation(loc[1]);if(v)locations.add(v);}
    }
    // Ambiguous multiple distinct counts/locations in one card: do not guess.
    if(soldHits.size===1) {const x=[...soldHits.values()][0];output.sold=x.n;output.soldIsMinimum=x.min;}
    if(watchHits.size===1) {const x=[...watchHits.values()][0];output.watchers=x.n;output.watchIsMinimum=x.min;}
    if(cartHits.size===1) output.inCart=[...cartHits][0];
    if(locations.size===1) output.location=[...locations][0];
    return output;
  }
  global.EbayRequestFirstParser={parseMetrics,parseDocument,parseCard};
})(globalThis);
