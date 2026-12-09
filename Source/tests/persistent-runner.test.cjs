/* Mocked Chrome VM tests: no Mercari network requests or real listings. */
const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict'),path=require('path');
const manifestVersion=JSON.parse(fs.readFileSync(path.join(__dirname,'../manifest.json'),'utf8')).version;
const source=fs.readFileSync(path.join(__dirname,'../persistent-runner.js'),'utf8').replace('const CONFIRM_TIMEOUT=115000;','const CONFIRM_TIMEOUT=650;');
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const makeItem=(id)=>({id,photoMode:'cover',config:{id:'poster',template:"Poster 16x24''",title:'Product '+id,price:'28',expectedShipsFrom:'64093',noBrand:true,conditionNew:true,carrier:'USPS Ground Advantage',weightOz:'8',fitsInShoebox:true}});
function setup({behavior={},initial={}}={}){
  const storage=structuredClone(initial),registry={entries:{},...(structuredClone(initial.__registry||{}))},tabMap=new Map();
  storage.erfb_mercari_publish_registry_v1=registry;
  let nextId=10,publishClicks=0,created=0,reloaded=0;const listeners={message:[],alarm:[],updated:[],start:[],installed:[]},events=[],alarms=new Map();
  const chrome={
    storage:{local:{get:async(keys)=>{
      const requested=Array.isArray(keys)?keys:typeof keys==='string'?[keys]:Object.keys(keys||{});
      return Object.fromEntries(requested.filter(k=>Object.hasOwn(storage,k)).map(k=>[k,structuredClone(storage[k])]));
    },set:async(data)=>{Object.assign(storage,structuredClone(data));}}},
    alarms:{get:async n=>alarms.get(n),create:async(n,options)=>{alarms.set(n,{name:n,...options});if(n==='erfb_mercari_engine_next_step' && options.when<Date.now()+2500){setTimeout(()=>listeners.alarm.forEach(f=>f({name:n})),10);}},clear:async n=>{alarms.delete(n);return true;},onAlarm:{addListener:f=>listeners.alarm.push(f)}},
    runtime:{getURL:p=>'chrome-extension://abcdefghijklmnop/'+p,onMessage:{addListener:f=>listeners.message.push(f)},onStartup:{addListener:f=>listeners.start.push(f)},onInstalled:{addListener:f=>listeners.installed.push(f)}},
    scripting:{executeScript:async()=>{}},
    tabs:{
      create:async params=>{if(behavior.onCreate)await behavior.onCreate(params);const tab={id:nextId++,url:params.url,...(behavior.initialTab||{})};tabMap.set(tab.id,tab);created++;return structuredClone(tab);},
      get:async id=>{if(!tabMap.has(id))throw new Error('No tab');if(behavior.onGet)await behavior.onGet(tabMap.get(id));return structuredClone(tabMap.get(id));},
      remove:async id=>{tabMap.delete(id);},
      reload:async id=>{if(!tabMap.has(id))throw new Error('No tab');reloaded++;if(behavior.onReload)await behavior.onReload(id,reloaded,tabMap);},
      sendMessage:async(id,m)=>{
        if(!tabMap.has(id))throw new Error('No tab');
        if(m.type==='MLT_RUNTIME_VERSION')return {ok:true,version:manifestVersion,fields:['size']};
        if(m.type==='MLT_PREFLIGHT')return behavior.onPreflight?behavior.onPreflight(id,reloaded,tabMap):{ok:true,state:{hydrated:true,formReady:true,hasShipsFrom:true,zip:'64093',pristine:true}};
        if(m.type==='MLT_IMPORT_REMOTE_GALLERY'){
          if(behavior.onImport)return behavior.onImport(id,m);
          return {ok:true};
        }
        if(m.type==='MLT_ACTION'&&m.action==='all'){
          if(behavior.onFill)return behavior.onFill(id,m);
          return {ok:true};
        }
        if(m.type==='MLT_PUBLISH_CHECK')return behavior.onCheck?behavior.onCheck(id,m):{ok:true,issues:[]};
        if(m.type==='MLT_PUBLISH_COMMIT'){
          publishClicks++;
          if(behavior.onPublish)return behavior.onPublish(id,m,tabMap);
          tabMap.get(id).url='https://www.mercari.com/sell/confirmation/m'+(79013627359+publishClicks)+'/';
          return {ok:true,initiated:true};
        }
        if(m.type==='MLT_ACTION'&&m.action==='saveDraft'){
          if(behavior.onSaveDraft)return behavior.onSaveDraft(id,m,tabMap);
          tabMap.get(id).url='https://www.mercari.com/sell/draft/abcdef/';return {ok:true};
        }
        if(m.type==='MLT_CONFIRMATION_CHECK'){
          const idmatch=tabMap.get(id).url.match(/(m\d+)/);return {ok:true,mercariId:idmatch?.[1]};
        }
        throw new Error('No handler '+m.type);
      },
      onUpdated:{addListener:f=>listeners.updated.push(f)}
    }
  };
  const sandbox={chrome,URL,Date,Math,setTimeout,clearTimeout,console,
    ERFB_DB:{product:async(id)=>behavior.onProduct?behavior.onProduct(id):({galleryImages:['https://i.ebayimg.com/images/g/test/s-l1600.jpg']})},
    ERFB_MLT_INFO:async(code,data,level)=>events.push({code,data,level}),
    ERFB_REGISTRY_ACTION:async m=>{
      const old=registry.entries[m.itemId];
      if(m.type==='MLT_REGISTRY_RESERVE'){
        if(old&&!['aborted-before-click','retry-authorized'].includes(old.status))return {ok:false,error:'duplicate'};
        return {ok:true,entry:registry.entries[m.itemId]={status:'pending',itemId:m.itemId,attemptId:m.attemptId,tabId:m.tabId,startedAt:new Date().toISOString()}};
      }
      if(m.type==='MLT_REGISTRY_RELEASE'){
        if(!old||old.attemptId!==m.attemptId)return {ok:false,error:'mismatch'};
        registry.entries[m.itemId]={...old,status:'aborted-before-click'};return {ok:true};
      }
      if(m.type==='MLT_REGISTRY_CONFIRM'){
        const mm=String(m.confirmationUrl).match(/m\d+/);
        if(!mm||!old||old.attemptId!==m.attemptId)return {ok:false,error:'mismatch'};
        if(old.status==='confirmed')return {ok:old.mercariId===mm[0],entry:old};
        const entry=registry.entries[m.itemId]={...old,status:'confirmed',mercariId:mm[0],liveUrl:'https://www.mercari.com/us/item/'+mm[0]+'/',confirmationUrl:'https://www.mercari.com/sell/confirmation/'+mm[0]+'/',confirmedAt:new Date().toISOString()};
        return {ok:true,entry};
      }
      return {ok:false,error:'unknown registry cmd'};
    }
  };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../niche-fields.js'),'utf8'),sandbox,{filename:'niche-fields.js'});
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../product-source.js'),'utf8'),sandbox,{filename:'product-source.js'});
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../mercari-listing/strategies/direct-contract.js'),'utf8'),sandbox);
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../mercari-listing/queue/queue-contract.js'),'utf8'),sandbox);
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../mercari-listing/queue/queue-repository.js'),'utf8'),sandbox);
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../mercari-listing/engine/page-readiness.js'),'utf8').replace('await sleep(2000);','await sleep(1);'),sandbox);
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../mercari-listing/engine/tab-manager.js'),'utf8'),sandbox);
  vm.runInNewContext(source,sandbox,{filename:'persistent-runner.js'});
  async function message(m,url='chrome-extension://abcdefghijklmnop/dashboard.html'){
    for(const listener of listeners.message){
      let invoked=false;
      const result=await new Promise(resolve=>{let timeout=setTimeout(()=>resolve({ok:false,error:'test timeout'}),5000);
        const own=listener(m,{url},res=>{invoked=true;clearTimeout(timeout);resolve(res);});
        if(own===false){clearTimeout(timeout);resolve(undefined);}
      });
      if(invoked)return result;
    }
    return undefined;
  }
  async function until(test,timeout=5000){const started=Date.now();while(Date.now()-started<timeout){if(test())return;await pause(10);}throw Error('timeout waiting for state '+JSON.stringify(storage.erfb_mercari_engine_v300));}
  async function wake(){listeners.alarm.forEach(f=>f({name:'erfb_mercari_engine_watchdog'}));await pause(30);}
  return {chrome,storage,registry,tabMap,events,message,until,wake,get publishClicks(){return publishClicks;},get created(){return created;},get reloaded(){return reloaded;},item:makeItem,listeners};
}
const KEY='erfb_mercari_engine_v300';
(async()=>{
  {
    const t=setup();t.storage.erfb_mercari_queue_v1=[{id:'377627124704',state:'queued'}];
    const start=await t.message({type:'MLT_ENGINE_START',mode:'publish',items:[t.item('377627124704')],gapSeconds:25});
    assert.equal(start.ok,true,JSON.stringify(start));
    await t.until(()=>t.storage[KEY]?.completed===1);
    assert.equal(t.publishClicks,1);
    assert.equal(t.registry.entries['377627124704'].status,'confirmed');
    assert.equal(t.storage.erfb_mercari_queue_v1[0].state,'published-confirmed');
    t.storage[KEY].nextAt=0;await t.wake();await t.until(()=>t.storage[KEY]?.status==='complete');
    assert.equal(t.publishClicks,1);
    console.log('PASS: confirmation -> registry -> queue -> finish; no second click');
  }
  {
    const t=setup();t.registry.entries['377627124704']={status:'confirmed',mercariId:'m79013627359',liveUrl:'https://www.mercari.com/us/item/m79013627359/'};
    t.storage.erfb_mercari_queue_v1=[{id:'377627124704',state:'queued'}];
    const r=await t.message({type:'MLT_ENGINE_START',mode:'publish',items:[t.item('377627124704')],gapSeconds:25});
    assert.equal(r.ok,true);
    await t.until(()=>t.storage[KEY]?.index===1);
    assert.equal(t.publishClicks,0);assert.equal(t.created,0);
    console.log('PASS: independent Published Registry blocks duplicate');
  }
  {
    const t=setup({behavior:{onImport:(()=>{let n=0;return ()=>{n++;return n===1?{ok:false,error:'Temporary CDN timeout'}:{ok:true};};})()}});
    t.storage.erfb_mercari_queue_v1=[{id:'377627124704',state:'queued'}];
    await t.message({type:'MLT_ENGINE_START',mode:'publish',items:[t.item('377627124704')],gapSeconds:25});
    await t.until(()=>t.storage[KEY]?.attempt===1&&Number.isFinite(t.storage[KEY]?.nextAt));
    assert.equal(t.publishClicks,0);
    t.storage[KEY].nextAt=0;await t.wake();
    await t.until(()=>t.storage[KEY]?.completed===1);
    assert.equal(t.publishClicks,1);assert.equal(t.created,2);
    console.log('PASS: bounded pre-submit recovery with fresh form');
  }
  {
    const t=setup({behavior:{onPublish:()=>({ok:true,initiated:true})}});
    t.storage.erfb_mercari_queue_v1=[{id:'377627124704',state:'queued'}];
    await t.message({type:'MLT_ENGINE_START',mode:'publish',items:[t.item('377627124704')],gapSeconds:25});
    await t.until(()=>t.storage[KEY]?.phase==='submission-pending'&&t.publishClicks===1);
    const entry=t.registry.entries['377627124704'];
    assert.equal(entry.status,'pending');assert.equal(t.publishClicks,1);
    await t.until(()=>Number.isFinite(t.storage[KEY]?.nextAt),3000);
    t.storage[KEY].submissionAt=Date.now()-130000;t.storage[KEY].nextAt=0;
    await t.wake();await t.until(()=>t.storage[KEY]?.index===1,3000);
    assert.equal(t.publishClicks,1);assert.equal(t.registry.entries['377627124704'].status,'pending');
    console.log('PASS: unknown publish skipped without repeat submission');
  }
  {
    const t=setup();
    t.storage.erfb_mercari_queue_v1=[{id:'377627124704',state:'publish-unverified'}];
    t.registry.entries['377627124704']={status:'pending',attemptId:'batch-old-12345678',itemId:'377627124704',tabId:23,startedAt:new Date().toISOString()};
    t.tabMap.set(23,{id:23,url:'https://www.mercari.com/sell/confirmation/m79013627359/'});
    t.storage[KEY]={version:3,id:'engine-recovery',status:'running',mode:'publish',items:[t.item('377627124704')],index:0,
      completed:0,needsReview:0,skipped:0,phase:'submission-pending',submissionAt:Date.now()-3000,attemptId:'batch-old-12345678',tabId:23,
      attempt:1,gapSeconds:25,stopRequested:false,startedAt:new Date().toISOString()};
    await t.wake();await t.until(()=>t.storage[KEY]?.completed===1);
    assert.equal(t.publishClicks,0);assert.equal(t.registry.entries['377627124704'].mercariId,'m79013627359');
    console.log('PASS: recovery after worker restart from canonical confirmation URL');
  }
  {
    const t=setup();
    t.storage.erfb_mercari_queue_v1=[{id:'377627124704',state:'publish-unverified'}];
    t.registry.entries['377627124704']={status:'pending',attemptId:'batch-old-12345678',itemId:'377627124704',tabId:23,startedAt:new Date().toISOString()};
    t.tabMap.set(23,{id:23,url:'https://www.mercari.com/sell/'});
    t.listeners.updated.forEach(f=>f(23,{url:'https://www.mercari.com/sell/confirmation/m79013627359/'},{}));
    await t.until(()=>t.registry.entries['377627124704']?.status==='confirmed');
    assert.equal(t.storage.erfb_mercari_queue_v1[0].state,'published-confirmed');
    console.log('PASS: late confirmation event reconciles old pending item');
  }
  {
    const t=setup({behavior:{onFill:async()=>{await pause(100);return {ok:true};}}});
    t.storage.erfb_mercari_queue_v1=[{id:'377627124704',state:'queued'}];
    await t.message({type:'MLT_ENGINE_START',mode:'publish',items:[t.item('377627124704')],gapSeconds:25});
    await t.until(()=>t.storage[KEY]?.phaseDetail==='Fill Mercari fields');
    assert.equal((await t.message({type:'MLT_ENGINE_STOP'})).ok,true);
    await t.until(()=>t.storage[KEY]?.status==='paused');
    assert.equal(t.publishClicks,0);
    await t.message({type:'MLT_ENGINE_RESUME'});
    await t.until(()=>t.storage[KEY]?.completed===1);
    assert.equal(t.publishClicks,1);
    console.log('PASS: Stop checkpoints before irreversible click; Resume finishes');
  }
  {
    const t=setup();
    const products=Array.from({length:100},(_,i)=>'377627'+String(124704+i).padStart(6,'0'));
    t.storage.erfb_mercari_queue_v1=products.map(id=>({id,state:'queued'}));
    const reply=await t.message({type:'MLT_ENGINE_START',mode:'publish',items:products.map(id=>t.item(id)),gapSeconds:25});
    assert.equal(reply.ok,true);
    const began=Date.now();
    while(t.storage[KEY]?.status!=='complete'&&Date.now()-began<16000){
      const s=t.storage[KEY];
      if(s?.nextAt&&s.nextAt>Date.now()){
        s.nextAt=0;
        t.listeners.alarm.forEach(f=>f({name:'erfb_mercari_engine_watchdog'}));
      }
      await pause(8);
    }
    assert.equal(t.storage[KEY]?.status,'complete',JSON.stringify(t.storage[KEY]?.status));
    assert.equal(t.publishClicks,100);
    assert.equal(Object.values(t.registry.entries).filter(e=>e.status==='confirmed').length,100);
    assert.equal(t.storage.erfb_mercari_queue_v1.filter(x=>x.state==='published-confirmed').length,100);
    console.log('PASS: 100-item mock queue fully drained, 100 distinct confirmation registry entries');
  }
  {
    const t=setup({behavior:{onImport:()=>({ok:false,error:'Mercari CAPTCHA required'})}});
    t.storage.erfb_mercari_queue_v1=[{id:'377627124704',state:'queued'}];
    await t.message({type:'MLT_ENGINE_START',mode:'publish',items:[t.item('377627124704')],gapSeconds:25});
    await t.until(()=>t.storage[KEY]?.status==='paused-attention');
    assert.equal(t.publishClicks,0);
    assert.equal(t.storage[KEY].index,0);
    console.log('PASS: platform verification pauses whole queue; no bypass or repeated publish');
  }
  {
    const t=setup({behavior:{onProduct:async id=>({galleryImages:id==='377627124704'?[]:['https://i.ebayimg.com/images/g/test/s-l1600.jpg']})}});
    const ids=['377627124704','377627124705'];
    t.storage.erfb_mercari_queue_v1=ids.map(id=>({id,state:'queued'}));
    await t.message({type:'MLT_ENGINE_START',mode:'publish',items:ids.map(id=>t.item(id)),gapSeconds:25});
    await t.until(()=>t.storage[KEY]?.index===1);
    assert.equal(t.storage.erfb_mercari_queue_v1[0].state,'needs-review');
    t.storage[KEY].nextAt=0;await t.wake();
    await t.until(()=>t.storage[KEY]?.completed===1);
    assert.equal(t.publishClicks,1);
    assert.equal(t.storage[KEY].needsReview,1);
    console.log('PASS: invalid input is isolated and remaining tasks continue');
  }
  {
    const t=setup();t.storage.erfb_mercari_queue_v1=[{id:'377627124704',state:'queued'}];
    const [one,two]=await Promise.all([t.message({type:'MLT_ENGINE_START',mode:'publish',items:[t.item('377627124704')],gapSeconds:25}),
      t.message({type:'MLT_ENGINE_START',mode:'publish',items:[t.item('377627124704')],gapSeconds:25})]);
    assert.equal([one,two].filter(x=>x?.ok).length,1);
    assert.equal([one,two].filter(x=>x?.ok===false).length,1);
    await t.until(()=>t.storage[KEY]?.completed===1);
    assert.equal(t.publishClicks,1);
    console.log('PASS: concurrent Start calls do not create two engines');
  }
  {
    const t=setup();
    const shirt=t.item('377627124704');
    shirt.config={...shirt.config,id:'tshirt',template:'Tshirt',requiresSize:true,sizeOptionLabel:''};
    const bad=await t.message({type:'MLT_ENGINE_START',mode:'publish',items:[shirt],gapSeconds:25});
    assert.equal(bad.ok,false);
    assert.equal(t.publishClicks,0);
    assert.equal(t.storage[KEY],undefined);
    console.log('PASS: cannot schedule a Size-required shirt without explicit exact Size');
  }
  {
    let passedSize=null;
    const t=setup({behavior:{onFill:async(_tab,msg)=>{passedSize=msg.config.sizeOptionLabel;return {ok:true};}}});
    const shirt=t.item('377627124704');
    shirt.config={...shirt.config,id:'tshirt',template:'Tshirt',requiresSize:true,sizeOptionLabel:'Regular XL (46-48)'};
    t.storage.erfb_mercari_queue_v1=[{id:shirt.id,state:'queued'}];
    assert.equal((await t.message({type:'MLT_ENGINE_START',mode:'publish',items:[shirt],gapSeconds:25})).ok,true);
    await t.until(()=>t.storage[KEY]?.completed===1);
    assert.equal(passedSize,'Regular XL (46-48)');
    assert.equal(t.publishClicks,1);
    console.log('PASS: selected Size remains in durable batch snapshot through form fill');
  }
  {
    // Amazon/manual eBay snapshots bypass eBay Research DB and use the same durable engine.
    let imported=[];
    const t=setup({behavior:{onProduct:async()=>{throw Error('Manual must not query Bulk DB');},onImport:async(_tab,m)=>{imported.push(m);return {ok:true};}}});
    const amazon={...t.item('amazon:B079LMX8SR'),rightsConfirmed:true,manualProduct:{source:'amazon',id:'B079LMX8SR',url:'https://www.amazon.com/dp/B079LMX8SR',images:['https://m.media-amazon.com/images/I/cover._SL1500_.jpg','https://m.media-amazon.com/images/I/second._SL1500_.jpg']}};
    const ebay={...t.item('274282007352'),photoMode:'all',rightsConfirmed:true,manualProduct:{source:'ebay',id:'274282007352',url:'https://www.ebay.com/itm/274282007352?var=123456789012',images:['https://i.ebayimg.com/images/g/test1/s-l1600.jpg','https://i.ebayimg.com/images/g/test2/s-l1600.jpg']}};
    t.storage.erfb_mercari_queue_v1=[amazon,ebay];
    assert.equal((await t.message({type:'MLT_ENGINE_START',mode:'draft',items:[{...amazon,rightsConfirmed:false}],gapSeconds:25})).ok,false);
    assert.equal((await t.message({type:'MLT_ENGINE_START',mode:'draft',items:[amazon,ebay],gapSeconds:25})).ok,true);
    await t.until(()=>t.storage[KEY]?.index===1);assert.equal(imported[0].itemId,amazon.id);assert.deepEqual(Array.from(imported[0].urls),amazon.manualProduct.images.slice(0,1));
    t.storage[KEY].nextAt=0;await t.wake();await t.until(()=>t.storage[KEY]?.index===2);
    assert.equal(imported[1].itemId,ebay.id);assert.deepEqual(Array.from(imported[1].urls),ebay.manualProduct.images);assert.equal(t.publishClicks,0);
    console.log('PASS: manual Amazon and eBay draft route uses snapshots, Cover Only / All Images, no Bulk DB');
  }
  {
    const t=setup();const item=t.item('377627124704');
    t.storage.erfb_mercari_queue_v1=[{id:item.id,state:'queued',price:'30'}];
    const staleQueue=await t.message({type:'MLT_ENGINE_START',mode:'draft',items:[item],gapSeconds:25,queueExpected:[{id:item.id,state:'queued',price:'20'}]});
    assert.equal(staleQueue.ok,false);assert.match(staleQueue.error,/QUEUE_CONFLICT/);
    const staleMaps=await t.message({type:'MLT_ENGINE_START',mode:'draft',items:[item],gapSeconds:25,queueExpected:t.storage.erfb_mercari_queue_v1,mapsExpected:{poster:{name:'stale'}}});
    assert.equal(staleMaps.ok,false);assert.match(staleMaps.error,/QUEUE_CONFLICT/);assert.equal(t.storage[KEY],undefined);
    console.log('PASS: worker refuses stale Queue/Mapping snapshots at Start');
  }
  {
    let enabled=false,checkedMode=null;
    const t=setup({behavior:{onCheck:(_id,m)=>{checkedMode=m.mode;return enabled?{ok:true,issues:[]}:{ok:false,actionButtonBlocked:true,issues:['Mercari List button disabled.']};}}});
    const ids=['377627124704','377627124705'];
    t.storage.erfb_mercari_queue_v1=ids.map(id=>({id,state:'queued'}));
    await t.message({type:'MLT_ENGINE_START',mode:'publish',items:ids.map(id=>t.item(id)),gapSeconds:25});
    await t.until(()=>t.storage[KEY]?.status==='paused-attention');
    const tabId=t.storage[KEY].tabId;
    assert.equal(checkedMode,'publish');assert.equal(t.created,1);assert.equal(t.publishClicks,0);
    assert.equal(t.storage[KEY].index,0);assert.equal(t.storage[KEY].needsReview,0);assert.equal(t.storage.erfb_mercari_queue_v1[0].state,'needs-review');
    assert.equal(t.storage[KEY].phase,'form-filled');assert.equal(t.storage[KEY].awaitingActionButton,true);assert.ok(t.tabMap.has(tabId));assert.equal(t.registry.entries[ids[0]],undefined);
    await t.wake();assert.equal(t.created,1);assert.equal(t.publishClicks,0);
    enabled=true;await t.message({type:'MLT_ENGINE_RESUME'});await t.until(()=>t.storage[KEY]?.completed===1);
    assert.equal(t.created,1);assert.equal(t.publishClicks,1);assert.equal(t.storage[KEY].awaitingActionButton,undefined);
    t.storage[KEY].nextAt=0;await t.wake();await t.until(()=>t.storage[KEY]?.completed===2);
    assert.equal(t.publishClicks,2);
    console.log('PASS: disabled List parks filled form, resume verifies same tab, then continues without duplicate click');
  }
  {
    let checkedMode=null;
    const t=setup({behavior:{onCheck:(_id,m)=>{checkedMode=m.mode;return {ok:false,actionButtonBlocked:true,issues:['Mercari Save Draft button missing.']};}}});
    const id='377627124704';t.storage.erfb_mercari_queue_v1=[{id,state:'queued'}];
    await t.message({type:'MLT_ENGINE_START',mode:'draft',items:[t.item(id)],gapSeconds:25});
    await t.until(()=>t.storage[KEY]?.status==='paused-attention');assert.equal(checkedMode,'draft');assert.match(t.storage[KEY].lastError,/Predraft/);
    t.tabMap.delete(t.storage[KEY].tabId);
    await t.message({type:'MLT_ENGINE_RESUME'});await t.until(()=>t.storage[KEY]?.status==='paused-attention');
    assert.equal(t.created,1);assert.equal(t.publishClicks,0);assert.equal(t.storage[KEY].index,0);assert.match(t.storage[KEY].lastError,/closed or navigated/);
    console.log('PASS: missing Save Draft pauses; closed parked tab does not restart automatically');
  }
  {
    const t=setup({behavior:{onPublish:()=>({ok:false,actionButtonBlocked:true,issues:['Mercari List button disabled.']})}});
    const id='377627124704';t.storage.erfb_mercari_queue_v1=[{id,state:'queued'}];
    await t.message({type:'MLT_ENGINE_START',mode:'publish',items:[t.item(id)],gapSeconds:25});
    await t.until(()=>t.storage[KEY]?.status==='paused-attention');
    assert.equal(t.registry.entries[id].status,'aborted-before-click');assert.equal(t.storage[KEY].index,0);assert.ok(t.tabMap.has(t.storage[KEY].tabId));
    assert.equal(t.storage[KEY].phase,'form-filled');assert.equal(t.storage[KEY].awaitingActionButton,true);
    console.log('PASS: explicit commit refusal releases registry without advancing or closing form');
  }
  {
    let blocked=true;
    const t=setup({behavior:{onSaveDraft:(id,_m,tabs)=>{if(blocked)return {ok:false,actionButtonBlocked:true,error:'Mercari Save Draft button disabled.'};tabs.get(id).url='https://www.mercari.com/sell/draft/abcdef/';return {ok:true};}}});
    const id='377627124704';t.storage.erfb_mercari_queue_v1=[{id,state:'queued'}];
    await t.message({type:'MLT_ENGINE_START',mode:'draft',items:[t.item(id)],gapSeconds:25});
    await t.until(()=>t.storage[KEY]?.status==='paused-attention');assert.equal(t.storage[KEY].index,0);assert.equal(t.created,1);assert.ok(t.tabMap.has(t.storage[KEY].tabId));
    blocked=false;await t.message({type:'MLT_ENGINE_RESUME'});await t.until(()=>t.storage[KEY]?.completed===1);assert.equal(t.created,1);assert.equal(t.publishClicks,0);
    console.log('PASS: Save Draft explicit pre-click refusal pauses and resumes original form');
  }
  {
    let imported=0;
    const t=setup({behavior:{onPreflight:(_id,n)=>({ok:true,state:n<2?{hydrated:false,hasShipsFrom:false,pristine:true,pageProblem:'not-found',path:'/sell/'}:{hydrated:true,formReady:true,hasShipsFrom:true,zip:'64093',pristine:true,path:'/sell/'}}),onImport:()=>{imported++;return {ok:true};}}});
    const id='377627124704';t.storage.erfb_mercari_queue_v1=[{id,state:'queued'}];
    await t.message({type:'MLT_ENGINE_START',mode:'publish',items:[t.item(id)],gapSeconds:25});
    await t.until(()=>t.storage[KEY]?.completed===1);assert.equal(t.created,1);assert.equal(t.reloaded,2);assert.equal(imported,1);assert.equal(t.publishClicks,1);
    console.log('PASS: two initial 404s recover on same tab before gallery import and single submission');
  }
  {
    let fixed=false,imported=0;
    const t=setup({behavior:{onPreflight:()=>({ok:true,state:fixed?{hydrated:true,formReady:true,hasShipsFrom:true,zip:'64093',pristine:true,path:'/sell/'}:{hydrated:false,hasShipsFrom:false,pristine:true,pageProblem:'not-found',path:'/sell/'}}),onImport:()=>{imported++;return {ok:true};}}});
    const ids=['377627124704','377627124705'];t.storage.erfb_mercari_queue_v1=ids.map(id=>({id,state:'queued'}));
    await t.message({type:'MLT_ENGINE_START',mode:'draft',items:ids.map(id=>t.item(id)),gapSeconds:25});
    await t.until(()=>t.storage[KEY]?.status==='paused-attention');const tabId=t.storage[KEY].tabId;
    assert.equal(t.reloaded,3);assert.equal(t.created,1);assert.equal(imported,0);assert.equal(t.storage[KEY].index,0);assert.equal(t.storage[KEY].phase,'page-loading');assert.equal(t.storage[KEY].pageReloads,3);assert.ok(t.tabMap.has(tabId));
    await t.wake();assert.equal(t.reloaded,3);
    fixed=true;await t.message({type:'MLT_ENGINE_RESUME'});await t.until(()=>t.storage[KEY]?.completed===1);assert.equal(t.reloaded,3);assert.equal(t.created,1);assert.equal(imported,1);assert.equal(t.publishClicks,0);
    console.log('PASS: persistent 404 parks original tab; manual recovery resumes current item without extra reload');
  }
  {
    let rejected=true;
    const t=setup({behavior:{onCreate:()=>{if(rejected)throw Error('Chrome could not create tab');}}});
    const ids=['377627124704','377627124705'];t.storage.erfb_mercari_queue_v1=ids.map(id=>({id,state:'queued'}));
    await t.message({type:'MLT_ENGINE_START',mode:'publish',items:ids.map(id=>t.item(id)),gapSeconds:25});
    await t.until(()=>t.storage[KEY]?.status==='paused-attention');assert.equal(t.storage[KEY].phase,'open-pending');assert.equal(t.storage[KEY].index,0);assert.equal(t.created,0);assert.equal(t.publishClicks,0);
    await t.wake();assert.equal(t.created,0);rejected=false;
    await t.message({type:'MLT_ENGINE_RESUME'});await t.until(()=>t.storage[KEY]?.completed===1);assert.equal(t.created,1);assert.equal(t.publishClicks,1);
    console.log('PASS: tabs.create rejection pauses first item; explicit resume creates one tab and publishes once');
  }
  {
    let checks=0;
    const t=setup({behavior:{initialTab:{url:'about:blank',status:'loading'},onGet:tab=>{if(tab.url==='about:blank'&&++checks>=2){tab.url='https://www.mercari.com/sell/';tab.status='complete';}}}});
    const id='377627124704';t.storage.erfb_mercari_queue_v1=[{id,state:'queued'}];
    await t.message({type:'MLT_ENGINE_START',mode:'draft',items:[t.item(id)],gapSeconds:25});
    await t.until(()=>t.storage[KEY]?.completed===1);assert.equal(t.created,1);assert.equal(t.reloaded,0);
    console.log('PASS: new about:blank tab settles to /sell/ without reload or duplicate creation');
  }
  {
    let checks=0,enabled=false;
    const t=setup({behavior:{onCheck:()=>++checks===1||enabled?{ok:true,issues:[]}:{ok:false,actionButtonBlocked:true,issues:['Mercari List button disabled.'],state:{diagnostics:{invalidFields:[{field:'Format',problem:'required'}]}}}}});
    const id='377627124704';t.storage.erfb_mercari_queue_v1=[{id,state:'queued'}];
    await t.message({type:'MLT_ENGINE_START',mode:'publish',items:[t.item(id)],gapSeconds:25});
    await t.until(()=>t.storage[KEY]?.status==='paused-attention');
    assert.equal(checks,2);assert.equal(t.publishClicks,0);assert.equal(t.registry.entries[id],undefined);assert.equal(t.created,1);assert.equal(t.reloaded,0);
    assert.match(t.storage[KEY].lastError,/Format \(required\)/);assert.equal(t.storage[KEY].index,0);
    enabled=true;await t.message({type:'MLT_ENGINE_RESUME'});await t.until(()=>t.storage[KEY]?.completed===1);
    assert.equal(t.publishClicks,1);assert.equal(t.created,1);
    console.log('PASS: fresh precommit readiness parks current item before reservation; resume succeeds once');
  }
  {
    const t=setup({behavior:{onPublish:()=>{throw Error('Message port closed after send');}}});
    const id='377627124704';t.storage.erfb_mercari_queue_v1=[{id,state:'queued'}];
    await t.message({type:'MLT_ENGINE_START',mode:'publish',items:[t.item(id)],gapSeconds:25});
    await t.until(()=>t.events.some(e=>e.code==='ENGINE_PUBLISH_ACK_MISSING'));
    assert.equal(t.publishClicks,1);assert.equal(t.registry.entries[id].status,'pending');
    assert.equal(t.storage[KEY].phase,'submission-pending');await t.wake();assert.equal(t.publishClicks,1);
    console.log('PASS: lost publish acknowledgment does not resend through injection fallback');
  }
  {
    const t=setup(),ids=['377627124704','377627124705','377627124706','377627124707'];
    t.storage.erfb_mercari_queue_v1=ids.map(id=>({id,state:'queued'}));
    t.registry.entries[ids[0]]={status:'retry-authorized',attemptId:'batch-old-12345678'};
    t.registry.entries[ids[1]]={status:'confirmed',mercariId:'m777',liveUrl:'https://www.mercari.com/us/item/m777/'};
    t.registry.entries[ids[2]]={status:'pending',attemptId:'batch-old-87654321'};
    const message={type:'MLT_ENGINE_START',mode:'publish',relisting:true,items:ids.map(id=>t.item(id)),gapSeconds:25};
    assert.equal((await t.message({...message,mode:'draft'})).ok,false);
    const r=await t.message(message);assert.equal(r.ok,true,r.error);assert.equal(r.total,1);
    await t.until(()=>t.storage[KEY]?.completed===1);assert.equal(t.publishClicks,1);assert.equal(t.created,1);assert.equal(t.registry.entries[ids[0]].status,'confirmed');
    assert.deepEqual(t.storage[KEY].items.map(x=>x.id),[ids[0]]);
    assert.equal(t.registry.entries[ids[1]].mercariId,'m777');assert.equal(t.registry.entries[ids[2]].status,'pending');
    console.log('PASS: Relisting Start rechecks authorization; confirmed, pending and ordinary queued IDs never open a tab');
  }
  {
    const t=setup();const id='377627124704';t.registry.entries[id]={status:'retry-authorized',attemptId:'batch-old-12345678'};
    t.storage[KEY]={status:'paused',id:'old-batch',items:[{id}],index:0};
    const r=await t.message({type:'MLT_ENGINE_START',mode:'publish',relisting:true,items:[t.item(id)],gapSeconds:25});
    assert.equal(r.ok,false);assert.equal(t.storage[KEY].id,'old-batch');assert.equal(t.created,0);
    console.log('PASS: Relisting cannot replace a paused batch');
  }
  {
    let ready=false,imports=0,fills=0;
    const t=setup({behavior:{onImport:(id,m)=>{imports++;assert.equal(m.itemId,'mercari:m65600805197');assert.equal(m.urls.length,1);return {ok:true};},onFill:(_id,m)=>{fills++;assert.equal(m.config.listingMode,'direct');assert.equal(m.config.template,'');return ready?{ok:true}:{ok:false,error:'DIRECT_FORM_REVIEW: Category missing'};}}});
    const id='mercari:m65600805197',item={...t.item(id),manualProduct:{source:'mercari',id:'m65600805197',url:'https://www.mercari.com/us/item/m65600805197/',images:['https://u-mercari-images.mercdn.net/photos/m65600805197_1.jpg']},rightsConfirmed:true};
    Object.assign(item.config,{listingMode:'direct',template:'',description:'This is a verified test product.',authorizedContent:true,directCondition:'ConditionNew',categoryPath:'Home > Artwork > Posters'});
    t.storage.erfb_mercari_queue_v1=[{id,state:'queued'}];
    const invalid=await t.message({type:'MLT_ENGINE_START',mode:'draft',items:[{...item,config:{...item.config,authorizedContent:false}}]});assert.equal(invalid.ok,false);
    const started=await t.message({type:'MLT_ENGINE_START',mode:'draft',items:[item]});assert.equal(started.ok,true,started.error);
    await t.until(()=>t.storage[KEY]?.status==='paused-attention');const tabId=t.storage[KEY].tabId;assert.equal(t.storage[KEY].phase,'gallery-ready');assert.equal(t.storage[KEY].awaitingDirectForm,true);assert.equal(imports,1);assert.equal(t.created,1);assert.equal(t.publishClicks,0);
    ready=true;await t.message({type:'MLT_ENGINE_RESUME'});await t.until(()=>t.storage[KEY]?.completed===1);assert.equal(imports,1);assert.equal(fills,2);assert.equal(t.created,1);assert.equal(t.tabMap.has(tabId),false);assert.equal(t.storage[KEY].awaitingDirectForm,undefined);
    console.log('PASS: Direct category review parks same tab and resumes without duplicate import or publish');
  }
  console.log('PASS: persistent runner VM tests');
})().catch(e=>{console.error(e.stack||e);process.exitCode=1;});
