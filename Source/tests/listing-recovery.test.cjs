'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..');
const Q='erfb_mercari_queue_v1',R='erfb_mercari_publish_registry_v1',E='erfb_mercari_engine_v300';
const id='318829292923',id2='226679578801',id3='256482830491';
const attempt='batch-attempt-1234';
const old={id,title:'Doormat',sourcePrice:7.49,price:'30.83',mappingId:'doormat',photoMode:'all',galleryCount:4,state:'needs-review',publishAttemptId:attempt,lastError:'Submission not confirmed within 115s',lastResultUrl:null};
const other={...old,id:id2,title:'Other doormat',publishAttemptId:'batch-attempt-2222'};
const published={id:id3,state:'published-confirmed',title:'Book'};
const pending={itemId:id,status:'pending',attemptId:attempt,tabId:14,startedAt:'2026-12-01T00:00:00Z'};
function setup({engine={status:'completed-with-review',index:2,items:[{id},{id:id2}]},tabs=[],item=old,entry=pending}={}){
 const storage=structuredClone({[Q]:[item,other,published],[R]:{version:1,entries:{[id]:entry,[id2]:{...pending,itemId:id2,attemptId:other.publishAttemptId,tabId:15},[id3]:{status:'confirmed',mercariId:'m1234'}}},[E]:engine,unrelated:{keep:true}}),writes=[],listeners=[];
 const chrome={runtime:{getURL:p=>'chrome-extension://mock/'+p,onMessage:{addListener:f=>listeners.push(f)}},storage:{local:{get:async keys=>Object.fromEntries((Array.isArray(keys)?keys:[keys]).filter(k=>Object.hasOwn(storage,k)).map(k=>[k,structuredClone(storage[k])])),set:async data=>{writes.push(structuredClone(data));Object.assign(storage,structuredClone(data));}}},tabs:{query:async()=>structuredClone(tabs),onUpdated:{addListener(){}}}};
 const ctx={chrome,URL,console};
 for(const f of ['product-source.js','mercari-background.js','mercari-listing/queue/queue-contract.js','mercari-listing/queue/queue-repository.js','mercari-listing/engine/listing-recovery.js'])vm.runInNewContext(fs.readFileSync(path.join(root,f),'utf8'),ctx,{filename:f});
 const msg={type:'MLT_REGISTRY_AUTHORIZE_RETRY',itemId:id,expectedAttemptId:attempt,expectedItem:structuredClone(item),confirmedNotListed:true};
 async function send(m=msg,url='chrome-extension://mock/dashboard.html'){
   for(const f of listeners){let handled,called=false;const p=new Promise(resolve=>{handled=f(m,{url},value=>{called=true;resolve(value);});});if(handled||called)return p;}
   throw new Error('No handler');
 }
 return {storage,writes,msg,send,action:ctx.ERFB_REGISTRY_ACTION,lock:ctx.ERFB_QUEUE_REPOSITORY.locked};
}
test('explicit retry unlocks one pending card; preserves data, old attempt and other records; new reservation works normally',async()=>{
 const h=setup(),before=structuredClone(h.storage);
 const r=await h.send();assert.equal(r.ok,true,r.error);assert.equal(h.storage[R].entries[id].status,'retry-authorized');assert.equal(h.storage[R].entries[id].attemptId,attempt);
 const a=h.storage[Q][0];assert.equal(a.state,'queued');assert.equal(a.lastError,null);assert.equal(a.publishAttemptId,undefined);for(const k of ['title','sourcePrice','price','mappingId','photoMode','galleryCount'])assert.equal(a[k],old[k]);
 assert.deepEqual(h.storage[Q].slice(1),before[Q].slice(1));assert.deepEqual(h.storage[R].entries[id2],before[R].entries[id2]);assert.deepEqual(h.storage[R].entries[id3],before[R].entries[id3]);assert.deepEqual(h.storage[E],before[E]);assert.deepEqual(h.storage.unrelated,before.unrelated);
 const changes=h.writes.filter(w=>w[Q]||w[R]);assert.equal(changes.length,1);assert.ok(changes[0][Q]&&changes[0][R]);
 assert.equal((await h.send()).ok,false);
 const newAttempt='batch-attempt-5678';assert.equal((await h.action({type:'MLT_REGISTRY_RESERVE',itemId:id,attemptId:newAttempt,tabId:20})).ok,true);
 assert.equal(h.storage[R].entries[id].previousReviewedAttempt.attemptId,attempt);
 assert.equal((await h.action({type:'MLT_REGISTRY_RESERVE',itemId:id,attemptId:'batch-other-0000',tabId:21})).ok,false);
 assert.equal((await h.action({type:'MLT_REGISTRY_CONFIRM',itemId:id,attemptId:newAttempt,confirmationUrl:'https://www.mercari.com/sell/confirmation/m123456/'})).ok,true);
 assert.equal(h.storage[R].entries[id].status,'confirmed');assert.equal(h.storage[R].entries[id].previousReviewedAttempt.attemptId,attempt);
 assert.equal((await h.send()).ok,false);
});
test('retry requires explicit user confirmation, matching attempt, current card and dashboard sender',async()=>{
 const h=setup(),before=structuredClone(h.storage);
 for(const m of [{...h.msg,confirmedNotListed:false},{...h.msg,expectedAttemptId:'stale'},{...h.msg,expectedItem:{...old,title:'stale'}},{...h.msg,itemId:'invalid'}])assert.equal((await h.send(m)).ok,false);
 assert.equal((await h.send(h.msg,'https://www.mercari.com/sell/')).ok,false);assert.deepEqual(h.storage,before);assert.equal(h.writes.length,0);
});
test('active and unfinished paused batches refuse recovery; previously skipped paused item is allowed',async()=>{
 for(const status of ['running','stopping','paused','paused-attention']){
  const h=setup({engine:{status,index:0,items:[{id},{id:id2}]}});assert.equal((await h.send()).ok,false,status);assert.equal(h.writes.length,0);
 }
 const h=setup({engine:{status:'paused-attention',index:1,items:[{id},{id:id2}]}});assert.equal((await h.send()).ok,true);
});
test('open old tab and known success evidence refuse retry, confirmed registry is immutable',async()=>{
 for(const options of [{tabs:[{id:14,url:'https://www.mercari.com/sell/'}]},{item:{...old,lastResultUrl:'https://www.mercari.com/us/item/m1234/'}},{item:{...old,lastError:'Observed https://www.mercari.com/sell/confirmation/m1234/'}},{item:{...old,state:'published-confirmed'}},{entry:{...pending,status:'confirmed'}}]){
  const h=setup(options);assert.equal((await h.send()).ok,false,JSON.stringify(options));assert.equal(h.writes.length,0);
 }
});
test('concurrent manual retry and a late confirm are serialized and never overwrite confirmed data',async()=>{
 const h=setup();const c={type:'MLT_REGISTRY_CONFIRM',itemId:id,attemptId:attempt,confirmationUrl:'https://www.mercari.com/sell/confirmation/m9876/'};
 const confirmed=h.action(c);const retry=h.send();const [a,b]=await Promise.all([confirmed,retry]);assert.equal(a.ok,true);assert.equal(b.ok,false);assert.equal(h.storage[R].entries[id].status,'confirmed');assert.deepEqual(h.storage[Q][0],old);
});

test('late confirmation for the old attempt before a new reservation wins over manual authorization',async()=>{
 const h=setup();assert.equal((await h.send()).ok,true);
 const late=await h.action({type:'MLT_REGISTRY_CONFIRM',itemId:id,attemptId:attempt,confirmationUrl:'https://www.mercari.com/sell/confirmation/m9876/'});
 assert.equal(late.ok,true);assert.equal(h.storage[R].entries[id].status,'confirmed');
 assert.equal((await h.action({type:'MLT_REGISTRY_RESERVE',itemId:id,attemptId:'batch-new-123456',tabId:22})).ok,false);
});

function bulk(h,ids=[id,id2,id3]){
 return {type:'MLT_REGISTRY_AUTHORIZE_RETRY_MANY',confirmedNotListed:true,items:ids.map(itemId=>({itemId,expectedAttemptId:h.storage[R].entries[itemId]?.attemptId,expectedItem:structuredClone(h.storage[Q].find(a=>a.id===itemId))}))};
}
test('bulk relisting authorizes both selected pending attempts in one write; confirmed and ordinary queued cards stay untouched',async()=>{
 const h=setup(),ordinary='256482830492';h.storage[Q].push({id:ordinary,state:'queued',title:'Never run'});
 const before=structuredClone(h.storage),m=bulk(h,[id,id2,id3,ordinary,id]);
 const r=await h.send(m);assert.equal(r.ok,true,r.error);assert.deepEqual(Array.from(r.authorized,a=>a.itemId),[id,id2]);assert.equal(r.skipped.length,3);
 assert.equal(h.storage[Q][0].state,'queued');assert.equal(h.storage[Q][1].state,'queued');assert.deepEqual(h.storage[Q].slice(2),before[Q].slice(2));
 for(const k of [id,id2])assert.equal(h.storage[R].entries[k].status,'retry-authorized');
 assert.deepEqual(h.storage[R].entries[id3],before[R].entries[id3]);assert.deepEqual(h.storage[E],before[E]);
 const changes=h.writes.filter(w=>w[Q]||w[R]);assert.equal(changes.length,1);assert.ok(changes[0][Q]&&changes[0][R]);
 const again=await h.send(m);assert.equal(again.authorized.length,0);assert.equal(h.writes.filter(w=>w[Q]||w[R]).length,1);
});
test('bulk relisting skips open tabs, changed cards and result evidence without resetting their data',async()=>{
 const h=setup({tabs:[{id:14,url:'https://www.mercari.com/sell/'}]});const before=structuredClone(h.storage);
 const r=await h.send(bulk(h));assert.deepEqual(Array.from(r.authorized,a=>a.itemId),[id2]);assert.match(r.skipped.find(a=>a.itemId===id).error,/still open/);
 assert.deepEqual(h.storage[Q][0],before[Q][0]);assert.deepEqual(h.storage[R].entries[id],before[R].entries[id]);
 for(const item of [{...old,lastResultUrl:'https://www.mercari.com/us/item/m1234/'},{...old,state:'draft-verified'},{...old,publishedAt:'2026-12-01T00:00:00Z'}]){
   const z=setup({item});const b=structuredClone(z.storage);const rr=await z.send(bulk(z,[id]));assert.equal(rr.authorized.length,0);assert.deepEqual(z.storage[Q],b[Q]);assert.deepEqual(z.storage[R],b[R]);
 }
 const stale=setup(),m=bulk(stale,[id]);stale.storage[Q][0].price='99';const rr=await stale.send(m);assert.equal(rr.authorized.length,0);assert.match(rr.skipped[0].error,/QUEUE_CONFLICT/);
});
test('bulk relisting refuses confirmation missing, wrong sender, running and paused jobs',async()=>{
 for(const state of ['running','stopping','paused','paused-attention']){
  const h=setup({engine:{status:state,index:2,items:[{id},{id:id2}]}});const b=structuredClone(h.storage);assert.equal((await h.send(bulk(h))).ok,false);assert.deepEqual(h.storage,b);
 }
 const h=setup(),b=structuredClone(h.storage),m=bulk(h);assert.equal((await h.send({...m,confirmedNotListed:false})).ok,false);assert.equal((await h.send(m,'https://www.mercari.com/sell/')).ok,false);assert.deepEqual(h.storage,b);
});
test('late confirmation wins before and after bulk authorization, protecting the old successful listing',async()=>{
 const h=setup(),m=bulk(h,[id,id2]);const c={type:'MLT_REGISTRY_CONFIRM',itemId:id,attemptId:attempt,confirmationUrl:'https://www.mercari.com/sell/confirmation/m9876/'};
 const [confirmed,r]=await Promise.all([h.action(c),h.send(m)]);assert.equal(confirmed.ok,true);assert.deepEqual(Array.from(r.authorized,a=>a.itemId),[id2]);assert.equal(h.storage[R].entries[id].status,'confirmed');
 const late=await h.action({...c,itemId:id2,attemptId:other.publishAttemptId,confirmationUrl:'https://www.mercari.com/sell/confirmation/m9877/'});assert.equal(late.ok,true);
 for(const itemId of [id,id2])assert.equal((await h.action({type:'MLT_REGISTRY_RESERVE',itemId,attemptId:'batch-new-987654',tabId:22})).ok,false);
});
