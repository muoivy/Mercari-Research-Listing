/* Pure filtering and selection model. */
(() => {
  'use strict';
  function filter(products,f={}){const query=String(f.query||'').trim().toLowerCase(),min=f.min===''||f.min==null?null:Number(f.min),max=f.max===''||f.max==null?null:Number(f.max);if(min!==null&&max!==null&&min>max)throw Error('Giá từ không được lớn hơn giá đến.');return products.filter(p=>(!f.shop||p.shopKey===f.shop)&&(!query||(p.title+' '+p.id).toLowerCase().includes(query))&&(!f.status||p.status===f.status)&&(!f.detail||p.detailState===f.detail)&&(!f.staged||f.staged.has(p.id))&&(min===null||p.referencePrice!==null&&p.referencePrice>=min)&&(max===null||p.referencePrice!==null&&p.referencePrice<=max)).sort((a,b)=>{switch(f.sort){case 'priceAsc':return (a.referencePrice??Infinity)-(b.referencePrice??Infinity);case 'priceDesc':return (b.referencePrice??-Infinity)-(a.referencePrice??-Infinity);case 'title':return a.title.localeCompare(b.title);case 'photos':return (b.assets?.length||0)-(a.assets?.length||0);default:return String(b.lastSeenAt).localeCompare(String(a.lastSeenAt))||a.id.localeCompare(b.id);}});}
  globalThis.MRL_SHOP_LIBRARY=Object.freeze({filter});
})();
