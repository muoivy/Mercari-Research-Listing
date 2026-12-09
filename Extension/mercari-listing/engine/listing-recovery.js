/* Explicit recovery of unresolved publish attempts. Called under both worker locks. */
(() => {
  'use strict';
  const QUEUE='erfb_mercari_queue_v1',ENGINE='erfb_mercari_engine_v300';
  const deny=error=>({changed:false,response:{ok:false,error}});
  const active=engine=>['running','stopping'].includes(engine?.status);
  const paused=engine=>['paused','paused-attention'].includes(engine?.status);
  async function readContext(){
    const stored=await chrome.storage.local.get([QUEUE,ENGINE]);
    return {engine:stored[ENGINE],queue:Array.isArray(stored[QUEUE])?stored[QUEUE]:[]};
  }
  function successEvidence(item,record,parseResult){
    return ['published-confirmed','published-url-observed','draft-navigation-observed','draft-verified'].includes(item.state)||
      item.mercariId||item.lastConfirmationUrl||item.publishedAt||parseResult(item.lastResultUrl)||
      record?.mercariId||record?.confirmationUrl||record?.liveUrl||
      /mercari\.com\/(?:sell\/confirmation|(?:us\/)?item)\/m\d+/i.test(String(item.lastError||'').replace(/\\([:.\/])/g,'$1'));
  }
  // Both single and multi-card actions use the exact same eligibility checks.
  function check(request,id,existing,context,tabs,parseResult){
    if(existing?.status==='confirmed')return 'Already published. No duplicate publication.';
    if(existing?.status!=='pending'||!existing.attemptId||existing.attemptId!==request.expectedAttemptId)return 'Publish record changed or is not pending. Refresh Dashboard.';
    if(active(context.engine))return 'Engine is running. Stop it safely or wait for the batch to finish.';
    if(paused(context.engine)&&Array.isArray(context.engine.items)&&context.engine.items.slice(Math.max(0,Number(context.engine.index)||0)).some(x=>String(x.id)===id))return 'This item is still in the unfinished part of the paused batch. Inspect that batch before authorizing a new attempt.';
    const item=context.queue.find(x=>String(x.id)===id);
    if(!item)return 'Item is no longer in Listing Queue.';
    if(!globalThis.ERFB_QUEUE_REPOSITORY.same(item,request.expectedItem))return 'QUEUE_CONFLICT: Item changed. Refresh Dashboard and inspect the current result.';
    if(successEvidence(item,existing,parseResult))return 'Existing result evidence must be reconciled, not retried.';
    if(Number.isSafeInteger(existing.tabId)&&tabs.has(existing.tabId))return 'Previous publish tab (#'+existing.tabId+') is still open. Inspect the result on Mercari and close the old listing tab before retrying.';
    return null;
  }
  function reset(request,id,entries,context,now){
    const existing=entries[id],index=context.queue.findIndex(x=>String(x.id)===id),item=context.queue[index];
    entries[id]={...existing,status:'retry-authorized',reviewedAt:now,reason:'user-confirmed-not-listed'};
    const next={...item,state:'queued',lastError:null,updatedAt:now};
    for(const key of ['publishAttemptId','lastResultUrl','lastConfirmationUrl','mercariId','publishedAt','finishedAt','preparedAt'])delete next[key];
    context.queue[index]=next;
    return {itemId:id,previousAttemptId:request.expectedAttemptId,entry:entries[id],item:next};
  }
  async function openTabIds(){return new Set((await chrome.tabs.query({})).map(t=>t.id));}
  async function authorize(message,entries,id,existing,now,parseResult){
    if(message.confirmedNotListed!==true)return deny('Confirm that the product is not listed or saved in Drafts first.');
    const context=await readContext();
    const tabs=Number.isSafeInteger(existing?.tabId)?await openTabIds():new Set();
    const error=check(message,id,existing,context,tabs,parseResult);if(error)return deny(error);
    const result=reset(message,id,entries,context,now);
    return {changed:true,queue:context.queue,response:{ok:true,entry:result.entry,item:result.item}};
  }
  async function authorizeMany(message,entries,now,parseResult){
    if(message.confirmedNotListed!==true)return deny('Confirm that the selected products are not listed or saved in Drafts first.');
    const requests=message.items;
    if(!Array.isArray(requests)||!requests.length||requests.length>10000)return deny('Select 1-10000 cards for Relisting.');
    const context=await readContext();
    // Bulk Relisting will start a new job, so never replace an unfinished paused job.
    if(active(context.engine)||paused(context.engine))return deny('Finish the current batch before starting Relisting.');
    const tabs=await openTabIds(),seen=new Set(),authorized=[],skipped=[];
    for(const request of requests){
      const id=String(request?.itemId||'');
      if(!globalThis.ERFB_PRODUCT_SOURCE.validId(id)){skipped.push({itemId:id,error:'Invalid source item ID.'});continue;}
      if(seen.has(id)){skipped.push({itemId:id,error:'Duplicate selection.'});continue;}seen.add(id);
      const error=check(request,id,entries[id],context,tabs,parseResult);
      if(error){skipped.push({itemId:id,error});continue;}
      const result=reset(request,id,entries,context,now);
      authorized.push({itemId:id,previousAttemptId:result.previousAttemptId});
    }
    // One atomic storage write for all allowed cards; others are not changed.
    return {changed:authorized.length>0,queue:context.queue,response:{ok:true,authorized,skipped}};
  }
  globalThis.ERFB_LISTING_RECOVERY=Object.freeze({authorize,authorizeMany});
})();
