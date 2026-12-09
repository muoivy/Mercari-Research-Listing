  const DB=globalThis.ERFB_DB;
  const LOCATION=globalThis.ERFB_BULK_LOCATION;
  const VERSION='@MRL_VERSION@';
  const GALLERY=globalThis.ERFB_GALLERY;
  const TTL=10*60*1000;
  const DAY=86400000;
  const CONCURRENT={GENTLE:2,FAST:3};
  const GAP={GENTLE:1200,FAST:450};
  const SEARCH_GAP=1000;
  const BLOCK_MS=5*60*1000;
  const by=id=>document.getElementById(id);
  const escapeText=v=>String(v??'').replace(/\s+/g,' ').trim();
  const fmt=n=>Number(n).toLocaleString('en-US');
  const validInt=(value,min,max,defaultValue)=>{const n=Number(value);return Number.isInteger(n)&&n>=min&&n<=max?n:defaultValue;};
  const sleep=ms=>new Promise(r=>setTimeout(r,ms));
  const stamp=()=>new Date().toISOString();
  const fields=['gallery-scope','gallery-mode','keyword','search-mode','start-page','pages','step-page','max-page','fetch-keyword','fetch-mode','fetch-scope','queue-order','batch','speed','force-refresh','auto-log'];
  const filterIds=['text-filter','source-keyword','source-filter','max-best-rank','status-filter','min-age','max-age','min-sold','min-watch','min-cart','sort'];
  let rows=[],tablePage=0,bridgeTabId=null,task=null,logRows=[],lastStartAt=0,initialized=false;
  let settingsSavedAt=0;
  let renderTimer=null;
  const dbSafe = async(p,description)=>{try{return await p;}catch(error){message(`Lỗi lưu database (${description}): ${String(error.message||error)}`,'bad');throw error;}};
  function message(text,kind='info'){by('notice').textContent=text;by('notice').dataset.type=kind;}
  function progressText(title,detail,done,total){
    by('run-title').textContent=title;
    by('run-detail').textContent=detail;
    by('progress-fill').style.width=`${total?Math.min(100,Math.max(0,100*done/total)):0}%`;
    by('progress-count').textContent=`${fmt(done)} / ${fmt(total)}`;
  }
  function setTaskButtons(){
    const busy=!!task&&!task.finished;
    for(const id of ['collect','resume-collect','fetch','resume-fetch','control','gallery-start','gallery-resume','clear-db'])by(id).disabled=busy;
    by('pause').disabled=!busy;
    by('stop').disabled=!busy;
    by('pause').textContent=busy&&task.paused?'Tiếp tục':'Tạm dừng';
    by('connect').disabled=busy;
    for(const id of ['keyword','search-mode','start-page','pages','step-page','max-page','fetch-keyword','fetch-mode','fetch-scope','queue-order','batch','speed','force-refresh','gallery-scope','gallery-mode'])by(id).disabled=busy;
    updateBatchUI();
  }
  function log(level,event,fields={}){
    const row={utc:stamp(),level,event,...fields};
    logRows.push(row);if(logRows.length>250)logRows.shift();
    by('log').textContent=logRows.slice(-24).map(x=>`${x.utc} [${x.level}] ${x.event}${x.id?' #'+x.id:''}${x.page?' p='+x.page:''}${x.status?' HTTP '+x.status:''}${x.error?' — '+x.error:''}${x.note?' — '+x.note:''}`).join('\n')||'[Ready]';
    DB.appendLog(row).catch(e=>console.warn('Log persistence failed',e));
  }
