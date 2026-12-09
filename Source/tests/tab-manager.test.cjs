'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const version=JSON.parse(read('manifest.json')).version;
const SELL='https://www.mercari.com/sell/';
function setup({filled=false,missing=false,owner=7}={}){
  let elapsed=0,created=0,reloads=0;const events=[];
  const tabs=new Map([[7,{id:7,url:SELL,status:'complete'}],[8,{id:8,url:SELL,status:'complete'}]]);
  const chrome={storage:{local:{get:async()=>({engine:{tabId:owner}})}},tabs:{query:async()=>Array.from(tabs.values()),create:async params=>{assert.equal(params.url,SELL);created++;const tab={id:10+created,url:params.url,status:'complete'};tabs.set(tab.id,tab);return tab;},get:async id=>tabs.get(id),reload:async()=>{reloads++;},sendMessage:async(_id,msg)=>msg.type==='MLT_RUNTIME_VERSION'?{version,fields:['size']}:{state:{path:'/sell/',hydrated:!missing,formReady:!missing,hasShipsFrom:!missing,pristine:!filled,zip:'30577',pageProblem:missing?'not-found':null}}}};
  const context={URL,Date:class extends Date{static now(){return elapsed;}},setTimeout,clearTimeout,chrome,ENGINE_KEY:'engine',sleep:async ms=>{elapsed+=ms;},log:async(...args)=>events.push(args),status:()=>{}};
  for(const name of ['mercari-listing/engine/page-readiness.js','mercari-listing/engine/tab-manager.js','mercari-listing/workspace/form-adapter.js'])vm.runInNewContext(read(name).replaceAll('@MRL_VERSION@',version),context,{filename:name});
  return {context,tabs,events,get created(){return created;},get reloads(){return reloads;}};
}
test('Manual navigation skips the worker-owned tab; Prepare opens an independent fresh /sell/ tab',async()=>{
  const t=setup();assert.equal((await t.context.getTab(false)).id,8);
  const fresh=await t.context.getTab(false,{fresh:true});assert.equal(fresh.id,11);assert.equal(t.created,1);assert.equal(t.tabs.size,3);
  const state=await t.context.ensurePreflight(fresh,'30577');assert.equal(state.formReady,true);assert.equal(t.reloads,0);
});
test('Manual Save Draft validates existing filled form without any reload',async()=>{
  const t=setup({filled:true});const state=await t.context.ensurePreflight(t.tabs.get(8),'30577',{allowFilled:true});assert.equal(state.pristine,false);assert.equal(t.reloads,0);assert.equal(t.created,0);
});
test('Manual Save Draft never reloads an unavailable page',async()=>{
  const t=setup({missing:true});await assert.rejects(t.context.ensurePreflight(t.tabs.get(8),'30577',{allowFilled:true}),/no automatic reload/);assert.equal(t.reloads,0);
});
test('Shared tab manager rejects failed creation and invalid tab IDs',async()=>{
  const t=setup();const {open}=t.context.ERFB_MERCARI_TABS;
  await assert.rejects(open({create:async()=>{throw Error('denied');}}),/PAGE_LOAD_GUARD: Cannot open/);
  await assert.rejects(open({create:async()=>({})}),/valid Create Listing tab ID/);
});
