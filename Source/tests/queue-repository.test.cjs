'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const read=name=>fs.readFileSync(path.join(__dirname,'../mercari-listing/queue/',name),'utf8');
const code=read('queue-contract.js')+'\n'+read('queue-repository.js');
const Q='erfb_mercari_queue_v1',E='erfb_mercari_engine_v300',U='erfb_mercari_queue_last_clear_v1',M='erfb_mercari_mappings_v1';
function harness(initial={}){
 const store=structuredClone(initial);let listener;
 const chrome={runtime:{getURL:p=>'chrome-extension://mock/'+p,onMessage:{addListener:f=>listener=f}},storage:{local:{get:async keys=>Object.fromEntries((Array.isArray(keys)?keys:[keys]).filter(k=>Object.hasOwn(store,k)).map(k=>[k,structuredClone(store[k])])),set:async value=>{await new Promise(r=>setTimeout(r,2));Object.assign(store,structuredClone(value));}}}};
 const ctx={chrome};vm.runInNewContext(code,ctx);
 const send=(message,url='chrome-extension://mock/dashboard.html')=>new Promise(resolve=>listener(message,{url},resolve));
 const client=()=>{const sandbox={chrome:{runtime:{sendMessage:m=>send(m)}}};vm.runInNewContext(read('queue-contract.js')+'\n'+read('queue-client.js'),sandbox);return sandbox.ERFB_QUEUE_CLIENT;};
 const a=client(),b={...client(),patch:ctx.ERFB_QUEUE_REPOSITORY.patch};return {store,a,b,send};
}
const row={id:'307305462513',title:'Source title',price:'20',sourcePrice:10,state:'queued'};
test('concurrent Dashboard snapshots: only the current writer succeeds, no silent overwrite',async()=>{
 const h=harness({[Q]:[row]});const r=await Promise.allSettled([h.a.commit([row],[{...row,price:'25'}]),h.b.commit([row],[{...row,title:'Another title'}])]);
 assert.equal(r.filter(x=>x.status==='fulfilled').length,1);assert.match(r[1].reason.message,/QUEUE_CONFLICT/);assert.equal(h.store[Q][0].price,'25');assert.equal(h.store[Q][0].sourcePrice,10);
});
test('worker patch reads the latest snapshot and preserves user edits and other products',async()=>{
 const h=harness({[Q]:[row]});const added={id:'307305462514',title:'New row'};await Promise.all([h.a.commit([row],[{...row,price:'30'},added]),h.b.patch(row.id,{state:'published-confirmed'})]);
 assert.equal(h.store[Q][0].price,'30');assert.equal(h.store[Q][0].state,'published-confirmed');assert.deepEqual(h.store[Q][1],added);
 await assert.rejects(h.a.commit([{...row,price:'30'},added],[]),/QUEUE_CONFLICT/);
});
test('active worker blocks UI mutation but allows no-op and worker status patch',async()=>{
 const h=harness({[Q]:[row],[E]:{status:'running'}});await h.a.commit([row],[row]);await assert.rejects(h.a.commit([row],[]),/Engine/);await h.b.patch(row.id,{state:'preparing'});assert.equal(h.store[Q][0].state,'preparing');
});
test('clear + undo and mapping updates use atomic guarded writes; stale undo cannot replace latest backup',async()=>{
 const h=harness({[Q]:[row],[M]:{poster:{name:'Poster'}}});const backup={items:[row]};await h.a.commit([row],[],{[U]:backup});assert.deepEqual(h.store[Q],[]);assert.deepEqual(h.store[U],backup);
 await assert.rejects(h.b.commit([],[row],{[U]:null},{undo:{items:[]}}),/QUEUE_CONFLICT/);await h.a.commit([],[row],{[U]:null},{undo:backup});
 await assert.rejects(h.b.commit([row],[row],{[M]:{}},{maps:{}}),/QUEUE_CONFLICT/);assert.deepEqual(h.store[M],{poster:{name:'Poster'}});
});
test('storage object key reordering is not a conflict; row ordering remains significant',async()=>{
 const h=harness({[Q]:[row]});const reordered=Object.fromEntries(Object.entries(row).reverse());await h.a.commit([reordered],[{...row,price:'31'}]);assert.equal(h.store[Q][0].price,'31');assert.equal(h.a.same([1,2],[2,1]),false);
});

test('worker rejects a non-dashboard sender and unrelated storage keys',async()=>{const h=harness({[Q]:[row]});const request={type:'MRL_QUEUE_COMMIT',expected:[row],next:[],extra:{},guard:{}};assert.equal((await h.send(request,'https://www.amazon.com/dp/B000000001')).ok,false);assert.equal((await h.send({...request,extra:{manual_research_products:{}}})).ok,false);assert.deepEqual(h.store[Q],[row]);});

const profile=(id)=>({id,name:'New '+id,template:'New Template',carrier:'USPS Ground Advantage',weightOz:8,expectedShipsFrom:'64093',noBrand:false,conditionNew:false,fitsInShoebox:false,overwrite:false,requiresSize:false,freeShippingYes:true,categoryPath:''});
test('createMapping appends only the new ID without changing any existing profile, Queue, undo or registry',async()=>{
 const registry='erfb_mercari_publish_registry_v1';
 const initial={[Q]:[{...row,mappingId:'custom'}],[M]:{custom:{id:'custom',name:'Old profile',extra:'preserve'}},[U]:{items:[row]},[registry]:{entries:{}}};
 const h=harness(initial);const next=await h.a.createMapping(initial[M],profile('new-book'));
 assert.deepEqual(JSON.parse(JSON.stringify(next)),{...initial[M],'new-book':profile('new-book')});
 assert.deepEqual(h.store,{...initial,[M]:{...initial[M],'new-book':profile('new-book')}});
});
test('createMapping rejects built-ins even before initial Mapping storage, duplicate and reserved IDs',async()=>{
 const h=harness({[Q]:[row]});
 for(const id of ['poster','tshirt','__proto__','constructor','prototype'])await assert.rejects(h.a.createMapping(null,profile(id)),/Mapping/);
 assert.equal(h.store[M],undefined);await h.a.createMapping(null,profile('new-book'));
 await assert.rejects(h.a.createMapping(h.store[M],profile('new-book')),/đã tồn tại/);
 assert.deepEqual(h.store[Q],[row]);assert.equal(Object.keys(h.store[M]).length,1);
});
test('concurrent create requests cannot overwrite a new profile; active engine and non-dashboard sender are rejected',async()=>{
 const h=harness({[Q]:[row]});const result=await Promise.allSettled([h.a.createMapping(null,profile('new-a')),h.b.createMapping(null,profile('new-b'))]);
 assert.equal(result.filter(r=>r.status==='fulfilled').length,1);assert.match(result[1].reason.message,/QUEUE_CONFLICT/);
 const saved=structuredClone(h.store[M]);await h.b.createMapping(saved,profile('new-b'));assert.deepEqual(Object.keys(h.store[M]),['new-a','new-b']);
 h.store[E]={status:'running'};await assert.rejects(h.a.createMapping(h.store[M],profile('new-c')),/Engine/);
 const response=await h.send({type:'MRL_MAPPING_CREATE',expectedMaps:h.store[M],profile:profile('new-c')},'https://www.amazon.com/dp/B000000001');assert.equal(response.ok,false);
 assert.deepEqual(h.store[Q],[row]);assert.deepEqual(Object.keys(h.store[M]),['new-a','new-b']);
});
