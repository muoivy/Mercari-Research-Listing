'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.join(__dirname,'..');
const nfSrc=fs.readFileSync(path.join(root,'niche-fields.js'),'utf8');
const contentSrc=fs.readFileSync(path.join(root,'mercari-content.js'),'utf8');

function boot({initial='No',domOpen=true,domSelect=true,allowCDP=true}={}) {
  let value=initial, open=false;
  const log=[];
  const hit=(el)=>{lastHit=el;};
  const rect=()=>({left:300,top:400,width:300,height:30});
  const rootEl={getBoundingClientRect:rect};
  const trigger={isConnected:true,disabled:false,localName:'div',textContent:value,
    scrollIntoView(){hit(trigger);},getBoundingClientRect:rect,
    click(){log.push('DOM_OPEN_ATTEMPT');if(domOpen){open=true;log.push('DOM_OPEN_PASS');}}
  };
  const hidden={get value(){return value;},set value(v){value=v;trigger.textContent=v;}};
  const yesOption={isConnected:true,localName:'li',textContent:'Yes (Recommended)',
    scrollIntoView(){hit(yesOption);},getBoundingClientRect:rect,
    click(){log.push('DOM_SELECT_ATTEMPT');if(domSelect){value='Yes (Recommended)';trigger.textContent=value;open=false;log.push('DOM_SELECT_PASS');}}
  };
  const listbox={getBoundingClientRect:rect};
  let lastHit=trigger;
  const getElement=sel=>{
    if(sel==='#sellShippingPayerId')return rootEl;
    if(sel==='#sellShippingPayerId [data-testid="ShippingPayerOption"][aria-haspopup="listbox"]')return trigger;
    if(sel==='#sellShippingPayerId input[aria-hidden="true"]')return hidden;
    if(sel==='#sellShippingPayerId [role="listbox"][data-testid="ShippingPayerOption"]')return open?listbox:null;
    if(sel==='#sellShippingPayerId [data-testid="FreeShippingYesButton"][role="option"]')return open?yesOption:null;
    return null;
  };
  const document={querySelector:getElement,querySelectorAll:()=>[],elementFromPoint:()=>lastHit};
  const chrome={runtime:{lastError:null,onMessage:{addListener:()=>{}},sendMessage:async m=>{
    if(m.type==='MLT_SIZE_NATIVE_CLICK'){
      log.push('CDP_'+m.kind);
      if(!allowCDP)return {ok:false,error:'debugger unavailable'};
      if(m.kind==='shipping-payer')open=true;
      if(m.kind==='shipping-payer-option'){
        value='Yes (Recommended)';trigger.textContent=value;open=false;
      }
      return {ok:true};
    }
  }}};
  const ctx={document,chrome,URL,Date,Math,console:{info(){},warn(){},error(){},log(){}},
    location:{pathname:'/sell/',origin:'https://www.mercari.com'},
    getComputedStyle:()=>({display:'block',visibility:'visible'}),innerWidth:1400,innerHeight:900,
    setTimeout:(fn,ms)=>setTimeout(fn,Math.min(1,ms)),clearTimeout};
  vm.createContext(ctx);
  vm.runInContext(nfSrc,ctx,{filename:'niche-fields.js'});
  const decorated=contentSrc.replace(/\}\)\(\);\s*$/,
    'globalThis.__shipping={stepShippingPayer,payerIsYes,domSnapshot};})();');
  assert.notEqual(decorated,contentSrc);
  vm.runInContext(decorated,ctx,{filename:'mercari-content.js'});
  return {ctx,log,state:()=>({value,open})};
}

test('Shipping Yes already selected: no click or CDP',async()=>{
  const b=boot({initial:'Yes (Recommended)'});
  const message=await b.ctx.__shipping.stepShippingPayer({freeShippingYes:true});
  assert.match(message,/already Yes/);
  assert.equal(b.log.length,0);
  assert.equal(b.ctx.__shipping.payerIsYes(),true);
});
test('Shipping No -> Yes via DOM, React visible and hidden value verified',async()=>{
  const b=boot();
  const message=await b.ctx.__shipping.stepShippingPayer({freeShippingYes:true});
  assert.ok(message.includes('Yes (Recommended)'));
  assert.equal(b.state().value,'Yes (Recommended)');
  assert.equal(b.state().open,false);
  assert.deepEqual(b.log,['DOM_OPEN_ATTEMPT','DOM_OPEN_PASS','DOM_SELECT_ATTEMPT','DOM_SELECT_PASS']);
});
test('Shipping dropdown DOM cannot open: restricted CDP fallback',async()=>{
  const b=boot({domOpen:false});
  await b.ctx.__shipping.stepShippingPayer({freeShippingYes:true});
  assert.ok(b.log.includes('CDP_shipping-payer'));
  assert.equal(b.state().value,'Yes (Recommended)');
});
test('Shipping Yes option DOM click ignored: CDP fallback',async()=>{
  const b=boot({domSelect:false});
  await b.ctx.__shipping.stepShippingPayer({freeShippingYes:true});
  assert.ok(b.log.includes('CDP_shipping-payer-option'));
  assert.equal(b.state().value,'Yes (Recommended)');
});
test('No debugger + no DOM open: fail closed, leave Shipping No',async()=>{
  const b=boot({domOpen:false,allowCDP:false});
  await assert.rejects(()=>b.ctx.__shipping.stepShippingPayer({freeShippingYes:true}),/debugger unavailable/);
  assert.equal(b.state().value,'No');
});
test('Explicit opt-out leaves Shipping No untouched',async()=>{
  const b=boot({initial:'No'});
  await b.ctx.__shipping.stepShippingPayer({freeShippingYes:false});
  assert.equal(b.state().value,'No');
  assert.deepEqual(b.log,[]);
});
