"""Offline ImageBlockATF tests: exact supplied B071W27L6J script plus
reconstructed data fields from the other three scripts in the conversation.
No live Amazon network access. The page script is never executed by the reader.
"""
from pathlib import Path
import json, os, re, html
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
BASE='https://m.media-amazon.com/images/I/'
CLASSES='a-unordered-list a-nostyle a-horizontal list maintain-height'
READER=(ROOT/'manual-research/product-reader.js').read_text()
REAL=(ROOT/'tests/fixtures/manual/amazon-script-b071w27l6j.html').read_text()
REAL_TEXT=re.search(r'<script[^>]*>([\s\S]*?)</script>',REAL).group(1)
REAL_ENTRIES=json.loads(re.search(r"'colorImages'\s*:\s*\{\s*'initial'\s*:\s*A\.\$\.parseJSON\('(.*?)'\)",REAL_TEXT,re.S).group(1))
REAL_IDS=['81Hp7qbR2GL','81trn+MjHyL','71JKqWt+ZTL','819FGhIDUOL','71CvbC3VBhL','81nR-5MY-QL','81hVOJbd5uL']
REAL_EXPECTED=[BASE+i+'._SL1500_.jpg' for i in REAL_IDS]
KINDLE_HI=['71oXe8Q2v2L','51seYeLPo9L','71kV3fs9JLL','71d9OP+cjQL','71awClCcutL','71mdw1PXUoL','81z-tVxDyhL']
KINDLE_TH=['41s+ATVrO+L','21n+ZMZ+MNL','412cVV454-L','41jfEQhBM-L','41jl3XckXVL','41V4Vyq8RdL','51S1qyyXtdL']
OTHER_HI=['71plQ9WUD5L','71EVPykLy9L','81gVNRczhHL','71h4qnqobiL','81RpSKZiqRL','815gmJIfDsL','71k-ceHSnKL']
OTHER_TH=['41djVCwCrWL','51PRoWeJ5PL','51mpxNOva5L','41sFrbc34dL','51Pd5eiJ0aL','51Nzj4cBvnL','51EAh8VGIjL']
def entries(ids,thumbs,variants,suffixes,thumb_suffix):
    return [dict(hiRes=BASE+i+s,thumb=BASE+t+thumb_suffix,large=BASE+t+'.jpg',main={BASE+i+'._SY741_.jpg':[741,463]},variant=v,physicalIdForMedia=i) for i,t,v,s in zip(ids,thumbs,variants,suffixes)]
KINDLE=entries(KINDLE_HI,KINDLE_TH,['LEFT','MAIN','PT01','PT02','PT03','PT04','PT05'],['._AC_SL1500_.jpg']*7,'._AC_SR40,60_.jpg')
OTHER=entries(OTHER_HI,OTHER_TH,['MAIN','PT06','PT01','PT02','PT03','PT04','PT05'],['._SL1500_.jpg','._SL1169_.jpg']+['._SL1500_.jpg']*5,'._SX38_SY50_CR,0,0,38,50_.jpg')
SMALL=[dict(hiRes=None,thumb=BASE+'31APbtBs9NL._SX38_SY50_CR,0,0,38,50_.jpg',large=BASE+'31APbtBs9NL.jpg',main={BASE+'31APbtBs9NL._PIbundle-24,TopRight,0,0_AA220SH20_.jpg':[220,220]},variant='MAIN',physicalIdForMedia='31APbtBs9NL')]
def script(es,asin=None,mode='quoted'):
    raw=json.dumps(es,ensure_ascii=True,separators=(',',':'))
    literal="'"+raw.replace('\\','\\\\').replace("'","\\'")+"'"
    expression={'quoted':'A.$.parseJSON('+literal+')','double':'A.$.parseJSON('+json.dumps(raw)+')','array':raw}[mode]
    return "P.when('A').register(\"ImageBlockATF\",function(A){var data={"+("'asin':'"+asin+"'," if asin else '')+"'colorImages':{'initial':"+expression+"},'videos':A.$.parseJSON('[]')};return data;});"
def dom(es,indices=(0,),thumbs=True):
    slots=[]
    for i in indices:
        e=es[i];url=e.get('hiRes') or next(iter(e.get('main',{})),None)
        if not url:continue
        attr='data-old-hires' if e.get('hiRes') else 'src'
        slots.append(f'<li class="image itemNo{i}" data-csa-c-posy="{i+1}"><img {"id=landingImage" if i==0 else ""} {attr}="{html.escape(url)}"></li>')
    rail=''.join(f'<li class="imageThumbnail" data-csa-c-posy="{i+1}"><img src="{html.escape(e["thumb"])}"></li>' for i,e in enumerate(es) if e.get('thumb')) if thumbs else ''
    return '<div id="imageBlock"><div id="altImages"><ul aria-label="Image thumbnails">'+rail+'</ul></div><ul class="'+CLASSES+'">'+''.join(slots)+'</ul></div>'
def expected(es):return [e['hiRes'] for e in es]
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
    page=b.new_page();page.route('**/*',lambda r:r.abort())
    def setup(asin,texts,markup):
        page.set_content(f'<h1 id="productTitle">Example product</h1><input id="ASIN" value="{asin}"><div id="corePrice_feature_div"><span class="priceToPay"><span class="a-offscreen">$19.04</span></span></div>'+markup,wait_until='domcontentloaded')
        page.evaluate('''texts=>{window.hovered=0;window.executed=0;document.addEventListener('mouseover',()=>hovered++);for(const text of texts){const s=document.createElement('script');s.type='text/plain';s.textContent='window.executed++;'+text;document.head.append(s);s.type='text/javascript';}}''',texts)
        page.add_script_tag(content=READER)
    def read(asin,texts,markup='',popup=True):
        setup(asin,texts,markup)
        result=page.evaluate('''async ({url,popup})=>{try{return popup?await ERFB_MANUAL_READER.captureForPopup(document,url):ERFB_MANUAL_READER.capture(document,url)}catch(e){return {error:e.message}}}''',dict(url='https://www.amazon.com/dp/'+asin,popup=popup))
        assert page.evaluate('executed')==0
        return result,page.evaluate('hovered')
    r,h=read('B071W27L6J',[REAL_TEXT],dom(REAL_ENTRIES));assert r['images']==REAL_EXPECTED and h==0,(r,h)
    assert r['price']==19.04 and r['galleryDiagnostics']['sourceMode']=='ImageBlockATF/colorImages.initial' and not r['warning']
    print('PASS exact supplied B071W27L6J: 7 hiRes; separate videos ignored; no hover/script execution')
    r,h=read('B000TEST01',[script(KINDLE)],dom(KINDLE));assert r['images']==expected(KINDLE) and h==0,(r,h)
    print('PASS Kindle without explicit ASIN: live thumb + cover corroboration; LEFT remains first')
    for mode in ('quoted','double','array'):
        r,h=read('B0FD3F7CCM',[script(OTHER,'B0FD3F7CCM',mode)],dom(OTHER));assert r['images']==expected(OTHER) and h==0,(r,h)
    print('PASS B0FD3F7CCM: all 7 in array order, SL1169 preserved; single/double/array JSON')
    r,h=read('B00CF5EPD6',[script(SMALL,'B00CF5EPD6')],dom(SMALL));assert r['images']==list(SMALL[0]['main']) and r['warning'] and h==0,(r,h)
    print('PASS hiRes:null: retain known 220x220 pack-overlay URL, warn not SL1500')
    no_main=[{**SMALL[0],'main':{}}];r,h=read('B00CF5EPD6',[script(no_main,'B00CF5EPD6')]);assert r['images']==[no_main[0]['large']] and r['warning']
    dom_hi=dom(SMALL).replace('src="'+html.escape(next(iter(SMALL[0]['main'])))+'"','data-old-hires="'+BASE+'31APbtBs9NL._SL1500_.jpg"')
    r,h=read('B00CF5EPD6',[script(SMALL,'B00CF5EPD6')],dom_hi);assert r['images']==[BASE+'31APbtBs9NL._SL1500_.jpg'] and not r['warning'],r
    print('PASS missing hiRes: prefer matching DOM hi-res; declared large only when main absent')
    r,h=read('B0FD3F7CCM',[script(OTHER,'B000TEST02'),script(OTHER,'B0FD3F7CCM')],dom(OTHER));assert r['images']==expected(OTHER) and h==0
    r,h=read('B000TEST01',[script(OTHER,'B0FD3F7CCM')],dom(KINDLE,range(7)));assert r['images']==expected(KINDLE) and h==0,r
    r,h=read('B000TEST01',[script(OTHER)],dom(KINDLE,range(7)));assert r['images']==expected(KINDLE) and h==0,r
    r,h=read('B000TEST01',[script(OTHER,'B000TEST01')],dom(KINDLE,range(7)));assert r['images']==expected(KINDLE) and h==0,r
    print('PASS stale ASIN, unbound stale script, explicit ASIN with incompatible live gallery: fall back to DOM')
    r,h=read('B000TEST01',[script(KINDLE)],'');assert 'error' in r,r
    r,h=read('B0FD3F7CCM',[script(OTHER,'B0FD3F7CCM')],'');assert r['images']==expected(OTHER),r
    r,h=read('B0FD3F7CCM',[script(OTHER,'B0FD3F7CCM'),script(KINDLE,'B0FD3F7CCM')],'');assert 'error' in r,r
    print('PASS script-only with matching ASIN; reject unbound or ambiguous script-only')
    escaped=[{**OTHER[0],'altText':"It's a \\ test: \"á\""}]
    r,h=read('B0FD3F7CCM',[script(escaped,'B0FD3F7CCM')],dom(escaped));assert r['images']==expected(escaped),r
    bad=[{**OTHER[0],'hiRes':'https://evil.test/images/I/BadImage.jpg','main':{},'large':OTHER[0]['thumb']}]
    r,h=read('B0FD3F7CCM',[script(bad,'B0FD3F7CCM')]);assert 'error' in r,r
    invalid=[{**OTHER[0],'hiRes':OTHER[0]['thumb'],'main':{},'large':OTHER[0]['thumb']}]
    r,h=read('B0FD3F7CCM',[script(invalid,'B0FD3F7CCM')]);assert 'error' in r,r
    r,h=read('B0FD3F7CCM',[script(OTHER,'B0FD3F7CCM').replace('A.$.parseJSON(', 'evil(')],dom(OTHER,range(7)));assert r['images']==expected(OTHER),r
    print('PASS escaped JSON, unsafe host, thumbnail-only entries, non-JSON call not executed')
    r,h=read('B0FD3F7CCM',[script(OTHER[:1],'B0FD3F7CCM')],dom(OTHER,range(7)));assert r['images']==expected(OTHER),r
    r,h=read('B0FD3F7CCM',[script(OTHER+[OTHER[0],{**OTHER[0],'hiRes':BASE+'VideoThumb.jpg','isVideo':True}],'B0FD3F7CCM')],dom(OTHER));assert r['images']==expected(OTHER),r
    print('PASS incomplete script rejected; duplicate image and explicit video excluded')
    # Exercise the production capture service and Popup with Chrome APIs mocked.
    popup=re.sub(r'<script\b[^>]*>.*?</script>','',(ROOT/'popup.html').read_text(),flags=re.S)
    asin='B071W27L6J';url='https://www.amazon.com/dp/'+asin
    page.set_content(popup+'<iframe id="productFrame"></iframe>')
    f=page.locator('#productFrame').element_handle().content_frame()
    f.set_content(f'<h1 id="productTitle">Example product</h1><input id="ASIN" value="{asin}"><span class="priceToPay"><span class="a-offscreen">$19.04</span></span>'+dom(REAL_ENTRIES))
    f.evaluate('text=>{window.hovered=0;document.addEventListener("mouseover",()=>hovered++);const s=document.createElement("script");s.type="text/plain";s.textContent=text;document.head.append(s);s.type="text/javascript";}',REAL_TEXT)
    f.add_script_tag(content=READER)
    page.evaluate('''({url,first})=>{
        window.store={manual_research_products:{schemaVersion:1,products:[{source:'amazon',id:'B071W27L6J',url,title:'Previous product',price:19.04,currency:'USD',images:[first],capturedAt:'2026-11-28T00:00:00Z'}]}};
        window.exported=null;let listener;
        window.chrome={runtime:{id:'mock',getURL:p=>'chrome-extension://mock/'+p,getManifest:()=>({version:'3.3.14'}),onMessage:{addListener:f=>listener=f},sendMessage:m=>new Promise(resolve=>listener(m,{id:'mock',url:'chrome-extension://mock/popup.html'},resolve))},tabs:{get:async()=>({active:true,id:1,url}),query:async()=>[{active:true,id:1,url}]},scripting:{executeScript:async spec=>{
          if(spec.files)return [{}];const doc=document.querySelector('#productFrame').contentDocument,reader=doc.defaultView.ERFB_MANUAL_READER;
          return [{result:{data:await reader.captureForPopup(doc,spec.args[0]),readerVersion:reader.version}}];
        }},storage:{local:{get:async k=>({[k]:structuredClone(store[k])}),set:async obj=>Object.assign(store,structuredClone(obj)),remove:async k=>{delete store[k]}},onChanged:{addListener(){}}},downloads:{download:async options=>{exported=JSON.parse(await (await fetch(options.url)).text());return 42;}}};
    }''',dict(url=url,first=REAL_EXPECTED[0]))
    for name in ['product-source.js','manual-research/manual-repository.js','manual-research/capture-service.js','manual-research/popup-capture.js']:page.add_script_tag(content=(ROOT/name).read_text())
    page.wait_for_function('!document.querySelector("#getProduct").disabled')
    page.locator('#getProduct').click();page.wait_for_function('document.querySelector("#captureStatus").dataset.state==="success"')
    assert '7 ảnh' in page.locator('#capturedDetails').inner_text()
    page.locator('#downloadJson').click();page.wait_for_function('exported!==null')
    db=page.evaluate('exported');assert len(db['products'])==1 and db['products'][0]['images']==REAL_EXPECTED
    assert 'galleryDiagnostics' not in db['products'][0] and f.evaluate('hovered')==0
    print('PASS supplied script -> Popup -> existing stored product updated from 1 to 7 -> JSON, no diagnostic fields or hover')
    b.close()
