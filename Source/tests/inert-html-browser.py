"""Offline Chromium CSP regression: no untrusted markup is attached or executed.
Tests the production parsers with synthetic eBay listing/search HTML. No website requests.
Run: python tests/inert-html-browser.py
"""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT=Path(__file__).resolve().parents[1]
ID='307305462513'
ITEM='https://www.ebay.com/itm/'+ID
IMG='https://i.ebayimg.com/images/g/a/s-l1600.jpg'
ATTACK='''<img src="https://invalid.example/evil.png" onerror="globalThis.bad=1" onload="globalThis.bad=2">
<svg onload="globalThis.bad=3"><image href="https://invalid.example/evil.svg" onerror="globalThis.bad=4"/></svg>
<iframe src="https://invalid.example/frame" onload="globalThis.bad=5"></iframe>
<script>globalThis.bad=6</script><a href="javascript:globalThis.bad=7">test</a>'''
LISTING=f'''<!doctype html><html><head><title>Product &amp; Details</title><link rel="canonical" href="{ITEM}">
<script type="application/json">{{"SEMANTIC_DATA":{{"_type":"SemanticDataModule","listingId":"{ID}","startDate":{{"value":"2025-05-01T00:00:00Z"}}}}}}</script>
</head><body><div id="mainContent"><div class="x-photos"><img src="https://i.ebayimg.com/images/g/a/s-l500.jpg" onerror="globalThis.bad=8"><img src="{IMG}"><div class="recommend"><img src="https://i.ebayimg.com/images/g/other/s-l500.jpg"></div></div>
<div id="qtyAvailability"><span>17 sold</span></div><span class="x-watch-heart__watcher-counter">5 watchers</span><div data-testid="item-signal">In 3 carts</div><div class="ux-labels-values--shipping"><span class="ux-textspans">Located in: Dallas, Texas, United States</span></div>{ATTACK}</div></body></html>'''
SEARCH=f'''<!doctype html><html><head><title>eBay search</title><base href="https://invalid.example/"></head><body><ul class="srp-results"><li class="s-card" data-listingid="{ID}"><a href="/itm/{ID}"><h3 class="s-card__title">Example &amp; Poster</h3><img src="{IMG}" onerror="globalThis.bad=9"></a><span class="s-card__price">$10.50</span></li><li class="s-card" data-listingid="111222333444"><a href="https://invalid.example/itm/111222333444">bad</a></li></ul>{ATTACK}</body></html>'''

with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
    page=browser.new_page()
    errors=[];requests=[]
    page.on('console',lambda msg:errors.append(msg.text) if msg.type=='error' else None)
    page.on('pageerror',lambda err:errors.append(str(err)))
    page.route('**/*',lambda route:(requests.append(route.request.url),route.abort()))
    page.set_content('<html><head></head><body></body></html>')
    # Load local code first; install the strict CSP before parsing any fixture.
    for fn in ('inert-html.js','bulk-research/location-policy.js','parser.js','gallery.js'):
        page.add_script_tag(content=(ROOT/fn).read_text())
    page.evaluate('window.chrome={runtime:{onMessage:{addListener(){}}}}')
    bridge=(ROOT/'bridge.js').read_text().replace('  chrome.runtime.onMessage.addListener(', '  globalThis.bridgeTest={searchCards,readItem};\n  chrome.runtime.onMessage.addListener(')
    page.add_script_tag(content=bridge)
    page.evaluate('''()=>{let meta=document.createElement('meta');meta.httpEquiv='Content-Security-Policy';meta.content="script-src 'self'";document.head.append(meta);window.violations=[];document.addEventListener('securitypolicyviolation',e=>violations.push(e.violatedDirective+':'+e.blockedURI));}''')
    args={'listing':LISTING,'search':SEARCH,'id':ID,'item':ITEM,'img':IMG,'attack':ATTACK}
    result=page.evaluate('''a=>{const doc=ERFB_INERT_HTML.parse(a.listing);const el=doc.querySelector('#mainContent');return {title:doc.title,scripts:doc.scripts.length,inline:[...doc.querySelectorAll('*')].flatMap(x=>x.getAttributeNames().filter(n=>/^on/i.test(n))),detached:!el.isConnected,rawSrc:doc.querySelector('.x-photos img').getAttribute('src'),metrics:EbayRequestFirstParser.parseMetrics(a.listing,a.id),gallery:ERFB_GALLERY.extract(a.listing,a.id),bridge:bridgeTest.readItem(a.listing,a.id),search:bridgeTest.searchCards(a.search)};}''',args)
    assert result['title']=='Product & Details' and result['scripts']==2 and result['detached'] and result['inline']==[]
    assert result['rawSrc'].endswith('s-l500.jpg')
    values=result['metrics']['values']
    assert values['sold']==17 and values['watchers']==5 and values['inCart']==3 and values['location']=='Dallas, Texas, United States'
    assert values['startDate']=='2025-05-01T00:00:00.000Z'
    assert result['gallery']['images']==[IMG] and result['gallery']['source']=='item_gallery'
    assert result['bridge']['galleryImages']==[IMG] and result['bridge']['sold']==17
    assert result['search']['products'][0]['id']==ID and result['search']['products'][0]['title']=='Example & Poster'
    assert len(result['search']['products'])==1
    print('PASS inert extraction: gallery, metrics, search, relative links, recommendation exclusion')
    result=page.evaluate('''a=>{const ld='<head><title>Product</title><script type="application/ld+json">'+JSON.stringify({"@type":"Product",url:a.item,image:[a.img]})+'</script></head><body><div id="mainContent"></div>'+a.attack+'</body>';const og='<link rel="canonical" href="'+a.item+'"><meta property="og:image" content="'+a.img+'"><div id="mainContent"></div>';return {ld:ERFB_GALLERY.extract(ld,a.id),og:ERFB_GALLERY.extract(og,a.id),wrong:ERFB_GALLERY.extract(a.listing,'123456789123'),blocked:ERFB_GALLERY.extract('<title>Robot Check</title>'+a.attack,a.id),blockedMetrics:EbayRequestFirstParser.parseMetrics('<title>Access Denied</title>'+a.attack,a.id)};}''',args)
    assert result['ld']['source']=='verified_product_jsonld' and result['ld']['images']==[IMG]
    assert result['og']['source']=='verified_primary_only' and result['og']['partial']
    assert result['wrong']['source']=='identity_mismatch' and not result['wrong']['images']
    assert result['blocked']['source']=='blocked' and result['blockedMetrics']['blocked']
    print('PASS JSON-LD/OG fallbacks, wrong identity and challenge rejection')
    page.wait_for_timeout(400)
    assert page.evaluate('violations')==[],page.evaluate('violations')
    assert page.evaluate('typeof globalThis.bad')=='undefined'
    assert not requests, requests
    assert not errors, errors
    print('PASS strict CSP: no inline execution, resource requests or console errors')
    browser.close()
