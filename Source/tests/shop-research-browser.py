"""Offline Chromium: real DOM readers, repository mock, virtualized scroll simulator, detail and staging UI."""
from pathlib import Path
import re, os
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
HTML=re.sub(r'<script\b[^>]*>.*?</script>','',(ROOT/'dashboard.html').read_text(),flags=re.S)
FILES=['inert-html.js','shop-research/readers/dom-reader.js','shop-research/storage/shop-repository.js','shop-research/services/tab-manager.js','shop-research/services/image-quality.js','shop-research/services/detail-tab-reader.js','shop-research/services/queue-adapter.js','shop-research/workspace/shop-library.js']
BOOT='''()=>{const id=i=>'m'+String(12345678900+i);const item=i=>({id:id(i),shopKey:'fixture',source:'mercari',url:MRL_SHOP_READER.itemURL(id(i)),title:'Fixture '+i,currentPrice:20+i,originalPrice:25+i,referencePrice:25+i,currency:'USD',status:'active',thumbnailUrl:`https://u-mercari-images.mercdn.net/photos/${id(i)}_1.jpg?width=1280`,detailState:'new'});
window.tabList=[{id:1,url:'https://www.mercari.com/u/fixture/',title:'Fixture shop'},{id:2,url:'https://www.mercari.com/u/second/',title:'Second shop'},{id:3,url:'https://www.mercari.com/sell/',title:'Sell'},{id:4,url:'https://www.mercari.com/us/item/m12345678901/',title:'Item'}];
window.tabMutations=0;window.detailRequests=0;window.nextDetailId=100;window.detailMode='ok';const tabMap=new Map(tabList.map(t=>[t.id,t]));window.chrome={tabs:{query:async()=>[...tabMap.values()],create:async o=>{tabMutations++;detailRequests++;const t={...o,id:nextDetailId++,status:'loading'};tabMap.set(t.id,t);return t},get:async id=>{if(!tabMap.has(id))throw Error('closed');return tabMap.get(id)},update:async(id,o)=>{tabMutations++;detailRequests++;const t={...tabMap.get(id),...o,status:'loading'};tabMap.set(id,t);return t},remove:async id=>{tabMutations++;tabMap.delete(id)}},scripting:{executeScript:async req=>{const t=tabMap.get(req.target.tabId);if(req.files)return [{documentId:'doc'+t.url}];const product=req.args[0],id=product.id,img=`https://u-mercari-images.mercdn.net/photos/${id}_1.jpg?width=1280`;const html=`<title>Product</title><link rel="canonical" href="${t.url}"><h1 data-testid="ItemName">Detailed ${id}</h1><a data-testid="ItemDetailsViewProfile" href="/u/fixture/"></a><p data-testid="ItemPrice">$23.00</p><p data-testid="ItemPriceDrop">$28.00</p><p data-testid="ItemDetailsDescription">First line<br><br>Second line</p><div data-testid="CarouselContainer"><div data-testid="ProductSquareImage"><img itemid="${id}" status="on_sale" src="${img}"></div></div>`;const status=detailMode==='404'?404:detailMode==='403'?403:200;const result=MRL_SHOP_READER.inspectDetail(ERFB_INERT_HTML.parse(html),t.url,product,status);return [{documentId:'doc'+t.url,result:{...result,location:t.url}}]}}};window.openManual=url=>{const t={url,id:nextDetailId++,status:'complete'};tabMap.set(t.id,t);return t.id};
let position=0;window.scanCalls=0;window.simulatedCount=6;window.ERFB_LISTING_QUEUE={mappingOptions:()=>[{id:'poster',name:'Poster'}]};
const tabs=MRL_SHOP_TABS.tabs;globalThis.MRL_SHOP_TABS={tabs,sleep:async()=>{},shopRead:async()=>{scanCalls++;return {shop:{key:'fixture',username:'fixture',name:'Fixture shop',expected:simulatedCount,url:'https://www.mercari.com/u/fixture/'},products:[[item(1),item(2),item(3)],[item(3),item(4),item(5)],[item(5),item(6)]][position],invalid:0,viewKey:'fixture',scroll:{top:position*600,height:1800,viewport:600}}},scroll:async(id,key,view,mode,top)=>{position=mode==='next'?Math.min(2,position+1):Math.floor(top/600)}};
window.fetch=async()=>{throw Error('No direct HTML fetch permitted')};
globalThis.MRL_SHOP_IMAGES={...MRL_SHOP_IMAGES,resolveGallery:async assets=>assets.map(a=>({...a,url:a.originalCandidate,quality:'unscaled-verified',width:1800,height:2400}))};}'''
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
    page=browser.new_page(viewport={'width':1500,'height':900});errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.route('**/*',lambda r:r.abort())
    page.set_content(HTML)
    for f in ['dashboard.css','listing.css','app/app-shell.css','manual-research/manual-dashboard.css','shop-research/workspace/shop-dashboard.css']:page.add_style_tag(content=(ROOT/f).read_text())
    for f in FILES:page.add_script_tag(content=(ROOT/f).read_text())
    # Minimal HTML with actual selectors, duplicate thumbnail, foreign image, full description.
    out=page.evaluate('''()=>{const t=document.createElement('template');const id='m12345678901',img=(n,width)=>`<img itemid="${id}" status="on_sale" src="https://u-mercari-images.mercdn.net/photos/${id}_${n}.jpg?width=${width}">`;
      t.innerHTML=`<h1 data-testid="ItemName">Title</h1><a data-testid="ItemDetailsViewProfile" href="/u/fixture/"></a><p data-testid="ItemPrice">$23.00</p><p data-testid="ItemPriceDrop">$28.00</p><p data-testid="ItemDetailsDescription">Line 1<br>Line 2</p><div data-testid="FilmStrip"><div data-testid="FilmStripImg0">${img(1,256)}</div><div data-testid="FilmStripImg1">${img(2,256)}</div></div><div data-testid="CarouselContainer"><div data-testid="InfinitePhotoCarousel" data-photos-n="2"><div data-testid="ProductSquareImage">${img(2,1280)}</div><div data-testid="ProductSquareImage">${img(1,1280)}<img src="https://u-mercari-images.mercdn.net/photos/m999_1.jpg"></div></div></div>`;
      return MRL_SHOP_READER.readDetail(t.content,MRL_SHOP_READER.itemURL(id),id)}''')
    assert out['referencePrice']==28 and out['description']=='Line 1\nLine 2' and out['galleryComplete'] and [a['index'] for a in out['assets']]==[1,2]
    assert all('width=1280' in a['observedUrl'] for a in out['assets'])
    # Real DOM loading indicators: visible, hidden, and outside the shop area.
    assert page.evaluate("""()=>{const wrap=document.createElement('div');wrap.innerHTML='<main><div role="progressbar" style="width:10px;height:10px"></div></main>';document.body.append(wrap);const live=MRL_SHOP_READER.shopLoading(wrap);wrap.querySelector('[role=progressbar]').hidden=true;const hidden=MRL_SHOP_READER.shopLoading(wrap);wrap.innerHTML='<div role="progressbar" style="width:10px;height:10px"></div><main></main>';const outside=MRL_SHOP_READER.shopLoading(wrap);wrap.remove();return live&&!hidden&&!outside}""")
    page.evaluate(BOOT)
    # Browser policy denies local navigation; test orchestration through repository contract.
    page.evaluate('''()=>{const data={shops:[],products:[],sessions:[],staged:[]};const merge=MRL_SHOP_DB.mergeCard;const put=(arr,key,obj)=>{const i=arr.findIndex(p=>p[key]===obj[key]);if(i<0)arr.push(obj);else arr[i]=obj};globalThis.MRL_SHOP_DB={snapshot:async()=>structuredClone(data),collect:async(s,products,session)=>{put(data.shops,'key',s);for(const p of products)put(data.products,'id',merge(data.products.find(x=>x.id===p.id),p,new Date().toISOString()));if(session)put(data.sessions,'key',session)},detail:async(id,patch)=>{const p=data.products.find(x=>x.id===id);Object.assign(p,patch)},stage:async records=>{for(const r of records)put(data.staged,'id',r)},unstage:async ids=>{data.staged=data.staged.filter(p=>!ids.includes(p.id))},remove:async ids=>{data.products=data.products.filter(p=>!ids.includes(p.id));data.staged=data.staged.filter(p=>!ids.includes(p.id))}}}''')
    for f in ['shop-research/services/collector.js','shop-research/workspace/shop-dashboard.js','app/app-shell.js']:page.add_script_tag(content=(ROOT/f).read_text())
    page.locator('[data-bre-tab="shop"]').click();page.wait_for_function('document.querySelector("#shop-tabs").options.length===3')
    page.locator('#shop-tabs').select_option('1');page.locator('#shop-scan').click();page.wait_for_function('document.querySelector("#shop-total").textContent==="6" && !document.querySelector("#shop-scan").disabled')
    assert page.evaluate('scanCalls')>=4 and page.locator('#shop-body tr[data-item-id]').count()==6
    assert 'Hoàn tất quét danh sách hiện có' in page.locator('#shop-job').inner_text()
    # Re-scan the same list with a different advisory profile count: completion is based on the actual list.
    page.evaluate('simulatedCount=208');page.locator('#shop-scan').click();page.wait_for_function('!document.querySelector("#shop-scan").disabled');assert 'Hoàn tất quét danh sách hiện có' in page.locator('#shop-job').inner_text();assert page.locator('#shop-total').inner_text()=='6';assert '208 (tham khảo)' in page.locator('#shop-scan-counts').inner_text();assert '100%' in page.locator('#shop-scan-counts').inner_text();assert page.locator('#shop-progress').evaluate('(e)=>e.value===e.max && !e.hidden')
    page.locator('#shop-query').fill('Fixture 1');assert page.locator('#shop-body tr[data-item-id]').count()==1
    page.locator('#shop-page-check').check();page.locator('#shop-details').click();page.wait_for_function('document.querySelector("#shop-ready").textContent==="1"&&!document.querySelector("#shop-details").disabled')
    assert page.evaluate('detailRequests===1 && tabMutations===2')
    page.locator('#shop-reset').click();page.locator('#shop-mapping').select_option('poster');page.locator('#shop-prepare').click();page.wait_for_function('document.querySelector("#shop-staged").textContent==="1"')
    db=page.evaluate('MRL_SHOP_DB.snapshot()');assert len(db['products'])==6 and db['staged'][0]['sourcePrice'] is None and db['staged'][0]['reference']['referencePrice']==28
    assert db['staged'][0]['reference']['description']=='First line\n\nSecond line' and db['staged'][0]['reference']['images'][0].endswith('_1.jpg')
    page.locator('#shop-stage-filter').select_option('staged');assert page.locator('#shop-body tr[data-item-id]').count()==1
    page.locator('#shop-body button',has_text='1 ảnh').click();assert page.locator('#shop-detail-dialog').is_visible();assert page.locator('#shop-dialog-description').inner_text()=='First line\n\nSecond line';page.locator('#shop-dialog-close').click()
    page.locator('#shop-unstage').click();page.wait_for_function('document.querySelector("#shop-staged").textContent==="0"');page.locator('#shop-reset').click()
    page.locator('#shop-filter').select_option('fixture');assert 'Hoàn tất danh sách hiện có' in page.locator('#shop-summary').inner_text();assert '208 (tham khảo)' in page.locator('#shop-summary').inner_text()
    # Existing diagnostics are visible immediately after reading the persisted DB, no fetch.
    page.evaluate("MRL_SHOP_DB.detail('m12345678902',{detailState:'error',detailError:'HTTP 404: sản phẩm không còn khả dụng.'})")
    page.locator('#shop-refresh').click();row=page.locator('#shop-body tr[data-item-id="m12345678902"]');row.locator('.shop-detail-reason').wait_for();assert 'HTTP 404' in row.locator('.shop-detail-reason').inner_text();assert page.evaluate('detailRequests')==1
    row.locator('button',has_text='0 ảnh').click();assert page.locator('#shop-dialog-error').is_visible();assert page.locator('#shop-dialog-error-text').inner_text()=='HTTP 404: sản phẩm không còn khả dụng.';page.locator('#shop-dialog-close').click()
    # A successful item must not display another item's previous error.
    page.locator('#shop-body tr[data-item-id="m12345678901"] button',has_text='1 ảnh').click();assert not page.locator('#shop-dialog-error').is_visible();page.locator('#shop-dialog-close').click()
    # Failure summary retains item ID and reason after the last request finishes.
    page.evaluate("detailMode='404'")
    row.locator('button',has_text='Đọc chi tiết').click();page.wait_for_function('!document.querySelector("#shop-scan").disabled');assert 'm12345678902' in page.locator('#shop-job').inner_text() and 'HTTP 404' in page.locator('#shop-job').inner_text();assert page.evaluate('tabMutations')==4
    row.locator('button',has_text='0 ảnh').click();assert 'HTTP 404' in page.locator('#shop-dialog-error-text').inner_text();assert page.locator('#shop-dialog-error-time').inner_text();page.locator('#shop-dialog-close').click()
    # A persisted access denial is never automatically navigated. Only an explicitly opened exact tab can be read.
    page.evaluate("MRL_SHOP_DB.detail('m12345678903',{detailState:'error',detailError:'STOP: HTTP 403: access denied'})")
    page.locator('#shop-refresh').click();blocked=page.locator('#shop-body tr[data-item-id="m12345678903"]');blocked.locator('.shop-detail-reason').wait_for()
    page.once('dialog',lambda d:d.accept());blocked.locator('button',has_text='Đọc chi tiết').click();page.wait_for_function('!document.querySelector("#shop-scan").disabled');assert '1 cần mở thủ công' in page.locator('#shop-job').inner_text();assert page.evaluate('tabMutations')==4;assert 'HTTP 403' in blocked.locator('.shop-detail-reason').inner_text()
    page.evaluate("detailMode='ok';openManual('https://www.mercari.com/us/item/m12345678903/')")
    page.once('dialog',lambda d:d.accept());blocked.locator('button',has_text='Đọc chi tiết').click();page.wait_for_function('document.querySelector("#shop-ready").textContent==="2"&&!document.querySelector("#shop-scan").disabled');assert page.evaluate('tabMutations')==4;assert blocked.locator('.shop-detail-reason').count()==0
    # A new HTTP 403 stops the batch and leaves the owned tab rather than retrying.
    page.evaluate("detailMode='403'");row4=page.locator('#shop-body tr[data-item-id="m12345678904"]');row4.locator('button',has_text='Đọc chi tiết').click();page.wait_for_function('!document.querySelector("#shop-scan").disabled');assert 'HTTP 403' in row4.locator('.shop-detail-reason').inner_text();assert page.evaluate('tabMutations')==5
    # Ready items do not cause another navigation.
    page.locator('#shop-body tr[data-item-id="m12345678901"] button',has_text='Đọc chi tiết').click();page.wait_for_function('!document.querySelector("#shop-scan").disabled');assert '1 đã đủ (bỏ qua)' in page.locator('#shop-job').inner_text();assert page.evaluate('tabMutations')==5
    print('PASS manual verification of old 403, new 403 stop, ready-item skip and no direct fetch')
    print('PASS saved errors, detail dialog, per-item isolation, final failure message and timestamp')
    page.locator('#shop-deselect').click();page.locator('#shop-select-all').click();page.once('dialog',lambda d:d.accept());page.locator('#shop-delete').click();page.wait_for_function('document.querySelector("#shop-total").textContent==="0"')
    # Old views remain independent; no Queue write API supplied in mock.
    page.locator('[data-bre-tab="listing"]').click();assert page.locator('#mercari-listing').is_visible();page.locator('[data-bre-tab="shop"]').click()
    assert not errors,errors
    print('PASS Shop Research: DOM gallery/order/price/description, tab selection, virtualized collection, advisory count, repository contract, duplicate scan, details, staging, gallery, deletion, navigation')
    browser.close()
