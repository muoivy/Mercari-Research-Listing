/* Shared listing identity / verified manual gallery snapshot. Legacy eBay keys stay numeric. */
(() => {
  'use strict';
  const amazonHosts=new Set(['m.media-amazon.com','images-na.ssl-images-amazon.com','images-eu.ssl-images-amazon.com','images.amazon.com']);
  const ebayId=/^\d{9,15}$/,asin=/^[A-Z0-9]{10}$/;
  const source=id=>ebayId.test(String(id))?'ebay':/^amazon:[A-Z0-9]{10}$/.test(String(id))?'amazon':/^mercari:m\d{8,15}$/.test(String(id))?'mercari':null;
  const sourceId=id=>source(id)==='amazon'?String(id).slice(7):source(id)==='mercari'?String(id).slice(8):String(id);
  const key=p=>p?.source==='amazon'&&asin.test(p.id)?'amazon:'+p.id:p?.source==='ebay'&&ebayId.test(p.id)?String(p.id):p?.source==='mercari'&&/^m\d{8,15}$/.test(p.id)?'mercari:'+p.id:null;
  function imageURL(raw,src){
    if(typeof raw!=='string'||raw.length>4096)return '';
    try{const u=new URL(raw);if(u.protocol!=='https:'||u.username||u.password||u.port)return '';
      const ok=src==='amazon'?amazonHosts.has(u.hostname)&&/\/images\/I\/[^/]+\.(?:jpe?g|png|webp|avif|gif)$/i.test(u.pathname):src==='mercari'?u.hostname==='u-mercari-images.mercdn.net'&&/^\/(?:thumb\/)?photos\/m\d{8,15}_\d+\.(?:jpe?g|png|webp)$/i.test(u.pathname):src==='ebay'&&/(^|\.)ebayimg\.com$/i.test(u.hostname)&&/^\/(?:images\/[gi]\/|thumbs\/images\/g\/|00\/s\/)/i.test(u.pathname);
      return ok?u.href:'';
    }catch{return '';}
  }
  function canonical(id){return source(id)==='amazon'?'https://www.amazon.com/dp/'+sourceId(id):source(id)==='ebay'?'https://www.ebay.com/itm/'+id:source(id)==='mercari'?'https://www.mercari.com/us/item/'+sourceId(id)+'/':'';}
  function snapshot(p,id){
    if(!source(id)||key(p)!==id)throw new Error('Invalid manual product identity.');
    let url=canonical(id);try{const u=new URL(p.url);if((p.source==='mercari'?u.origin+u.pathname.replace(/\/?$/,'/'):u.origin+u.pathname)!==url||u.username||u.password||u.port)throw Error();const v=u.searchParams.get('var');if(p.source==='ebay'&&ebayId.test(v||''))url+='?var='+v;}catch{throw new Error('Invalid manual product URL.');}
    if(!Array.isArray(p.images)||!p.images.length||p.images.length>40)throw new Error('Invalid manual product gallery.');
    const images=[...new Set(p.images.map(u=>imageURL(u,p.source)))];if(p.source==='mercari'&&images.some(u=>!u||!new URL(u).pathname.split('/').pop().startsWith(p.id+'_')))throw new Error('Gallery belongs to a different Mercari item.');if(images.includes(''))throw new Error('Invalid manual product gallery URL.');
    return {source:p.source,id:p.id,url,images};
  }
  function manualImages(item){return snapshot(item.manualProduct,item.id).images.slice(0,12);}
  const api=Object.freeze({source,sourceId,key,validId:id=>!!source(id),imageURL,canonical,snapshot,manualImages});
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else globalThis.ERFB_PRODUCT_SOURCE=api;
})();
