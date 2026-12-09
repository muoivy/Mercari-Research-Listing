/* One ordinary browser tab per authorized detail batch. No background fetch,
 * request manipulation, alternate transport, automatic retry, or access bypass.
 * Previously restricted items can only be read from a manually opened exact tab. */
(() => {
  'use strict';
  const R=globalThis.MRL_SHOP_READER;
  const stop=message=>Error('STOP: '+message);
  const paused=t=>!!(t?.stopped||t?.signal?.aborted);
  function check(t){if(paused(t))throw Error('Đã tạm dừng');}
  const needsManual=p=>/^STOP:/i.test(String(p?.detailError||''))||/\bHTTP\s+(?:401|403|429)\b|CAPTCHA/i.test(String(p?.detailError||''));
  function isReady(p){return p?.detailState==='ready'&&p.galleryComplete===true&&typeof p.description==='string'&&p.referencePrice>0&&p.assets?.length>0&&p.assets.every(a=>['unscaled-verified','observed-verified'].includes(a.quality));}
  const full=d=>d.galleryComplete===true&&typeof d.description==='string'&&d.referencePrice>0;
  const wait=ms=>new Promise(r=>setTimeout(r,ms));
  // Bound DOM polling and make it immediately cancellable.
  function bounded(work,token,ms){
    check(token);if(ms<=0)throw stop('Hết thời gian chờ trang chi tiết.');
    return new Promise((resolve,reject)=>{
      let finished=false;const finish=(fn,value)=>{if(finished)return;finished=true;clearTimeout(timer);token?.signal?.removeEventListener('abort',abort);fn(value);};
      const abort=()=>finish(reject,Error('Đã tạm dừng'));
      const timer=setTimeout(()=>finish(reject,stop('Hết thời gian chờ thao tác trình duyệt.')),ms);
      token?.signal?.addEventListener('abort',abort,{once:true});
      if(paused(token)){abort();return;}
      Promise.resolve().then(work).then(v=>finish(resolve,v),e=>finish(reject,e));
    });
  }
  // Serialized by chrome.scripting; runs in the extension's isolated world.
  function probePage(product){
    const reader=globalThis.MRL_SHOP_READER;
    if(!reader)return {kind:'waiting',message:'Reader chưa sẵn sàng'};
    const nav=performance.getEntriesByType('navigation')[0];
    const result=reader.inspectDetail(document,location.href,product,reader.navigationStatus(location.href,nav));
    return {...result,location:location.href};
  }
  function createSession({api=globalThis.chrome,timeout=20000,poll=400,sleep=wait,clock=Date.now}={}){
    let owned=null,lastId=null,previousId=null,keep=false;
    async function get(id){try{return await api.tabs.get(id);}catch{throw stop('Tab đọc chi tiết đã đóng hoặc không truy cập được.');}}
    async function dispose(){
      if(owned===null||keep)return;
      const id=owned;owned=null;
      try{const t=await api.tabs.get(id);const current=R.itemId(t.url),pending=R.itemId(t.pendingUrl);if((current===lastId&&(!t.pendingUrl||pending===lastId))||(pending===lastId&&((previousId!==null&&current===previousId)||!t.url||t.url==='about:blank'||t.url==='chrome://newtab/')))await api.tabs.remove(id);}catch{}
    }
    async function read(product,token={}){
      check(token);if(!product?.id||R.itemId(product.url)!==product.id||!product.shopKey)throw Error('Bản ghi sản phẩm không hợp lệ.');
      let tabId=null,manual=needsManual(product),expected=product.id,prior=null;
      try{
        if(manual){
          // No automated re-navigation of a previously denied listing. User opens it normally first.
          const tabs=await bounded(()=>api.tabs.query({url:'https://www.mercari.com/us/item/*'}),token,5000);
          const t=tabs.find(t=>t.id!==owned&&R.itemId(t.url)===expected&&!t.pendingUrl);
          if(!t)throw Error('MANUAL: Mở và kiểm tra sản phẩm trên Mercari trước khi đọc lại.');
          tabId=t.id;
        }else if(owned===null){
          // Track late tab creation too, so a pause cannot leave an untracked owned tab.
          const created=await api.tabs.create({url:R.itemURL(expected),active:false});owned=created.id;tabId=owned;lastId=expected;check(token);
        }else{
          tabId=owned;prior=lastId;
          const existing=await bounded(()=>get(tabId),token,5000);
          if(R.itemId(existing.url)!==prior||existing.pendingUrl)throw stop('Tab đọc chi tiết đã bị thay đổi; không tự mở lại.');
          previousId=lastId;lastId=expected;
          try{await api.tabs.update(tabId,{url:R.itemURL(expected)});}catch(e){throw stop('Không điều hướng được tab chi tiết. '+e.message);}check(token);
        }
        const deadline=clock()+timeout;
        const call=work=>bounded(work,token,deadline-clock());
        let documentId=null,installed=false,partial=null,last='Trang đang tải',lastSignature=null,stable=0;
        // Two consistent snapshots, without waiting for tab.status=complete (images/scripts may still load).
        for(let attempt=0;attempt<Math.ceil(timeout/Math.max(1,poll))+2&&clock()<deadline;attempt++){
          check(token);
          const tab=await call(()=>get(tabId));
          if(tab.pendingUrl&&R.itemId(tab.pendingUrl)!==expected)throw stop('Tab đang điều hướng sang trang khác.');
          const current=R.itemId(tab.url);
          if(current!==expected){
            const transitional=!manual&&!installed&&(!tab.url||tab.url==='about:blank'||tab.url==='chrome://newtab/'||(prior!==null&&current===prior));
            if(!transitional)throw stop('Trang chi tiết chuyển hướng hoặc không tải đúng Item ID.');
          }else if(!tab.pendingUrl){
            if(!installed){
              try{const result=await call(()=>api.scripting.executeScript({target:{tabId},files:['shop-research/readers/dom-reader.js'],injectImmediately:true}));if(!result?.length)throw Error('Không có document');documentId=result[0].documentId||null;installed=true;}
              catch(e){check(token);if(String(e.message).startsWith('STOP:'))throw e;if(tab.status==='complete')throw stop('Không đọc được DOM trang Mercari. '+e.message);last='Trang chưa cho phép đọc DOM';}
            }
            if(installed){
              const target=documentId?{tabId,documentIds:[documentId]}:{tabId};
              let result;try{const out=await call(()=>api.scripting.executeScript({target,func:probePage,args:[{id:expected,shopKey:product.shopKey}],injectImmediately:true}));result=out?.[0]?.result;if(!result)throw Error('Không có kết quả DOM');if(documentId&&out[0].documentId&&out[0].documentId!==documentId)throw Error('Document đã thay đổi');}
              catch(e){check(token);if(String(e.message).startsWith('STOP:'))throw e;throw stop('Không đọc được document chi tiết hoặc tab đã thay đổi. '+e.message);}
              if(result.location&&R.itemId(result.location)!==expected)throw stop('Document chi tiết không khớp Item ID.');
              if(result.kind==='blocked')throw stop(result.message);
              if(result.kind==='missing'||result.kind==='error')throw Error(result.message);
              if(result.kind==='data'){
                const d=result.data;if(d.id!==expected||d.sellerKey!==product.shopKey)throw stop('Dữ liệu không khớp sản phẩm/shop.');
                partial=d;
                const signature=JSON.stringify(d);
                stable=full(d)?(signature===lastSignature?stable+1:1):0;lastSignature=signature;
                if(stable>=2){check(token);return d;}
                last='Gallery, Description hoặc giá chưa ổn định';
              }else{partial=null;stable=0;lastSignature=null;last=result.message||last;}
            }
          }
          if(clock()+poll>=deadline)break;
          await call(()=>sleep(poll));
        }
        check(token);
        // Only a verified, still-current document may return partial data.
        const finalTab=await bounded(()=>get(tabId),token,3000);
        if(R.itemId(finalTab.url)!==expected||finalTab.pendingUrl)throw stop('Trang chưa điều hướng hoàn tất.');
        if(partial&&!full(partial))return partial;
        if(!installed)throw stop('Hết thời gian chờ DOM trang Mercari.');
        throw Error(last+' (hết thời gian chờ)');
      }catch(e){
        if(paused(token))throw Error('Đã tạm dừng');
        const message=String(e?.message||e);
        // Opening/updating/inspecting browser errors stop rather than silently moving on.
        if(message.startsWith('STOP:')){if(tabId!==null&&tabId===owned)keep=true;throw e;}
        if(message.startsWith('MANUAL:'))throw e;
        if(tabId===null||(!manual&&lastId!==expected))throw stop('Không mở được tab chi tiết. '+message);
        throw e;
      }
    }
    return Object.freeze({read,close:dispose});
  }
  globalThis.MRL_SHOP_DETAILS=Object.freeze({createSession,needsManual,isReady});
})();
