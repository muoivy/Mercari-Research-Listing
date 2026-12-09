  async function doControl(){
    await checkHold();
    const id='306000187285';
    await connect();
    const t=taskInit('fetch',1);
    try{
      const r=await callWithRetry(t,{type:'ERFB_FETCH_ITEM',id},'CONTROL',GAP.GENTLE);
      if(r?.ok&&!LOCATION.isUS(r)){t.done=1;message(`Test mẫu #${id}: không xác minh được United States (${r.location||'không có vị trí'}).`,'warn');}
      else if(r?.ok){t.done=1;message(`Test Sold mẫu #${id}: Sold ${r.sold??'—'} · Watch ${r.watch??'—'} · Cart ${r.cart??'—'} · Listed UTC ${r.listedUTC||'—'}. Không thêm vào database kết quả tìm kiếm.`,'ok');}
      else message(`Test Sold mẫu không thành công: ${r?.error||'No response'}`,'warn');
      log('INFO','CONTROL_RESULT',{id,status:r?.status||null,sold:r?.sold??null,watch:r?.watch??null,cart:r?.cart??null,date:r?.listedUTC||null});
    }catch(e){markStopped(String(e.message||e));}
    finally{await taskFinish(t,'Control test không tính vào danh sách ứng viên.');}
  }
  async function persistSettings(){
    if(!initialized)return;
    const settings={};for(const id of fields){const el=by(id);settings[id]=el.type==='checkbox'?el.checked:el.value;}
    settingsSavedAt=Date.now();
    try{await DB.writeMeta('uiSettings',settings);}catch(e){console.warn(e);}
  }
  async function initialize(){
    try{
      await DB.open();
      const cfg=await DB.readMeta('uiSettings');
      for(const [id,value] of Object.entries(cfg||{})){
        if(id==='fetch-keyword')continue;
        const input=by(id);if(input){if(input.type==='checkbox')input.checked=!!value;else input.value=String(value);}
      }
      bridgeTabId=await DB.readMeta('lastBridgeTab');
      initialized=true;
      await refreshDB();
      if(cfg?.['fetch-keyword'] && [...by('fetch-keyword').options].some(o=>o.value===cfg['fetch-keyword']))by('fetch-keyword').value=cfg['fetch-keyword'];
      const [coll,fetchState,hold,galleryState]=await Promise.all([DB.readMeta('collectCheckpoint'),DB.readMeta('fetchCheckpoint'),DB.readMeta('accessHold'),DB.readMeta('galleryCheckpoint')]);
      by('collect-status').textContent=coll?`Phiên trước: ${coll.completedJobs?.length??coll.completedPages?.length??0} lượt trang xong · ${coll.remainingJobs?.length??coll.remainingPages?.length??0} còn lại · ${coll.state}`:'Chưa có phiên Collect.';
      by('gallery-status').textContent=galleryState?`Lần trước: ${galleryState.done||0}/${galleryState.initial||0} item · ${galleryState.remainingIds?.length||0} còn lại · ${galleryState.state}`:'Sẵn sàng. Bấm icon tải ảnh trước cột Giá hoặc tải theo bộ lọc.';
      by('fetch-status').textContent=fetchState?`Phiên trước: ${fetchState.done||0} xong · ${fetchState.remainingIds?.length||0} ID còn lại · ${fetchState.state}`:'Chưa có phiên Fetch.';
      if(Number(hold?.status)===429&&hold.until>Date.now())message(`Đã nhận HTTP 429 ở ${hold.stage}. Tạm ngừng vì giới hạn request tới ${new Date(hold.until).toLocaleString('vi-VN')}.`, 'warn');
      // Prior 403 accessHold records from older builds are intentionally ignored.
      const oldLogs=await DB.allLogs();logRows=oldLogs.slice(-50);if(logRows.length){by('log').textContent=logRows.slice(-24).map(x=>`${x.utc} [${x.level}] ${x.event}${x.error?' — '+x.error:''}`).join('\n');}
      if(bridgeTabId){if(await pingTab(bridgeTabId)){by('connection').className='pill ok';by('connection').textContent=`eBay đã kết nối · tab ${bridgeTabId}`;}else bridgeTabId=null;}
      // A previous in-flight run is not resumed automatically after dashboard reload.
      setTaskButtons();
      updateBatchUI();
      log('INFO','DASHBOARD_OPEN',{products:rows.length});
    }catch(e){initialized=true;message('Không mở được database: '+String(e.message||e),'bad');console.error(e);}
  }
  const tryAction=fn=>async()=>{try{await fn();}catch(e){message(String(e.message||e),'warn');log('ERROR','ACTION_ERROR',{error:String(e.message||e)});}};
  by('connect').onclick=tryAction(async()=>{await connect();message('Đã kết nối tab Search eBay. Chỉ gửi request khi bạn nhấn Collect hoặc Fetch.','ok');});
  by('collect').onclick=tryAction(async()=>{await connect();await runCollect(false);});
  by('resume-collect').onclick=tryAction(async()=>{await connect();await runCollect(true);});
  by('fetch').onclick=tryAction(async()=>{await connect();await runFetch(false);});
  by('resume-fetch').onclick=tryAction(async()=>{await connect();await runFetch(true);});
  by('control').onclick=tryAction(doControl);
  by('gallery-start').onclick=tryAction(()=>runGallery(false));
  by('gallery-resume').onclick=tryAction(()=>runGallery(true));
  by('pause').onclick=()=>{if(!task||task.finished)return;task.paused=!task.paused;log('INFO',task.paused?'USER_PAUSE':'USER_RESUME');message(task.paused?'Đã tạm dừng giữa các request. Dữ liệu đã lưu không mất.':'Đã tiếp tục tác vụ.');setTaskButtons();};
  by('stop').onclick=()=>{if(task&&!task.finished)markStopped('USER_STOP');};
  for(const id of filterIds){const field=by(id);field.addEventListener(field.tagName==='INPUT'?'input':'change',()=>{tablePage=0;drawTable();});}
  for(const id of fields){const el=by(id);el.addEventListener('change',persistSettings);}
  by('fetch-scope').addEventListener('change',updateBatchUI);
  by('batch-infinite').onclick=()=>{
    if(task&&!task.finished)return;
    by('fetch-scope').value=by('fetch-scope').value==='all'?'batch':'all';
    updateBatchUI();
    persistSettings();
  };
  by('prev').onclick=()=>{tablePage=Math.max(0,tablePage-1);drawTable();};
  by('next').onclick=()=>{tablePage++;drawTable();};
  by('export-filter').onclick=exportFilter;
  by('export-all').onclick=tryAction(exportAll);
  by('export-log').onclick=tryAction(exportLog);
  by('clear-logs').onclick=tryAction(async()=>{if(!confirm('Xóa toàn bộ log chẩn đoán?'))return;await DB.clearLogs();logRows=[];by('log').textContent='Log đã xóa.';});
  by('clear-db').onclick=tryAction(async()=>{if(!confirm('XÓA TOÀN BỘ ID và Metrics trong extension? Không thể hoàn tác. Hãy Export DB trước.'))return;await DB.clearProducts();await DB.writeMeta('collectCheckpoint',null);await DB.writeMeta('fetchCheckpoint',null);await refreshDB();log('WARN','DATABASE_CLEARED');});
  initialize();
