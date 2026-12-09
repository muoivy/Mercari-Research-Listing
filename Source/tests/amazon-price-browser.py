"""Offline regression for current selling price. The B079LMX8SR DOM is synthetic,
based on the user's screenshot, not a live Amazon response."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
URL='https://www.amazon.com/dp/B079LMX8SR'
TITLE='Amazon Basics Rectangular Photo Picture Frame, 8" x 10", Wall Hanging or Tabletop Display, Black, 2-Pack, Horizontal or Vertical'

def node(price, cls='a-price priceToPay apex-pricetopay-value', offscreen=None):
    whole,fraction=f'{price:.2f}'.split('.')
    text=f'${price:.2f}' if offscreen is None else offscreen
    return f'<span class="{cls}"><span class="a-offscreen">{text}</span><span aria-hidden="true"><span class="a-price-symbol">$</span><span class="a-price-whole">{whole}<span class="a-price-decimal">.</span></span><span class="a-price-fraction">{fraction}</span></span></span>'

def core(content, data='11.88'):
    return f'<div id="corePriceDisplay_desktop_feature_div"><div class="apex-core-price-identifier" data-csa-c-price-to-pay="{data}">{content}</div></div>'

def page_html(content,extra=''):
    return f'<h1><span id="productTitle">{TITLE}</span></h1>{content}<div id="imageBlock"><ul class="desktop-media-mainView"><li><img id="landingImage" data-old-hires="https://m.media-amazon.com/images/I/FrameExample._AC_SL1500_.jpg"></li></ul></div>{extra}'

with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
    page=browser.new_page(); page.route('**/*',lambda r:r.abort())
    def read(content,extra=''):
        page.set_content(page_html(content,extra));page.add_script_tag(content=(ROOT/'manual-research/product-reader.js').read_text())
        return page.evaluate('url=>{try{return ERFB_MANUAL_READER.capture(document,url)}catch(e){return {error:e.message}}}',URL)
    def expect(content,price,extra=''):
        result=read(content,extra);assert result.get('price')==price,result
        assert result['id']=='B079LMX8SR' and result['title']==TITLE,result
    # Synthetic screenshot regression: main price 11.88, per-count 5.94,
    # reference 13.98, alternative color 14.86, card promotion 0.00.
    unit=f'<span class="apex-price-per-unit">({node(5.94, "a-price priceToPay")} / count)</span>'
    promo='<div id="creditCardPromotion">Get $60 off: Pay $0.00 <s>$11.88</s></div>'
    variants='<div id="twister">'+node(14.86)+'</div><div id="rightCol">'+node(11.88)+'</div>'
    content='<span class="savingsPercentage">-15%</span>'+node(11.88,offscreen='$5.94')+unit+node(13.98,'a-price a-text-price')+promo
    expect(core(content,data='13.98'),11.88,variants)
    print('PASS B079LMX8SR screenshot regression (synthetic): 11.88, no conflict from 5.94/unit, 13.98, 14.86 or promotion')
    expect(core(node(11.88)+'<span id="apex-pricetopay-accessibility-label">$13.98</span>',data='14.86'),11.88)
    print('PASS visible primary digits take precedence over stale label and metadata')
    expect(core(node(11.88,offscreen='')+f'<div hidden>{node(14.86)}</div>',data='14.86'),11.88)
    print('PASS blank offscreen and hidden old price')
    expect(core('<span class="priceToPay"><span class="a-offscreen">$49.00</span></span>',data='59.00'),49)
    expect(core('<span id="apex-pricetopay-accessibility-label">$8.49 with 15 percent savings</span>',data='9.99'),8.49)
    expect(core('',data='22.99'),22.99)
    print('PASS explicit offscreen, accessibility label and metadata fallback')
    expect('<div id="corePrice_feature_div">'+node(11.88,'a-price')+unit+node(13.98,'a-price a-text-price')+'</div>',11.88)
    expect('<span id="priceblock_dealprice">$8.49</span><span id="priceblock_ourprice">$9.99</span>',8.49)
    print('PASS scoped generic price and legacy deal priority')
    assert 'error' in read(core(node(11.88)+node(14.86)))
    assert 'error' in read(core('<span class="priceToPay"><span class="a-offscreen">$10.00 - $20.00</span></span>',data='11.88'))
    assert 'error' in read('<span class="a-text-price">$13.98</span>')
    assert 'error' in read(core(node(11.88)), '<input id="ASIN" value="B08P3T85C7">')
    print('PASS genuine ambiguity, price range, missing price and mismatched variant are not guessed')
    browser.close()
