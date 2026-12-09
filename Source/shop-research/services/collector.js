/* Bounded collection with checkpoints and exact tab/route identity. */
(() => {
  'use strict';
  const T=globalThis.MRL_SHOP_TABS,D=globalThis.MRL_SHOP_DB,I=globalThis.MRL_SHOP_IMAGES,F=globalThis.MRL_SHOP_DETAILS;
  // The profile counter is metadata, not a pagination contract. Completion is
  // local to the selected view and the stable end of the rendered list.
  const STABLE_BOTTOM_CHECKS=5, BLOCKED_BOTTOM_CHECKS=20;
  async function scan(target,token,progress){
    let first=null,latest=null,seen=new Set(),stagnant=0,blocked=0,previousBottom=null,invalid=0,state='partial',message='',completionBasis=null;
    const started=new Date().toISOString();
    const result=()=>({kind:'shop-scan',state,message,seen:seen.size,expected:latest?.shop.expected??null,completionBasis});
    const session=()=>({key:latest?.shop.key||target.key,kind:'shop-scan',state,expected:latest?.shop.expected??null,seenIds:[...seen],invalid,message,startedAt:started,completionBasis});
    try{
      first=await T.shopRead(target.id,target.key);latest=first;
      await T.scroll(target.id,target.key,first.viewKey,'top',0);await T.sleep(1000);
      for(let step=0;step<1500&&!token.stopped;step++){
        const candidate=await T.shopRead(target.id,target.key);
        if(candidate.viewKey!==first.viewKey||candidate.shop.key!==first.shop.key)throw Error('Shop/bộ lọc đã thay đổi trong lúc quét.');
        latest=candidate;const before=seen.size;
        for(const p of latest.products)seen.add(p.id);
        invalid+=latest.invalid||0;
        const {top,height,viewport}=latest.scroll;
        const validGeometry=[top,height,viewport].every(Number.isFinite)&&height>0&&viewport>0;
        const atBottom=validGeometry&&top+viewport>=height-12;
        const sameBottom=atBottom&&previousBottom!==null&&height===previousBottom.height&&viewport===previousBottom.viewport&&Math.abs(top-previousBottom.top)<=2;
        const stable=sameBottom&&seen.size===before;
        const emptyUnverified=seen.size===0&&latest.shop.expected!==0;
        const waiting=!!latest.loading||!!latest.invalid||emptyUnverified;
        stagnant=stable&&!waiting?stagnant+1:0;
        blocked=stable&&waiting?blocked+1:0;
        previousBottom=atBottom?{top,height,viewport}:null;
        state='running';
        await D.collect(latest.shop,latest.products,session());
        await progress({...result(),message:`Đã thu thập ${seen.size} sản phẩm · ${latest.shop.name}${latest.loading?' · Đang tải thêm':atBottom?' · Kiểm tra cuối danh sách':''}`});
        if(token.stopped)break;
        if(stagnant>=STABLE_BOTTOM_CHECKS){
          if(invalid){state='partial';message=`Đã đến cuối danh sách: ${seen.size} sản phẩm; có thẻ chưa đọc được trong lượt quét. Có thể quét lại.`;}
          else{state='complete';completionBasis='stable-bottom';message=`Hoàn tất quét danh sách hiện có: ${seen.size} sản phẩm. Đã đến cuối danh sách, không phát hiện thêm ID mới.`;}
          break;
        }
        if(blocked>=BLOCKED_BOTTOM_CHECKS){
          state='partial';message=latest.loading?'Trang vẫn báo đang tải ở cuối danh sách; dữ liệu đã lưu, có thể quét lại.':latest.invalid?'Có thẻ chưa đọc được ở cuối danh sách; dữ liệu đã lưu.':'Không xác minh được danh sách sản phẩm trống; có thể quét lại.';break;
        }
        if(!token.stopped){await T.scroll(target.id,target.key,first.viewKey,'next');await T.sleep(atBottom?1600:850);}
      }
      if(token.stopped){state='paused';completionBasis=null;message='Đã tạm dừng. Các ID đã lưu, quét lại từ đầu sẽ không tạo trùng.';}
      else if(state==='running'){state='partial';message='Đạt giới hạn lượt cuộn, dữ liệu đã được lưu.';}
    }catch(e){state='error';completionBasis=null;message=e.message;}
    finally{if(latest&&first&&latest.viewKey===first.viewKey){await D.collect(latest.shop,[],session());try{await T.scroll(target.id,target.key,first.viewKey,'top',first.scroll.top);}catch{}}}
    return result();
  }
  async function details(products,token,progress){
    let done=0,ready=0,partial=0,errors=0,skipped=0,manual=0,stopMessage='',lastIssue='';
    const session=F.createSession();
    const summary=()=>`${ready} đủ · ${partial} thiếu · ${errors} lỗi · ${skipped} đã đủ (bỏ qua) · ${manual} cần mở thủ công`;
    try{for(const p of products){
      if(token.stopped)break;
      await progress({message:`Đọc DOM ${done+1}/${products.length} · ${p.id}`,seen:done,expected:products.length});
      if(token.stopped)break;
      if(F.isReady(p))skipped++;
      else try{
        const d=await session.read(p,token);
        if(token.stopped)break;
        const assets=await I.resolveGallery(d.assets,token,p.assets||[]);
        if(token.stopped)break;
        const issues=[];if(!d.galleryComplete)issues.push(`Gallery chưa đầy đủ (${assets.length}/${d.expectedPhotos||'?'} ảnh)`);if(d.description===null)issues.push('Thiếu Description');if(!(d.referencePrice>0))issues.push('Thiếu giá tham chiếu');if(!assets.length)issues.push('Không có URL ảnh');const unverified=assets.filter(a=>!['unscaled-verified','observed-verified'].includes(a.quality));if(unverified.length)issues.push(`${unverified.length}/${assets.length} ảnh chưa xác minh chất lượng`);
        const detailState=issues.length?'partial':'ready',detailError=issues.join(' · ');
        await D.detail(p.id,{...d,assets,thumbnailUrl:assets[0]?.url||p.thumbnailUrl,detailState,detailAt:new Date().toISOString(),detailError,detailErrorAt:detailError?new Date().toISOString():null});
        if(detailError)lastIssue=`${p.id}: ${detailError}`;
        if(detailState==='ready')ready++;else partial++;
      }catch(e){
        if(token.stopped)break;
        const detailError=String(e?.message||e||'Không có thông báo lỗi');
        if(detailError.startsWith('MANUAL:')){manual++;lastIssue=`${p.id}: ${detailError.slice(7).trim()}`;}
        else{errors++;await D.detail(p.id,{detailState:'error',detailError,detailErrorAt:new Date().toISOString()});lastIssue=`${p.id}: ${detailError}`;if(detailError.startsWith('STOP:'))stopMessage=detailError.slice(5).trim();}
      }
      done++;
      await progress({message:`Đã xử lý ${done}/${products.length} · ${summary()}${lastIssue?' · Vấn đề gần nhất: '+lastIssue:''}`,seen:done,expected:products.length});
      if(stopMessage||token.stopped)break;
      if(done<products.length&&!F.isReady(p))await T.sleep(1000);
    }}finally{await session.close();}
    return {state:token.stopped||stopMessage?'paused':errors||partial||manual?'partial':'complete',message:(stopMessage?stopMessage+' · ':'')+`Chi tiết: ${summary()}, ${products.length-done} chưa xử lý.${lastIssue?' · Vấn đề gần nhất: '+lastIssue:''}`,seen:done,expected:products.length};
  }
  globalThis.MRL_SHOP_COLLECTOR=Object.freeze({scan,details});
})();
