'use strict';
// Exercise the real source module with a deterministic fake clock and DOM state.
// No marketplace requests or real clicks.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'../mercari-listing/content/publish-verifier.js'),'utf8');
function setup({enableAfter=Infinity,list=true,draft=true,hidden=false,ariaDisabled=false,duplicate=false,formErrors=[],wrongPrice=false,invalidFields=[],disableOnScroll=false}={}){
  let clock=0,clicks=0,scrolled=false;
  const events=[];
  const config={title:'Example game',template:'Games',carrier:'USPS Ground Advantage',weightOz:'8',price:'61.65',expectedShipsFrom:'30577',noBrand:true,conditionNew:true};
  const button=(isList)=>({get disabled(){return isList&&(clock<enableAfter||(disableOnScroll&&scrolled));},matches(){return false;},getAttribute:k=>isList&&ariaDisabled&&k==='aria-disabled'?'true':null,shown:!isList||!hidden,scrollIntoView(){scrolled=true;},click(){clicks++;}});
  const listButton=button(true),draftButton=button(false);
  const snap=()=>({templateApplied:true,descriptionLength:50,titleLength:config.title.length,category:'Electronics > Video games',noBrandChecked:true,condition:'ConditionNew',prepaidSelected:true,shippingSummary:'USPS Ground Advantage',price:wrongPrice?1:61.65,uploadedPhotoCount:3,loadedPreviewCount:3,errors:formErrors,listButtonDisabled:list?listButton.disabled:null,saveDraftDisabled:draft?false:null});
  const c={Date:{now:()=>clock},location:{pathname:'/sell/'},domSnapshot:snap,preflight:()=>({hydrated:true,hasShipsFrom:true,zipMatched:true}),lastTemplate:config.template,lastVerifiedShipping:{carrier:config.carrier,weightOz:8},shippingShoeboxVerified:()=>true,lastVerifiedPayer:{value:'Yes (Recommended)'},payerIsYes:()=>true,lastVerifiedSize:null,NF:{requiredFields:()=>[],sizeInputSelector:'size'},now:()=>"2026-12-01T00:00:00Z",q:s=>s==='#sellName'?{value:config.title}:null,qa:s=>s.startsWith("input,textarea")?invalidFields:s==='ListButton'?(list?(duplicate?[listButton,button(true)]:[listButton]):[]):s==='SaveDraftButton'&&draft?[draftButton]:[],testid:s=>s,visible:el=>el.shown,busy:false,livePublishAttemptedThisTab:false,delay:async ms=>{clock+=ms;},emit:(...args)=>events.push(args),setTimeout:()=>{throw Error('No scheduled click permitted in this test');}};
  vm.createContext(c);vm.runInContext(source,c);
  return {c,config,events,get clock(){return clock;},get clicks(){return clicks;}};
}
test('Publish waits for real List button to become enabled, without clicking',async()=>{
  const t=setup({enableAfter:2100});
  const r=await t.c.waitSubmissionReady(t.config,3,'publish');
  assert.equal(r.ok,true);assert.equal(t.clock,2100);assert.equal(t.clicks,0);assert.equal(r.state.actionButton.id,'ListButton');
});
test('Draft checks Save Draft only, even if List is disabled or absent',async()=>{
  for(const list of [true,false]){const t=setup({list});const r=await t.c.waitSubmissionReady(t.config,3,'draft');assert.equal(r.ok,true);assert.equal(t.clock,0);assert.equal(r.state.actionButton.id,'SaveDraftButton');}
});
test('Persistent disabled List returns a bounded failure with button diagnostics',async()=>{
  const t=setup();const r=await t.c.waitSubmissionReady(t.config,3,'publish');assert.equal(r.ok,false);assert.equal(r.actionButtonBlocked,true);assert.equal(r.state.actionButton.reason,'disabled');assert.ok(t.clock>=12000&&t.clock<12400);assert.equal(t.clicks,0);
});
test('Missing/hidden/ambiguous/ARIA-disabled controls are not accepted',()=>{
  for(const [params,reason] of [[{list:false},'missing'],[{hidden:true},'hidden'],[{duplicate:true},'ambiguous'],[{enableAfter:0,ariaDisabled:true},'disabled']]){
    const t=setup(params);const r=t.c.checkPublishReady(t.config,3,'publish');assert.equal(r.ok,false);assert.equal(r.state.actionButton.reason,reason);assert.equal(r.actionButtonBlocked,true);
  }
  const t=setup({draft:false,enableAfter:0});assert.equal(t.c.checkPublishReady(t.config,3,'draft').state.actionButton.reason,'missing');
});
test('An enabled List button does not bypass price/form errors',async()=>{
  const t=setup({enableAfter:700,wrongPrice:true,formErrors:['Required field']});const r=await t.c.waitSubmissionReady(t.config,3,'publish');assert.equal(r.ok,false);assert.equal(r.actionButtonBlocked,false);assert.ok(r.issues.includes('Price not exact.'));assert.ok(r.issues.some(i=>i.includes('Required field')));assert.equal(t.clicks,0);
});
test('Commit refuses disabled List synchronously without scheduling a click',()=>{
  const t=setup();let r;t.c.scheduleLivePublish({consent:'EXPLICIT_BATCH_LIVE',config:t.config,expectedPhotos:3},v=>r=v);assert.equal(r.ok,false);assert.equal(r.actionButtonBlocked,true);assert.equal(t.clicks,0);
});

test('Final commit clicks the current enabled button once without a delayed timer',()=>{
  const t=setup({enableAfter:0});let r;
  const message={consent:'EXPLICIT_BATCH_LIVE',config:t.config,expectedPhotos:3};
  t.c.scheduleLivePublish(message,v=>r=v);assert.equal(r.ok,true);assert.equal(t.clicks,1);
  t.c.scheduleLivePublish(message,v=>r=v);assert.equal(r.ok,false);assert.equal(t.clicks,1);
});
test('Commit explicitly refuses if the button becomes disabled on scroll',()=>{
  const t=setup({enableAfter:0,disableOnScroll:true});let r;
  t.c.scheduleLivePublish({consent:'EXPLICIT_BATCH_LIVE',config:t.config,expectedPhotos:3},v=>r=v);
  assert.equal(r.ok,false);assert.equal(r.actionButtonBlocked,true);assert.equal(t.clicks,0);
});
test('Blocked action reports visible invalid controls without recording values',()=>{
  const field={id:'DVDFormat',shown:true,willValidate:true,validity:{valid:false,valueMissing:true},getAttribute:()=>null,matches:()=>false};
  const t=setup({invalidFields:[field,{...field,id:'hidden-field',shown:false}]});
  const r=t.c.checkPublishReady(t.config,3,'publish');
  assert.equal(r.state.diagnostics.invalidFields.length,1);
  assert.equal(r.state.diagnostics.invalidFields[0].field,'DVDFormat');assert.equal(r.state.diagnostics.invalidFields[0].problem,'required');
});
