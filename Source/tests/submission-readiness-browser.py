"""Offline Chromium integration: real runtime + HTML controls and delayed DOM changes.
No marketplace network, credentials or real submissions.
"""
from pathlib import Path
import os,re
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
HTML='''<!doctype html><html><body>
<input id="sellName" value="Example game"><textarea id="sellDescription">Description</textarea>
<input id="Price" value="61.65"><div data-testid="ShipsFrom">30577</div>
<input data-testid="SellPhotoInput" type="file"><button data-testid="ListingTemplatesClearButton">Clear</button>
<div data-testid="SellCategoryFieldButton">Video Games</div><label>No brand / Not sure<input type="checkbox" checked></label>
<div data-testid="ConditionNew"><input type="radio" name="condition" checked></div>
<input id="MERCARI" type="radio" checked><div data-testid="SelectShippingHelperText">USPS Ground Advantage | 8 oz</div>
<div data-testid="UploadedPhoto"><img data-testid="PreviewThumbnail" src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7"></div>
<button data-testid="ListButton" disabled>List</button><button data-testid="SaveDraftButton">Save Draft</button>
</body></html>'''
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
    try:
        page=browser.new_page()
        page.route('**/*',lambda r:r.abort())
        page.set_content(HTML)
        page.evaluate('''()=>{window.logs=[];window.listener=null;window.clicks=0;window.chrome={runtime:{lastError:null,onMessage:{addListener(f){window.listener=f;}},sendMessage(m,cb){if(m.entry)logs.push(m.entry);if(cb)cb();}}};document.body.addEventListener('click',e=>{if(e.target.matches('button'))clicks++;});}''')
        for file in ['niche-fields.js','product-source.js']:page.add_script_tag(content=(ROOT/file).read_text())
        src=(ROOT/'mercari-content.js').read_text()
        decorated=src.replace("  'use strict';", "  'use strict'; const location={origin:'https://www.mercari.com',pathname:'/sell/'};",1)
        decorated=re.sub(r'\}\)\(\);\s*$','lastTemplate="Games";lastVerifiedShipping={carrier:"USPS Ground Advantage",weightOz:8};globalThis.testSubmission={checkPublishReady};})();',decorated)
        # Only shorten the readiness deadline for deterministic, offline negative tests.
        decorated=decorated.replace('const deadline=Date.now()+12000;', 'const deadline=Date.now()+900;')
        page.add_script_tag(content=decorated)
        page.wait_for_function("document.querySelector('img').complete && document.querySelector('img').naturalWidth>0")
        result=page.evaluate('''async()=>{
          const assert=(cond,label)=>{if(!cond)throw Error(label);};
          const config={title:'Example game',template:'Games',price:'61.65',expectedShipsFrom:'30577',weightOz:'8',carrier:'USPS Ground Advantage',noBrand:true,conditionNew:true,freeShippingYes:false};
          const check=mode=>new Promise((resolve,reject)=>{const keep=listener({type:'MLT_PUBLISH_CHECK',mode,config,expectedPhotos:1},{},resolve);if(keep!==true)reject(Error('message port not kept open'));});
          const list=document.querySelector('[data-testid="ListButton"]');
          let r=await check('draft');assert(r.ok,JSON.stringify(r));assert(list.disabled,'List should remain disabled');
          setTimeout(()=>{const next=list.cloneNode(true);next.disabled=false;list.replaceWith(next);},180);
          r=await check('publish');assert(r.ok,JSON.stringify(r));
          const fresh=document.querySelector('[data-testid="ListButton"]');
          fresh.setAttribute('aria-disabled','true');r=await check('publish');assert(!r.ok&&r.actionButtonBlocked&&r.state.actionButton.reason==='disabled',JSON.stringify(r));
          fresh.removeAttribute('aria-disabled');fresh.style.display='none';r=await check('publish');assert(!r.ok&&r.state.actionButton.reason==='hidden',JSON.stringify(r));
          fresh.remove();r=await check('publish');assert(!r.ok&&r.state.actionButton.reason==='missing',JSON.stringify(r));
          document.querySelector('[data-testid="SaveDraftButton"]').disabled=true;r=await check('draft');assert(!r.ok&&r.state.actionButton.id==='SaveDraftButton'&&r.actionButtonBlocked,JSON.stringify(r));
          assert(clicks===0,'preflight must never click');
          const commit=()=>new Promise(resolve=>listener({type:'MLT_PUBLISH_COMMIT',consent:'EXPLICIT_BATCH_LIVE',config,expectedPhotos:1},{},resolve));
          const newList=document.createElement('button');newList.dataset.testid='ListButton';newList.textContent='List';newList.disabled=true;document.body.append(newList);
          const extra=document.createElement('input');extra.id='DVDFormat';extra.required=true;document.body.append(extra);
          r=await commit();assert(!r.ok&&r.actionButtonBlocked&&r.state.diagnostics.invalidFields.some(x=>x.field==='DVDFormat'&&x.problem==='required'),JSON.stringify(r));
          assert(clicks===0,'disabled button must not be clicked');extra.remove();
          newList.disabled=false;r=await commit();assert(r.ok&&clicks===1,JSON.stringify(r));
          r=await commit();assert(!r.ok&&clicks===1,'no duplicate click');
          return 'PASS: real generated content runtime + async message router; delayed replacement, draft/list separation, aria-disabled, hidden, missing; diagnostic required field; final commit single click on offline form';
        }''')
        print(result,flush=True)
    finally:
        browser.close()
