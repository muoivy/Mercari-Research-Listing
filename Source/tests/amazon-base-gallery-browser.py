"""Alternate gallery class regression. Actual user HTML fixtures, optional class removed.
Synthetic competing lists verify that the expanded selector never combines galleries.
"""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
BASE='https://m.media-amazon.com/images/I/'
CLASSES='a-unordered-list a-nostyle a-horizontal list maintain-height'
URL='https://www.amazon.com/dp/B079LMX8SR'
CASES=[('frame',['51ZrWm4DIxL','71QvzwfFPFL','71vouMC6E+L','81mi1KqmGzL','61mfPf8ffjL'],'._AC_SL1500_.jpg'),('beans',['81ZaWRV51qL','81wQhaG4BKL','712S-otmtFL','81RyaCQXzxL','91IE+JREXYL','91IpIwV7v7L','91vw3IBnbHL'],'._SL1500_.jpg'),('wallet',['91atZnCH1nL','91uf6-xx5bL','81vsA6O1rTL','81UzR3h0BcL','A189o6kCIAL','81PPOXbUTvL'],'._AC_SL1500_.jpg')]
def url(i):return BASE+i+'._SL1500_.jpg'
def slot(i,attr='',kind='IMAGE'):return f'<li data-csa-c-media-type="{kind}"><div {attr} data-old-hires="{url(i)}"></div></li>'
def gallery(slots,classes=CLASSES):return f'<ul class="{classes}">{slots}</ul>'
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
    page=b.new_page();page.route('**/*',lambda r:r.abort())
    def read(html):
        page.set_content('<h1 id="productTitle">Fixture</h1><div id="corePrice_feature_div"><span class="a-price priceToPay"><span class="a-offscreen">$11.88</span></span></div>'+html,wait_until='domcontentloaded')
        page.add_script_tag(content=(ROOT/'manual-research/product-reader.js').read_text())
        return page.evaluate('url=>{try{return ERFB_MANUAL_READER.capture(document,url)}catch(e){return {error:e.message}}}',URL)
    for name,ids,suffix in CASES:
        html=(ROOT/'tests/fixtures/manual'/f'amazon-{name}-gallery.html').read_text()
        prefix=BASE if name!='wallet' else 'https://m.media-amazon.com/images/W/BW_MEDIAX_AVIF_MEASUREMENT_1306696-T4/images/I/'
        expected=[prefix+i+suffix for i in ids]
        assert read(html)['images']==expected
        unmarked=html.replace(' desktop-media-mainView','')
        assert read(unmarked)['images']==expected
        reordered=unmarked.replace(CLASSES,'maintain-height list extra-class a-horizontal a-nostyle a-unordered-list')
        assert read(reordered)['images']==expected
        print(f'PASS {name}: original, missing desktop-media-mainView, reordered classes + extra class: {len(ids)} exact URLs')
    primary=gallery(slot('CoverExample','id="landingImage"')+slot('SecondExample'))
    decoy=gallery(slot('WrongExample')+slot('OtherExample'))
    result=read(decoy+primary+f'<div id="altImages">{gallery(slot("CoverExample")+slot("ThumbnailExample"))}</div>')
    assert result['images']==[url('CoverExample'),url('SecondExample')],result
    print('PASS unrelated matching-class list and thumbnail rail excluded by actual cover and thumbnail scope')
    no_cover=gallery(slot('CoverExample')+slot('SecondExample'))
    result=read(decoy+'<div id="main-image-container">'+no_cover+'</div>')
    assert result['images']==[url('CoverExample'),url('SecondExample')],result
    assert 'error' in read(no_cover+decoy)
    print('PASS scoped product gallery without landingImage; ambiguous unscoped galleries rejected')
    result=read(gallery(slot('CoverExample'), 'desktop-media-mainView')+no_cover)
    assert result['images']==[url('CoverExample'),url('SecondExample')],result
    result=read(gallery(slot('CoverExample')+slot('SecondExample'),'desktop-media-mainView')+decoy)
    assert result['images']==[url('CoverExample'),url('SecondExample')],result
    print('PASS explicit original and compatible unmarked clone; select a single full gallery')
    assert 'error' in read('<div id="altImages">'+no_cover+'</div>')
    assert 'error' in read('<ul class="a-unordered-list a-nostyle a-horizontal list">'+slot('CoverExample')+'</ul>')
    result=read(gallery(slot('CoverExample')+slot('SecondExample')+slot('CoverExample')+slot('VideoExample',kind='VIDEO')+'<li><img src="'+url('SrcOnlyExample')+'"></li>'))
    assert result['images']==[url('CoverExample'),url('SecondExample')],result
    print('PASS strict data-old-hires and full class set, no thumbnails, video, duplicate or src fallback')
    b.close()
