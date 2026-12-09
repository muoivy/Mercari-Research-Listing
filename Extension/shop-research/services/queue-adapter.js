/* Reference staging and explicitly authorized Direct Listing snapshots. Reference price is never source cost. */
(() => {
  'use strict';
  function eligible(p){return p?.detailState==='ready'&&p.galleryComplete===true&&typeof p.description==='string'&&p.referencePrice>0&&Array.isArray(p.assets)&&p.assets.length>0;}
  function prepare(p,mappingId=''){if(!eligible(p))throw Error('Cần đủ thông tin chi tiết trước khi chuẩn bị.');return {schemaVersion:1,id:p.id,shopKey:p.shopKey,reference:{source:'mercari',url:p.url,title:p.title,description:p.description,referencePrice:p.referencePrice,currentPrice:p.currentPrice,originalPrice:p.originalPrice,images:p.assets.map(a=>a.url),condition:p.condition,category:p.category},mappingId:String(mappingId||''),sourceProduct:null,sourcePrice:null,listingPrice:null,state:'needs_source',preparedAt:new Date().toISOString()};}
  function listingRecord(p,mappingId){
    if(!eligible(p))throw Error('Cần đủ Gallery và Description.');
    const PS=globalThis.ERFB_PRODUCT_SOURCE;
    const id=PS.key({source:'mercari',id:p.id});
    const manualProduct=PS.snapshot({source:'mercari',id:p.id,url:p.url,images:p.assets.map(a=>a.url)},id);
    const now=new Date().toISOString();
    return {id,manualProduct,listingMode:'direct',authorizedContent:true,sourceTitle:p.title,title:p.title,description:p.description,referencePrice:p.referencePrice,referenceCategory:p.category||'',referenceCondition:p.condition||'',directCondition:globalThis.MRL_DIRECT?.defaultCondition||'ConditionNew',sourcePrice:null,price:Number(p.referencePrice).toFixed(2),mappingId,photoMode:'all',thumbnailUrl:manualProduct.images[0],galleryCount:Math.min(12,manualProduct.images.length),state:'queued',addedAt:now,updatedAt:now};
  }
  globalThis.MRL_SHOP_HANDOFF=Object.freeze({eligible,prepare,listingRecord});
})();
