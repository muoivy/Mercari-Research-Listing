"""Independent Mapping create/edit UI regression, real Chromium DOM and mocked extension APIs."""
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
M='erfb_mercari_mappings_v1';U='erfb_mercari_queue_last_clear_v1'
old_profile={'id':'my-tshirt','name':'Custom T-Shirt','template':'My Template','carrier':'USPS Ground Advantage','weightOz':7,'expectedShipsFrom':'12345','noBrand':True,'conditionNew':True,'fitsInShoebox':True,'overwrite':True,'requiresSize':True,'categoryPath':'Men > Tops > T-shirts','customField':'Keep exactly'}
initial[M]={'my-tshirt':old_profile};initial[Q][0]['mappingId']='my-tshirt';initial[U]={'items':[{'id':old['id'],'mappingId':'my-tshirt'}]}
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
    def open_page(data):
        page=browser.new_page(viewport={'width':1500,'height':1000});errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
        page.route('**/*',lambda r:r.abort());page.set_content(HTML)
        page.evaluate('''()=>{const values=new Map();Object.defineProperty(window,'localStorage',{value:{getItem:k=>values.get(k)||null,setItem:(k,v)=>values.set(k,String(v))},configurable:true});}''')
        for f in ['dashboard.css','listing.css','app/app-shell.css','manual-research/manual-dashboard.css']:page.add_style_tag(content=(ROOT/f).read_text())
        page.evaluate(BOOT,data)
        for f in ['product-source.js','niche-fields.js','mercari-listing/queue/queue-contract.js','mercari-listing/queue/queue-repository.js','mercari-listing/queue/queue-client.js','listing.js','manual-research/manual-repository.js','manual-research/capture-service.js','manual-research/manual-library.js','manual-research/manual-dashboard.js','app/app-shell.js']:page.add_script_tag(content=(ROOT/f).read_text())
        page.wait_for_function('ERFB_LISTING_QUEUE.ready() && document.querySelector("#manual-total").textContent==="4"')
        page.locator('[data-bre-tab="listing"]').click()
        return page,errors
    page,errors=open_page(initial)
    field=lambda name:page.locator('#mlt-'+name)
    picker=field('mapping-picker');picker.select_option('my-tshirt')
    assert field('niche-id').input_value()=='my-tshirt'
    assert field('shipzip').input_value()=='12345'
    before=page.evaluate('structuredClone(store)');page.evaluate('writes.length=0')
    field('add-mapping').click()
    assert picker.input_value()=='my-tshirt' and picker.is_disabled()
    assert field('mapping-mode').is_visible() and field('cancel-mapping').is_visible()
    assert field('save-mapping').inner_text()=='Tạo Mapping' and field('apply-bulk').is_disabled()
    assert all(field(x).input_value()=='' for x in ['niche-id','niche-name','template','weight','shipzip','category-path'])
    assert not field('overwrite').is_checked() and not field('requires-size').is_checked()
    field('niche-id').fill('cancel-test');field('cancel-mapping').click()
    assert picker.input_value()=='my-tshirt' and not picker.is_disabled() and not field('mapping-mode').is_visible()
    assert field('niche-id').input_value()=='my-tshirt' and field('shipzip').input_value()=='12345'
    assert page.evaluate('store')==before and page.evaluate('writes.length')==0
    print('PASS cancel restores selected profile, no data writes')
    field('add-mapping').click()
    field('niche-id').fill('new-book');field('save-mapping').click()
    assert field('mapping-mode').is_visible() and 'LỖI' in field('mapping-feedback').inner_text()
    assert page.evaluate('writes.length')==0
    for name,value in [('niche-name','Books'),('template','Book Template'),('weight','12'),('shipzip','64093'),('category-path','Books')]:field(name).fill(value)
    for duplicate in ['MY-TSHIRT','poster','tshirt']:
        field('niche-id').fill(duplicate);field('save-mapping').click()
        assert 'đã tồn tại' in field('mapping-feedback').inner_text()
        assert field('mapping-mode').is_visible() and page.evaluate('store')==before
    field('niche-id').fill('new-book');field('condition-new').check()
    # Incoming external Mapping sync must preserve the unsaved form and selected ID.
    page.evaluate('''()=>{const key='erfb_mercari_mappings_v1';store[key]['external-profile']={...store[key]['my-tshirt'],id:'external-profile',name:'External profile'};listeners.forEach(f=>f({[key]:{newValue:structuredClone(store[key])}},'local'));}''')
    assert field('niche-id').input_value()=='new-book' and field('template').input_value()=='Book Template'
    assert picker.input_value()=='my-tshirt'
    before=page.evaluate('structuredClone(store)')
    if os.environ.get('MRL_PREVIEW_DIR'):
        out=Path(os.environ['MRL_PREVIEW_DIR']);out.mkdir(parents=True,exist_ok=True)
        page.screenshot(path=str(out/'mapping-create.png'),full_page=False)
    field('save-mapping').click()
    page.wait_for_function('Boolean(store.erfb_mercari_mappings_v1["new-book"]) && !document.querySelector("#mlt-mapping-picker").disabled')
    assert picker.input_value()=='my-tshirt' and not field('mapping-mode').is_visible()
    assert field('niche-id').input_value()=='my-tshirt' and field('shipzip').input_value()=='12345'
    after=page.evaluate('structuredClone(store)')
    assert all(after[k]==v for k,v in before.items() if k!=M)
    assert all(after[M][k]==v for k,v in before[M].items())
    assert len(after[M])==len(before[M])+1 and after[M]['new-book']['name']=='Books'
    assert all(list(write.keys())==[M] for write in page.evaluate('writes'))
    assert page.evaluate('events.filter(e=>e.type==="MRL_MAPPING_CREATE").length')==1
    assert page.locator('#manual-mapping option[value="new-book"]').count()==1
    assert page.locator('#mlt-bulk-map option[value="new-book"]').count()==1
    assert page.locator('[data-queue-field="mappingId"]').input_value()=='my-tshirt'
    print('PASS create only adds one Mapping, retains selection, old profile fields, Queue, Undo and registry; Manual and Bulk selectors update')
    picker.select_option('new-book');assert field('template').input_value()=='Book Template'
    field('niche-name').fill('Books updated');field('save-mapping').click()
    page.wait_for_function('store.erfb_mercari_mappings_v1["new-book"].name==="Books updated" && !document.querySelector("#mlt-mapping-picker").disabled')
    assert page.evaluate('store.erfb_mercari_queue_v1')==after[Q]
    assert page.evaluate('store.erfb_mercari_mappings_v1["my-tshirt"].customField')=='Keep exactly'
    print('PASS explicit edit remains supported without changing other profile or Queue references')
    saved=page.evaluate('structuredClone(store)')
    assert not errors,errors
    page.close();page,errors=open_page(saved)
    picker=field('mapping-picker');picker.select_option('new-book');assert field('niche-name').input_value()=='Books updated'
    picker.select_option('my-tshirt');assert field('template').input_value()=='My Template'
    assert page.locator('[data-queue-field="mappingId"]').input_value()=='my-tshirt'
    assert not errors,errors
    print('PASS reload preserves old and new profiles and original Queue assignments')
    browser.close()
