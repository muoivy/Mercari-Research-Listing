"""Offline Chromium tests for real Canvas + DataTransfer upload code.
Run: python tests/photo-fit-browser.py (requires Playwright, Pillow, Chromium).
No real Mercari/eBay requests or Publish clicks; all URLs are intercepted.
"""
import base64
import io
import os
import re
from pathlib import Path
from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]

def fixture(w, h, name, fmt='PNG', alpha=False, orientation=None):
    im = Image.new('RGBA' if alpha else 'RGB', (w, h), (0, 0, 0, 0) if alpha else (30, 160, 70))
    draw = ImageDraw.Draw(im)
    # Asymmetric markers at all corners; a crop or wrong orientation loses one.
    a, b = max(1, w//5), max(1, h//5)
    for rect, color in [((0,0,a,b),'red'),((w-a,0,w-1,b),'blue'),((0,h-b,a,h-1),'yellow'),((w-a,h-b,w-1,h-1),'magenta')]:
        draw.rectangle(rect, fill=color)
    buf = io.BytesIO()
    args = {'quality':98} if fmt=='JPEG' else {}
    if orientation:
        exif = im.getexif(); exif[274] = orientation; args['exif']=exif
    im.save(buf, format=fmt, **args)
    return {'name':name,'mime':'image/'+('jpeg' if fmt=='JPEG' else fmt.lower()),'base64':base64.b64encode(buf.getvalue()).decode()}

FIXTURES = [fixture(400,800,'portrait.png'),fixture(1000,400,'landscape.jpg','JPEG'),fixture(320,320,'square.png'),fixture(300,600,'transparent.png',alpha=True),fixture(400,800,'exif.jpg','JPEG',orientation=6),fixture(2000,50,'panorama.webp','WEBP')]

BOOT = '''() => {
  window.logs=[];window.received=[];window.changeCount=0;window.sources={};
  window.chrome={runtime:{lastError:null,onMessage:{addListener(){}},sendMessage:async(m,cb)=>{
    if(m.type==='MLT_LOG'){logs.push(m.entry);if(cb)cb({ok:true});return {ok:true};}
    if(['MLT_FETCH_EBAY_IMAGE','MLT_FETCH_AMAZON_IMAGE'].includes(m.type))return {...sources[m.url],ok:true};
    throw new Error('Unexpected message '+m.type);
  }}};
  window.makeFile=x=>new File([Uint8Array.from(atob(x.base64),c=>c.charCodeAt(0))],x.name,{type:x.mime});
  window.resetForm=()=>{
    document.body.innerHTML='<input id="sellName"><input type="file" data-testid="SellPhotoInput" accept="image/*" multiple><div id="gallery"></div>';
    window.received=[];window.changeCount=0;
    document.querySelector('[data-testid="SellPhotoInput"]').addEventListener('change',e=>{
      changeCount++;received=Array.from(e.target.files);
      for(const f of received){const d=document.createElement('div');d.dataset.testid='UploadedPhoto';const im=document.createElement('img');im.dataset.testid='PreviewThumbnail';im.src=URL.createObjectURL(f);d.append(im);document.querySelector('#gallery').append(d);}
    });
  };
  window.inspectFile=async f=>{const b=await createImageBitmap(f);const c=document.createElement('canvas');c.width=b.width;c.height=b.height;const x=c.getContext('2d');x.drawImage(b,0,0);b.close();return {w:c.width,h:c.height,at:(a,b)=>Array.from(x.getImageData(a,b,1,1).data).slice(0,3)};};
  resetForm();
}'''

with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
    page=browser.new_page()
    errors=[]
    page.on('console',lambda msg:errors.append(msg.text) if msg.type=='error' else None)
    page.route('**/*',lambda route:route.fulfill(status=200,content_type='text/html',body='<html><body></body></html>') if route.request.is_navigation_request() else route.abort())
    page.set_content('<html><body></body></html>')
    page.evaluate(BOOT)
    page.add_script_tag(content=(ROOT/'niche-fields.js').read_text())
    page.add_script_tag(content=(ROOT/'product-source.js').read_text())
    src=(ROOT/'mercari-content.js').read_text()
    # Expose private functions only in the test harness, never in shipping code.
    decorated=re.sub(r'\}\)\(\);\s*$', 'globalThis.photoTest={emit,preparePhotoForMercari,uploadSelected,importRemoteGallery,choose(files,mode="all",cover=0){chosenFiles=files;chosenMode=mode;chosenCover=cover;}};})();',src)
    assert decorated!=src
    # Simulate the create-listing pathname without navigating to any website.
    decorated=decorated.replace("  'use strict';", "  'use strict'; const location={origin:'https://www.mercari.com',pathname:'/sell/'};",1)
    page.add_script_tag(content=decorated)
    page.evaluate('(f)=>window.fixtures=f',FIXTURES)
    page.evaluate('''async()=>{
      window.assert=(ok,msg)=>{if(!ok)throw Error(msg);};
      window.near=(a,b)=>a.every((v,i)=>Math.abs(v-b[i])<35);
      window.check=async (i,points)=>{
        const f=makeFile(fixtures[i]);const r=await photoTest.preparePhotoForMercari(f);const v=await inspectFile(r.file);
        assert(v.w===1600&&v.h===1600,'output square '+i);assert(r.padded&&r.file.type==='image/jpeg','padded JPEG '+i);
        for(const [x,y,rgb] of points)assert(near(v.at(x,y),rgb),'pixel '+i+' '+x+','+y+': '+v.at(x,y)+' expected '+rgb);
        return r;
      };
      await check(0,[[100,800,[255,255,255]],[1500,800,[255,255,255]],[450,50,[255,0,0]],[1150,50,[0,0,255]],[450,1550,[255,255,0]],[1150,1550,[255,0,255]]]);
      await check(1,[[800,100,[255,255,255]],[800,1500,[255,255,255]],[50,520,[255,0,0]],[1550,520,[0,0,255]],[50,1080,[255,255,0]],[1550,1080,[255,0,255]]]);
      const f=makeFile(fixtures[2]),r=await photoTest.preparePhotoForMercari(f);assert(r.file===f&&!r.padded&&r.outputWidth===320,'square preserved byte-for-byte');
      await check(3,[[800,800,[255,255,255]],[450,50,[255,0,0]]]);
      const rotated=await check(4,[[50,450,[255,255,0]],[1550,450,[255,0,0]],[50,1150,[255,0,255]],[1550,1150,[0,0,255]],[800,100,[255,255,255]]]);assert(rotated.width===800&&rotated.height===400,'EXIF orientation respected');
      await check(5,[[800,500,[255,255,255]],[50,783,[255,0,0]],[1550,817,[255,0,255]]]);
    }''')
    print('PASS: portrait / landscape / original square / alpha / EXIF / panorama (pixel checks)')
    page.evaluate('''async()=>{
      resetForm();const urls=fixtures.slice(0,3).map((x,i)=>'https://i.ebayimg.com/images/g/mock'+i+'/s-l1600.jpg');
      urls.forEach((u,i)=>sources[u]=fixtures[i]);
      const imported=await photoTest.importRemoteGallery({urls,itemId:'123456789012',mode:'all',rightsConfirmed:true});assert(imported.selected===3,'remote import');
      await photoTest.uploadSelected();assert(changeCount===1&&received.length===3,'all remote images dispatched once');
      assert(received[0].name==='123456789012-01-square.jpg'&&received[1].name==='123456789012-02-square.jpg'&&received[2].name==='123456789012-03.png','remote gallery order');
      for(const f of received){const v=await inspectFile(f);assert(v.w===v.h,'all files square at input');}
      assert(logs.some(x=>x.code==='PHOTO_SQUARE_READY'&&x.data.files.length===3),'dimension diagnostics');
      resetForm();const am=['https://m.media-amazon.com/images/I/amazon1._SL1500_.jpg','https://m.media-amazon.com/images/I/amazon2._SL1500_.jpg'];am.forEach((u,i)=>sources[u]=fixtures[i]);
      const amResult=await photoTest.importRemoteGallery({urls:am,itemId:'amazon:B079LMX8SR',mode:'all',rightsConfirmed:true});assert(amResult.selected===2,'Amazon remote import');
      await photoTest.uploadSelected();assert(received.length===2&&received[0].name==='B079LMX8SR-01-square.jpg','Amazon square files');
      for(const f of received){const v=await inspectFile(f);assert(v.w===v.h,'Amazon square image');}
      resetForm();let mismatch=false;try{await photoTest.importRemoteGallery({urls:am,itemId:'123456789012',mode:'all',rightsConfirmed:true});}catch{mismatch=true;}assert(mismatch,'reject cross-source CDN');
      resetForm();photoTest.choose(fixtures.slice(0,3).map(makeFile),'cover',1);await photoTest.uploadSelected();assert(received.length===1&&received[0].name==='landscape-square.jpg','selected cover only');
      resetForm();photoTest.choose(fixtures.slice(0,3).map(makeFile),'all',2);await photoTest.uploadSelected();assert(received.map(f=>f.name).join(',')==='square.png,portrait-square.jpg,landscape-square.jpg','cover first, order preserved');
    }''')
    print('PASS: remote All Images, local Cover Only, cover-first order, DataTransfer and preview guard')
    page.evaluate('''async()=>{
      resetForm();const invalid=new File(['broken bytes'],'broken.png',{type:'image/png'});photoTest.choose([makeFile(fixtures[0]),invalid]);
      let error='';try{await photoTest.uploadSelected();}catch(e){error=e.message;}
      assert(error.includes('2/2 square preparation failed')&&changeCount===0&&received.length===0,'bad image blocks entire batch');
      assert(logs.some(x=>x.code==='PHOTO_NORMALIZE_FAILED'&&x.data.index===2),'failure diagnostics');
      resetForm();const old=document.createElement('div');old.dataset.testid='UploadedPhoto';document.querySelector('#gallery').append(old);photoTest.choose([makeFile(fixtures[0])]);
      error='';try{await photoTest.uploadSelected();}catch(e){error=e.message;}
      assert(error&&changeCount===0,'existing photos unchanged');
      resetForm();photoTest.choose(Array.from({length:12},(_,i)=>makeFile(fixtures[i%3])));await photoTest.uploadSelected();assert(received.length===12&&changeCount===1,'12 images single batch');
      for(const f of received){const v=await inspectFile(f);assert(v.w===v.h,'12 images square');}
    }''')
    print('PASS: corrupted image fail-closed, existing gallery guard, 12-image batch')
    page.evaluate("photoTest.emit('STEP_FAILED',{step:'Fixture Step',error:'Fixture diagnostic'},'ERROR')")
    assert '[Mercari TEST] STEP_FAILED | step=Fixture Step | Fixture diagnostic' in errors, errors
    assert page.evaluate("logs.some(x=>x.code==='STEP_FAILED'&&x.level==='ERROR'&&x.data.error==='Fixture diagnostic')")
    print('PASS: real error console message is readable and structured error remains in diagnostic log')
    browser.close()
