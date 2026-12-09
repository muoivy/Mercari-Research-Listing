"""Offline integration test of production Manual Library, Capture Service and Listing Queue.
Uses real Chromium DOM, simulated Chrome storage/events and no live marketplace actions.
"""
import os,re
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
HTML=re.sub(r'<script\b[^>]*>.*?</script>','',(ROOT/'dashboard.html').read_text(),flags=re.S)
KEY='manual_research_products'; Q='erfb_mercari_queue_v1'; R='erfb_mercari_publish_registry_v1'
def product(src,id,n,price,title,var=''):
    am=src=='amazon'; url=('https://www.amazon.com/dp/' if am else 'https://www.ebay.com/itm/')+id+var
    images=[('https://m.media-amazon.com/images/I/'+id+str(i)+'._SL1500_.jpg') if am else ('https://i.ebayimg.com/images/g/'+id+str(i)+'/s-l1600.jpg') for i in range(n)]
    return dict(source=src,id=id,url=url,images=images,title=title,price=price,currency='USD',capturedAt='2026-11-30T02:00:00Z')
a=product('amazon','B079LMX8SR',5,11.88,'Amazon Basics Picture Frame')
e=product('ebay','274282007352',4,17.55,'Jimmy Eat World Poster','?var=123456789012')
old=product('ebay','274282007353',2,4.22,'Existing eBay listing')
pub=product('amazon','B08P3T85C7',3,49.00,'Previously published')
legacy={'id':old['id'],'title':'Keep user-edited title','sourceTitle':'Source title','price':'31.00','mappingId':'poster','photoMode':'cover','galleryCount':1,'thumbnailUrl':old['images'][0],'state':'queued'}
initial={KEY:{'schemaVersion':1,'products':[a,e,old,pub]},Q:[legacy],R:{'version':1,'entries':{'amazon:'+pub['id']:{'status':'confirmed','liveUrl':'https://www.mercari.com/us/item/m1234567/'}}},'legacy_unrelated':{'keep':True}}
BOOT='''(data)=>{window.store=structuredClone(data);window.events=[];window.listeners=[];window.msgListeners=[];window.writes=[];window.confirmCalls=[];window.confirm=(message)=>{confirmCalls.push(message);return false;};
window.ERFB_DB={open:async()=>{},allProducts:async()=>[],product:async()=>null};
const changed=(key,value)=>{const previous=store[key];store[key]=structuredClone(value);queueMicrotask(()=>listeners.forEach(f=>f({[key]:{oldValue:previous,newValue:structuredClone(value)}},'local')));};
window.chrome={storage:{local:{get:async keys=>Object.fromEntries((Array.isArray(keys)?keys:[keys]).filter(k=>Object.hasOwn(store,k)).map(k=>[k,structuredClone(store[k])])),set:async d=>{writes.push(structuredClone(d));for(const [k,v] of Object.entries(d))changed(k,v);},remove:async k=>{delete store[k];}},onChanged:{addListener:f=>listeners.push(f)}},runtime:{id:'mock',getURL:p=>'chrome-extension://mock/'+p,getManifest:()=>({version:'3.3.14'}),onMessage:{addListener:f=>msgListeners.push(f)},sendMessage:async m=>{events.push(m);for(const f of msgListeners){let result,accepted;const answer=new Promise(r=>{accepted=f(m,{id:'mock',url:'chrome-extension://mock/dashboard.html'},r);});if(accepted)return answer;}return {ok:true};}}};}'''
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
    page=browser.new_page(viewport={'width':1500,'height':900});errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.route('**/*',lambda r:r.abort());page.set_content(HTML)
    page.evaluate('''()=>{const values=new Map();Object.defineProperty(window,'localStorage',{value:{getItem:k=>values.get(k)||null,setItem:(k,v)=>values.set(k,String(v))},configurable:true});}''')
    for f in ['dashboard.css','listing.css','app/app-shell.css','manual-research/manual-dashboard.css']:page.add_style_tag(content=(ROOT/f).read_text())
    page.evaluate(BOOT,initial)
    for f in ['product-source.js','niche-fields.js','mercari-listing/queue/queue-contract.js','mercari-listing/queue/queue-repository.js','mercari-listing/queue/queue-client.js','listing.js','manual-research/manual-repository.js','manual-research/capture-service.js','manual-research/manual-library.js','manual-research/manual-dashboard.js','app/app-shell.js']:page.add_script_tag(content=(ROOT/f).read_text())
    page.wait_for_function('ERFB_LISTING_QUEUE.ready() && document.querySelector("#manual-total").textContent==="4"')
    page.locator('[data-bre-tab="manual"]').click()
    assert page.evaluate('localStorage.getItem("mrl.activeView")')=='manual'
    if os.environ.get('MRL_PREVIEW_DIR'):
        out=Path(os.environ['MRL_PREVIEW_DIR']);out.mkdir(parents=True,exist_ok=True)
        page.screenshot(path=str(out/'manual-desktop.png'),full_page=True)
        page.set_viewport_size({'width':900,'height':900})
        page.screenshot(path=str(out/'manual-narrow.png'),full_page=True)
        page.set_viewport_size({'width':1500,'height':900})
    def row(p): return page.locator('[data-manual-key="'+p['source']+':'+p['id']+'"]')
    assert row(old).get_by_role('button',name='✓ Queue',exact=True).is_disabled()
    assert row(pub).get_by_role('button',name='Đã đăng',exact=True).is_disabled()
    assert page.locator('#manual-new').inner_text()=='2' and page.locator('#manual-queued').inner_text()=='1' and page.locator('#manual-published').inner_text()=='1'
    page.locator('#manual-status-filter').select_option('new');assert page.locator('#manual-body tr[data-manual-key]').count()==2
    page.locator('#manual-status-filter').select_option('published');assert row(pub).is_visible()
    page.locator('#manual-status-filter').select_option('all')
    # Active jobs lock both Queue buttons; paused jobs may accept local staging.
    set_engine="""value=>{const key='erfb_mercari_engine_v300';if(value===null)delete store[key];else store[key]=structuredClone(value);listeners.forEach(f=>f({[key]:{newValue:store[key]}},'local'));}"""
    page.locator('#manual-select-filtered').click()
    for state in ['running','stopping']:
        page.evaluate(set_engine,{'status':state,'items':[]})
        assert row(a).get_by_role('button',name='+ Queue',exact=True).is_disabled()
        assert page.locator('#manual-queue-selected').is_disabled()
        assert 'Engine đang' in page.locator('#manual-queue-info').inner_text()
        assert page.locator('#manual-eligible').inner_text()=='2 đủ điều kiện'
    paused={'id':'old-batch','status':'paused','items':[{'id':old['id']}], 'index':0}
    page.evaluate(set_engine,paused)
    assert row(a).get_by_role('button',name='+ Queue',exact=True).is_enabled()
    assert page.locator('#manual-queue-selected').is_enabled()
    assert 'Batch cũ đang tạm dừng' in page.locator('#manual-queue-info').inner_text()
    # Clear Queue while paused, then restore it. Both actions must re-enable Queue automatically.
    page.locator('[data-bre-tab="listing"]').click()
    page.locator('#mlt-clear-all-queue').click()
    page.wait_for_function('store.erfb_mercari_queue_v1.length===0 && ERFB_LISTING_QUEUE.ready()')
    page.locator('[data-bre-tab="manual"]').click()
    assert page.locator('#manual-queue-selected').is_enabled()
    assert row(a).get_by_role('button',name='+ Queue',exact=True).is_enabled()
    page.locator('[data-bre-tab="listing"]').click()
    page.locator('#mlt-undo-clear-queue').click()
    page.wait_for_function('store.erfb_mercari_queue_v1.length===1 && ERFB_LISTING_QUEUE.ready()')
    page.locator('[data-bre-tab="manual"]').click()
    assert page.locator('#manual-queue-selected').is_enabled()
    assert page.evaluate('store.erfb_mercari_engine_v300')==paused
    # Add a single record while paused, then bulk-add while paused-attention.
    page.locator('#manual-mapping').select_option('tshirt')
    assert page.locator('#mlt-mapping-picker').input_value()=='poster'
    row(a).get_by_role('button',name='+ Queue',exact=True).click()
    page.wait_for_function('store.erfb_mercari_queue_v1.length===2')
    page.wait_for_function('document.querySelector(\'[data-manual-key="amazon:B079LMX8SR"] .manual-row-actions button\').disabled')
    assert page.evaluate('store.erfb_mercari_queue_v1[1].mappingId')=='tshirt'
    assert page.evaluate('store.erfb_mercari_engine_v300')==paused
    attention={**paused,'status':'paused-attention','lastError':'Account verification required'}
    page.evaluate(set_engine,attention)
    page.locator('#manual-mapping').select_option('poster')
    # Bulk selection includes preexisting, published, and newly captured manual eBay.
    page.locator('#manual-select-filtered').click();page.locator('#manual-queue-selected').click()
    page.wait_for_function('store.erfb_mercari_queue_v1.length===3')
    page.wait_for_function('document.querySelector("#manual-message").textContent.includes("Đã thêm 1")')
    data=page.evaluate('store.erfb_mercari_queue_v1')
    assert data[0]==legacy,data[0]
    assert data[1]['mappingId']=='tshirt' and data[2]['mappingId']=='poster'
    assert page.locator('#manual-queue-selected').is_disabled()
    assert page.locator('#manual-eligible').inner_text()=='0 có thể thêm'
    assert [x['id'] for x in data]==[old['id'],'amazon:'+a['id'],e['id']]
    assert data[1]['manualProduct']['images']==a['images'] and data[1]['price']=='11.88' and data[1]['sourcePrice']==11.88
    assert data[2]['manualProduct']['images']==e['images'] and data[2]['manualProduct']['url']==e['url'] and data[2]['price']=='17.55'
    assert all('rightsConfirmed' not in x for x in data[1:])
    assert page.evaluate('confirmCalls.length')==0, 'Queue must not call confirm()'
    assert not page.evaluate('events.some(e=>["MLT_ENGINE_START","MLT_ENGINE_RESUME"].includes(e.type))')
    assert page.evaluate('store.erfb_mercari_engine_v300')==attention
    assert page.locator('#manual-message-row').get_attribute('data-tone')=='success'
    assert page.locator('#manual-message').inner_text()=='Đã thêm 1 vào Queue.'
    assert row(e).get_attribute('data-selected')=='true'
    assert row(e).locator('.manual-source').get_attribute('href')==e['url']
    assert page.locator('#manual-body tr[data-manual-key]').first.locator('td').count()==8
    # A successful-add message must not survive a later external Queue change.
    page.locator('[data-bre-tab="listing"]').click()
    page.locator('#mlt-clear-all-queue').click()
    page.wait_for_function('store.erfb_mercari_queue_v1.length===0 && ERFB_LISTING_QUEUE.ready()')
    page.locator('[data-bre-tab="manual"]').click()
    assert page.locator('#manual-message-row').is_hidden()
    assert page.locator('#manual-queued').inner_text()=='0'
    assert page.locator('#manual-queue-selected').is_enabled()
    page.locator('[data-bre-tab="listing"]').click()
    page.locator('#mlt-undo-clear-queue').click()
    page.wait_for_function('store.erfb_mercari_queue_v1.length===3 && ERFB_LISTING_QUEUE.ready()')
    page.locator('[data-bre-tab="manual"]').click()
    assert page.locator('#manual-message-row').is_hidden()
    assert page.evaluate('store.erfb_mercari_queue_v1')==data
    print('PASS compact UI: selected rows, source links, 8-column table, success notice cleared after Clear/Undo')
    print('PASS paused and paused-attention permit Queue staging; active jobs lock; clear/undo refresh; no implicit start/resume')
    # Verify deleted Engine snapshot resets active flags and hides old notice.
    page.evaluate(set_engine,{'status':'running','items':[]})
    page.evaluate(set_engine,None)
    page.wait_for_function('ERFB_LISTING_QUEUE.ready()')
    assert page.locator('#manual-queue-info').is_hidden()
    # Cancel deletion first, then actually delete a source entry after adding to Queue.
    page.evaluate('window.confirm=()=>false');row(a).get_by_role('button',name='Xóa',exact=True).click();assert page.evaluate('store.manual_research_products.products.length')==4
    page.evaluate('window.confirm=()=>true');row(a).get_by_role('button',name='Xóa',exact=True).click()
    page.wait_for_function('store.manual_research_products.products.length===3')
    page.wait_for_function('document.querySelector("#manual-message").textContent.includes("Đã xóa 1")')
    assert row(a).count()==0 and page.evaluate('store.erfb_mercari_queue_v1')==data
    page.locator('#manual-deselect').click();row(e).locator('input[type=checkbox]').check();page.locator('#manual-delete-selected').click()
    page.wait_for_function('store.manual_research_products.products.length===2')
    assert page.evaluate('store.erfb_mercari_queue_v1')==data
    page.locator('[data-bre-tab="listing"]').click()
    card=page.locator('article[data-item-id="amazon:'+a['id']+'"]')
    assert card.is_visible() and card.locator('a').first.get_attribute('href')==a['url'] and card.locator('img').get_attribute('src')==a['images'][0]
    assert card.locator('[data-queue-field="title"]').input_value()==a['title']
    assert '11.88' in card.locator('.listing-source-price').inner_text()
    assert card.locator('[data-preflight]').get_attribute('data-kind')=='review'
    assert '5 / 5' in card.locator('[data-gallery-summary]').inner_text()
    card.locator('[data-queue-field="mappingId"]').select_option('poster')
    card.locator('[data-queue-field="title"]').fill('A'*81)
    assert card.locator('[data-title-count]').inner_text()=='81 / 80 ký tự'
    assert card.locator('[data-preflight]').get_attribute('data-kind')=='review'
    card.locator('[data-queue-field="title"]').fill('Edited Amazon title')
    card.locator('[data-queue-field="price"]').fill('32.99')
    assert card.locator('[data-preflight]').get_attribute('data-kind')=='ready'
    assert '11.88' in card.locator('.listing-source-price').inner_text()
    page.wait_for_function('store.erfb_mercari_queue_v1[1].title==="Edited Amazon title"')
    assert page.evaluate('store.erfb_mercari_queue_v1[1].manualProduct.images')==a['images']
    assert page.evaluate('store.erfb_mercari_queue_v1[1].sourcePrice')==11.88
    assert page.evaluate('store.erfb_mercari_queue_v1[1].price')=='32.99'
    if os.environ.get('MRL_PREVIEW_DIR'):
        page.screenshot(path=str(Path(os.environ['MRL_PREVIEW_DIR'])/'listing-preflight.png'),full_page=True)
    assert page.evaluate('store.erfb_mercari_publish_registry_v1')==initial[R]
    assert page.evaluate('store.legacy_unrelated')==initial['legacy_unrelated']
    # Test the Dashboard -> Engine message independently from the mocked engine execution.
    page.locator('#mlt-clear-selection').click()
    card.locator('[data-queue-check]').check()
    page.evaluate('()=>{window.confirmCalls=[];window.confirm=(message)=>{confirmCalls.push(message);return false;};}')
    page.locator('#mlt-batch-mode').select_option('draft')
    page.locator('#mlt-batch-start').click()
    page.wait_for_function('events.some(e=>e.type==="MLT_ENGINE_START")')
    start=page.evaluate('events.filter(e=>e.type==="MLT_ENGINE_START").at(-1)')
    assert start['mode']=='draft' and len(start['items'])==1
    assert start['items'][0]['id']=='amazon:'+a['id']
    assert start['items'][0]['manualProduct']['images']==a['images']
    assert start['items'][0]['rightsConfirmed'] is True
    assert start['items'][0]['config']['title']=='Edited Amazon title'
    assert page.evaluate('confirmCalls.length')==0
    assert 'rightsConfirmed' not in page.evaluate('store.erfb_mercari_queue_v1[1]')
    # Gallery cache may be stale after the Bulk database is cleared. The Start preflight must recheck real source data.
    page.wait_for_function('ERFB_LISTING_QUEUE.ready()')
    page.locator('#mlt-clear-selection').click()
    legacy_card=page.locator('article[data-item-id="'+old['id']+'"]')
    legacy_card.locator('[data-queue-check]').check()
    before=page.evaluate('events.filter(e=>e.type==="MLT_ENGINE_START").length')
    page.locator('#mlt-batch-start').click()
    page.wait_for_function('store.erfb_mercari_queue_v1[0].lastError?.includes("Gallery")')
    assert page.evaluate('events.filter(e=>e.type==="MLT_ENGINE_START").length')==before
    assert page.evaluate('store.erfb_mercari_queue_v1[0].galleryCount')==0
    assert legacy_card.locator('[data-preflight]').get_attribute('data-kind')=='review'
    print('PASS Start preflight rejects a missing Bulk Gallery even if cached galleryCount is nonzero')
    print('PASS Queue adds without confirm, no implicit listing, explicit Save Draft starts with correct manual gallery')
    assert not errors,errors
    print('PASS Manual Library -> existing Listing Queue for Amazon/eBay; duplicate/registry guard; delete cancel, row & bulk deletion, independent snapshots, edits, source links, legacy storage preserved')
    browser.close()
