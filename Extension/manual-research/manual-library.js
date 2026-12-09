/* Read-only adapter for the existing schemaVersion:1 manual product JSON. */
(() => {
  'use strict';
  const KEY='manual_research_products';
  const PS=typeof module!=='undefined'&&module.exports?require('../product-source.js'):globalThis.ERFB_PRODUCT_SOURCE;
  const imageURL=(raw,source)=>PS.imageURL(raw,source)||null;
  const key=p=>`${p.source}:${p.id}`;
  function parse(raw){
    if(raw===undefined)return {products:[],invalid:0};
    if(raw?.schemaVersion!==1||!Array.isArray(raw.products))throw new Error('JSON nội bộ không đúng schemaVersion 1. Dữ liệu gốc không bị thay đổi.');
    const records=new Map();let invalid=0;
    for(const p of raw.products){
      if(!p||!['amazon','ebay'].includes(p.source)||typeof p.id!=='string'||!(p.source==='amazon'?/^[A-Z0-9]{10}$/:/^\d{9,15}$/).test(p.id)||typeof p.title!=='string'||!p.title.trim()||typeof p.price!=='number'||!Number.isFinite(p.price)||p.price<=0||p.currency!=='USD'||!Array.isArray(p.images)) {invalid++;continue;}
      const canonical=p.source==='amazon'?`https://www.amazon.com/dp/${p.id}`:`https://www.ebay.com/itm/${p.id}`;
      let url=canonical;
      if(p.source==='ebay')try{const u=new URL(p.url);const v=u.searchParams.get('var');if(u.origin+u.pathname===canonical&&/^\d{9,15}$/.test(v||''))url+='?var='+v;}catch{}
      const images=[...new Set(p.images.map(u=>imageURL(u,p.source)).filter(Boolean))];
      const capturedAt=typeof p.capturedAt==='string'&&Number.isFinite(Date.parse(p.capturedAt))?p.capturedAt:null;
      // View model only; keep the stored product untouched. Invalid records are reported, not erased.
      const row={source:p.source,id:p.id,url,title:p.title,price:p.price,currency:'USD',images,capturedAt};
      if(records.has(key(row))){invalid++;const prev=records.get(key(row));if((Date.parse(prev.capturedAt)||0)>(Date.parse(row.capturedAt)||0))continue;}
      records.set(key(row),row);
    }
    return {products:[...records.values()],invalid};
  }
  function filter(products,{query='',source='all',min='',max='',sort='newest'}={}){
    const q=query.trim().toLowerCase();
    const lo=min===''?-Infinity:Number(min),hi=max===''?Infinity:Number(max);
    if(Number.isNaN(lo)||Number.isNaN(hi)||lo>hi)return [];
    const time=p=>Date.parse(p.capturedAt)||0;
    const cmp={newest:(a,b)=>time(b)-time(a),oldest:(a,b)=>time(a)-time(b),priceAsc:(a,b)=>a.price-b.price,priceDesc:(a,b)=>b.price-a.price,title:(a,b)=>a.title.localeCompare(b.title,'en'),images:(a,b)=>b.images.length-a.images.length}[sort]||((a,b)=>time(b)-time(a));
    return products.filter(p=>(source==='all'||p.source===source)&&(!q||`${p.title} ${p.id} ${p.url}`.toLowerCase().includes(q))&&p.price>=lo&&p.price<=hi).sort((a,b)=>cmp(a,b)||key(a).localeCompare(key(b)));
  }
  function stats(products){return {total:products.length,amazon:products.filter(p=>p.source==='amazon').length,ebay:products.filter(p=>p.source==='ebay').length,images:products.reduce((n,p)=>n+p.images.length,0)};}
  function status(p,queueIds,registry){
    const id=PS.key(p),entry=registry[id];
    if(entry?.status==='confirmed')return 'published';
    if(entry?.status==='pending')return 'pending';
    if(queueIds.has(id))return 'queued';
    return p.images.length?'new':'invalid';
  }
  const eligible=(p,queueIds,registry)=>status(p,queueIds,registry)==='new';
  const api=Object.freeze({KEY,key,parse,filter,stats,status,eligible});
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  else globalThis.ERFB_MANUAL_LIBRARY=api;
})();
