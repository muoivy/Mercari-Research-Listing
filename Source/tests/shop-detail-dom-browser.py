"""Offline real DOM reader, no site requests. Optional user-supplied HTML fixtures.
Usage: python tests/shop-detail-dom-browser.py [detail_html] [gallery_html]
"""
from pathlib import Path
import os, sys
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
ID='m12345678901'
URL='https://www.mercari.com/us/item/'+ID+'/'
PHOTO='https://u-mercari-images.mercdn.net/photos/'+ID
ATTACK='<script>window.bad=1</script><img src="https://invalid.example/image" onerror="window.bad=2"><iframe src="https://invalid.example/frame"></iframe>'
HTML=f'''<html><head><title>Product</title><link rel="canonical" href="{URL}"></head><body><h1 data-testid="ItemName">Example poster</h1><a data-testid="ItemDetailsViewProfile" href="/u/fixture/"></a><p data-testid="ItemPrice">$23.00</p><p data-testid="ItemPriceDrop">$28.00</p><p data-testid="ItemDetailsDescription">First line<br><br>Second line</p><div data-testid="CarouselContainer"><div data-testid="InfinitePhotoCarousel" data-photos-n="2"><div data-testid="ProductSquareImage"><img itemid="{ID}" src="{PHOTO}_2.jpg?width=1280" loading="lazy"></div><div data-testid="ProductSquareImage"><img itemid="{ID}" src="{PHOTO}_1.jpg?width=1280" onerror="window.bad=3"><img src="https://u-mercari-images.mercdn.net/photos/m999_1.jpg"></div></div></div>{ATTACK}</body></html>'''
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
    page=browser.new_page();requests=[];errors=[]
    page.route('**/*',lambda r:(requests.append(r.request.url),r.abort()))
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.set_content('<html><head></head><body></body></html>')
    for f in ('inert-html.js','shop-research/readers/dom-reader.js'):
        page.add_script_tag(content=(ROOT/f).read_text())
    page.evaluate('''()=>{const meta=document.createElement('meta');meta.httpEquiv='Content-Security-Policy';meta.content="script-src 'self'";document.head.append(meta);window.violations=[];document.addEventListener('securitypolicyviolation',e=>violations.push(e.violatedDirective));}''')
    read='''a=>{const p={id:a.id,shopKey:a.shop,url:MRL_SHOP_READER.itemURL(a.id)};const result=MRL_SHOP_READER.inspectDetail(ERFB_INERT_HTML.parse(a.html),p.url,p,a.status||200);if(result.kind!=='data')throw Error(result.message);return result.data}'''
    data=page.evaluate(read,{'html':HTML,'id':ID,'shop':'fixture'})
    assert data['referencePrice']==28 and data['description']=='First line\n\nSecond line'
    assert data['galleryComplete'] and [a['index'] for a in data['assets']]==[1,2]
    assert data['assets'][0]['originalCandidate']==PHOTO+'_1.jpg'
    missing=page.evaluate(read,{'html':HTML.replace('data-photos-n="2"','data-photos-n="3"'),'id':ID,'shop':'fixture'})
    assert not missing['galleryComplete'] and missing['expectedPhotos']==3
    print('PASS tab DOM inspector: real inert fixture DOM, current/original price, multiline description, gallery identity/order/completeness')
    issue=page.evaluate("""a=>MRL_SHOP_READER.inspectDetail(ERFB_INERT_HTML.parse(a.html),a.url,{id:a.id,shopKey:'fixture'},200).message""",{'html':'<title>Sold item</title><h1 data-testid="ItemName">Sold poster</h1>','id':ID,'url':URL})
    assert 'Shop (ItemDetailsViewProfile)' in issue and 'Gallery đúng Item ID' in issue
    result=page.evaluate("""a=>{const p={id:a.id,shopKey:'fixture'};const read=(html,status)=>MRL_SHOP_READER.inspectDetail(ERFB_INERT_HTML.parse(html),a.url,p,status);return [read(a.html,403),read('<title>Access Denied</title>',0),read('<h1>Page not found</h1>',0),read(a.html,429),read(a.html.replace('/u/fixture/','/u/wrong/'),200)]}""",{'id':ID,'url':URL,'html':HTML})
    assert [r['kind'] for r in result]==['blocked','blocked','missing','blocked','error']
    print('PASS precise missing shop and gallery diagnostics')
    # The site may serve a genuine 410 response while still presenting public
    # Sold product content. This fixture exercises the reader, not the network.
    sold_cases=page.evaluate('''a=>{const p={id:a.id,shopKey:'fixture'};const run=(h,s=410)=>MRL_SHOP_READER.inspectDetail(ERFB_INERT_HTML.parse(h),a.url,p,s);
      const sold=a.html.replace('</body>','<button disabled>Item sold</button></body>');
      const soldStatus=a.html.replaceAll('itemid="'+a.id+'"','itemid="'+a.id+'" status="sold"');
      return [run(sold),run(soldStatus),run('<title>410 Gone</title><h1>410 Gone</h1>'),run(a.html),run(sold.replace('data-testid="ItemDetailsDescription"','data-testid="Other"')),run(sold.replace('data-photos-n="2"','data-photos-n="3"')),run(sold.replace('/u/fixture/','/u/wrong/')),run(sold,403),run(sold,429),run(sold.replace('</body>','<form id="challenge-form"></form></body>')),run(sold,404),run(sold.replace('rel="canonical" href="'+a.url+'"','rel="canonical" href="https://www.mercari.com/us/item/m999/"'))];}''',{'id':ID,'url':URL,'html':HTML})
    assert [r['kind'] for r in sold_cases]==['data','data','missing','waiting','waiting','waiting','error','blocked','blocked','blocked','missing','blocked'],sold_cases
    assert sold_cases[0]['data']['status']=='sold' and sold_cases[0]['data']['referencePrice']==28 and sold_cases[0]['data']['description']=='First line\n\nSecond line'
    assert sold_cases[0]['data']['galleryComplete']
    print('PASS 12 Sold/410 DOM scenarios: valid Sold, genuine missing, incomplete or wrong identity, 403/429 and challenge guards')
    if len(sys.argv)>1:
        data=page.evaluate(read,{'html':Path(sys.argv[1]).read_text(),'id':'m65600805197','shop':'miyahsmamma17'})
        assert data['referencePrice']==28 and data['currentPrice']==23 and data['galleryComplete'] and len(data['assets'])==1 and len(data['description'])>100
        print('PASS supplied detail HTML: reference $28.00, current $23.00, description chars',len(data['description']),', 1 gallery image')
    if len(sys.argv)>2:
        snippet=Path(sys.argv[2]).read_text();html='<h1 data-testid="ItemName">Gallery fixture</h1><p data-testid="ItemPrice">$10.00</p><p data-testid="ItemDetailsDescription">Fixture description</p>'+snippet
        data=page.evaluate(read,{'html':html,'id':'m86408244669','shop':'qtopia'})
        assert data['galleryComplete'] and [a['index'] for a in data['assets']]==list(range(1,8)) and all('width=1280' in a['observedUrl'] for a in data['assets'])
        print('PASS supplied gallery HTML: 7/7 unique high-resolution observed URLs, unscaled candidates')
    page.wait_for_timeout(300)
    assert not requests,requests
    assert not errors,errors
    assert page.evaluate('violations')==[] and page.evaluate('typeof window.bad')=='undefined'
    print('PASS inert HTML isolation: no script execution, no embedded resource requests, no CSP violations')
    browser.close()
