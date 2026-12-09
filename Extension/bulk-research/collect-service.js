  function readCollectSettings(){
    const keyword=escapeText(by('keyword').value).slice(0,150);
    if(!keyword)throw new Error('Hãy nhập keyword');
    const startPage=validInt(by('start-page').value,1,60,1);
    const count=validInt(by('pages').value,1,60,10);
    const step=validInt(by('step-page').value,1,60,1);
    const maxPage=validInt(by('max-page').value,1,60,60);
    if(startPage>maxPage)throw new Error('Trang bắt đầu vượt giới hạn trang tối đa');
    const searchMode=['new','best','both'].includes(by('search-mode').value)?by('search-mode').value:'both';
    const modes=searchMode==='both'?['new','best']:[searchMode];
    const pages=[];
    for(let i=0;i<count;i++){const p=startPage+i*step;if(p>maxPage)break;pages.push(p);}
    if(!pages.length)throw new Error('Không có trang hợp lệ');
    // Interleave two modes by page: partial results retain coverage from both modes.
    const jobs=pages.flatMap(page=>modes.map(mode=>({page,mode})));
    return {keyword,category:'0',searchMode,startPage,count,step,maxPage,pages,jobs};
  }
  async function runCollect(resume=false){
    await checkHold();
    const checkpoint=await DB.readMeta('collectCheckpoint');
    let config,pending;
    if(resume){
      if(!checkpoint)throw new Error('Không có đợt Collect để tiếp tục');
      config=checkpoint.config;
      // v2.0.0 used remainingPages, and all those searches were Newly Listed.
      pending=checkpoint.remainingJobs?.length?[...checkpoint.remainingJobs]:
        (checkpoint.remainingPages||[]).map(page=>({page,mode:'new'}));
      if(!pending.length)throw new Error('Không có trang Search chưa hoàn thành');
    }else{config=readCollectSettings();pending=[...config.jobs];}
    const t=taskInit('collect',pending.length);
    const state={config,remainingJobs:pending,completedJobs:resume?(checkpoint.completedJobs||[]):[],
      updatedUTC:stamp(),state:'running'};
    try{
      await DB.writeMeta('collectCheckpoint',state);
      log('INFO','COLLECT_SETTINGS',{keyword:config.keyword,searchMode:config.searchMode||'new',pendingJobs:pending.length,config});
      for(const job of [...pending]){
        if(!await waitIfPaused(t))break;
        const res=await callWithRetry(t,{type:'ERFB_FETCH_SEARCH',keyword:config.keyword,
          category:config.category,page:job.page,searchMode:job.mode},'SEARCH',SEARCH_GAP);
        if(t.stop)break;
        if(!res?.ok){
          log('ERROR','SEARCH_PAGE_FAILED',{page:job.page,mode:job.mode,status:res?.status||null,error:res?.error||'No response'});
          markStopped(`${job.mode} page ${job.page} failed: ${res?.error||'unknown'}`);
          break;
        }
        if(res.searchMode!==job.mode){markStopped(`Sort mismatch on page ${job.page}: expected ${job.mode}`);break;}
        const merged=await DB.mergeSearchBatch(res.products,config.keyword,job.page,job.mode);
        state.remainingJobs=state.remainingJobs.filter(x=>!(x.page===job.page&&x.mode===job.mode));
        state.completedJobs.push(job);state.updatedUTC=stamp();
        await DB.writeMeta('collectCheckpoint',state);
        t.done++;
        log('INFO','SEARCH_PAGE_SAVED',{page:job.page,mode:job.mode,sortCode:res.sortCode,finalSort:res.finalSort,
          cards:res.cards,returned:res.products.length,added:merged.added,updated:merged.updated,ms:res.ms});
        by('collect-status').textContent=`${t.done}/${t.total} lượt trang · ${job.mode.toUpperCase()} p${job.page} · +${merged.added} ID mới`;
        progressText('Collect Products đang chạy',`${job.mode==='best'?'Best Match':'Newly Listed'} · trang ${job.page} · +${merged.added} ID`,t.done,t.total);
        by('request-state').textContent=`${job.mode} trang ${job.page} · HTTP 200`;
        await refreshDB();
      }
      state.state=t.stop?'stopped':'completed';state.updatedUTC=stamp();
      await DB.writeMeta('collectCheckpoint',state);
      if(!t.stop)message(`Collect hoàn tất: ${t.done} lượt trang. ID trùng đã gộp, mỗi nguồn/rank được lưu riêng.`,'ok');
    }catch(e){markStopped(String(e.message||e));log('ERROR','COLLECT_EXCEPTION',{error:String(e.message||e)});}
    finally{await taskFinish(t,`${t.done}/${t.total} lượt trang thành công, ${state.remainingJobs.length} còn lại. ID đã lưu không mất.`);}
  }
