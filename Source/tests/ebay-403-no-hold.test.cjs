'use strict';
const fs=require('node:fs');
const vm=require('node:vm');
const assert=require('node:assert/strict');
const path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'..','dashboard.js'),'utf8');
function chunk(start,end){
  const a=src.indexOf(start);const b=src.indexOf(end,a+start.length);
  assert(a>=0&&b>a,`Missing source delimiters: ${start} ... ${end}`);
  return src.slice(a,b);
}
const underTest=[
  chunk('  async function checkHold(){','  function markStopped('),
  chunk('  async function setHold(status,stage){','  async function waitIfPaused('),
  chunk('  async function callWithRetry(t,payload,stage,gap){','  // Legacy v2.0.0 observations'),
  chunk('  async function runFetch(resume=false){','  // Save each listing gallery')
].join('\n');
function requireLocation(){const ctx={};vm.runInNewContext(fs.readFileSync(path.join(__dirname,'..','bulk-research/location-policy.js'),'utf8'),ctx);return ctx.ERFB_BULK_LOCATION;}
async function scenario(statuses,hold=null){
  const ids=Object.keys(statuses);
  const data=new Map(ids.map(id=>[id,{id,metricsStatus:'unfetched',attempts:0}]));
  const meta=new Map(hold?[['accessHold',hold]]:[]),calls=[],events=[];
  const DB={
    readMeta:async k=>meta.get(k)||null,
    writeMeta:async(k,v)=>{meta.set(k,structuredClone(v));},
    product:async id=>structuredClone(data.get(id)||null),
    updateItem:async(id,update)=>data.set(id,{...data.get(id),...update}),
  };
  const mock={DB, Date, Promise, Number, String, Math,
    LOCATION: requireLocation(),
    rows:ids.map(id=>({id})),
    TTL:600000, BLOCK_MS:300000, GAP:{GENTLE:0},CONCURRENT:{GENTLE:2},
    stamp:()=>new Date().toISOString(),fmt:n=>String(n),
    log:(...args)=>events.push(args),sleep:async()=>{},paced:async()=>true,
    by:()=>({set textContent(v){}}),
    progressText:()=>{},refreshDB:async()=>{},
    message:(...args)=>events.push(['MESSAGE',...args]),
    readFetchSettings:()=>({scope:'all',speed:'GENTLE',mode:'pending',force:false}),
    candidateForFetch:()=>true,orderFetchCandidates:arr=>arr,
    taskInit:(kind,total)=>({kind,total,done:0,stop:false,finished:false}),
    taskFinish:async(t)=>{t.finished=true;},
    waitIfPaused:async()=>true,
    markStopped:reason=>{mock.activeTask.stop=true;mock.activeTask.stopReason=reason;},
    bridge:async payload=>{
      calls.push(payload.id);
      const status=statuses[payload.id];
      return status===200?{ok:true,status:200,location:'Dallas, Texas, United States',locationStatus:'verified-us',locationPolicyVersion:1,sold:4,listedUTC:'2026-11-01T00:00:00.000Z',watch:1,cart:0,ms:7}:
        {ok:false,status,error:'HTTP '+status,errorType:'HTTP'};
    }
  };
  // Bind active task for rate-limit stop in the mocked taskInit.
  mock.taskInit=(kind,total)=>mock.activeTask={kind,total,done:0,stop:false,finished:false};
  vm.runInNewContext(`${underTest};globalThis.exposed={checkHold,callWithRetry,runFetch};`,mock);
  await mock.exposed.runFetch(false);
  return {calls,events,data,meta};
}
(async()=>{
  const legacy={status:403,stage:'ITEM',until:Date.now()+300000};
  const run=await scenario({'100000000001':403,'100000000002':200,'100000000003':200},legacy);
  assert.deepEqual(run.calls.sort(),['100000000001','100000000002','100000000003']);
  assert.equal(run.data.get('100000000001').fetchStatus,403);
  assert.equal(run.data.get('100000000001').metricsStatus,'error');
  assert.equal(run.data.get('100000000002').fetchStatus,200);
  assert.equal(run.data.get('100000000003').fetchStatus,200);
  assert.equal(run.meta.get('fetchCheckpoint').remainingIds.length,0);
  assert.equal(run.meta.get('fetchCheckpoint').stats.denied403,1);
  assert.equal(run.meta.get('fetchCheckpoint').state,'completed');
  assert.equal(run.events.filter(e=>e[1]==='ITEM_403_SKIPPED').length,1);
  assert.equal(run.meta.get('accessHold').status,403,'stale hold record may remain but is ignored');
  console.log('PASS legacy 403 hold ignored, item 403 skipped, next items processed, checkpoint complete');

  const f=await scenario({'100000000001':403,'100000000002':403,'100000000003':200});
  assert.equal(f.meta.has('accessHold'),false);
  assert.equal(f.meta.get('fetchCheckpoint').stats.denied403,2);
  assert.equal(f.meta.get('fetchCheckpoint').stats.success,1);
  assert.equal(f.calls.filter(x=>x==='100000000001').length,1);
  assert.equal(f.calls.filter(x=>x==='100000000002').length,1);
  console.log('PASS multiple 403 items never retried in same batch and never create global hold');

  const m=await scenario({'100000000001':429,'100000000002':200,'100000000003':200});
  assert.equal(m.meta.get('accessHold').status,429);
  assert(m.meta.get('accessHold').until>Date.now());
  assert.equal(m.meta.get('fetchCheckpoint').state,'stopped');
  assert(m.meta.get('fetchCheckpoint').remainingIds.includes('100000000001'));
  console.log('PASS 429 rate limit still stops and persists 5-minute hold');
  console.log('3/3 passing');
})().catch(e=>{console.error(e);process.exitCode=1});
