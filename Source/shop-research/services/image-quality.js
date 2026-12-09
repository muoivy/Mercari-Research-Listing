/* Verify real decoded dimensions, prefer unscaled CDN assets, cache successful
 * verification only. No resize, new asset IDs, or persistent schema changes. */
(() => {
  'use strict';
  const TTL=10*60*1000,MAX_CACHE=1024,cache=new Map();
  const paused=token=>token?.stopped||token?.signal?.aborted;
  const verified=a=>a&&['unscaled-verified','observed-verified'].includes(a.quality)&&Number.isFinite(a.width)&&a.width>0&&Number.isFinite(a.height)&&a.height>0&&a.url===(a.quality==='unscaled-verified'?a.originalCandidate:a.observedUrl);
  const key=a=>JSON.stringify([a.originalCandidate||null,a.observedUrl]);
  function fresh(a){const t=Date.parse(a?.verifiedAt||'');return Number.isFinite(t)&&t<=Date.now()&&Date.now()-t<TTL;}
  function remember(a){if(!verified(a)||!fresh(a))return;const k=key(a);const old=cache.get(k);if(fresh(old)&&Date.parse(old.verifiedAt)>Date.parse(a.verifiedAt))return;cache.delete(k);cache.set(k,a);if(cache.size>MAX_CACHE)cache.delete(cache.keys().next().value);}
  function measure(url,timeout=10000,signal){return new Promise(resolve=>{if(!url||signal?.aborted)return resolve(null);const img=new Image();let done=false;const abort=()=>finish(null);const timer=setTimeout(abort,timeout);function finish(v){if(done)return;done=true;clearTimeout(timer);signal?.removeEventListener('abort',abort);img.onload=img.onerror=null;if(!v)img.removeAttribute('src');resolve(v);}img.onload=()=>finish(img.naturalWidth>0&&img.naturalHeight>0?{width:img.naturalWidth,height:img.naturalHeight}:null);img.onerror=()=>finish(null);signal?.addEventListener('abort',abort,{once:true});img.src=url;});}
  async function resolveAsset(asset,probe=measure){const original=asset.originalCandidate,observed=asset.observedUrl;const same=original&&original===observed;const [full,known]=same?await Promise.resolve(probe(original)).then(v=>[v,v]):await Promise.all([original?probe(original):null,probe(observed)]);const verifiedAt=new Date().toISOString();if(full&&(!known||(full.width>=known.width&&full.height>=known.height)))return {...asset,url:original,...full,quality:'unscaled-verified',verifiedAt};if(known){const requested=Number(new URL(observed).searchParams.get('width'))||0;return {...asset,url:observed,...known,quality:requested>0&&requested<=256?'observed-low-resolution':'observed-verified',verifiedAt};}return {...asset,url:observed,width:null,height:null,quality:'unverified',verifiedAt:null};}
  async function resolveGallery(assets,token,previous=[],probe=measure){
    for(const a of previous)remember(a);
    const out=[];for(let i=0;i<assets.length;i+=2){if(paused(token))throw Error('Đã tạm dừng');out.push(...await Promise.all(assets.slice(i,i+2).map(async a=>{const k=key(a),old=cache.get(k);if(verified(old)&&fresh(old))return {...a,url:old.url,width:old.width,height:old.height,quality:old.quality,verifiedAt:old.verifiedAt};cache.delete(k);const resolved=await resolveAsset(a,u=>probe(u,10000,token.signal));if(!paused(token))remember(resolved);return resolved;})));}if(paused(token))throw Error('Đã tạm dừng');return out;
  }
  globalThis.MRL_SHOP_IMAGES=Object.freeze({measure,resolveAsset,resolveGallery});
})();
