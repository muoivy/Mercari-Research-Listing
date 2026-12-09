"""Offline Chromium Shipping tests. Carrier rows use the supplied real HTML fixture
or legacy markup. Selection and Save handlers simulate the site; no network or real listing.
"""
from pathlib import Path
import os, re
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
BOOT=r'''() => {
window.logs=[];window.chrome={runtime:{lastError:null,onMessage:{addListener(){}},sendMessage(m,cb){if(m.entry)logs.push(m.entry);if(cb)cb();}}};
window.setupShipping=(opts={})=>{
  document.body.innerHTML='<input id="sellName" value="Test Book"><textarea id="sellDescription">Description</textarea><input data-testid="SellPhotoInput" type="file"><div data-testid="ShipsFrom">64093</div><button data-testid="ListingTemplatesClearButton">Clear</button><div data-testid="SellCategoryFieldButton">Books</div><input id="Price" value="20"><input id="MERCARI" type="radio" checked><button data-testid="SelectShipping">Shipping</button><div data-testid="SelectShippingHelperText"></div><button data-testid="ListButton">List</button><div id="mount"></div>';
  window.stats={open:0,wrapper:0,next:0,save:0,shoe:0,recommended:0,selected:null}; logs.length=0;
  const q=(s,r=document)=>r.querySelector(s), mount=q('#mount');
  const root=()=>q('[data-testid="DialogBody"]');
  function addShoe(){const area=q('#shoeArea');if(!area)return;area.innerHTML='<label>Fits in shoebox <input type="radio" name="shoebox" data-testid="FitsInShoeboxYes"></label>';q('[data-testid="FitsInShoeboxYes"]').addEventListener('click',()=>stats.shoe++);}
  if(opts.placeholder){
    const original=q('[data-testid="SelectShipping"]');
    const wrap=document.createElement('div');wrap.setAttribute('data-testid','ShippingClass');
    wrap.innerHTML='<input data-testid="SelectShipping" readonly required value="Add title and category to enable shipping">';
    original.replaceWith(wrap);wrap.onclick=()=>stats.wrapper++;
    const input=q('[data-testid="SelectShipping"]');
    if(opts.disabled)input.disabled=true;
    if(opts.ariaDisabled)wrap.setAttribute('aria-disabled','true');
    if(opts.direct){q('[data-testid="ListingTemplatesClearButton"]').remove();q('[data-testid="SellCategoryFieldButton"]').textContent=opts.emptyCategory?'Select category':'Home > Artwork > Other';}
  }
  q('[data-testid="SelectShipping"]').onclick=()=>{
    stats.open++;if(opts.noModal)return;
    mount.innerHTML=(opts.legacy?'<div data-testid="EditShippingClassModal">':'')+`<div role="document" data-testid="DialogBody"><h5 data-testid="EditShippingClassModalTitle">Shipping</h5>
      <div data-testid="RecommendedShippingLabel">Recommended USPS Media Mail | Up to 1 lb | $4.47</div><button data-testid="UseThisButton">Use label</button>
      <div data-testid="PackageWeightNote"><h3>How heavy will the package be?</h3><p>Think about the packaging you’ll use.</p></div>
      <div data-testid="PackageWeights"><input data-testid="ItemWeightInPounds" id="lb" name="weight_in_pounds" type="text" value=""><span>lb</span><input data-testid="ItemWeightInOunces" id="oz" name="weight_in_ounces" type="text" value="16"><span>oz</span></div><div id="shoeArea"></div>
      <button data-testid="SelectCarrierButton">Next</button></div>`+(opts.legacy?'</div>':'');
    q('[data-testid="UseThisButton"]').onclick=()=>stats.recommended++;
    if(opts.legacy)addShoe();
    if(opts.renamed)q('#shoeArea').innerHTML='<label>Fits in shoe box? <input type="radio" data-testid="NewShoeYes"></label>';
    if(opts.unknown)q('[data-testid="PackageWeightNote"]').remove();
    if(opts.delayed)setTimeout(addShoe,300);
    if(opts.normalized)q('#oz').addEventListener('change',e=>{q('#lb').value='1';e.target.value='0';});
    if(opts.wrongWeight)q('#oz').addEventListener('change',e=>{e.target.value='15';});
    q('[data-testid="SelectCarrierButton"]').onclick=()=>{
      stats.next++;stats.weight=(Number(q('#lb').value)||0)*16+(Number(q('#oz').value)||0);
      if(opts.realCarrier){
        mount.innerHTML=window.carrierFixture;
        const list=q('[data-testid="shipping-choices"]');
        const rows=()=>[...list.querySelectorAll('[data-testid="AvailableShippingOption"]')];
        const media=rows().find(el=>el.dataset.displayName==='USPS Media Mail');
        if(opts.noCarrier)media.remove();
        if(opts.duplicate)list.append(media.cloneNode(true));
        if(opts.wrongAttr)media.dataset.displayName='USPS Media Mail Restricted';
        if(opts.legacyNames)for(const el of rows())el.removeAttribute('data-display-name');
        if(opts.disabledCarrier)media.querySelector('input').disabled=true;
        if(opts.delayedCarrier){media.remove();setTimeout(()=>list.append(media),700);}
        const save=q('[data-testid="SelectCarrierSaveButton"]');
        list.addEventListener('click',e=>{
          const input=e.target.closest('input[type="radio"]'); if(!input||input.disabled)return;
          const target=input.closest('[data-testid="AvailableShippingOption"]');
          for(const row of rows())row.querySelector('input').checked=row===target;
          if(opts.rerender){const clone=target.cloneNode(true);target.replaceWith(clone);clone.querySelector('input').checked=true;}
          if(!opts.saveDisabled)setTimeout(()=>save.disabled=false,200);
        });
        save.onclick=()=>{
          stats.save++;const selected=rows().filter(el=>el.querySelector('input').checked);
          stats.selected=selected.length===1?selected[0].dataset.displayName||selected[0].querySelector('p').textContent:null;
          stats.selectedId=selected[0]?.getAttribute('data-shipping-class-id');
          mount.innerHTML='';q('[data-testid="SelectShippingHelperText"]').textContent=stats.selected+' | Up to 1 lb';
        };
        return;
      }
      root().innerHTML='<h5 data-testid="EditShippingClassModalTitle">Select carrier</h5>'+(!opts.noCarrier?'<label data-testid="AvailableShippingOption">USPS Ground Advantage | Up to 1 lb <input type="radio" name="carrier" value="ground"></label>':'')+'<label data-testid="AvailableShippingOption">USPS Media Mail | Up to 1 lb <input type="radio" name="carrier" value="media" checked></label><button data-testid="SelectCarrierSaveButton">Save</button>';
      q('[data-testid="SelectCarrierSaveButton"]').onclick=()=>{stats.save++;stats.selected=q('input[name="carrier"]:checked').value;mount.innerHTML='';q('[data-testid="SelectShippingHelperText"]').textContent=stats.selected==='ground'?'USPS Ground Advantage | Up to 1 lb':'USPS Media Mail | Up to 1 lb';};
    };
  };
};
}'''
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
    try:
        page=browser.new_page()
        page.route('**/*',lambda route:route.abort())
        page.set_content('<html><body></body></html>')
        page.evaluate(BOOT)
        page.evaluate('(html)=>window.carrierFixture=html',(ROOT/'tests/fixtures/shipping-carrier-mercari.html').read_text())
        for file in ['niche-fields.js','product-source.js','mercari-listing/strategies/direct-contract.js']:
            page.add_script_tag(content=(ROOT/file).read_text())
        src=(ROOT/'mercari-content.js').read_text()
        decorated=re.sub(r'\}\)\(\);\s*$','globalThis.shippingTest={stepShipping,shippingShoeboxVerified,checkPublishReady,verified:()=>lastVerifiedShipping,setVerified:s=>lastVerifiedShipping=s};})();',src)
        assert decorated!=src
        decorated=decorated.replace("  'use strict';", "  'use strict'; const location={origin:'https://www.mercari.com',pathname:'/sell/'};",1)
        # Remove only the unrelated UI pacing delays in this offline harness.
        decorated=decorated.replace('await delay(ms); return ms;', 'await delay(5); return ms;')
        # Shorten only the new carrier search timeout for negative fixtures.
        decorated=decorated.replace("'Mapped shipping carrier: '+desiredCarrier, 16000","'Mapped shipping carrier: '+desiredCarrier, 2300")
        decorated=decorated.replace("'Mapped Shipping control enabled',12000","'Mapped Shipping control enabled',350").replace("'Shipping modal opened', 5500","'Shipping modal opened', 400")
        page.add_script_tag(content=decorated)
        scenario=r'''async()=>{
          const assert=(ok,msg)=>{if(!ok)throw Error(msg);};
          const config={weightOz:'16',carrier:'USPS Ground Advantage',fitsInShoebox:true,freeShippingYes:false};
          async function run(opts={},overrides={},errorPattern=null){
            setupShipping(opts);let error=null;try{await shippingTest.stepShipping({...config,...overrides});}catch(e){error=e.message;}
            if(errorPattern){assert(error&&errorPattern.test(error),'expected failure: '+error);assert(stats.save===0,'must not save invalid shipping');assert(shippingTest.verified()===null,'no stale verification');return {...stats};}
            assert(!error,error);assert(stats.next===1&&stats.save===1,'one Next and Save');assert(stats.weight===Number(overrides.weightOz||16),'weight exact');assert(opts.realCarrier ? stats.selectedId===({'USPS Ground Advantage':'2550','UPS Ground Saver':'2446','UPS Ground':'2416','FedEx Ground Economy':'2483','FedEx Home':'2453','USPS Media Mail':'2325','USPS Priority Mail':'2572'})[overrides.carrier||config.carrier] : stats.selected===(overrides.carrier==='USPS Media Mail'?'media':'ground'),'Mapping carrier exact: '+stats.selected);assert(stats.recommended===0,'recommendation not clicked');return {...stats,verified:shippingTest.verified()};
          }
          let r=await run();assert(r.verified.fitsInShoebox===null&&r.verified.shoeboxStatus==='not-present','explicit absent state');
          assert(!shippingTest.checkPublishReady(config,1).issues.some(x=>x.includes('Shipping settings not verified')),'publish accepts known weight-only evidence');
          shippingTest.setVerified({...r.verified,shoeboxStatus:undefined});assert(shippingTest.checkPublishReady(config,1).issues.some(x=>x.includes('Shipping settings not verified')),'publish rejects unknown absence');
          r=await run({legacy:true},{weightOz:'8'});assert(r.shoe===1&&r.verified.fitsInShoebox===true,'legacy YES selected');
          r=await run({delayed:true});assert(r.shoe===1&&r.verified.shoeboxStatus==='present','delayed legacy control handled');
          r=await run({legacy:true},{fitsInShoebox:false});assert(r.shoe===0&&r.verified.fitsInShoebox===false,'opt-out unchanged');
          r=await run({normalized:true},{carrier:'USPS Media Mail'});assert(r.verified.weightOz===16,'normalized total accepted');
          r=await run({renamed:true},{},/Shoebox control or recognized/);assert(r.next===0,'unknown renamed prompt stops before Next');
          r=await run({unknown:true},{},/Shoebox control or recognized/);assert(r.next===0,'unknown screen stops before Next');
          r=await run({wrongWeight:true},{},/weight verification/);assert(r.next===0,'incorrect weight stops before Next');
          r=await run({noCarrier:true},{},/Carrier not unique\/not found/);assert(r.next===1,'missing mapped carrier never saves recommendation');
          // All seven services in the supplied DOM, including the "New" badge.
          const services=['USPS Ground Advantage','UPS Ground Saver','UPS Ground','FedEx Ground Economy','FedEx Home','USPS Media Mail','USPS Priority Mail'];
          for(const carrier of services){r=await run({realCarrier:true},{carrier,weightOz:'8'});assert(r.verified.carrier===carrier,'verified exact mapped service');}
          const media={carrier:'USPS Media Mail',weightOz:'8'};
          r=await run({realCarrier:true,delayedCarrier:true},media);assert(r.selectedId==='2325','late service loaded');
          r=await run({realCarrier:true,rerender:true},media);assert(r.selectedId==='2325','re-rendered radio selected');
          r=await run({realCarrier:true,legacyNames:true},media);assert(r.selectedId==='2325','legacy New badge exact fallback');
          r=await run({realCarrier:true,legacyNames:true},{carrier:'UPS Ground'});assert(r.selectedId==='2416','legacy prefix collision avoided');
          await run({realCarrier:true,noCarrier:true},media,/Carrier not unique\/not found/);
          await run({realCarrier:true,duplicate:true},media,/Carrier not unique\/not found/);
          await run({realCarrier:true,wrongAttr:true},media,/Carrier not unique\/not found/);
          await run({realCarrier:true,disabledCarrier:true},media,/radio missing or disabled/);
          await run({realCarrier:true,saveDisabled:true},media,/Shipping Save enabled/);
          // A real enabled read-only input can retain the initial placeholder.
          const poster={weightOz:'8',carrier:'USPS Ground Advantage'};
          const direct={...poster,listingMode:'direct'};
          r=await run({placeholder:true},poster);assert(r.open===1&&r.verified.weightOz===8,'template placeholder same mapped shipping');
          r=await run({placeholder:true,direct:true},direct);assert(r.open===1&&r.verified.weightOz===8&&r.verified.carrier===poster.carrier,'direct opens same modal despite stale placeholder');
          r=await run({placeholder:true,direct:true,disabled:true},direct,/DIRECT_FORM_REVIEW:.*Shipping vẫn khóa/);assert(r.open===0&&r.wrapper===0,'never bypass disabled input via wrapper');
          r=await run({placeholder:true,direct:true,ariaDisabled:true},direct,/DIRECT_FORM_REVIEW:.*Shipping vẫn khóa/);assert(r.open===0&&r.wrapper===0,'never click aria-disabled ancestor');
          r=await run({placeholder:true,direct:true,emptyCategory:true},direct,/DIRECT_FORM_REVIEW: Category/);assert(r.open===0,'missing category blocks');
          r=await run({placeholder:true,direct:true,noModal:true},direct,/Shipping modal opened/);assert(r.open===1&&r.save===0,'enabled label alone not proof of modal or save');
          return 'PASS: shared Template/Direct Shipping with stale placeholder and real disabled/category/modal guards; legacy and weight-only Shipping regressions; all 7 real carrier rows, delayed/rendered radio, legacy badge and exact prefix, unavailable/duplicate/mismatched/disabled carrier and disabled Save';
        }'''
        if os.environ.get('MRL_SHIPPING_FOCUSED')=='1':
            start=scenario.index('          let r=await run();')
            end=scenario.index('          // A real enabled read-only input',start)
            scenario=scenario[:start]+'          let r;\n'+scenario[end:]
        result=page.evaluate(scenario)
        print('PASS: 6 targeted shared Shipping scenarios (Template/Direct placeholder, disabled, aria-disabled, empty category, no modal)' if os.environ.get('MRL_SHIPPING_FOCUSED')=='1' else result,flush=True)
    finally:
        browser.close()
