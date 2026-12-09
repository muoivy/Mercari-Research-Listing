"""Real Dashboard DOM and storage events using a simulated Chrome API. No account/network."""
import os,re,json
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
HTML=re.sub(r'<script\b[^>]*>.*?</script>','',(ROOT/'dashboard.html').read_text(),flags=re.S)
KEY='manual_research_products'
def item(source,id,title,price,photos,date):
    base='https://m.media-amazon.com/images/I/' if source=='amazon' else 'https://i.ebayimg.com/images/g/'
    return {'source':source,'id':id,'title':title,'price':price,'currency':'USD','url':('https://www.amazon.com/dp/' if source=='amazon' else 'https://www.ebay.com/itm/')+id,'images':[base+str(i)+('._SL1500_.jpg' if source=='amazon' else '/s-l1600.jpg') for i in range(photos)],'capturedAt':date}
a=item('amazon','B079LMX8SR','Amazon Basics Picture Frame',11.88,5,'2026-11-28T04:00:00Z')
e=item('ebay','274282007352','The Giver Paperback',4.22,1,'2026-11-28T03:00:00Z')
b=item('amazon','B01NBFUWTP',"Bush's Original Baked Beans",19.04,7,'2026-11-28T05:00:00Z')
BOOT='''(data)=>{window.store=structuredClone(data);window.writes=[];window.listeners=[];window.exported=null;
window.chrome={storage:{local:{get:async k=>({[k]:structuredClone(store[k])}),set:async d=>{writes.push(d);Object.assign(store,d)}},onChanged:{addListener:f=>listeners.push(f)}},downloads:{download:async o=>{exported={data:JSON.parse(await (await fetch(o.url)).text()),filename:o.filename};return 1;}}};
window.changeDb=next=>{const prev=store.manual_research_products;store.manual_research_products=structuredClone(next);for(const f of listeners)f({manual_research_products:{oldValue:prev,newValue:next}},'local');};}'''
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
    page=browser.new_page(viewport={'width':1500,'height':900});errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.route('**/*',lambda r:r.abort())
    page.set_content(HTML)
    for f in ['dashboard.css','listing.css','app/app-shell.css','manual-research/manual-dashboard.css']:page.add_style_tag(content=(ROOT/f).read_text())
    initial={KEY:{'schemaVersion':1,'products':[a,e,b]},'erfb_mercari_queue_v1':[{'id':'274282007352','title':'Existing Queue'}]}
    page.evaluate(BOOT,initial)
    for f in ['product-source.js','manual-research/manual-library.js','manual-research/manual-dashboard.js','app/app-shell.js']:page.add_script_tag(content=(ROOT/f).read_text())
    page.wait_for_function('document.querySelector("#manual-total").textContent==="3"')
    assert page.locator('#collect').is_visible() and not page.locator('#manual-library').is_visible()
    # Navigation labels remain static while the counts mirror existing UI totals.
    labels=['eBay Bulk Research','Manual Product Research','Mercari Shop Research','Mercari Auto Listing']
    assert page.locator('.bre-nav-title').all_text_contents()==labels
    descriptions=page.locator('.bre-nav-description').all_text_contents()
    assert 'US' in descriptions[0] and 'Sold / Watchers / Cart' in descriptions[0]
    assert 'Amazon / eBay' in descriptions[1] and 'GET PRODUCT' in descriptions[1]
    assert 'Gallery / Description' in descriptions[2]
    assert 'Queue' in descriptions[3] and 'Lưu nháp / Đăng bán tự động' in descriptions[3]
    page.wait_for_function('document.querySelector("#manual-nav-count").textContent==="3 sản phẩm"')
    page.locator('#mlt-queue-count').evaluate('(el)=>el.textContent="7 sản phẩm"');page.wait_for_function('document.querySelector("#manual-nav-queue").textContent.includes("7 sản phẩm")')
    page.locator('[data-bre-tab="manual"]').click()
    assert not page.locator('#collect').is_visible() and not page.locator('#mercari-listing').is_visible()
    assert page.locator('#manual-library').is_visible() and page.locator('#manual-body tr[data-manual-key]').count()==3
    assert page.locator('#manual-images').inner_text()=='13' and page.locator('#manual-amazon').inner_text()=='2'
    page.locator('#manual-source').select_option('ebay');assert page.locator('#manual-body tr[data-manual-key]').count()==1
    assert '$4.22' in page.locator('#manual-body').inner_text()
    page.locator('#manual-reset').click();page.locator('#manual-query').fill('B079LMX8SR');assert page.locator('#manual-body tr[data-manual-key]').count()==1
    page.locator('#manual-body .manual-photo-button').click();assert page.locator('#manual-gallery').is_visible();assert page.locator('#manual-gallery-grid img').count()==5
    assert page.locator('#manual-gallery-grid a').first.get_attribute('href')==a['images'][0]
    page.locator('#manual-gallery-close').click();page.locator('#manual-select-page').check();assert page.locator('#manual-selected').inner_text()=='1 đã chọn'
    page.locator('#manual-export-selected').click();page.wait_for_function('exported!==null');assert page.evaluate('exported.data.products')==[a]
    page.locator('#manual-reset').click();page.locator('#manual-sort').select_option('priceAsc');assert page.locator('#manual-body tr[data-manual-key]').first.get_attribute('data-manual-key')=='ebay:'+e['id']
    page.locator('#manual-min').fill('10');page.locator('#manual-max').fill('12');assert page.locator('#manual-body tr[data-manual-key]').count()==1
    page.locator('#manual-min').fill('20');assert 'không được lớn hơn' in page.locator('#manual-message').inner_text()
    page.locator('#manual-reset').click()
    # On storage change the table updates without a refresh or new page.
    newer={**a,'price':12.99};page.evaluate('db=>changeDb(db)',{'schemaVersion':1,'products':[newer,e,b]})
    assert '$12.99' in page.locator('#manual-body').inner_text();assert page.locator('#manual-selected').inner_text()=='1 đã chọn'
    page.evaluate('db=>changeDb(db)',{'schemaVersion':1,'products':[e,b]});assert page.locator('#manual-selected').inner_text()=='0 đã chọn'
    # Pagination, select all filtered, and reset preserve original Bulk controls.
    extra=[item('amazon',f'B00000{i:04d}',f'Product {i}',10,1,'2026-11-28T01:00:00Z') for i in range(55)]
    page.evaluate('db=>changeDb(db)',{'schemaVersion':1,'products':[e,b,*extra]})
    page.locator('#manual-page-size').select_option('25');assert page.locator('#manual-body tr[data-manual-key]').count()==25
    page.locator('#manual-next').click();assert page.locator('#manual-page').inner_text()=='Trang 2/3'
    page.locator('#manual-select-filtered').click();assert page.locator('#manual-selected').inner_text()=='57 đã chọn'
    page.locator('#manual-deselect').click();assert page.locator('#manual-selected').inner_text()=='0 đã chọn'
    page.wait_for_function('document.querySelector("#manual-nav-count").textContent==="57 sản phẩm"')
    assert page.locator('.bre-nav-description').all_text_contents()==descriptions
    assert page.locator('.bre-nav-title').all_text_contents()==labels
    for width in [1500,900,600]:
        page.set_viewport_size({'width':width,'height':900})
        assert page.locator('.bre-nav').evaluate('(el)=>el.scrollWidth<=el.clientWidth+1')
        assert page.locator('.bre-nav-button').evaluate_all('(els)=>els.every(el=>el.scrollWidth<=el.clientWidth+1)')
    page.set_viewport_size({'width':1500,'height':900})
    page.locator('[data-bre-tab="bulk"]').click();assert page.locator('#collect').is_visible();page.locator('#keyword').fill('poster fixture')
    page.locator('[data-bre-tab="listing"]').click();assert page.locator('#mercari-listing').is_visible()
    page.locator('[data-bre-tab="bulk"]').click();assert page.locator('#keyword').input_value()=='poster fixture'
    page.locator('[data-bre-tab="manual"]').click();assert page.locator('#manual-page').inner_text()=='Trang 2/3'
    # Error path and empty state must not modify data.
    page.evaluate('()=>changeDb({schemaVersion:99,products:[]})');assert 'schemaVersion' in page.locator('#manual-message').inner_text()
    page.wait_for_function('document.querySelector("#manual-nav-count").hidden')
    assert page.locator('.bre-nav-description').all_text_contents()==descriptions
    page.evaluate('()=>changeDb({schemaVersion:1,products:[]})');assert 'GET PRODUCT' in page.locator('#manual-body').inner_text()
    page.wait_for_function('document.querySelector("#manual-nav-count").textContent==="0 sản phẩm"&&!document.querySelector("#manual-nav-count").hidden')
    assert page.locator('.bre-nav-description').all_text_contents()==descriptions
    assert page.evaluate('writes')==[] and page.evaluate('store.erfb_mercari_queue_v1')==initial['erfb_mercari_queue_v1']
    assert not errors,errors
    print('PASS Manual Dashboard: live JSON, two sources, filters, gallery, export, selection, pagination, navigation, invalid/empty states; no storage writes')
    browser.close()
