"""Offline product reader on sanitized user-supplied DOM samples + synthetic edge cases."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
FIX=ROOT/'tests/fixtures/manual'
TITLE='Toughergun Slim Wallet for Men RFID Blocking Money Clip, Minimalist Front Pocket Credit Card Holder, Magnetic Thin Mens Wallets with ID Window'
AMAZON='https://www.amazon.com/dp/B07359W3PC'
EBAY='https://www.ebay.com/itm/307305462513'
IDS=['91atZnCH1nL','91uf6-xx5bL','81vsA6O1rTL','81UzR3h0BcL','A189o6kCIAL','81PPOXbUTvL']
GALLERY=(FIX/'amazon-wallet-gallery.html').read_text()
DISCOUNT=(FIX/'amazon-discount.html').read_text()
REGULAR=(FIX/'amazon-regular.html').read_text()

def amazon(price=DISCOUNT, gallery=GALLERY, extra='', title=TITLE):
    return f'<h1><span id="productTitle"> {title} </span></h1>{price}{gallery}{extra}'

def ebay(price='US $12.99',canonical=EBAY):
    return f'''<link rel="canonical" href="{canonical}"><main id="mainContent"><h1 class="x-item-title__mainTitle"><span class="ux-textspans">Example eBay Poster</span></h1><div class="x-price-primary"><span class="ux-textspans">{price}</span></div><div class="x-price-approx"><span class="ux-textspans">$4.00</span></div><div class="x-photos"><img src="https://i.ebayimg.com/images/g/first/s-l500.jpg"><img src="https://i.ebayimg.com/images/g/first/s-l1600.jpg"><img src="https://i.ebayimg.com/images/g/second/s-l500.jpg"><div class="recommend"><img src="https://i.ebayimg.com/images/g/unrelated/s-l500.jpg"></div></div></main>'''

with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
    page=browser.new_page();page.route('**/*',lambda r:r.abort())
    def read(html,url=AMAZON):
        page.set_content(html)
        for f in ['inert-html.js','gallery.js','manual-research/product-reader.js']:page.add_script_tag(content=(ROOT/f).read_text())
        return page.evaluate('url=>{try{return ERFB_MANUAL_READER.capture(document,url)}catch(e){return {error:e.message}}}',url)
    result=read(amazon())
    assert result['title']==TITLE and result['price']==8.49 and result['id']=='B07359W3PC',result
    assert len(result['images'])==6 and all(i+'._AC_SL1500_.jpg' in u for i,u in zip(IDS,result['images'])),result
    print('PASS Amazon discount fixture: $8.49, exact title, 6 ordered high-res URLs, video excluded')
    result=read(amazon(REGULAR,title='ARIAT Men\'s Wallet, Genuine Leather, Money Clip, USA Flag, Brown'),'https://www.amazon.com/dp/B08P3T85C7')
    assert result['price']==49 and result['id']=='B08P3T85C7',result
    print('PASS regular price fixture: $49.00 despite blank .a-offscreen')
    extra='<div style="display:none" class="apex-core-price-identifier" data-csa-c-price-to-pay="99"></div><div id="priceHistory">$4.00</div><div class="a-price">$1.00</div>'
    assert read(amazon(extra=extra))['price']==8.49
    assert read(amazon(DISCOUNT.replace('data-csa-c-price-to-pay="8.49"','data-csa-c-price-to-pay="11.99"')))['price']==8.49
    assert 'error' in read(amazon('<div class="a-text-price">$9.99</div>'))
    assert 'error' in read(amazon('<div class="priceToPay"><span class="a-offscreen">$10.00 - $20.00</span></div>'))
    assert 'error' in read(amazon(extra='<input id="ASIN" value="B08P3T85C7">'))
    print('PASS hidden/struck/history prices excluded, stale metadata ignored, absent/range price and variant mismatch rejected')
    assert read(amazon('<div id="priceblock_ourprice">$1,234.56</div>'))['price']==1234.56
    assert 'error' in read(amazon(), 'https://www.amazon.com/s?k=wallet')
    assert 'error' in read(amazon(), 'https://www.amazon.com.evil.test/dp/B07359W3PC')
    assert 'error' in read(amazon(extra='<input id="captchacharacters">'))
    print('PASS legacy price, product-only URLs, hostile origin and CAPTCHA rejection')
    legacy='''<div id="imageBlock"><img id="landingImage" src="https://m.media-amazon.com/images/I/FirstImage._SL500_.jpg" data-old-hires="https://m.media-amazon.com/images/I/FirstImage._SL1500_.jpg"><div id="altImages"><li class="imageThumbnail"><img src="https://m.media-amazon.com/images/I/SecondImage._SL75_.jpg"></li><li class="imageThumbnail videoThumbnail"><img src="https://m.media-amazon.com/images/I/VideoImage.jpg"></li></div></div><script type="text/plain">var x={'colorImages': {'initial':[ {"hiRes":"https://m.media-amazon.com/images/I/FirstImage._SL1500_.jpg"}, {"hiRes":"https://m.media-amazon.com/images/I/SecondImage._SL1500_.jpg"}]}};</script>'''
    assert 'error' in read(amazon(gallery=legacy)), 'legacy thumbnails/metadata must not be used'
    print('PASS legacy gallery without main-view rejected (intentional strict policy)')
    srcset='''<ul class="desktop-media-mainView"><li data-csa-c-media-type="IMAGE"><img srcset="https://m.media-amazon.com/images/I/ImageAlpha._SL1500_.jpg 2x"></li><li data-csa-c-media-type="IMAGE"><img data-old-hires="https://evil.test/images/I/OtherImage.jpg"></li></ul>'''
    assert 'error' in read(amazon(gallery=srcset)), 'srcset and unsafe attribute URLs must not be used'
    print('PASS srcset and invalid hosts excluded')
    result=read(ebay(),EBAY);assert result['price']==12.99 and result['title']=='Example eBay Poster' and len(result['images'])==2,result
    assert 'error' in read(ebay('$10.00 to $20.00'),EBAY)
    assert 'error' in read(ebay(canonical=EBAY.replace('307305462513','123456789123')),EBAY)
    for price in ['US $17.55/ea','US $17.55 / ea.','US $17.55/each','US $17.55 each']:
        html=ebay(price).replace('</main>','<div class="bulk-savings"><span class="ux-textspans">$15.80/ea</span></div><del>US $21.00</del></main>')
        result=read(html,EBAY+'?var=123456789012');assert result['price']==17.55 and result['url'].endswith('?var=123456789012'),result
    assert 'error' in read(ebay('US $10.00 - US $20.00'),EBAY)
    assert read(ebay('US $17.55/ea').replace('<span class="ux-textspans">US $17.55/ea</span>','US $17.55/ea'),EBAY)['price']==17.55
    assert 'error' in read(ebay('EUR 17.55/ea'),EBAY)
    print('PASS eBay variant price $17.55/ea, whole container, bulk discounts excluded, ambiguous range rejected, variant URL retained')
    browser.close()
