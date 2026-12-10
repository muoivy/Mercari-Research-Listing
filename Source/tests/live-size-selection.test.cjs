'use strict';
// Runs REAL extension Size handler in a DOM mock modeled on the user's
// manual Mercari trace. No live website, accounts or Publish actions.
const fs=require('node:fs'), path=require('node:path'), vm=require('node:vm');
const assert=require('node:assert/strict');
const {test}=require('node:test');
const root=path.join(__dirname,'..');
const nfSource=fs.readFileSync(path.join(root,'niche-fields.js'),'utf8');
const contentSource=fs.readFileSync(path.join(root,'mercari-content.js'),'utf8');

function simulatedMercari({sizeVisible=true,pointerOnly=false, trustedOnly=false, women=false, initialValue="", cdpFailure=false}={}){
  const rows=women?{
    "Standard XL (16-18)":"XL (16-18)",
    "Petite XL (16-18)":"XL (16-18)",
    "Tall XL (16-18)":"XL (16-18)",
    "Waist (Inch) 58+ in.":"58+ in."
  }:{
    'Regular XL (46-48)':'XL (46-48)',
    'Tall XL':'XL',
    'Regular M (38-40)':'M (38-40)',
    'Tall M':'M',
    '6.5 (39.5)':'6.5 (39.5)'
  };
  let dropdownOpen=false,chosen=null;
  const events=[];
  const open=()=>{dropdownOpen=true;events.push('open');};
  const input={value:initialValue,type:'text',id:'itemSizeId',localName:'input',disabled:false,isConnected:true,
    getAttribute:k=>k==='data-testid'?'Size':null,
    scrollIntoView:()=>{lastHit=input;},getBoundingClientRect:()=>({left:0,top:0,width:120,height:28}),
    click:()=>{if(!pointerOnly&&!trustedOnly)open();},
    dispatchEvent:e=>{if(pointerOnly&&e.type==='pointerdown')open();},
    matches:()=>false};
  const options=Object.entries(rows).map(([label,value])=>{
    const select=()=>{chosen=label;input.value=value;dropdownOpen=false;events.push('selected '+label);};
    return {localName:'li',id:'itemSizeId-option',disabled:false,isConnected:true,textContent:value,
      scrollIntoView:()=>{lastHit=options.find(x=>x.getAttribute("aria-label")===label || x.textContent===label);},getAttribute:k=>k==='aria-label'?(label==='6.5 (39.5)'?null:label):k==='data-testid'?'Size-option':null,
      getBoundingClientRect:()=>({left:0,top:0,width:100,height:25}),
      click:()=>{if(!pointerOnly&&!trustedOnly)select();},
      dispatchEvent:e=>{if(pointerOnly&&e.type==='pointerdown')select();}
    };
  });
  const listbox={localName:'ul',getBoundingClientRect:()=>({width:dropdownOpen?100:0,height:dropdownOpen?100:0}),
    querySelectorAll:selector=>selector==='li[data-testid="Size-option"][role="option"]'&&dropdownOpen?options:[]};
  const wrapper={localName:'div'};
  let lastHit=input;
  const doc={
    elementFromPoint(x,y){return lastHit;},
    querySelector(selector){
      if((selector==='input[data-testid="Size"]'||selector==='#sellSizeId input[data-testid="Size"]')&&sizeVisible)return input;
      if(selector==='#sellSizeId'&&sizeVisible)return wrapper;
      if(selector==='#sellSizeId ul[role="listbox"][data-testid="itemSizeId"]'&&dropdownOpen)return listbox;
      return null;
    },querySelectorAll(){return [];}
  };
  const chrome={runtime:{lastError:null,sendMessage:async msg=>{
    if(msg.type==='MLT_SIZE_CDP_PICK'&&cdpFailure)return {ok:false,reason:'OPTION_NOT_UNIQUE'};
    if(msg.type!=='MLT_SIZE_NATIVE_CLICK')return;
    if(msg.kind==='input'){lastHit=input;open();}
    else {const choice=options.find(el=>el.getAttribute('aria-label')===msg.label || el.textContent===msg.label);if(!choice)return {ok:false,error:'Unknown option'};lastHit=choice;chosen=msg.label;input.value=rows[msg.label];dropdownOpen=false;events.push('native selected '+msg.label);}
    return {ok:true};
  },onMessage:{addListener:()=>{}}}};
  class MockMouseEvent{constructor(type,init){this.type=type;this.init=init;}}
  const ctx={document:doc,location:{origin:'https://www.mercari.com',pathname:'/sell/'},chrome,
    console:{info(){},warn(){},error(){},log(){}},URL,Date,Math,MouseEvent:MockMouseEvent,PointerEvent:MockMouseEvent,
    innerWidth:1280,innerHeight:800,
    getComputedStyle:()=>({display:'block',visibility:'visible'}),
    setTimeout:(fn,ms)=>setTimeout(fn,Math.min(2,ms)),clearTimeout};
  vm.createContext(ctx);
  vm.runInContext(nfSource,ctx,{filename:'niche-fields.js'});
  const decorated=contentSource.replace(/\}\)\(\);\s*$/,
    'globalThis.__testSize={stepDynamicSize,checkPublishReady,perform};})();');
  assert.notEqual(decorated,contentSource);
  vm.runInContext(decorated,ctx,{filename:'mercari-content.js'});
  return {ctx,input,events,optionLabel:()=>chosen};
}

test('Real content handler: Regular XL exact label -> committed XL (46-48)',async()=>{
  const dom=simulatedMercari();
  const result=await dom.ctx.__testSize.stepDynamicSize({template:'Tshirt',requiresSize:false,sizeOptionLabel:'Regular XL (46-48)'});
  assert.match(result,/Regular XL/);
  assert.equal(dom.optionLabel(),'Regular XL (46-48)');
  assert.equal(dom.input.value,'XL (46-48)');
});

test('Real content handler: Tall XL is different from Regular XL',async()=>{
  const dom=simulatedMercari();
  await dom.ctx.__testSize.stepDynamicSize({template:'Tshirt',requiresSize:false,sizeOptionLabel:'Tall XL'});
  assert.equal(dom.optionLabel(),'Tall XL');
  assert.equal(dom.input.value,'XL');
});

test('Pointer-only React mock: CDP opens and can commit option when DOM click is ignored',async()=>{
  const dom=simulatedMercari({pointerOnly:true});
  await dom.ctx.__testSize.stepDynamicSize({template:'Tshirt',requiresSize:true,sizeOptionLabel:'Regular XL (46-48)'});
  assert.equal(dom.optionLabel(),'Regular XL (46-48)');
  assert.equal(dom.input.value,'XL (46-48)');
  assert.ok(dom.events.includes('open'));
});

test('Visible Size field with missing Queue selection fails, no default size',async()=>{
  const dom=simulatedMercari();
  await assert.rejects(()=>dom.ctx.__testSize.stepDynamicSize({template:'Other',requiresSize:false,sizeOptionLabel:''}),/SIZE_MAPPING_MISSING/);
  assert.equal(dom.optionLabel(),null);
});

test('Poster without field skips Size',async()=>{
  const dom=simulatedMercari({sizeVisible:false});
  const result=await dom.ctx.__testSize.stepDynamicSize({template:"Poster 16x24''",requiresSize:false});
  assert.match(result,/not present/);
});


test('Browser-native mouse fallback opens empty dropdown when all synthetic events fail',async()=>{
  const dom=simulatedMercari({trustedOnly:true});
  await dom.ctx.__testSize.stepDynamicSize({template:'Tshirt',requiresSize:true,sizeOptionLabel:'Regular XL (46-48)'});
  assert.equal(dom.optionLabel(),'Regular XL (46-48)');
  assert.equal(dom.input.value,'XL (46-48)');
  assert.ok(dom.events.some(e=>e==='native selected Regular XL (46-48)'));
});

test('Shoe actual DOM: CDP opens and DOM-clicks exact 6.5 (39.5)',async()=>{
  const dom=simulatedMercari({trustedOnly:true});
  const result=await dom.ctx.__testSize.stepDynamicSize({template:'My Shoes Template',categoryPath:'Men > Shoes',sizeOptionLabel:'6.5 (39.5)'});
  assert.match(result,/6.5 \(39.5\)/);
  assert.equal(dom.optionLabel(),'6.5 (39.5)');
  assert.equal(dom.input.value,'6.5 (39.5)');
});

test('Women Petite XL selects exact group despite Standard and Tall sharing text',async()=>{
  const d=simulatedMercari({women:true});
  await d.ctx.__testSize.stepDynamicSize({template:'Tshirt',listingMode:'direct',sizeOptionLabel:'Petite XL (16-18)'});
  assert.equal(d.optionLabel(),'Petite XL (16-18)');
  assert.equal(d.input.value,'XL (16-18)');
});
test('Men Size on Women dropdown is rejected, never auto-converted',async()=>{
  const d=simulatedMercari({women:true});
  await assert.rejects(()=>d.ctx.__testSize.stepDynamicSize({template:'Tshirt',listingMode:'direct',sizeOptionLabel:'Regular XL (46-48)'}),/DIRECT_FORM_REVIEW: SIZE_OPTION_NOT_UNIQUE_OR_MISSING/);
  assert.equal(d.optionLabel(),null);
});
test('Existing matching display text does not certify exact Women group when CDP fails',async()=>{
  const d=simulatedMercari({women:true,initialValue:'XL (16-18)',cdpFailure:true});
  await d.ctx.__testSize.stepDynamicSize({template:'Tshirt',sizeOptionLabel:'Tall XL (16-18)'});
  assert.equal(d.optionLabel(),'Tall XL (16-18)');
});
test('Waist value uses exact captured punctuation',async()=>{
  const d=simulatedMercari({women:true});
  await d.ctx.__testSize.stepDynamicSize({template:'Tshirt',sizeOptionLabel:'Waist (Inch) 58+ in.'});
  assert.equal(d.optionLabel(),'Waist (Inch) 58+ in.');
});
