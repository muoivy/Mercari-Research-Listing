  function nfilter(id){const x=by(id).value.trim();if(!x)return null;const v=Number(x);return Number.isFinite(v)&&v>=0?v:null;}
  function ageDays(r){if(!r.listedUTC)return null;const t=Date.parse(r.listedUTC);return Number.isFinite(t)?Math.max(0,(Date.now()-t)/DAY):null;}
  function pace(r){const a=ageDays(r);return Number.isSafeInteger(r.sold)&&a!==null?r.sold/Math.max(1,a):null;}
  function filteredRows(){
    const phrase=escapeText(by('text-filter').value).toLowerCase();
    const stat=by('status-filter').value;
    const keyword=by('source-keyword').value;
    const srcFilter=by('source-filter').value;
    const maxRank=nfilter('max-best-rank');
    const minAge=nfilter('min-age'),maxAge=nfilter('max-age');
    const minSold=nfilter('min-sold'),minWatch=nfilter('min-watch'),minCart=nfilter('min-cart');
    const list=rows.filter(r=>{
      if(!LOCATION.isUS(r))return false;
      if(phrase && !(r.id+' '+(r.title||'')).toLowerCase().includes(phrase))return false;
      if(keyword && !(r.keywords||[]).includes(keyword))return false;
      const src=sourceInfo(r,keyword);
      if(srcFilter==='both'&&!src.hasBoth)return false;
      if(srcFilter==='new'&&!src.hasNew)return false;
      if(srcFilter==='best'&&!src.hasBest)return false;
      if(maxRank!==null&&(src.bestRank===null||src.bestRank>maxRank))return false;
      if(stat==='verified'&&r.metricsStatus!=='verified')return false;
      if(stat==='known-sold'&&!(Number.isSafeInteger(r.sold)&&r.sold>0))return false;
      if(stat==='partial'&&r.metricsStatus!=='partial')return false;
      if(stat==='unfetched'&&r.lastFetchAt!=null)return false;
      if(stat==='error'&&r.metricsStatus!=='error')return false;
      const a=ageDays(r);
      if(minAge!==null&&(a===null||a<minAge))return false;
      if(maxAge!==null&&(a===null||a>maxAge))return false;
      if(minSold!==null&&(!Number.isSafeInteger(r.sold)||r.sold<minSold))return false;
      if(minWatch!==null&&(!Number.isSafeInteger(r.watch)||r.watch<minWatch))return false;
      if(minCart!==null&&(!Number.isSafeInteger(r.cart)||r.cart<minCart))return false;
      return true;
    });
    const mode=by('sort').value;
    list.sort((a,b)=>{
      if(mode==='title')return (a.title||'').localeCompare(b.title||'');
      if(mode==='lastSeen')return (b.lastSeenAt||0)-(a.lastSeenAt||0);
      if(mode==='age')return (ageDays(a)??Infinity)-(ageDays(b)??Infinity);
      if(mode==='bestRank')return (sourceInfo(a,keyword).bestRank??Infinity)-(sourceInfo(b,keyword).bestRank??Infinity);
      if(mode==='newRank')return (sourceInfo(a,keyword).newRank??Infinity)-(sourceInfo(b,keyword).newRank??Infinity);
      const get=x=>mode==='pace'?pace(x):mode==='sold'?x.sold:mode==='watch'?x.watch:x.cart;
      return (get(b)??-Infinity)-(get(a)??-Infinity)||(b.lastSeenAt||0)-(a.lastSeenAt||0);
    });
    return list;
  }
