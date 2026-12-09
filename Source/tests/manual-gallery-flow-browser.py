"""Exercise the production reader, capture service and popup together, with a
real Chromium DOM and mocked Chrome extension APIs. No live network or account.
"""
import os,re,json
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
BASE='https://m.media-amazon.com/images/I/'
FRAME=['51ZrWm4DIxL','71QvzwfFPFL','71vouMC6E+L','81mi1KqmGzL','61mfPf8ffjL']
BEANS=['81ZaWRV51qL','81wQhaG4BKL','712S-otmtFL','81RyaCQXzxL','91IE+JREXYL','91IpIwV7v7L','91vw3IBnbHL']
URL='https://www.amazon.com/dp/B079LMX8SR'
HTML=re.sub(r'<script\b[^>]*>.*?</script>','',(ROOT/'popup.html').read_text(),flags=re.S)
BOOT='''({url,version,first})=>{
window.activeUrl=url;window.exported=null;window.listener=null;window.store={manual_research_products:{schemaVersion:1,products:[{source:'amazon',id:'B079LMX8SR',url,title:'old title',price:11.88,currency:'USD',images:[first],capturedAt:'2026-11-28T00:00:00Z'}]}};
window.chrome={runtime:{id:'mock',getURL:p=>'chrome-extension://mock/'+p,getManifest:()=>({version}),onMessage:{addListener:f=>listener=f},sendMessage:m=>new Promise(resolve=>listener(m,{id:'mock',url:'chrome-extension://mock/popup.html'},resolve))},tabs:{get:async()=>({active:true,id:1,url:activeUrl}),query:async()=>[{active:true,id:1,url:activeUrl}]},scripting:{executeScript:async spec=>{if(spec.files)return [{}];const doc=document.querySelector('#productFrame').contentDocument;const reader=doc.defaultView.ERFB_MANUAL_READER;return [{result:{data:await reader.captureForPopup(doc,spec.args[0]),readerVersion:reader.version}}];}},storage:{local:{get:async k=>({[k]:structuredClone(store[k])}),set:async data=>Object.assign(store,structuredClone(data)),remove:async k=>{delete store[k]}},onChanged:{addListener(){}}},downloads:{download:async options=>{exported={filename:options.filename,data:JSON.parse(await (await fetch(options.url)).text())};return 42;}}};}'''
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
 page=b.new_page();page.route('**/*',lambda r:r.abort())
 page.set_content(HTML+'<iframe id="productFrame" style="width:900px;height:700px"></iframe>')
 def load(name,price):
  html=(ROOT/'tests/fixtures/manual'/('amazon-'+name+'-gallery.html')).read_text()
  if name=='beans': html=html.replace(' desktop-media-mainView','')
  frame=page.frame_locator('#productFrame').locator('body')
  page.evaluate('html=>document.querySelector("#productFrame").srcdoc=html',f'<h1 id="productTitle">{name}</h1><span class="a-price priceToPay"><span class="a-offscreen">${price}</span></span><div id="imageBlock" class="gallery-with-video spinner-container">{html}</div>')
  frame.locator('#landingImage').wait_for(state='attached')
  f=page.locator('#productFrame').element_handle().content_frame()
  f.add_script_tag(content=(ROOT/'manual-research/product-reader.js').read_text())
 load('frame',11.88)
 page.evaluate(BOOT,{'url':URL,'version':'3.3.14','first':BASE+FRAME[0]+'._AC_SL1500_.jpg'})
 for name in ['product-source.js','manual-research/manual-repository.js','manual-research/capture-service.js','manual-research/popup-capture.js']:page.add_script_tag(content=(ROOT/name).read_text())
 page.wait_for_function('!document.querySelector("#getProduct").disabled')
 page.locator('#getProduct').click();page.wait_for_function('document.querySelector("#captureStatus").dataset.state==="success"')
 assert '5 ảnh' in page.locator('#capturedDetails').inner_text()
 assert page.locator('#galleryDiagnostic').count()==0
 page.locator('#downloadJson').click();page.wait_for_function('exported!==null')
 data=page.evaluate('exported.data');assert len(data['products'])==1
 assert data['products'][0]['images']==[BASE+i+'._AC_SL1500_.jpg' for i in FRAME]
 assert data['products'][0]['price']==11.88 and data['schemaVersion']==1
 assert 'galleryDiagnostics' not in data['products'][0]
 print('PASS full simulated API flow: DOM -> reader -> service -> storage -> Popup -> JSON, existing 1-photo ASIN becomes 5 exact URLs')
 # New capture from a second product page: initialize a separate popup for its
 # current URL while retaining the first capture in the same mock local store.
 page.reload();page.set_content(HTML+'<iframe id="productFrame" style="width:900px;height:700px"></iframe>')
 load('beans',19.04)
 page.evaluate(BOOT,{'url':'https://www.amazon.com/dp/B000TEST01','version':'3.3.14','first':BASE+FRAME[0]+'._AC_SL1500_.jpg'})
 page.evaluate('db=>store.manual_research_products=db',data)
 for name in ['product-source.js','manual-research/manual-repository.js','manual-research/capture-service.js','manual-research/popup-capture.js']:page.add_script_tag(content=(ROOT/name).read_text())
 page.wait_for_function('!document.querySelector("#getProduct").disabled');page.locator('#getProduct').click();page.wait_for_function('document.querySelector("#captureStatus").dataset.state==="success"')
 assert '7 ảnh' in page.locator('#capturedDetails').inner_text()
 assert page.locator('#galleryDiagnostic').count()==0
 page.locator('#downloadJson').click();page.wait_for_function('exported!==null')
 data=page.evaluate('exported.data');assert len(data['products'])==2
 assert data['products'][0]['images']==[BASE+i+'._AC_SL1500_.jpg' for i in FRAME]
 assert data['products'][1]['images']==[BASE+i+'._SL1500_.jpg' for i in BEANS]
 assert data['products'][1]['price']==19.04
 print('PASS second capture: 7 exact URLs, first 5 remain, shared JSON contains both')
 b.close()
