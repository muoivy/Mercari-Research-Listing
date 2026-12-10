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
    page.set_default_timeout(8000);page.route('**/*',lambda r:r.abort());page.set_content(HTML)
    page.evaluate("""()=>{const values=new Map();Object.defineProperty(window,'localStorage',{value:{getItem:k=>values.get(k)||null,setItem:(k,v)=>values.set(k,String(v))},configurable:true});}""")
    for f in ['dashboard.css','listing.css','app/app-shell.css','shop-research/workspace/shop-dashboard.css']:page.add_style_tag(content=(ROOT/f).read_text())
    page.evaluate(BOOT,initial)
    for f in ['product-source.js','niche-fields.js','mercari-listing/strategies/direct-contract.js','mercari-listing/queue/queue-contract.js','mercari-listing/queue/queue-repository.js','mercari-listing/queue/queue-client.js','listing.js','shop-research/services/queue-adapter.js']:page.add_script_tag(content=(ROOT/f).read_text())
    page.wait_for_function('ERFB_LISTING_QUEUE.ready()');page.evaluate("document.getElementById('mercari-listing').hidden=false");print('Ready',flush=True)
    shop={'id':'m65600805197','source':'mercari','shopKey':'fixture','url':'https://www.mercari.com/us/item/m65600805197/','title':'Test poster','description':'Original description with five or more words.','referencePrice':28,'currentPrice':23,'originalPrice':28,'condition':'New','category':'Home > Artwork > Posters','detailState':'ready','galleryComplete':True,'assets':[{'url':'https://u-mercari-images.mercdn.net/photos/m65600805197_1.jpg'}]}
    page.evaluate("""p=>window.shopItem=p""",shop)
    result=page.evaluate("""async()=>{try{await ERFB_LISTING_QUEUE.addShop([shopItem],{mappingId:'poster'});return false;}catch{return true;}}""");assert result
    result=page.evaluate("""async()=>ERFB_LISTING_QUEUE.addShop([shopItem],{mappingId:'poster',authorizedContent:true})""");assert result['added']==1;print('Added',flush=True)
    page.wait_for_function("store.erfb_mercari_queue_v1.length===2 && ERFB_LISTING_QUEUE.ready()")
    card=page.locator('article[data-item-id="mercari:m65600805197"]');assert card.count()==1
    assert card.locator('[data-queue-field="description"]').input_value()==shop['description']
    assert card.locator('[data-queue-field="directCondition"]').input_value()=='ConditionNew'
    assert card.locator('[data-queue-field="price"]').input_value()=='28.00'
    assert 'Direct' in card.inner_text()
    assert page.evaluate("store.erfb_mercari_queue_v1.find(x=>x.id==='mercari:m65600805197').sourcePrice") is None
    assert page.evaluate('store.erfb_mercari_queue_v1[0]')==legacy
    card.locator('[data-queue-field="description"]').fill('Updated product description with enough words.')
    page.wait_for_function("store.erfb_mercari_queue_v1.find(x=>x.id==='mercari:m65600805197').description==='Updated product description with enough words.'")
    result=page.evaluate("""async()=>ERFB_LISTING_QUEUE.addShop([shopItem],{mappingId:'poster',authorizedContent:true})""");assert result['added']==0 and result['existing']==1
    assert page.evaluate('store.erfb_mercari_queue_v1.length')==2
    # Real generated card and Bulk Edit controls use the same catalog.
    page.evaluate("""async()=>{const p={...shopItem,id:'m65600805198',url:'https://www.mercari.com/us/item/m65600805198/',category:'Women > Tops & blouses > T-shirts',title:'Test shirt',assets:[{url:'https://u-mercari-images.mercdn.net/photos/m65600805198_1.jpg'}]};return ERFB_LISTING_QUEUE.addShop([p],{mappingId:'tshirt',authorizedContent:true});}""")
    page.wait_for_function("store.erfb_mercari_queue_v1.length===3 && ERFB_LISTING_QUEUE.ready()")
    shirt=page.locator('article[data-item-id="mercari:m65600805198"]')
    group=shirt.locator('[data-queue-field="sizeGroup"]');size=shirt.locator('[data-queue-field="sizeOptionLabel"]')
    assert group.locator('option').count()==9
    group.select_option('WomenStandard');assert size.locator('option').count()==13
    size.select_option('Standard XL (16-18)')
    page.wait_for_function("store.erfb_mercari_queue_v1.find(x=>x.id==='mercari:m65600805198').sizeOptionLabel==='Standard XL (16-18)'")
    page.locator('#mlt-bulk-size-group').select_option('WomenTall');assert page.locator('#mlt-bulk-size option').count()==12
    page.locator('#mlt-bulk-size').select_option('Tall XL (16-18)')
    shirt.locator('input[type=checkbox]').first.check()
    page.locator('#mlt-bulk-apply').click()
    page.wait_for_function("store.erfb_mercari_queue_v1.find(x=>x.id==='mercari:m65600805198').sizeOptionLabel==='Tall XL (16-18)'")
    assert group.input_value()=='WomenTall';assert size.input_value()=='Tall XL (16-18)'
    assert page.evaluate('store.erfb_mercari_queue_v1[0]')==legacy
    assert not errors,errors
    print('PASS Extended Size UI: exact Women Standard card selection, Bulk Women Tall, re-render persistence and unchanged legacy card')
    print('PASS Direct Queue Chromium: authorization, append, editable description, condition, separate reference price, duplicate ID, legacy item preserved')
    browser.close()
