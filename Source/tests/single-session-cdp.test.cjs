'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.join(__dirname,'..');
const src=fs.readFileSync(path.join(root,'mercari-native-input.js'),'utf8');
const nf=fs.readFileSync(path.join(root,'niche-fields.js'),'utf8');
const url='https://www.mercari.com/sell/';
function mock({shoes=true,failAttach=false,women=false}={}) {
  const label=shoes?'6.5 (39.5)':women?'Petite XL (16-18)':'Regular XL (46-48)';
  const value=shoes?'6.5 (39.5)':women?'XL (16-18)':'XL (46-48)';
  let opened=false,current='',attached=false,listener;
  const logs=[];
  const field={value:'',scrollIntoView(){},getBoundingClientRect:()=>({left:400,top:300,width:120,height:30}),contains(){return false;}};
  Object.defineProperty(field,'value',{get(){return current;}});
  const option={id:'option-id',textContent:value,getAttribute:k=>k==='aria-label'?(shoes?null:label):null,
    click(){assert.equal(attached,true,'option should be picked BEFORE debugger detaches');current=value;opened=false;logs.push('option.click');}};
  const list={querySelectorAll:()=>opened?[option]:[]};
  const doc={querySelector(sel){
      if(sel==='#sellSizeId input[data-testid="Size"]')return field;
      if(sel==='#sellSizeId ul[data-testid="itemSizeId"][role="listbox"]')return opened?list:null;
      return null;
    },elementFromPoint(){return field;}};
  const browserCtx=vm.createContext({document:doc,innerWidth:1300,innerHeight:900,Number});
  const chrome={runtime:{onMessage:{addListener(fn){listener=fn;}}},tabs:{get:async()=>({url})},
    scripting:{executeScript:async({func,args=[]})=>{
      const fn=vm.runInContext('('+func.toString()+')',browserCtx);
      return [{result:fn(...args)}];
    }},debugger:{attach:async()=>{if(failAttach)throw Error('Other debugger connected');attached=true;logs.push('attach');},
      sendCommand:async(_target,_command,args)=>{logs.push(args.type);if(args.type==='mouseReleased')opened=true;},
      detach:async()=>{attached=false;logs.push('detach');}}
  };
  const worker=vm.createContext({chrome,URL,Set,Date,Number,String,Error,setTimeout,globalThis:null});
  worker.globalThis=worker;
  vm.runInContext(nf,worker);
  vm.runInContext(src,worker);
  async function run(l=label,v=value,g=shoes?'Shoes':women?'WomenPetite':'Regular'){
    return await new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>reject(Error('no worker response')),3500);
      const active=listener({type:'MLT_SIZE_CDP_PICK',label:l,expected:v,group:g},
        {tab:{id:5},url},r=>{clearTimeout(timer);resolve(r);});
      if(!active){clearTimeout(timer);reject(Error('listener did not accept new action'));}
    });
  }
  return {run,logs,state:()=>({opened,current,attached})};
}

test('User-verified one-session CDP workflow for 29-option Shoes family',async()=>{
  const b=mock({shoes:true});
  const r=await b.run();
  assert.equal(r.ok,true,JSON.stringify(r));
  assert.equal(r.reason,'CDP_DOM_PICK_PASS');
  assert.equal(b.state().current,'6.5 (39.5)');
  assert.equal(b.state().attached,false);
  assert.ok(b.logs.indexOf('option.click')<b.logs.indexOf('detach'));
  assert.deepEqual(b.logs,['attach','mouseMoved','mousePressed','mouseReleased','option.click','detach']);
});
test('One-session CDP workflow selects exact aria-label for T-Shirt',async()=>{
  const b=mock({shoes:false});
  const r=await b.run();
  assert.equal(r.ok,true,JSON.stringify(r));
  assert.equal(b.state().current,'XL (46-48)');
});
test('Rejected label/group mismatch before debugger attaches',async()=>{
  const b=mock({shoes:true});
  const r=await b.run('6.5 (39.5)','6.5 (39.5)','Regular');
  assert.equal(r.ok,false);assert.match(r.error,/verified allowlist/);
  assert.equal(b.logs.length,0);
});
test('Debugger conflict reports error without selecting or attaching',async()=>{
  const b=mock({shoes:true,failAttach:true});
  const r=await b.run();
  assert.equal(r.ok,false);assert.match(r.error,/debugger connected/);
  assert.equal(b.state().current,'');
  assert.equal(b.state().attached,false);
});

test('One-session CDP selects the exact Women Petite label and group',async()=>{
  const b=mock({shoes:false,women:true});
  const r=await b.run();
  assert.equal(r.ok,true,JSON.stringify(r));
  assert.equal(b.state().current,'XL (16-18)');
  assert.equal(b.state().attached,false);
});
test('Women label cannot be submitted under a different group with identical size text',async()=>{
  const b=mock({shoes:false,women:true});
  const r=await b.run('Petite XL (16-18)','XL (16-18)','WomenStandard');
  assert.equal(r.ok,false);assert.match(r.error,/verified allowlist/);
  assert.equal(b.logs.length,0);
});
