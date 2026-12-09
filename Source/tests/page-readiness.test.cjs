'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const context={URL,Date};vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../mercari-listing/engine/page-readiness.js'),'utf8'),context);
const ready={hydrated:true,formReady:true,hasShipsFrom:true,pristine:true,zip:'30577',path:'/sell/'};
const missing={hydrated:false,hasShipsFrom:false,pristine:true,path:'/sell/',pageProblem:'not-found'};
function setup({probe,getTab,abort,reloads=0,checkRuntime,allowFilled=false,allowReload=true}={}){
  let elapsed=0,reloaded=0;const recorded=[],events=[];
  const options={getTab:getTab|| (async()=>({url:'https://www.mercari.com/sell/',status:'complete'})),probe:async()=>probe?.(reloaded,elapsed),
    reload:async()=>{reloaded++;},checkAbort:abort|| (async()=>{}),recordReload:async n=>recorded.push(n),report:async(code,data)=>events.push({code,data}),zip:'30577',reloads,checkRuntime,allowFilled,allowReload,clock:()=>elapsed,sleep:async ms=>{elapsed+=ms;}};
  return {run:()=>context.ERFB_CREATE_PAGE.ensure(options),recorded,events,get reloaded(){return reloaded;},get elapsed(){return elapsed;}};
}
test('Create Listing: 404 twice, then hydrated form; reload budget persisted',async()=>{
  const t=setup({probe:n=>n<2?missing:ready});assert.equal((await t.run()).zip,'30577');assert.equal(t.reloaded,2);assert.deepEqual(t.recorded,[1,2]);assert.ok(t.events.some(e=>e.code==='ENGINE_CREATE_PAGE_READY'));
});
test('Create Listing: a complete tab is not enough; wait for hydration without reload',async()=>{
  const t=setup({probe:(_n,ms)=>ms<3200?{...missing,pageProblem:null}:ready});assert.equal((await t.run()).hydrated,true);assert.equal(t.reloaded,0);assert.equal(t.elapsed,3200);
});
test('Create Listing: missing content response cannot prove pristine form; pause without reload',async()=>{
  const t=setup({probe:()=>{throw Error('No receiver');}});await assert.rejects(t.run(),/Cannot verify an empty/);assert.equal(t.reloaded,0);assert.ok(t.elapsed>=13000);
});
test('Create Listing: repeated 404 is bounded; budget remains exhausted on resume',async()=>{
  const t=setup({probe:()=>missing});await assert.rejects(t.run(),/after 3 reloads/);assert.equal(t.reloaded,3);assert.deepEqual(t.recorded,[1,2,3]);
  const resumed=setup({probe:()=>missing,reloads:3});await assert.rejects(resumed.run(),/after 3 reloads/);assert.equal(resumed.reloaded,0);
  const repaired=setup({probe:()=>ready,reloads:3});await repaired.run();assert.equal(repaired.reloaded,0);
});
test('Create Listing: login, rate restriction or redirect never triggers a refresh',async()=>{
  const blocked=setup({probe:()=>({...missing,pageProblem:'blocked'})});await assert.rejects(blocked.run(),/restriction/);assert.equal(blocked.reloaded,0);
  for(const url of ['https://www.mercari.com/login/','https://www.mercari.com/sell/confirmation/m123/','https://example.com/']){
    const t=setup({getTab:async()=>({url,status:'complete'}),probe:()=>missing});await assert.rejects(t.run(),/redirected/);assert.equal(t.reloaded,0);
  }
});
test('Create Listing: existing form data or ZIP mismatch stops without reload',async()=>{
  for(const state of [{...missing,pristine:false},{...ready,zip:'11111'}]){
    const t=setup({probe:()=>state});await assert.rejects(t.run(),/PAGE_LOAD_GUARD/);assert.equal(t.reloaded,0);
  }
});
test('Create Listing: Stop request interrupts before reload',async()=>{
  let calls=0;const t=setup({probe:()=>missing,abort:async()=>{if(++calls>=3)throw Error('STOP_REQUESTED');}});await assert.rejects(t.run(),/STOP_REQUESTED/);assert.equal(t.reloaded,0);
});

test('Create Listing: about:blank and missing URL are transient; wait without reload',async()=>{
  let n=0;const t=setup({getTab:async()=> (++n===1?{status:'loading'}:n===2?{url:'about:blank',status:'complete'}:{url:'https://www.mercari.com/sell/',status:'complete'}),probe:()=>ready});
  await t.run();assert.equal(t.reloaded,0);assert.ok(t.elapsed>=1600);
});
test('Create Listing: stuck about:blank is never reloaded',async()=>{
  const t=setup({getTab:async()=>({url:'about:blank',status:'loading'}),probe:()=>ready});await assert.rejects(t.run(),/navigation has not completed/);assert.equal(t.reloaded,0);
});
test('Create Listing: waits for price, description and template fields',async()=>{
  const t=setup({probe:(_n,ms)=>({...ready,formReady:ms>=3200})});await t.run();assert.equal(t.reloaded,0);assert.equal(t.elapsed,3200);
});
test('Create Listing: runtime refresh shares the three-reload budget',async()=>{
  const t=setup({probe:()=>ready,checkRuntime:async()=>false,reloads:2});await assert.rejects(t.run(),/after 3 reloads/);assert.equal(t.reloaded,1);assert.deepEqual(t.recorded,[3]);
});
test('Prepared manual form: allowed filled but never reloaded',async()=>{
  const t=setup({probe:()=>({...ready,pristine:false}),allowFilled:true});assert.equal((await t.run()).pristine,false);assert.equal(t.reloaded,0);
  const broken=setup({probe:()=>missing,allowFilled:true});await assert.rejects(broken.run(),/no automatic reload/);assert.equal(broken.reloaded,0);
});
