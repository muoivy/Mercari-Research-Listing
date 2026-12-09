  function download(name,content,type){
    const blob=new Blob([content],{type});const link=document.createElement('a');link.href=URL.createObjectURL(blob);link.download=name;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(link.href),10000);
  }
  function csvField(v){const s=String(v??'');return /[",\r\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s;}
  function exportFilter(){
    const header=['id','title','url','price','dateText','listedUTC','ageDays','sold','soldIsMinimum','watchers','cart','soldPerDay','location','metricsStatus','soldMissingKind','observedUTC','keywords','sourceModes','bestMatchRank','newlyListedRank','sourceSnapshots'];
    const list=filteredRows();const lines=[header.join(',')];
    for(const r of list){const values=[r.id,r.title,r.url,r.price,r.dateText,r.listedUTC,ageDays(r)?.toFixed(4),r.sold,r.soldIsMinimum,r.watch,r.cart,pace(r)?.toFixed(3),r.location,r.metricsStatus,r.soldMissingKind,r.observedUTC,(r.keywords||[]).join(';'),[...new Set(sourceInfo(r).entries.map(x=>x.mode))].join(';'),sourceInfo(r).bestRank,sourceInfo(r).newRank,JSON.stringify(observations(r))];lines.push(values.map(csvField).join(','));}
    download(`ebay-bulk-filter-${stamp().replace(/[:.]/g,'-')}.csv`,'\ufeff'+lines.join('\r\n'),'text/csv;charset=utf-8');
    log('INFO','EXPORT_FILTER',{rows:list.length});
  }
  async function exportAll(){
    const logs=await DB.allLogs();
    const verified=rows.filter(LOCATION.isUS);
    const payload={format:'ebay-bulk-research',version:2,build:VERSION,exportedUTC:stamp(),count:verified.length,locationPolicy:"verified-us",
      notes:['Only verified item-local metrics are numeric; missing means null, never zero.','Search dateText is not an exact listing UTC date.','Sold/day is a cumulative average proxy, not observed daily sales.','Best Match/new rank is the observed HTML position including possible promoted listings, not stable organic ranking.','Legacy v2.0.0 search pages have unknown ranks.'],products:verified};
    download(`ebay-bulk-database-${stamp().replace(/[:.]/g,'-')}.json`,JSON.stringify(payload,null,2),'application/json');
    log('INFO','EXPORT_ALL',{rows:verified.length,logCount:logs.length});
  }
  async function exportLog(){
    const [data,collect,fetchState,hold,galleryState]=await Promise.all([DB.allLogs(),DB.readMeta('collectCheckpoint'),DB.readMeta('fetchCheckpoint'),DB.readMeta('accessHold'),DB.readMeta('galleryCheckpoint')]);
    const summaryFetch=fetchState?{config:fetchState.config,initial:fetchState.initial,done:fetchState.done,
      remainingCount:fetchState.remainingIds?.length||0,remainingSample:(fetchState.remainingIds||[]).slice(0,15),state:fetchState.state,updatedUTC:fetchState.updatedUTC}:null;
    const header=['# MERCARI RESEARCH & LISTING · BULK RESEARCH DEBUG LOG',`# BUILD: ${VERSION}`,`# UTC EXPORTED: ${stamp()}`,`# PRODUCTS IN DATABASE: ${rows.length}`,`# COLLECT CHECKPOINT: ${JSON.stringify(collect)}`,`# FETCH CHECKPOINT SUMMARY: ${JSON.stringify(summaryFetch)}`,`# GALLERY CHECKPOINT SUMMARY: ${JSON.stringify(galleryState?{done:galleryState.done,total:galleryState.initial,remainingCount:galleryState.remainingIds?.length||0,state:galleryState.state,updatedUTC:galleryState.updatedUTC,stopReason:galleryState.stopReason}:null)}`,`# ACCESS HOLD: ${JSON.stringify(hold)}`,'# NO COOKIES / AUTH HEADERS / FULL HTML STORED','# EVENTS (JSONL)'];
    download(`ebay-bulk-${stamp().replace(/[:.]/g,'-')}.log`,header.concat(data.slice(-10000).map(x=>JSON.stringify(x))).join('\n'),'text/plain;charset=utf-8');
  }
