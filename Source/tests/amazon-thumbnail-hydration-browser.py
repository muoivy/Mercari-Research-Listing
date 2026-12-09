"""Reconstructed from the supplied Kindle thumbnail/main-view HTML attributes.
Simulates Amazon creating each LI only when hovered; no live Amazon connection.
"""
from pathlib import Path
import os,re
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
URL='https://www.amazon.com/dp/B000TEST01'
HI=['71z-UjzedoL','611fGdCPxvL','71TgMnVNyxL','71j8BPHo+UL','61wLSFEjx0L','71WH9FFsyHL','71oQalVzI1L']
TH=['41QeuctU0AL','317YFnwZFmL','41gcEpT5ErL','41R3Wygsh4L','41KTUdlTzSL','41Uky9WVkLL','41D6dw1bJZL']
BASE='https://m.media-amazon.com/images/I/'
EXPECTED=[BASE+i+'._AC_SL1500_.jpg' for i in HI]
TITLE='Amazon Kindle Paperwhite Signature Edition 32GB (2024 model)'
CLASSES='a-unordered-list a-nostyle a-horizontal list maintain-height'

def slot(i):
    return f'<li class="image item itemNo{i} maintain-height" data-csa-c-posy="{i+1}" data-csa-c-action="image-block-main-image-hover"><div class="imgTagWrapper"><img {"id=landingImage" if i==0 else ""} data-old-hires="{EXPECTED[i]}"></div></li>'
def thumb(i):
    return f'<li class="a-spacing-small item imageThumbnail a-declarative" data-csa-c-posy="{i+1}" data-csa-c-action="image-block-alt-image-hover"><span class="a-button {"a-button-selected" if i==0 else ""}"><input role="radio" aria-checked="{"true" if i==0 else "false"}"><img src="{BASE}{TH[i]}._AC_SR40,60_.jpg"><span class="textMoreImages">{7-i}+</span></span></li>'
def layout(indices,positioned=True):
    rail=''.join(thumb(i) for i in range(7))
    if not positioned:
        import re
        rail=re.sub(r' data-csa-c-posy="\d+"','',rail)
    return f'''<h1 id="productTitle">{TITLE}</h1><input id="ASIN" value="B000TEST01"><div id="corePrice_feature_div"><span class="priceToPay"><span class="a-offscreen">$49.00</span></span></div><div id="imageBlock"><div id="altImages"><ul aria-label="Image thumbnails" class="a-button-list" role="radiogroup"><li class="360IngressTemplate aok-hidden"><img src="{BASE}SpinThumb.jpg"></li><li class="template"><span class="placeHolder"></span></li>{rail}<li class="imageThumbnail videoThumbnail" data-csa-c-posy="8"><img src="{BASE}VideoThumb.jpg"></li></ul></div><ul id="main-gallery" class="{CLASSES}">{''.join(slot(i) for i in indices)}<li class="swatchHoverExp a-hidden maintain-height"><img data-old-hires="{BASE}71pP1F-SgjL._AC_SL1500_.jpg"></li><li class="template"><span class="placeHolder"></span></li><li id="noFlashContent" class="noFlash a-hidden">Video</li><li data-csa-c-media-type="VIDEO"><div data-old-hires="{BASE}VideoImage._AC_SL1500_.jpg"></div></li></ul></div>'''

BOOT='''({slots,ignore,positioned,change})=>{
 window.hovered=[];
 document.querySelector('#altImages').addEventListener('mouseover',event=>{
   const li=event.target.closest('li.imageThumbnail:not(.videoThumbnail)');if(!li)return;
   const i=[...document.querySelectorAll('#altImages li.imageThumbnail:not(.videoThumbnail)')].indexOf(li);
   hovered.push(i);
   if(change&&i===1){document.querySelector('#ASIN').value='B000TEST02';return;}
   if(ignore===i)return;
   for(const l of document.querySelectorAll('#altImages li.imageThumbnail:not(.videoThumbnail)')){l.querySelector('input').setAttribute('aria-checked',String(l===li));l.querySelector('.a-button').classList.toggle('a-button-selected',l===li);}
   setTimeout(()=>{const root=document.querySelector('#main-gallery');if(!root.querySelector('.itemNo'+i))root.insertAdjacentHTML('beforeend',slots[i]);},25);
 });
}'''
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
    page=b.new_page();page.route('**/*',lambda r:r.abort())
    def read(indices,ignore=-1,positioned=True,change=False):
        page.set_content(layout(indices,positioned),wait_until='domcontentloaded')
        page.add_script_tag(content=(ROOT/'manual-research/product-reader.js').read_text())
        page.evaluate(BOOT,dict(slots=[slot(i) for i in range(7)],ignore=ignore,positioned=positioned,change=change))
        result=page.evaluate('async url=>{try{return await ERFB_MANUAL_READER.captureForPopup(document,url)}catch(e){return {error:e.message}}}',URL)
        return result,page.evaluate('hovered')
    data,hovered=read([0,4,3,2,5,1,6]);assert data['images']==EXPECTED and hovered==[],(data,hovered)
    print('PASS complete Kindle layout in supplied DOM order: 7 exact hi-res URLs, sorted 1-7, no hover; swatch and video excluded')
    data,hovered=read([0]);assert data['images']==EXPECTED and hovered==[1,2,3,4,5,6,0],(data,hovered)
    assert data['price']==49 and data['title']==TITLE
    print('PASS initial cover only: hydrate 6 missing slots by hover, wait for delayed HTML, restore original thumbnail; exact 7 URLs')
    data,hovered=read([0,4,2]);assert data['images']==EXPECTED and hovered==[1,3,5,6,0],(data,hovered)
    print('PASS partial gallery: only hover missing slots')
    data,hovered=read([0],ignore=4);assert 'error' in data and '5' in data['error'],(data,hovered)
    print('PASS failed synthetic hover: reject incomplete gallery, no thumbnail fallback')
    data,hovered=read([0],positioned=False);assert data['images']==EXPECTED,(data,hovered)
    print('PASS unpositioned thumbnail rail: hydrate real photo items, count-check and read main slots')
    data,hovered=read([0],change=True);assert 'error' in data and 'Biến thể' in data['error'],data
    print('PASS ASIN changes during hover: fail closed')
    # Test the production async executeScript callback, persistence and export
    # with a local DOM and injected mock tab location. Chrome APIs remain mocks.
    popup=re.sub(r'<script\b[^>]*>.*?</script>','',(ROOT/'popup.html').read_text(),flags=re.S)
    fixture=layout([0])
    page.set_content(popup+fixture,wait_until='domcontentloaded')
    page.add_script_tag(content=(ROOT/'manual-research/product-reader.js').read_text())
    page.evaluate(BOOT,dict(slots=[slot(i) for i in range(7)],ignore=-1,positioned=True,change=False))
    page.evaluate('''({url,first})=>{
        window.store={manual_research_products:{schemaVersion:1,products:[{source:'amazon',id:'B000TEST01',url,title:'Previous product',price:49,currency:'USD',images:[first],capturedAt:'2026-11-28T00:00:00Z'}]}};
        window.exported=null;let listener;
        window.chrome={runtime:{id:'mock',getURL:p=>'chrome-extension://mock/'+p,getManifest:()=>({version:'3.3.14'}),onMessage:{addListener:f=>listener=f},sendMessage:m=>new Promise(resolve=>listener(m,{id:'mock',url:'chrome-extension://mock/popup.html'},resolve))},tabs:{get:async()=>({active:true,id:1,url}),query:async()=>[{active:true,id:1,url}]},scripting:{executeScript:async spec=>{
          if(spec.files)return [{}];
          const reader=ERFB_MANUAL_READER;
          // Simulate the target tab's location for the actual injected function.
          const fn=new Function('location','globalThis','return ('+spec.func.toString()+')')({href:url},{ERFB_MANUAL_READER:{version:reader.version,captureForPopup:()=>reader.captureForPopup(document,url)}});
          return [{result:await fn(...spec.args)}];
        }},storage:{local:{get:async k=>({[k]:structuredClone(store[k])}),set:async obj=>Object.assign(store,structuredClone(obj)),remove:async k=>{delete store[k]}},onChanged:{addListener(){}}},downloads:{download:async options=>{exported=JSON.parse(await (await fetch(options.url)).text());return 42;}}};
    }''',dict(url=URL,first=EXPECTED[0]))
    for name in ['product-source.js','manual-research/manual-repository.js','manual-research/capture-service.js','manual-research/popup-capture.js']:page.add_script_tag(content=(ROOT/name).read_text())
    page.wait_for_function('!document.querySelector("#getProduct").disabled')
    page.locator('#getProduct').click();page.wait_for_function('document.querySelector("#captureStatus").dataset.state==="success"')
    assert '7 ảnh' in page.locator('#capturedDetails').inner_text()
    page.locator('#downloadJson').click();page.wait_for_function('exported!==null')
    db=page.evaluate('exported');assert len(db['products'])==1 and db['products'][0]['images']==EXPECTED
    assert 'galleryDiagnostics' not in db['products'][0]
    before=page.evaluate('structuredClone(store)')
    page.evaluate("document.querySelectorAll('#main-gallery li.image:not(.itemNo0)').forEach(el=>el.remove());document.querySelector('#altImages').replaceWith(document.querySelector('#altImages').cloneNode(true))")
    page.evaluate(BOOT,dict(slots=[slot(i) for i in range(7)],ignore=4,positioned=True,change=False))
    page.locator('#getProduct').click();page.wait_for_function('document.querySelector("#captureStatus").dataset.state==="error"')
    assert page.evaluate('store')==before
    print('PASS real async callback -> service -> popup -> JSON with 7 exact URLs, failed recapture preserves existing record')
    b.close()
