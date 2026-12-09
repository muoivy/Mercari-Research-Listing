"""Strict Amazon main-view data-old-hires-only contract (v3.2.5)."""
from pathlib import Path
import json, os
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
BASE='https://m.media-amazon.com/images/I/'
URL='https://www.amazon.com/dp/B0BVGSJKPX'

def u(id,size=1500): return BASE+id+f'._AC_SL{size}_.jpg'
def slot(id,tag='div',attrs='',kind='IMAGE'):
    return f'<li data-csa-c-media-type="{kind}" {attrs}><{tag} data-old-hires="{u(id)}"></{tag}></li>' if tag!='img' else f'<li data-csa-c-media-type="{kind}" {attrs}><img data-old-hires="{u(id)}"></li>'
def gallery(slots): return '<ul class="a-unordered-list desktop-media-mainView">'+slots+'</ul>'
def layout(main,extra=''): return '<h1 id="productTitle">Poster</h1><span class="priceToPay"><span class="a-offscreen">$22.99</span></span>'+main+extra
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
    page=browser.new_page();page.route('**/*',lambda r:r.abort())
    def read(main,extra=''):
        page.set_content(layout(main,extra),wait_until='domcontentloaded')
        page.add_script_tag(content=(ROOT/'manual-research/product-reader.js').read_text())
        return page.evaluate('url=>{try{return ERFB_MANUAL_READER.capture(document,url)}catch(e){return {error:e.message}}}',URL)
    first='<li class="variant-MAIN image"><img id="landingImage" data-old-hires="'+u('CoverImage')+'"></li>'
    extra='<ul id="altImages"><li><img data-old-hires="'+u('ThumbnailImage')+'"></li></ul><script type="text/plain">var colorImages={initial:'+json.dumps([{'hiRes':u('ScriptImage')}])+'};</script><div id="relatedProducts" data-old-hires="'+u('RelatedImage')+'"></div>'
    result=read(gallery(first+slot('SecondImage')+slot('ThirdImage','img')),extra)
    assert result['images']==[u(i) for i in ('CoverImage','SecondImage','ThirdImage')],result
    assert result['warning'] is None and result['galleryDiagnostics']['sourceMode']=='main-view/data-old-hires-only',result
    print('PASS strict data-old-hires: IMG and DIV, ignore altImages, embedded data, related images')
    result=read(gallery(first),extra)
    assert result['images']==[u('CoverImage')],result
    assert result['galleryDiagnostics']['imageSlots']==1,result
    print('PASS exactly one actual main-view slot, no thumbnail fallback')
    assert 'error' in read('',extra+'<img id="landingImage" data-old-hires="'+u('CoverImage')+'">')
    assert 'error' in read(gallery('<li class="image"><img src="'+u('CoverImage')+'"></li>'),extra)
    print('PASS no main view or no data-old-hires: reject instead of silently falling back')
    mixed=first+'<li class="image" hidden><div data-old-hires="'+u('HiddenLazyImage')+'"></div></li><li data-csa-c-media-type="IMAGE" data-old-hires="'+u('OnLiImage')+'"></li>'+slot('VideoImage',kind='VIDEO')+'<li data-csa-c-media-type="IMAGE"><div class="videoThumbnail" data-old-hires="'+u('NestedVideoImage')+'"></div></li>'
    result=read('<div class="gallery-with-video spinner-container">'+gallery(mixed)+'</div>')
    assert result['images']==[u('CoverImage'),u('HiddenLazyImage'),u('OnLiImage')],result
    assert result['warning'] and result['galleryDiagnostics']['missingSlots']==['3'],result
    print('PASS hidden lazy DIV, attribute on LI, video exclusions and missing slots')
    dup=first+slot('Encoded+ID1')+'<li><img data-old-hires="https://m.media-amazon.com/images/W/test/images/I/Encoded%2BID1._AC_SL1500_.jpg"></li><li><img data-old-hires="https://evil.test/images/I/EvilImage._SL1500_.jpg"></li>'
    result=read(gallery(dup));assert result['images']==[u('CoverImage'),u('Encoded+ID1')],result
    print('PASS exact URLs, ID deduplication, reject invalid domain')
    full=gallery(first+slot('SecondImage')+slot('ThirdImage'))
    result=read(gallery(first)+full);assert result['images']==[u('CoverImage'),u('SecondImage'),u('ThirdImage')],result
    result=read(full+'<div hidden>'+gallery(slot('WrongImage'))+'</div>');assert result['images']==[u('CoverImage'),u('SecondImage'),u('ThirdImage')],result
    result=read(full+gallery(slot('WrongImage')));assert result['images']==[u('CoverImage'),u('SecondImage'),u('ThirdImage')],result
    assert 'error' in read(full+gallery(first+slot('WrongImage')))
    print('PASS select complete compatible root, ignore hidden/different cover, reject genuinely ambiguous roots')
    ids=['TestImage%03d'%i for i in range(45)]
    result=read(gallery(''.join(slot(i) for i in ids)));assert result['images']==[u(i) for i in ids[:40]] and '40' in result['warning'],result
    print('PASS existing 40-photo limit preserved')
    browser.close()
