"""Offline real generated content runtime: read-only page diagnostics."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
    try:
        page=browser.new_page()
        page.route('**/*',lambda r:r.abort())
        page.set_content('<html><head><title>404 - Page Not Found</title></head><body><h1>Page not found</h1></body></html>')
        page.evaluate('''()=>{window.listener=null;window.chrome={runtime:{lastError:null,onMessage:{addListener(f){window.listener=f;}},sendMessage(m,cb){if(cb)cb();}}};}''')
        for file in ['niche-fields.js','product-source.js']:page.add_script_tag(content=(ROOT/file).read_text())
        src=(ROOT/'mercari-content.js').read_text().replace("  'use strict';", "  'use strict'; const location={origin:'https://www.mercari.com',pathname:'/sell/'};",1)
        page.add_script_tag(content=src)
        result=page.evaluate('''()=>{
          const state=()=>{let s;listener({type:'MLT_PREFLIGHT',expectedZip:'30577'},{},r=>s=r.state);return s;};
          const assert=(cond,msg)=>{if(!cond)throw Error(msg);};
          let r=state();assert(r.pageProblem==='not-found'&&!r.hydrated&&r.pristine,JSON.stringify(r));
          document.title='Access denied';document.body.innerHTML='<h1>Access denied</h1>';r=state();assert(r.pageProblem==='blocked',JSON.stringify(r));
          document.title='Service unavailable';document.body.innerHTML='<h1>503 Service Unavailable</h1>';r=state();assert(r.pageProblem==='server-error',JSON.stringify(r));
          document.title='Create Listing';document.body.innerHTML='<input id="sellName"><input data-testid="SellPhotoInput" type="file"><div data-testid="ShipsFrom">30577</div>';r=state();assert(r.pageProblem===null&&r.hydrated&&!r.formReady&&r.pristine&&r.zipMatched,JSON.stringify(r));
          document.body.insertAdjacentHTML('beforeend','<textarea id="sellDescription"></textarea><input id="Price"><button data-testid="ListingTemplatesEntryButton">Template</button>');r=state();assert(r.formReady,JSON.stringify(r));
          document.querySelector('#sellName').value='404 - Example title';r=state();assert(r.pageProblem===null&&!r.pristine,JSON.stringify(r));
          return 'PASS: generated runtime distinguishes 404, blocked, 503 and pristine hydrated form; listing title is not treated as a page error';
        }''')
        print(result,flush=True)
    finally:
        browser.close()
