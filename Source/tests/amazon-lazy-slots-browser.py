"""Regression using the two actual Amazon gallery HTML fragments from the user.
No page JS, live website, or CDN fetch. Only non-gallery title/price and wrapper
are supplied by the fixture harness; image DOM and URLs are preserved.
"""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
BASE='https://m.media-amazon.com/images/I/'
FRAME=['51ZrWm4DIxL','71QvzwfFPFL','71vouMC6E+L','81mi1KqmGzL','61mfPf8ffjL']
BEANS=['81ZaWRV51qL','81wQhaG4BKL','712S-otmtFL','81RyaCQXzxL','91IE+JREXYL','91IpIwV7v7L','91vw3IBnbHL']
CASES=[('frame',FRAME,'._AC_SL1500_.jpg','B079LMX8SR',11.88),('beans',BEANS,'._SL1500_.jpg','B000TEST01',19.04)]
# Beans ASIN was not supplied; use a synthetic valid URL for offline capture.
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
 page=browser.new_page();page.route('**/*',lambda r:r.abort())
 def read(gallery,asin,price,wrapper=True,mutate=None,extra=''):
  if wrapper: gallery='<div id="imageBlock"><div id="main-image-container">'+gallery+'</div></div>'
  page.set_content('<h1 id="productTitle">Test product</h1><div id="corePrice_feature_div"><span class="priceToPay"><span class="a-offscreen">$'+str(price)+'</span></span></div>'+gallery+extra,wait_until='domcontentloaded')
  if mutate: page.evaluate(mutate)
  page.add_script_tag(content=(ROOT/'manual-research/product-reader.js').read_text())
  return page.evaluate('url=>ERFB_MANUAL_READER.capture(document,url)','https://www.amazon.com/dp/'+asin)
 for name,ids,suffix,asin,price in CASES:
  gallery=(ROOT/'tests/fixtures/manual'/('amazon-'+name+'-gallery.html')).read_text()
  expected=[BASE+i+suffix for i in ids]
  for wrap in (True,False):
   result=read(gallery,asin,price,wrapper=wrap)
   assert result['images']==expected,(name,wrap,result)
   assert result['price']==price and result['warning'] is None,result
   print(f'PASS actual {name}: {len(ids)} exact ordered hi-res URLs; '+('wrapped' if wrap else 'standalone')+' gallery')
  # Simulate all alt slots being lazy divs even before hover.
  result=read(gallery,asin,price,mutate='''()=>{for(const img of document.querySelectorAll('.desktop-media-mainView > li.image img:not(#landingImage)')){const div=document.createElement('div');for(const a of img.attributes)div.setAttribute(a.name,a.value);img.replaceWith(div)}}''')
  assert result['images']==expected and result['warning'] is None,result
  print(f'PASS {name}: only cover is img; all other lazy div slots still captured')
 # Alternate supported data attributes on non-img elements; no invented URLs.
 gallery='''<ul class="desktop-media-mainView"><li data-csa-c-media-type="IMAGE" class="variant-MAIN"><img id="landingImage" data-old-hires="https://m.media-amazon.com/images/I/CoverExample._SL1500_.jpg"></li><li data-csa-c-media-type="IMAGE"><div data-a-dynamic-image='{"https://m.media-amazon.com/images/I/LazyExample._SX400_.jpg":[400,400],"https://m.media-amazon.com/images/I/LazyExample._SX800_.jpg":[800,800]}'></div></li><li data-csa-c-media-type="IMAGE"><div data-a-image-source="https://m.media-amazon.com/images/I/OtherExample._SL1500_.jpg"></div></li><li data-csa-c-media-type="VIDEO"><div data-old-hires="https://m.media-amazon.com/images/I/VideoExample._SL1500_.jpg"></div></li></ul>'''
 result=read(gallery,'B079LMX8SR',11.88,False,extra='<div id="relatedProducts"><div data-old-hires="https://m.media-amazon.com/images/I/UnrelatedExample._SL1500_.jpg"></div></div>')
 assert result['images']==[BASE+'CoverExample._SL1500_.jpg'] and result['warning'] and result['galleryDiagnostics']['missingSlots']==['1','2'],result
 print('PASS ignore dynamic-image and data-a-image-source; exclude video and unrelated images')
 # A secondary gallery with a different cover must not pollute the current one.
 actual=(ROOT/'tests/fixtures/manual/amazon-frame-gallery.html').read_text()
 extra='<ul class="desktop-media-mainView"><li data-csa-c-media-type="IMAGE" class="variant-MAIN"><div data-old-hires="https://m.media-amazon.com/images/I/WrongVariant._SL1500_.jpg"></div></li></ul>'
 result=read(actual,'B079LMX8SR',11.88,False,extra=extra)
 assert result['images']==[BASE+i+'._AC_SL1500_.jpg' for i in FRAME],result
 print('PASS correct gallery selected by landingImage; exclude secondary gallery')
 # Reproduce the real one-photo symptom from v3.2.3 by exercising wrappers,
 # hidden clones, and empty scoped roots missing from the previous test suite.
 for name,ids,suffix,asin,price in CASES:
  gallery=(ROOT/'tests/fixtures/manual'/('amazon-'+name+'-gallery.html')).read_text()
  expected=[BASE+i+suffix for i in ids]
  layouts={
   'ancestor video class':'<div id="imageBlock" class="gallery-with-video">'+gallery+'</div>',
   'ancestor spinner class':'<div id="imageBlock" class="gallery-with-spinner">'+gallery+'</div>',
   'hidden duplicate cover':'<div hidden><ul class="desktop-media-mainView"><li class="image item variant-MAIN"><img id="landingImage" data-old-hires="https://m.media-amazon.com/images/I/OtherCover._SL1500_.jpg"></li></ul></div>'+gallery,
   'empty scoped root':'<div id="imageBlock"><ul class="desktop-media-mainView"></ul></div>'+gallery,
  }
  for label,html in layouts.items():
   result=read(html,asin,price,wrapper=False)
   assert result['images']==expected,(name,label,result)
   d=result['galleryDiagnostics']
   assert d['readerVersion']=='3.3.14' and d['slotsRead']==len(ids) and d['readerImages']==len(ids) and not d['missingSlots'],d
   print(f'PASS {name}: {label}, {len(ids)} exact URLs, diagnostics')
 # Exclusions must still be enforced *inside* slots. Never read a video thumbnail.
 result=read('<div class="has-video">'+gallery+'</div>',asin,price,wrapper=False)
 assert result['images']==expected,result
 browser.close()
