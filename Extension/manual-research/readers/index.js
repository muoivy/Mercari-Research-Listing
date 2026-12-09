/* Capture dispatcher; keeps the public runtime API stable. */
function createManualReader(version) {
  const core=makeReaderCore(version);
  const {pageIdentity,fail}=core;
  const price=makeAmazonPrice(core), dom=makeDomGallery(core);
  const script=makeScriptGallery(core,dom);
  const {amazon,hydrateAmazon}=makeAmazonReader(core,price,dom,script);
  const {ebay}=makeEbayReader(core);
  function capture(doc=document,href=location.href) {
    const identity=pageIdentity(href);if(!identity)fail('Hãy mở trang chi tiết sản phẩm Amazon US hoặc eBay US.');
    if(/captcha|robot check|verify you are human|access denied/i.test(doc.title||'')||doc.querySelector('#captchacharacters'))fail('Trang đang yêu cầu xác minh truy cập. Không thu thập.');
    const data=identity.source==='amazon'?amazon(doc,identity):ebay(doc,identity);
    if(!data.title)fail('Không tìm thấy Title sản phẩm.');
    if(data.price===null)fail('Không xác định được giá hiện tại USD. Không lưu sản phẩm.');
    if(!data.images.length)fail('Không tìm thấy ảnh gallery hợp lệ.');
    return {...data,currency:'USD',capturedAt:new Date().toISOString()};
  }
  async function captureForPopup(doc=document,href=location.href){
    const initial=capture(doc,href);
    if(initial.source!=='amazon'||initial.galleryDiagnostics?.sourceMode==='ImageBlockATF/colorImages.initial')return initial;
    return hydrateAmazon(initial,doc,href,capture);
  }
  return Object.freeze({capture,captureForPopup,pageIdentity,version});
}
