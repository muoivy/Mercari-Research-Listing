/* Source module: makeAmazonReader. Rebuild with node tools/build.mjs. */
function makeAmazonReader(core,priceReader,domReader,scriptReader) {
  const {clean,ASIN,fail,pageIdentity,MAX_IMAGES}=core;
  const {amazonPrice}=priceReader;
  const {amazonGallery,thumbnailRail,chooseGallery,positionedImages,slotPosition,hoverThumbnail}=domReader;
  const {scriptGallery}=scriptReader;
  function amazon(doc,identity) {
    const selected=clean(doc.querySelector('#ASIN')?.value||doc.querySelector('input[name="ASIN"]')?.value).toUpperCase();
    if(ASIN.test(selected)&&selected!==identity.id)fail('ASIN đang chọn khác URL. Hãy chờ biến thể cập nhật rồi thử lại.');
    const title=clean(doc.querySelector('#productTitle')?.textContent);
    const price=amazonPrice(doc);
    const result=scriptGallery(doc,identity)||amazonGallery(doc);
    return {...identity,title,price,images:result.images,warning:result.warning,galleryDiagnostics:result.galleryDiagnostics};
  }
  async function hydrateAmazon(initial,doc,href,capture){
    const rail=thumbnailRail(doc);
    if(!rail)return initial;
    const identity=pageIdentity(href),initialURL=doc.defaultView.location.href;
    const {chosen:initialGallery}=chooseGallery(doc);
    const firstKey=initialGallery.images[0].key;
    const initialSelected=rail.items.findIndex(li=>li.querySelector('[aria-checked="true"],.a-button-selected'));
    const targets=rail.items.slice(0,MAX_IMAGES);
    const deadline=Date.now()+20000;
    let changed=false;
    const current=()=>{
      if(doc.defaultView.location.href!==initialURL||clean(doc.querySelector('#productTitle')?.textContent)!==initial.title)fail('Sản phẩm đã thay đổi trong lúc tải Gallery. Không lưu dữ liệu.');
      const selected=clean(doc.querySelector('#ASIN')?.value||doc.querySelector('input[name="ASIN"]')?.value).toUpperCase();
      if(ASIN.test(selected)&&selected!==identity.id)fail('Biến thể đã thay đổi trong lúc tải Gallery. Không lưu dữ liệu.');
      const next=thumbnailRail(doc);
      if(!next||next.signature!==rail.signature)fail('Danh sách thumbnail đã thay đổi. Hãy thử GET PRODUCT lại.');
      const {chosen}=chooseGallery(doc);
      if(chosen.images[0].key!==firstKey)fail('Ảnh chính đã thay đổi. Không gộp ảnh từ các biến thể khác nhau.');
      return {rail:next,chosen,positions:rail.positioned?positionedImages(chosen):null};
    };
    const complete=state=>rail.positioned?targets.every(li=>state.positions.has(slotPosition(li))):state.chosen.images.length>=targets.length;
    const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
    let state=current();
    try{
      for(let i=0;i<targets.length&&!complete(state);i++){
        const pos=slotPosition(targets[i]);
        if(rail.positioned&&state.positions.has(pos))continue;
        if(Date.now()>=deadline)break;
        changed=true;
        const before=state.chosen.images.length;
        hoverThumbnail(state.rail.items[i]);
        const until=Math.min(deadline,Date.now()+1600);
        // Amazon may add a new LI or fill an existing lazy DIV asynchronously.
        do{
          await sleep(80);state=current();
          if(rail.positioned?state.positions.has(pos):state.chosen.images.length>before)break;
        }while(Date.now()<until);
      }
      state=current();
      if(!complete(state)){
        const missing=rail.positioned?targets.filter(li=>!state.positions.has(slotPosition(li))).map(slotPosition).join(', '):String(Math.max(0,targets.length-state.chosen.images.length));
        fail(`Gallery Amazon chưa tải đủ ảnh lớn (thiếu vị trí/số ảnh: ${missing}). Hãy hover qua các thumbnail còn thiếu rồi GET PRODUCT lại. Không lưu thumbnail hoặc ghi đè dữ liệu cũ.`);
      }
      // Re-read the validated product; verified script data may now be available.
      // Sorting by actual slot position preserves cover and order even when the
      // page appended LI nodes in the order the thumbnails were hovered.
      return capture(doc,href);
    }finally{
      if(changed&&initialSelected>=0){
        try{const latest=current();const li=latest.rail.items[initialSelected];if(li&&!li.querySelector('[aria-checked="true"],.a-button-selected'))hoverThumbnail(li);}catch{/* Do not interact after navigation or variant change. */}
      }
    }
  }
  return Object.freeze({amazon,hydrateAmazon});
}
