'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.join(__dirname,'..');
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
const ctx={};vm.runInNewContext(read('bulk-research/location-policy.js'),ctx);
const LOCATION=ctx.ERFB_BULK_LOCATION;
const rec=(id,location,locationStatus='verified-us',locationPolicyVersion=1)=>({id,location,locationStatus,locationPolicyVersion,title:'Item '+id,price:'$2.50',galleryImages:[]});
test('requires an explicit US country, not currency, site, city or delivery address',()=>{
 for(const x of ['United States','Located in: Mesa, Arizona, United States','United States of America','Dallas, TX, USA'])assert.equal(LOCATION.classify(x).locationStatus,'verified-us',x);
 for(const x of ['Hyderabad, Sindh, Pakistan','Mesa, Arizona','United States, Canada','Ships to United States','US $6.03'])assert.notEqual(LOCATION.classify(x).locationStatus,'verified-us',x);
 assert.equal(LOCATION.classify(null).locationStatus,'unknown');
});
test('requires a current policy version and matching explicit location',()=>{
 assert.equal(LOCATION.isUS(rec('1','United States')),true);
 assert.equal(LOCATION.isUS(rec('2','United States','verified-us',0)),false);
 assert.equal(LOCATION.isUS(rec('3','Pakistan')),false);
 assert.equal(LOCATION.isUS({location:'United States'}),false);
 assert.equal(LOCATION.status(rec('4','Pakistan','excluded')),'excluded');
 const url=LOCATION.applySearch(new URL('https://www.ebay.com/sch/i.html?_sop=10&LH_PrefLoc=2'));
 assert.equal(url.searchParams.get('LH_PrefLoc'),'1');assert.equal(url.searchParams.get('_sop'),'10');
});
test('all Fetch modes skip excluded records and recheck legacy and unknown candidates',()=>{
 const src=read('bulk-research/metrics-service.js');const a=src.indexOf('  function candidateForFetch('),b=src.indexOf('  async function runFetch(',a);
 const candidate=vm.runInNewContext(src.slice(a,b)+';candidateForFetch',{LOCATION});
 const pk=rec('1','Pakistan','excluded'),legacy={id:'2',location:'United States',metricsStatus:'verified',lastFetchAt:1,sold:4,keywords:['books']};
 for(const mode of ['pending','missing','refresh']){
  assert.equal(candidate(pk,{mode}),false);
  assert.equal(candidate(legacy,{mode}),true);
  assert.equal(candidate({id:'3'},{mode}),true);
 }
 assert.equal(candidate(legacy,{mode:'pending',keyword:'poster'}),false);
});
test('Bulk Queue intake independently rejects non-US and unverified IDs, preserving existing cards',async()=>{
 const us=rec('100000000001','Mesa, Arizona, United States'),pk=rec('100000000002','Pakistan','excluded'),pending={id:'100000000003',location:'United States',title:'Legacy'};
 const existing={id:'100000000004',title:'Already in Queue'};let saved=0;
 const c={ERFB_BULK_LOCATION:LOCATION,DB:{allProducts:async()=>[us,pk,pending]},queue:[existing],busy:false,batchRunning:false,queueMutationPending:false,readRegistry:async()=>({}),saveQueue:async()=>{saved++},refreshPublishedCount:async()=>{},selected:null,render:async()=>{},status:()=>{},log:async()=>{},parsePrice:()=> '2.50',galleryFor:()=>[],safeThumb:()=>null,$:()=>({value:'poster'})};
 const src=read('mercari-listing/workspace/queue-service.js'),a=src.indexOf('  async function addIds(');assert.ok(a>=0);
 const addIds=vm.runInNewContext(src.slice(a)+';addIds',c);
 await addIds([pk.id,pending.id,us.id]);assert.equal(saved,1);assert.deepEqual(c.queue.map(x=>x.id),[existing.id,us.id]);assert.equal(c.queue[0],existing);
});
