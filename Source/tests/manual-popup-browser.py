"""Popup DOM and JSON-download payload, with simulated extension APIs."""
import json,os,re
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
HTML=re.sub(r'<script\b[^>]*>.*?</script>','',(ROOT/'popup.html').read_text(),flags=re.S)
BOOT='''()=>{window.products=[];window.exported=null;window.activeUrl='https://www.amazon.com/dp/B07359W3PC';window.bad=false;window.dashboardCalls=0;
const counts=()=>({total:products.length,amazon:products.filter(x=>x.source==='amazon').length,ebay:products.filter(x=>x.source==='ebay').length});
window.chrome={tabs:{query:async()=>[{id:1,url:activeUrl,active:true}]},runtime:{sendMessage:async m=>{if(m.type==='ERFB_MANUAL_STATS')return {ok:true,counts:counts()};if(m.type==='ERFB_OPEN_DASHBOARD'){dashboardCalls++;return {ok:false,error:'Mock dashboard'};}if(m.type==='ERFB_MANUAL_EXPORT')return {ok:true,counts:counts(),db:{schemaVersion:1,products}};if(bad)return {ok:false,error:'Không xác định được giá hiện tại USD.'};const p={source:m.url.includes('amazon')?'amazon':'ebay',id:m.url.includes('amazon')?'B07359W3PC':'307305462513',url:m.url,title:'Example product',price:m.url.includes('amazon')?8.49:12.99,currency:'USD',images:['https://example.test/1.jpg'],capturedAt:'2026-11-28T02:00:00Z'};const i=products.findIndex(x=>x.id===p.id);if(i<0)products.push(p);else products[i]=p;return {ok:true,product:p,updated:i>=0,counts:counts()};}},storage:{onChanged:{addListener(){}}},downloads:{download:async options=>{exported={filename:options.filename,data:JSON.parse(await (await fetch(options.url)).text())};return 42;}}};}'''
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
    page=browser.new_page(viewport={'width':336,'height':680})
    page.set_content(HTML);page.add_style_tag(content=(ROOT/'popup.css').read_text());page.evaluate(BOOT)
    for f in ['popup.js','manual-research/popup-capture.js']:page.add_script_tag(content=(ROOT/f).read_text())
    page.wait_for_function("!document.querySelector('#getProduct').disabled")
    assert page.locator('#getProduct').bounding_box()['y']<page.locator('#open').bounding_box()['y']
    assert page.locator('#downloadJson').is_disabled()
    page.locator('#getProduct').click();page.wait_for_function("document.querySelector('#countTotal').textContent==='1' && !document.querySelector('#getProduct').disabled")
    assert '$8.49' in page.locator('#capturedDetails').inner_text()
    page.locator('#getProduct').click();page.wait_for_function("document.querySelector('#captureStatus').textContent.startsWith('Đã cập nhật')")
    assert page.locator('#countTotal').inner_text()=='1'
    page.locator('#downloadJson').click();page.wait_for_function('exported!==null');result=page.evaluate('exported')
    assert result['filename'].endswith('.json') and result['data']['products'][0]['price']==8.49
    print('PASS popup GET PRODUCT, count, dedup update, and actual serialized JSON blob')
    page.evaluate('bad=true');page.locator('#getProduct').click();page.wait_for_function("document.querySelector('#captureStatus').dataset.state==='error'");assert page.locator('#countTotal').inner_text()=='1'
    assert 'giá' in page.locator('#captureStatus').inner_text()
    page.locator('#open').click();page.wait_for_function('dashboardCalls===1')
    print('PASS popup error visible, old dashboard button still invokes legacy message')
    browser.close()
