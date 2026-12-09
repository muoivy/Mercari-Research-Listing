"""Browser-to-XLSX integration with mocked Chrome storage; no CDN image requests.
Open the actual downloaded ZIP with openpyxl; no live marketplace activity.
"""
import os, re, tempfile, zipfile
from pathlib import Path
from openpyxl import load_workbook
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
HTML=re.sub(r'<script\b[^>]*>.*?</script>','',(ROOT/'dashboard.html').read_text(),flags=re.S)
Q='erfb_mercari_queue_v1'; R='erfb_mercari_publish_registry_v1'; E='erfb_mercari_engine_v300'
# Reuse the existing offline Chrome harness, not the other test's actions.
BOOT=re.search(r"BOOT='''(.*?)'''",(ROOT/'tests/manual-queue-browser.py').read_text(),re.S)[1]
U1='https://i.ebayimg.com/images/g/6joAAeSw9j5objK4/s-l1600.jpg'; U2='https://m.media-amazon.com/images/I/cover._SL1500_.jpg'; U3='https://i.ebayimg.com/images/g/book3/s-l1600.jpg?a=1&b=2'; U4='https://i.ebayimg.com/images/g/missing/s-l1600.jpg'; OTHER='https://m.media-amazon.com/images/I/alternate._SL1500_.jpg'
ASIN='B079LMX8SR'
def row(id,state,title,price,url,**kwargs):return dict(id=id,state=state,title=title,sourceTitle='Original',sourcePrice=kwargs.pop('sourcePrice',4.56),price=price,thumbnailUrl=url,mappingId='poster',photoMode='all',galleryCount=2,**kwargs)
items=[row('254517900890','draft-navigation-observed','Mockingjay (Hunger Games, Book Three), Suzanne Collins','21.72',U1),row('amazon:'+ASIN,'published-confirmed','Frame & "art" <new> 📚','32.99',U2,sourcePrice=11.88,manualProduct=dict(source='amazon',id=ASIN,url='https://www.amazon.com/dp/'+ASIN,images=[OTHER,U2])),row('256482830491','draft-verified','=SUM(1,2)','21.25',U3,sourcePrice=4.37,manualProduct=dict(source='ebay',id='256482830491',url='https://www.ebay.com/itm/256482830491?var=123456789012',images=[U3])),row('256482830492','draft-unverified','Do not export','99',U1),row('256482830493','queued','Not yet','5',U1),row('256482830494','draft-navigation-observed','Missing image URL','8.5','',sourcePrice=None),row('256482830495','publish-unverified','Pending result','6',U1)]
# Place a completed item after more than one card page.
items += [row(str(900000000000+i),'queued','Waiting '+str(i),'10',U1) for i in range(38)]
items += [row('900000000099','published-confirmed','Last page','22',U4,sourcePrice=6.99)]
initial={Q:items,R:{'version':1,'entries':{'256482830495':{'status':'pending'}}},E:{'status':'complete','items':[]}}
with tempfile.TemporaryDirectory() as tmp,sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
    page=browser.new_page(viewport={'width':1500,'height':900},accept_downloads=True);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.route('**/*',lambda r:r.abort());page.set_content(HTML);page.locator('#mercari-listing').evaluate('(e)=>e.hidden=false')
    for f in ['dashboard.css','listing.css']:page.add_style_tag(content=(ROOT/f).read_text())
    page.evaluate(BOOT,initial)
    page.evaluate("()=>{window.fetchCalls=[];window.fetch=async url=>{fetchCalls.push(url);throw Error('Unexpected CDN request during export');};}")
    for f in ['product-source.js','niche-fields.js','mercari-listing/queue/queue-contract.js','mercari-listing/queue/queue-repository.js','mercari-listing/queue/queue-client.js','listing.js']:page.add_script_tag(content=(ROOT/f).read_text())
    page.wait_for_function('ERFB_LISTING_QUEUE.ready()');before=page.evaluate('structuredClone(store)');before_writes=page.evaluate('writes.length')
    button=page.locator('#mlt-export-completed');assert button.is_enabled() and '(5)' in button.inner_text()
    # Filter out all cards; export is independent of the active filter and checkbox selection.
    page.locator('#mlt-queue-search').fill('No matching title');assert page.locator('#mlt-queue-body article').count()==0
    with page.expect_download(timeout=30000) as d:button.click()
    file=Path(tmp)/d.value.suggested_filename;assert file.suffix=='.xlsx';d.value.save_as(file)
    page.wait_for_function('document.querySelector("#mlt-export-feedback").textContent.includes("5 sản phẩm")')
    assert '4 công thức IMAGE' in page.locator('#mlt-export-feedback').inner_text()
    assert '1 ảnh thiếu URL' in page.locator('#mlt-export-feedback').inner_text()
    assert '1 thiếu giá nguồn' in page.locator('#mlt-export-feedback').inner_text()
    assert page.evaluate('fetchCalls')==[],page.evaluate('fetchCalls')
    assert page.evaluate('store')==before and page.evaluate('writes.length')==before_writes
    with zipfile.ZipFile(file) as z:assert z.testzip() is None;assert not any(x.startswith(('xl/media/','xl/drawings/')) for x in z.namelist())
    wb=load_workbook(file);ws=wb.active
    assert ws.max_column==4 and ws.max_row==6
    assert list(next(ws.values))==['Product Link','Product Image','Mercari Title','Giá nguồn USD']
    assert [ws.cell(n,3).value for n in range(2,7)]==[items[0]['title'],items[1]['title'],items[2]['title'],items[5]['title'],items[-1]['title']]
    assert ws['C4'].data_type=='s' and ws['C4'].value=='=SUM(1,2)'
    assert [ws.cell(n,4).value for n in range(2,7)]==[4.56,11.88,4.37,None,6.99]
    assert ws['A4'].hyperlink.target==items[2]['manualProduct']['url']
    assert [ws.cell(n,2).value for n in range(2,7)]==[f'=IMAGE("{u}")' if u else None for u in [U1,U2,U3,'',U4]]
    assert all(ws.cell(n,2).data_type=='f' for n in [2,3,4,6])
    assert wb.calculation.fullCalcOnLoad and wb.calculation.calcMode=='auto'
    assert ws['D2'].number_format=='"$"#,##0.00'
    assert not ws._images
    assert ws.freeze_panes=='A2' and ws.auto_filter.ref=='A1:D6'
    # Button state changes as engine/queue changes, with no new batch actions.
    # Clipboard output is plain TSV. Test the actual UI, including denial fallback.
    copy=page.locator('#mlt-copy-sheets');assert copy.is_enabled() and '(5)' in copy.inner_text()
    page.evaluate("""()=>{window.clipboardPayload=null;window.denyClipboard=false;Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async text=>{if(denyClipboard)throw Error('Denied');clipboardPayload=text;}}});}""")
    copy.click();page.wait_for_function('clipboardPayload!==null && document.querySelector("#mlt-export-feedback").textContent.includes("Đã copy Google Sheets")')
    payload=page.evaluate('clipboardPayload');cells=[line.split('\t') for line in payload.split('\n')]
    assert len(cells)==5 and all(len(r)==4 for r in cells),cells
    assert [r[0] for r in cells]==[ws.cell(n,1).value for n in range(2,7)]
    assert [r[1] for r in cells]==[f'=IMAGE("{u}")' if u else '' for u in [U1,U2,U3,'',U4]]
    assert cells[2][2]=="'=SUM(1,2)" and cells[1][2]==items[1]['title']
    assert [float(r[3]) if r[3] else None for r in cells]==[4.56,11.88,4.37,None,6.99]
    assert '#NAME?' not in payload and '_xlfn.' not in payload
    page.evaluate('denyClipboard=true;clipboardPayload=null');copy.click()
    page.locator('#mlt-sheets-copy-dialog').wait_for(state='visible')
    assert page.locator('#mlt-sheets-copy-text').input_value()==payload
    assert page.evaluate('document.querySelector("#mlt-sheets-copy-text").selectionEnd')==len(payload.encode('utf-16-le'))//2
    assert 'sao chép thủ công' in page.locator('#mlt-export-feedback').inner_text()
    page.locator('#mlt-sheets-copy-close').click();page.locator('#mlt-sheets-copy-dialog').wait_for(state='hidden')
    assert page.evaluate('fetchCalls')==[] and page.evaluate('store')==before and page.evaluate('writes.length')==before_writes
    print('PASS Google Sheets clipboard TSV and manual fallback; no new requests or writes',flush=True)
    page.evaluate('''()=>{const key='erfb_mercari_engine_v300';store[key]={status:'running',items:[]};listeners.forEach(f=>f({[key]:{newValue:store[key]}},'local'));}''');page.wait_for_function('document.querySelector("#mlt-export-completed").disabled')
    page.evaluate('''()=>{const key='erfb_mercari_engine_v300';store[key]={status:'complete',items:[]};listeners.forEach(f=>f({[key]:{newValue:store[key]}},'local'));}''');page.wait_for_function('!document.querySelector("#mlt-export-completed").disabled')
    page.evaluate('''()=>{const key='erfb_mercari_queue_v1';store[key]=[];listeners.forEach(f=>f({[key]:{newValue:[]}},'local'));}''');page.wait_for_function('document.querySelector("#mlt-export-completed").disabled && document.querySelector("#mlt-export-completed").textContent.includes("(0)")')
    assert copy.is_disabled() and "(0)" in copy.inner_text()
    assert not errors,errors
    print('PASS: actual download, 4 exact columns, 5 completed rows across pages, 4 actual IMAGE formulas, missing URL blank, no CDN fetch or embedded images, numeric source USD, missing source price blank, formula-safe text, no data changes, reactive button')
    browser.close()
