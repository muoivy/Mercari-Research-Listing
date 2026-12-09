  // Legacy v2.0.0 observations were collected in Newly Listed mode; no rank recorded.
  function observations(r){
    if(Array.isArray(r.sourceSnapshots)&&r.sourceSnapshots.length)return r.sourceSnapshots;
    return (r.sourcePages||[]).map(x=>({keyword:x.keyword||'',mode:'new',page:x.page,
      position:null,rank:null,seenAt:x.seenAt||0,legacy:true}));
  }
  function sourceInfo(r,keyword=''){
    const entries=observations(r).filter(x=>!keyword||x.keyword===keyword);
    const byKeyword=new Map();
    for(const o of entries){
      if(!byKeyword.has(o.keyword))byKeyword.set(o.keyword,new Set());
      byKeyword.get(o.keyword).add(o.mode);
    }
    const rankFor=mode=>{
      const ranked=entries.filter(x=>x.mode===mode&&Number.isSafeInteger(x.rank)&&x.rank>0)
        .sort((a,b)=>a.rank-b.rank || (b.seenAt||0)-(a.seenAt||0));
      return ranked.length?ranked[0].rank:null;
    };
    return {hasNew:entries.some(x=>x.mode==='new'),hasBest:entries.some(x=>x.mode==='best'),
      hasBoth:[...byKeyword.values()].some(m=>m.has('new')&&m.has('best')),
      bestRank:rankFor('best'),newRank:rankFor('new'),entries};
  }
  function orderFetchCandidates(items,cfg){
    const cache=new Map(items.map(r=>[r.id,sourceInfo(r,cfg.keyword)]));
    const score=(r,kind)=>{const info=cache.get(r.id);return (kind==='best'?info.bestRank:info.newRank)??Number.MAX_SAFE_INTEGER;};
    if(cfg.order==='balanced'){
      // Round-robin across observed mode/page groups, rather than sorted listing IDs.
      const groups=new Map();
      for(const r of items){
        const src=cache.get(r.id).entries;
        const best=src.find(x=>x.mode==='best')||src[0];
        const key=best?`${best.mode}:${best.page}`:'unknown';
        if(!groups.has(key))groups.set(key,[]);
        groups.get(key).push(r);
      }
      const keys=[...groups.keys()].sort();
      for(const arr of groups.values())arr.sort((a,b)=>(score(a,'best')-score(b,'best'))||(a.id.localeCompare(b.id)));
      const ordered=[];
      while(keys.length){
        for(let i=0;i<keys.length;){
          const q=groups.get(keys[i]);const r=q.shift();if(r)ordered.push(r);
          if(!q.length)keys.splice(i,1);else i++;
        }
      }
      return ordered;
    }
    return items.sort((a,b)=>{
      const x=cache.get(a.id),y=cache.get(b.id);
      if(cfg.order==='both'&&x.hasBoth!==y.hasBoth)return x.hasBoth?-1:1;
      if(cfg.order==='new')return score(a,'new')-score(b,'new') || score(a,'best')-score(b,'best') || a.id.localeCompare(b.id);
      return score(a,'best')-score(b,'best') || score(a,'new')-score(b,'new') || a.id.localeCompare(b.id);
    });
  }
