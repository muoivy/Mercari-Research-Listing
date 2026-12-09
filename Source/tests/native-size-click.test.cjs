'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const assert=require('node:assert/strict');
const {test}=require('node:test');
const src=fs.readFileSync(path.join(__dirname,'..','mercari-native-input.js'),'utf8');
const valid='https://www.mercari.com/sell/';
function boot({url=valid,attachError='',sendError=''}={}){
  let listener=null;const calls=[];
  const chrome={runtime:{onMessage:{addListener:fn=>{listener=fn;}}},tabs:{get:async()=>({url})},
    debugger:{attach:async(target,protocol)=>{calls.push(['attach',target,protocol]);if(attachError)throw Error(attachError);},
      sendCommand:async(target,command,args)=>{calls.push(['send',command,args]);if(sendError)throw Error(sendError);},
      detach:async()=>{calls.push(['detach']);}}};
  const ctx={chrome,URL,Number,Set,String,Error,globalThis:{ERFB_NICHE_FIELDS:{resolve:label=>label==='Regular XL (46-48)'?{label}:null}}};
  vm.createContext(ctx);vm.runInContext(src,ctx);
  async function run(msg,fromUrl=valid){return await new Promise((resolve,reject)=>{
    const responseTimer=setTimeout(()=>reject(new Error('No response')),500);
    const ok=listener({type:'MLT_SIZE_NATIVE_CLICK',...msg},{tab:{id:17},url:fromUrl},result=>{clearTimeout(responseTimer);resolve(result);});
    if(!ok){clearTimeout(responseTimer);reject(new Error('listener returned false'));}
  });}
  return {run,calls};
}
test('Trusted input click invokes mousePressed + mouseReleased then detaches',async()=>{
  const a=boot();const result=await a.run({kind:'input',x:95,y:240});
  assert.equal(result.ok,true);
  assert.equal(a.calls[0][0],'attach');
  assert.equal(a.calls[1][1],'Input.dispatchMouseEvent');
  assert.equal(a.calls[1][2].type,'mouseMoved');
  assert.equal(a.calls[2][2].type,'mousePressed');
  assert.equal(a.calls[3][2].type,'mouseReleased');
  assert.equal(a.calls[4][0],'detach');
});
test('Exact allowlisted Size option can receive native click',async()=>{
  const a=boot();const result=await a.run({kind:'option',label:'Regular XL (46-48)',x:75,y:190});
  assert.equal(result.ok,true);assert.equal(a.calls.at(-1)[0],'detach');
});
test('Unknown Size option is rejected before debugger attaches',async()=>{
  const a=boot();const result=await a.run({kind:'option',label:'Tall 7XL',x:75,y:190});
  assert.equal(result.ok,false);assert.equal(a.calls.length,0);
});
test('Wrong tab URL is rejected before debugger attaches',async()=>{
  const a=boot({url:'https://www.ebay.com/itm/123'});
  const result=await a.run({kind:'input',x:10,y:20});
  assert.equal(result.ok,false);assert.equal(a.calls.length,0);
});
test('Debugger conflict fails clearly without pretending click succeeded',async()=>{
  const a=boot({attachError:'Another debugger already attached'});
  const result=await a.run({kind:'input',x:5,y:50});
  assert.equal(result.ok,false);assert.match(result.error,/Another debugger/);
  assert.equal(a.calls.filter(x=>x[0]==='detach').length,0);
});
test('Debugger command failure detaches and fails',async()=>{
  const a=boot({sendError:'Target closed'});
  const result=await a.run({kind:'input',x:5,y:50});
  assert.equal(result.ok,false);assert.equal(a.calls.at(-1)[0],'detach');
});

test('Restricted CDP supports Shipping payer trigger, accepts only exact Yes option',async()=>{
  const a=boot();
  const trigger=await a.run({kind:'shipping-payer',x:140,y:400});
  assert.equal(trigger.ok,true);
  const yes=await a.run({kind:'shipping-payer-option',label:'Yes (Recommended)',x:150,y:450});
  assert.equal(yes.ok,true);
  const rejected=await a.run({kind:'shipping-payer-option',label:'No',x:150,y:450});
  assert.equal(rejected.ok,false);
  assert.equal(a.calls.filter(x=>x[0]==='attach').length,2);
  assert.equal(a.calls.filter(x=>x[0]==='detach').length,2);
});
