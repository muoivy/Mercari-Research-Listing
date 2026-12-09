"""Offline Chromium: exercise actual dashboard controls and storage writes.
Requires Python Playwright + Chromium. No external websites or listing actions.
"""
from pathlib import Path
import os
import re
from playwright.sync_api import sync_playwright

ROOT=Path(__file__).resolve().parents[1]
HTML=re.sub(r'<script\b[^>]*>.*?</script>', '', (ROOT/'dashboard.html').read_text(), flags=re.S)
BOOT='''(initial)=>{
  const key='erfb_mercari_queue_v1';window.store=structuredClone(initial);window.events=[];window.msgListeners=[];
  window.ERFB_DB={open:async()=>{},allProducts:async()=>[]};
  window.chrome={storage:{local:{get:async keys=>Object.fromEntries((Array.isArray(keys)?keys:[keys]).filter(k=>Object.hasOwn(store,k)).map(k=>[k,structuredClone(store[k])])),set:async data=>Object.assign(store,structuredClone(data))},onChanged:{addListener(){}}},runtime:{getURL:p=>'chrome-extension://mock/'+p,onMessage:{addListener:f=>msgListeners.push(f)},sendMessage:async m=>{events.push(m);for(const f of msgListeners){let accepted;const answer=new Promise(r=>{accepted=f(m,{url:'chrome-extension://mock/dashboard.html'},r);});if(accepted)return answer;}return {ok:true};}}};
  window.rows=()=>structuredClone(store[key]);
}'''
KEY='erfb_mercari_queue_v1'
TITLE='Christmas Ornament - Harry Houdini Magician Poster Style - FREE SHIPPING'
INITIAL={KEY:[{'id':'307305462513','title':TITLE,'sourceTitle':TITLE,'price':'44.41','mappingId':'poster','photoMode':'all','galleryCount':0,'state':'draft-navigation-observed','thumbnailUrl':'https://i.ebayimg.com/images/g/a/s-l1600.jpg'},{'id':'307305462514','title':'Vintage Poster Style - free shipping','sourceTitle':'Original eBay title','price':'21.00','mappingId':'poster','photoMode':'cover','galleryCount':0,'state':'queued','thumbnailUrl':'https://i.ebayimg.com/images/g/b/s-l1600.jpg'}]}

def setup(page, store):
    page.route('**/*',lambda route:route.abort())
    page.set_content(HTML)
    # This isolated regression harness tests the Listing view.
    page.locator('#mercari-listing').evaluate('(el)=>el.hidden=false')
    for css in ('dashboard.css','listing.css'):
        page.add_style_tag(content=(ROOT/css).read_text())
    page.evaluate(BOOT,store)
    page.add_script_tag(content=(ROOT/'niche-fields.js').read_text())
    page.add_script_tag(content=(ROOT/'product-source.js').read_text())
    for f in ['mercari-listing/queue/queue-contract.js','mercari-listing/queue/queue-repository.js','mercari-listing/queue/queue-client.js']:page.add_script_tag(content=(ROOT/f).read_text())
    page.add_script_tag(content=(ROOT/'listing.js').read_text())
    page.wait_for_function("events.some(e=>e.code==='LISTING_QUEUE_READY')")

def rule(page, find, replacement=''):
    page.locator('#mlt-bulk-find').fill(find)
    page.locator('#mlt-bulk-replace').fill(replacement)

def apply(page, all=False, success=True):
    page.locator('#mlt-bulk-all' if all else '#mlt-bulk-apply').click()
    page.wait_for_function("document.querySelector('#mlt-bulk-summary').textContent.startsWith('Đã cập nhật')" if success else "document.querySelector('#mlt-bulk-summary').textContent.startsWith('Lỗi:')")
    # Wait for the matching status so an earlier result cannot satisfy the check.
    page.wait_for_function("document.querySelector('#mlt-status').textContent.startsWith('Đã cập nhật')" if success else "document.querySelector('#mlt-status').textContent.startsWith('LỖI:')")

def reset_summary(page):
    page.evaluate("document.querySelector('#mlt-bulk-summary').textContent='';document.querySelector('#mlt-status').textContent='';")

with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
    page=browser.new_page(viewport={'width':1500,'height':900})
    errors=[]
    page.on("console", lambda msg: errors.append(msg.text) if msg.type=="error" and "[Listing Queue]" in msg.text else None)
    setup(page,INITIAL)
    assert page.locator('#mlt-bulk-find').evaluate('(e)=>e.tagName')=='TEXTAREA'
    assert abs(page.locator('#mlt-bulk-find').bounding_box()['y']-page.locator('#mlt-bulk-replace').bounding_box()['y'])<2
    page.locator('[data-queue-check="307305462513"]').check()
    rule(page,'FREE SHIPPING, Poster Style')
    apply(page)
    rows=page.evaluate('rows()')
    assert rows[0]['title']=='Christmas Ornament - Harry Houdini Magician'
    assert rows[1]==INITIAL[KEY][1]
    assert rows[0]['sourceTitle']==TITLE and rows[0]['state']=='draft-navigation-observed'
    assert page.locator('[data-queue-field="title"][data-item-id="307305462513"]').input_value()==rows[0]['title']
    assert 'Title thay đổi: 1/1' in page.locator('#mlt-bulk-summary').inner_text()
    print('PASS selected scope, removal, persisted title and unchanged source/state')
    reset_summary(page)
    rule(page,'Magician, Vintage','Illusionist, Retro')
    page.locator('#mlt-bulk-prefix').fill('Art: ')
    page.locator('#mlt-bulk-price').fill('30')
    apply(page,all=True)
    rows=page.evaluate('rows()')
    assert rows[0]['title']=='Art: Christmas Ornament - Harry Houdini Illusionist'
    assert rows[1]['title']=='Art: Retro Poster Style - free shipping'
    assert [r['price'] for r in rows]==['30.00','30.00']
    assert [r['photoMode'] for r in rows]==['all','cover']
    print('PASS whole Queue scope with paired rules, prefix and fixed price')
    page.locator('#mlt-bulk-prefix').fill('')
    page.locator('#mlt-bulk-price').fill('')
    page.locator('#mlt-bulk-price-mode').select_option('')
    before=page.evaluate('rows()')
    for find,replacement in [('Art,Retro,Illusionist','New,Modern'),('Illusionist','X'*81),('Art: Christmas Ornament - Harry Houdini Illusionist','')]:
        reset_summary(page)
        rule(page,find,replacement)
        apply(page,all=True,success=False)
        assert page.evaluate('rows()')==before
    print('PASS invalid pair counts, overlength and empty title reject the whole edit')
    reset_summary(page)
    rule(page,'','')
    apply(page,all=True,success=False)
    assert page.evaluate('rows()')==before
    assert 'Chưa nhập hoặc chọn nội dung cần chỉnh sửa' in page.locator('#mlt-bulk-summary').inner_text()
    page.wait_for_function("events.some(e=>e.code==='QUEUE_BULK_REJECTED' && e.level==='WARN')")
    assert not errors,errors
    print('PASS empty edit and other validation errors are visible and logged as warnings, not runtime errors')
    page2=browser.new_page()
    setup(page2,page.evaluate('store'))
    assert page2.locator('[data-queue-field="title"][data-item-id="307305462513"]').input_value()==before[0]['title']
    assert page2.locator('[data-queue-field="title"][data-item-id="307305462514"]').input_value()==before[1]['title']
    print('PASS persisted titles restored on dashboard reinitialization')
    browser.close()
