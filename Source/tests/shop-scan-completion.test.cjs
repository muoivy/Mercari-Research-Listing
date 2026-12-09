'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const path=require('node:path');
const code=fs.readFileSync(path.join(__dirname,'../shop-research/services/collector.js'),'utf8');
function run({frames,expected=208,stopAt=null,viewChangeAt=null}){
  let calls=0,reads=0,scrolls=0,position=0,progress=[];const saved=[],checkpoints=[],token={stopped:false};
  const context={MRL_SHOP_TABS:{shopRead:async()=>{
    const index=Math.min(reads,frames.length-1),f=frames[index];
    if(calls++)reads++;
    return {shop:{key:'fixture',name:'Fixture',expected},viewKey:viewChangeAt!==null&&calls>=viewChangeAt?'changed':'view',products:f.ids.map(id=>({id:String(id)})),invalid:f.invalid||0,loading:f.loading||false,scroll:{top:f.top??1000,height:f.height??1600,viewport:f.viewport??600}};
  },scroll:async()=>{scrolls++},sleep:async()=>{}},MRL_SHOP_DB:{collect:async(shop,products,session)=>{saved.push(...products.map(p=>p.id));checkpoints.push(JSON.parse(JSON.stringify(session)));}},MRL_SHOP_IMAGES:{},MRL_SHOP_READER:{}};
  vm.runInNewContext(code,context);
  return context.MRL_SHOP_COLLECTOR.scan({id:1,key:'fixture'},token,async u=>{progress.push(u);if(stopAt!==null&&progress.length>=stopAt)token.stopped=true;}).then(result=>({result,progress,saved,checkpoints,calls,scrolls}));
}
const range=(a,b)=>Array.from({length:b-a+1},(_,i)=>a+i);
const bottom={ids:range(29,50)};
test('Profile 208 but 50 distinct cards: stable bottom completes without forcing the profile count',async()=>{
  const r=await run({frames:[{ids:range(1,25),top:0},{ids:range(20,35),top:500},bottom]});
  assert.equal(r.result.state,'complete');assert.equal(r.result.seen,50);assert.equal(r.result.expected,208);assert.equal(r.result.completionBasis,'stable-bottom');
  assert.equal(new Set(r.saved).size,50);assert.equal(r.checkpoints.at(-1).state,'complete');assert.ok(r.progress.length>=8);assert.match(r.result.message,/50/);
});
test('Matching counter cannot skip bottom stability, and late AJAX loading extends collection',async()=>{
  const r=await run({expected:50,frames:[{ids:range(1,50)},...Array.from({length:7},()=>({ids:range(29,50),loading:true})),{ids:range(45,75),height:2400,top:1800}]});
  assert.equal(r.result.state,'complete');assert.equal(r.result.seen,75);assert.ok(r.progress.length>=13);assert.ok(r.progress.some(p=>p.message.includes('Đang tải thêm')));
});
test('Unknown profile count can still complete on stable bottom',async()=>{
  const r=await run({expected:null,frames:[bottom]});assert.equal(r.result.state,'complete');assert.equal(r.result.seen,22);
});
test('Persistent loader never becomes a false successful completion',async()=>{
  const r=await run({frames:[{...bottom,loading:true}]});assert.equal(r.result.state,'partial');assert.equal(r.result.completionBasis,null);assert.match(r.result.message,/vẫn báo đang tải/);assert.ok(r.progress.length<=22);
});
test('Invalid cards leave scan incomplete instead of hiding the read error',async()=>{
  const r=await run({frames:[{...bottom,invalid:1}]});assert.equal(r.result.state,'partial');assert.match(r.result.message,/thẻ chưa đọc/);
});
test('Missing list with nonzero advisory count is not successful; a settled zero count can finish',async()=>{
  const a=await run({frames:[{ids:[]}]});assert.equal(a.result.state,'partial');const b=await run({expected:0,frames:[{ids:[]}]});assert.equal(b.result.state,'complete');assert.equal(b.result.seen,0);
});
test('Pause and changed view preserve checkpoint data without marking completion',async()=>{
  const a=await run({frames:[bottom],stopAt:2});assert.equal(a.result.state,'paused');assert.equal(a.checkpoints.at(-1).state,'paused');
  const b=await run({frames:[bottom],viewChangeAt:3});assert.equal(b.result.state,'error');assert.equal(b.checkpoints.at(-1).state,'error');assert.equal(b.result.seen,22);
});
test('Changing viewport or list height resets stable bottom confirmation',async()=>{
  const r=await run({frames:[{ids:range(1,20)},...Array.from({length:4},()=>({ids:range(1,20)})),{ids:range(1,20),height:2000,top:1400},{ids:range(15,30),height:2000,top:1300,viewport:700}]});
  assert.equal(r.result.state,'complete');assert.equal(r.result.seen,30);assert.ok(r.progress.length>=11);
});
