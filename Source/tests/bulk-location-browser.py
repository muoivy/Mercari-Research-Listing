"""US-only Bulk Research offline integration. No eBay or Mercari network actions.
Shipping fixtures reproduce the two DOM structures in the user's screenshots.
"""
import csv, io, json, os, re
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
HTML=re.sub(r'<script\b[^>]*>.*?</script>','',(ROOT/'dashboard.html').read_text(),flags=re.S)
US='100000000001'; PK='100000000002'; UNKNOWN='100000000003'; OLD='100000000004'; BLOCKED='100000000005'
IMG='https://i.ebayimg.com/images/g/verified/s-l1600.jpg'
def item(id,location,extra=''):
    shipping='' if location is None else f'''<div data-testid="d-shipping-miniview" data-ebay-critical-module="SHIPPING_ATF_SECTION_MODULE" class="vim d-shipping-miniview"><div class="ux-layout-section--shipping"><div class="ux-labels-values ux-labels-values--shipping"><div class="ux-labels-values__values-content"><div><span>US $6.03 USPS Ground Advantage</span></div><div><span class="ux-textspans ux-textspans--SECONDARY">Located in: {location}</span></div></div></div></div></div>'''
    return f'''<title>Example listing</title><link rel="canonical" href="https://www.ebay.com/itm/{id}"><div id="mainContent"><div class="x-photos"><img src="{IMG}"></div><div id="qtyAvailability"><span>17 sold</span></div><span class="x-watch-heart__watcher-counter">5 watchers</span>{shipping}{extra}</div>'''
fixtures={US:item(US,'Mesa, Arizona, United States'),PK:item(PK,'Hyderabad, Sindh, Pakistan'),UNKNOWN:item(UNKNOWN,None,'<div class="similar"><div class="ux-labels-values--shipping"><span class="ux-textspans">Located in: Mesa, Arizona, United States</span></div></div><div>Delivery to United States</div>'),OLD:item(OLD,'United States'),BLOCKED:'<title>Access Denied</title>'}
search='<ul class="srp-results">'+''.join(f'<li class="s-card" data-listingid="{id}"><a href="/itm/{id}"><h3 class="s-card__title">Listing {id}</h3><img src="{IMG}"></a><span class="s-card__price">$10.50</span></li>' for id in [US,PK,UNKNOWN])+'</ul>'
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
    page=browser.new_page(accept_downloads=True);page.set_default_timeout(18000)
    errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.route('**/*',lambda r:r.abort())
    page.set_content(HTML)
    page.evaluate('''()=>{window.chrome={runtime:{onMessage:{addListener(){}},getURL:p=>'chrome-extension://mock/'+p,id:'mock'},tabs:{query:async()=>[{id:1,url:'https://www.ebay.com/sch/i.html'}],get:async()=>({id:1,url:'https://www.ebay.com/sch/i.html'}),sendMessage:async(id,m)=>m.type==='ERFB_PING'?{ok:true,locationPolicyVersion:1}:bridgeTest.fetchOne(m)}};window.urls=[];window.galleryCalls=[];}''')
    for f in ('inert-html.js','bulk-research/location-policy.js','parser.js','gallery.js'):
        page.add_script_tag(content=(ROOT/f).read_text())
    page.add_script_tag(content=(ROOT/'bridge.js').read_text().replace('  chrome.runtime.onMessage.addListener(', '  globalThis.bridgeTest={searchCards,readItem,fetchOne};\n  chrome.runtime.onMessage.addListener('))
    page.evaluate('''data=>{window.fixtures=data;window.fetch=async url=>{urls.push(url);const u=new URL(url);let body=u.pathname==='/sch/i.html'?fixtures.search:fixtures.items[u.pathname.split('/').at(-1)];if(!body)throw Error('Unexpected fetch '+url);return {ok:true,status:200,url,text:async()=>body};};}''',{'items':fixtures,'search':search})
    result=page.evaluate('''a=>Object.fromEntries(Object.entries(a).map(([id,html])=>[id,bridgeTest.readItem(html,id)]))''',fixtures)
    assert result[US]['locationStatus']=='verified-us' and result[US]['sold']==17 and result[US]['galleryImages']==[IMG]
    assert result[PK]['locationStatus']=='excluded' and 'sold' not in result[PK] and 'galleryImages' not in result[PK]
    assert result[UNKNOWN]['locationStatus']=='unknown' and 'sold' not in result[UNKNOWN]
    assert result[BLOCKED]['errorType']=='PARSE_BLOCKED'
    conflicting=item(US,'Mesa, Arizona, United States','<div class="ux-labels-values--shipping"><span class="ux-textspans">Located in: Pakistan</span></div>')
    # Conflict in same authoritative shipping section, not just secondary layout.
    conflicting=conflicting.replace('Located in: Mesa, Arizona, United States</span>','Located in: Mesa, Arizona, United States</span><span class="ux-textspans">Located in: Pakistan</span>')
    assert page.evaluate('a=>bridgeTest.readItem(a.html,a.id).locationStatus',{'html':conflicting,'id':US})=='unknown'
    print('PASS item-local US/PK/missing/conflicting locations, no non-US metrics/gallery, access-denied handling',flush=True)
    # In-memory IndexedDB API double; production bridge, location policy and Dashboard unchanged.
    page.evaluate("""()=>{const products=new Map(),meta=new Map(),logs=[];window.ERFB_DB={open:async()=>{},allProducts:async()=>structuredClone([...products.values()]),product:async id=>structuredClone(products.get(String(id))||null),mergeSearchBatch:async(rows,keyword,page,mode)=>{let added=0,updated=0;for(const row of rows){const old=products.get(row.id);if(old)updated++;else added++;products.set(row.id,{sold:null,watch:null,cart:null,metricsStatus:'unfetched',...old,...row,keywords:[...new Set([...(old?.keywords||[]),keyword.toLowerCase()])],sourceSnapshots:[...(old?.sourceSnapshots||[]),{keyword:keyword.toLowerCase(),page,mode,position:row.position,rank:row.position}]});}return {added,updated};},updateItem:async(id,fields)=>products.set(id,{...products.get(id),...fields}),readMeta:async k=>structuredClone(meta.get(k)||null),writeMeta:async(k,v)=>meta.set(k,structuredClone(v)),appendLog:async l=>logs.push(l),allLogs:async()=>structuredClone(logs)};}""")
    # Seed a legacy item with metrics and no policy marker.
    page.evaluate('''async id=>{await ERFB_DB.open();await ERFB_DB.mergeSearchBatch([{id,title:'Legacy listing',price:'$3.00',position:1}], 'marvel legends',1,'best');await ERFB_DB.updateItem(id,{location:'United States',sold:55,metricsStatus:'verified',lastFetchAt:1});}''',OLD)
    # Stub only the downloading effect, not the Dashboard policy or DB.
    page.evaluate('''()=>{window.ERFB_GALLERY={...ERFB_GALLERY,album:async(id,title,opts)=>{galleryCalls.push(id);return {partial:false,downloaded:1,images:opts.cached.images,found:1,source:'item_gallery',failures:[],files:[],folder:'test'}}};}''')
    page.add_script_tag(content=(ROOT/'dashboard.js').read_text())
    page.wait_for_function('document.querySelector("#s-total").textContent==="1"')
    assert page.evaluate('ERFB_LISTING_FILTER_IDS()')==[]
    page.locator('#auto-log').uncheck();page.locator('#keyword').fill('Marvel Legends');page.locator('#search-mode').select_option('both');page.locator('#pages').fill('1')
    page.locator('#collect').click();page.wait_for_function('document.querySelector("#run-title").textContent.includes("hoàn tất") && document.querySelector("#s-total").textContent==="4"')
    assert page.evaluate('ERFB_LISTING_FILTER_IDS()')==[]
    urls=page.evaluate('urls');assert len(urls)==2 and all('LH_PrefLoc=1' in u for u in urls) and any('_sop=10' in u for u in urls) and any('_sop=12' in u for u in urls)
    page.locator('#speed').select_option('FAST');page.locator('#fetch-scope').select_option('all');page.locator('#fetch').click()
    page.wait_for_function('document.querySelector("#run-title").textContent.includes("hoàn tất · Fetch") && document.querySelector("#s-checked").textContent==="2"')
    assert sorted(page.evaluate('ERFB_LISTING_FILTER_IDS()'))==sorted([US,OLD])
    saved={r['id']:r for r in page.evaluate('ERFB_DB.allProducts()')}
    assert len(saved)==4 and saved[PK]['locationStatus']=='excluded' and saved[PK]['sold'] is None and not saved[PK].get('galleryImages')
    assert saved[UNKNOWN]['locationStatus']=='unknown' and saved[OLD]['locationStatus']=='verified-us'
    state=page.evaluate('ERFB_DB.readMeta("fetchCheckpoint")');assert state['stats']['success']==2 and state['stats']['excluded']==1 and state['stats']['unverified']==1 and not state['remainingIds']
    assert page.locator('#table-body .mlt-queue-add').count()==2 and page.locator('#s-pending').inner_text()=='1'
    print('PASS Both search URLs US Only; Collect -> Fetch -> mock DB -> US-only Filter & Rank, legacy recheck, checkpoints',flush=True)
    with page.expect_download() as exp: page.locator('#export-filter').click()
    csvrows=list(csv.DictReader(io.StringIO(Path(exp.value.path()).read_text(encoding='utf-8-sig'))))
    assert sorted(r['id'] for r in csvrows)==sorted([US,OLD])
    with page.expect_download() as exp: page.locator('#export-all').click()
    data=json.loads(Path(exp.value.path()).read_text());assert data['count']==2 and sorted(r['id'] for r in data['products'])==sorted([US,OLD])
    page.evaluate('''a=>ERFB_DB.writeMeta('galleryCheckpoint',{remainingIds:[a.pk,a.us,a.unknown],scope:'resume'})''',{'pk':PK,'us':US,'unknown':UNKNOWN})
    page.locator('#gallery-resume').click();page.wait_for_function('document.querySelector("#run-title").textContent.includes("hoàn tất · Gallery")')
    assert page.evaluate('galleryCalls')==[US]
    assert not errors,errors
    print('PASS CSV/JSON export and resumed Gallery exclude non-US/unverified IDs',flush=True)
    browser.close()
