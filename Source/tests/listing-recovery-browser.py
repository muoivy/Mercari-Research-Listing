"""Offline integration: actual UI, worker registry/repository, two pending cards and one published card."""
import os,re
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
HTML=re.sub(r'<script\b[^>]*>.*?</script>','',(ROOT/'dashboard.html').read_text(),flags=re.S)
BOOT=re.search(r"BOOT='''(.*?)'''",(ROOT/'tests/manual-queue-browser.py').read_text(),re.S)[1]
Q='erfb_mercari_queue_v1';R='erfb_mercari_publish_registry_v1';E='erfb_mercari_engine_v300'
ids=['318829292923','226679578801','256482830491']
rows=[];entries={}
for i,id in enumerate(ids):
    img='https://i.ebayimg.com/images/g/'+id+'/s-l1600.jpg';attempt='batch-attempt-'+id
    rows.append(dict(id=id,title='Test product '+id,sourcePrice=7.49+i,price='30.83',mappingId='poster',photoMode='all',thumbnailUrl=img,galleryCount=1,state='needs-review' if i==0 else 'publish-submitted-unverified' if i==1 else 'published-confirmed',publishAttemptId=attempt,lastError='Submission not confirmed within 115s' if i==0 else None,manualProduct=dict(source='ebay',id=id,title='Test product '+id,price=7.49+i,images=[img],url='https://www.ebay.com/itm/'+id,currency='USD',capturedAt='2026-12-01T00:00:00Z')))
    entries[id]=dict(status='pending',itemId=id,attemptId=attempt,tabId=10+i,startedAt='2026-12-01T00:00:00Z') if i<2 else dict(status='confirmed',itemId=id,mercariId='m1234567',liveUrl='https://www.mercari.com/us/item/m1234567/')
    if i==2:rows[i]['lastResultUrl']=entries[id]['liveUrl']
engine=dict(status='completed-with-review',index=2,items=[{'id':id} for id in ids[:2]],completed=0,needsReview=2)
initial={Q:rows,R:dict(version=1,entries=entries),E:engine}
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
    page=browser.new_page(viewport={'width':1500,'height':950});errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.route('**/*',lambda r:r.abort());page.set_content(HTML);page.locator('#mercari-listing').evaluate('(e)=>e.hidden=false')
    for f in ['dashboard.css','listing.css']:page.add_style_tag(content=(ROOT/f).read_text())
    page.evaluate(BOOT,initial)
    page.evaluate('''()=>{window.openTabs=[{id:10,url:'https://www.mercari.com/sell/'}];chrome.tabs={query:async()=>structuredClone(openTabs),get:async id=>{const t=openTabs.find(x=>x.id===id);if(!t)throw Error('No tab');return t;},onUpdated:{addListener:()=>{}}};}''')
    for f in ['product-source.js','niche-fields.js','mercari-background.js','mercari-listing/queue/queue-contract.js','mercari-listing/queue/queue-repository.js','mercari-listing/engine/listing-recovery.js','mercari-listing/queue/queue-client.js','listing.js']:page.add_script_tag(content=(ROOT/f).read_text())
    page.wait_for_function('ERFB_LISTING_QUEUE.ready()')
    def card(id):return page.locator('article[data-item-id="'+id+'"]')
    def retry(id):return card(id).get_by_role('button',name='Retry Listing',exact=True)
    assert retry(ids[0]).is_enabled() and retry(ids[1]).is_enabled()
    assert retry(ids[2]).count()==0
    before=page.evaluate(f'()=>structuredClone({{queue:store.{Q},registry:store.{R}}})')
    # Cancelled confirmation does not modify the Queue or registry.
    retry(ids[0]).click();page.wait_for_function('confirmCalls.length===1');page.wait_for_function('!document.querySelector("[data-queue-retry]").disabled')
    assert page.evaluate(f'()=>({{queue:store.{Q},registry:store.{R}}})')==before
    # A still-open prior attempt prevents recovery.
    page.evaluate('window.confirm=()=>true');retry(ids[0]).click()
    page.wait_for_function('document.querySelector("#mlt-status").textContent.includes("still open")')
    assert page.evaluate(f'()=>({{queue:store.{Q},registry:store.{R}}})')==before
    page.evaluate('openTabs=[]')
    retry(ids[0]).click();page.wait_for_function(f'()=>store.{Q}[0].state==="queued"')
    page.wait_for_function(f'()=>!document.querySelector(\'[data-queue-retry="{ids[0]}"]\')')
    assert page.evaluate(f'()=>store.{Q}[1]')==before['queue'][1]
    assert page.evaluate(f'()=>store.{R}.entries["{ids[1]}"]')==before['registry']['entries'][ids[1]]
    assert card(ids[0]).locator('[data-queue-check]').is_checked()
    assert retry(ids[1]).is_enabled();retry(ids[1]).click()
    page.wait_for_function(f'()=>store.{Q}[1].state==="queued" && !document.querySelector("[data-queue-retry]")')
    assert page.evaluate(f'()=>store.{R}.entries["{ids[2]}"]')==before['registry']['entries'][ids[2]]
    assert page.evaluate(f'()=>store.{E}')==engine
    assert page.evaluate('events.filter(e=>e.type==="MLT_ENGINE_START").length')==0
    # Start remains an explicit action and carries the two retried products.
    page.locator('#mlt-batch-mode').select_option('publish');page.locator('#mlt-batch-start').click()
    page.wait_for_function('events.some(e=>e.type==="MLT_ENGINE_START")')
    start=page.evaluate('events.find(e=>e.type==="MLT_ENGINE_START")')
    assert start['mode']=='publish' and [x['id'] for x in start['items']]==ids[:2]
    assert not errors,errors
    print('PASS: two pending cards manually reset, canceled/open-tab attempts blocked, published registry intact, explicit new Start selects two retried items')
    browser.close()
