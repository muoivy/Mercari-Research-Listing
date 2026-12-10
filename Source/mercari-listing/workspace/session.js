  const $ = id => document.getElementById(id);
  const DB = globalThis.ERFB_DB;
  const PS = globalThis.ERFB_PRODUCT_SOURCE;
  let queueReady=false,queueInitError='';
  const NF = globalThis.ERFB_NICHE_FIELDS;
  const QUEUE_KEY = 'erfb_mercari_queue_v1';
  const QUEUE_UNDO_KEY = 'erfb_mercari_queue_last_clear_v1';
  const MAP_KEY = 'erfb_mercari_mappings_v1';
  const LOG_KEY = 'mlt_events';
  const COOLDOWN_KEY = 'erfb_mercari_next_prepare_at';
  const BATCH_KEY = 'erfb_mercari_batch_v240';
  const ENGINE_KEY = 'erfb_mercari_engine_v300';
  const REGISTRY_KEY = 'erfb_mercari_publish_registry_v1';
  const CARD_PAGE_SIZE = 36;
  let checkedIds = new Set(), cardPage = 0, cardSaveTimer=null, stopRequested=false, batchRunning=false;
  let queueMutationPending=false, undoQueueCount=0;
  const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
  const safeCDN = raw => {
    try { const u=new URL(raw); return u.protocol==='https:' && /(^|\.)ebayimg\.com$/i.test(u.hostname) && /\/images\/[gi]\//.test(u.pathname); }
    catch { return false; }
  };
  const defaultMap = {
    poster:{id:'poster',name:'Poster',template:"Poster 16x24''",carrier:'USPS Ground Advantage',
      weightOz:8,expectedShipsFrom:'64093',noBrand:true,conditionNew:true,fitsInShoebox:true,overwrite:false,requiresSize:false,freeShippingYes:true,categoryPath:''},
    tshirt:{id:'tshirt',name:'T-Shirt · Men',template:'Tshirt',carrier:'USPS Ground Advantage',
      weightOz:0,expectedShipsFrom:'64093',noBrand:true,conditionNew:true,fitsInShoebox:true,overwrite:false,requiresSize:true,freeShippingYes:true,categoryPath:'Men > Tops > T-shirts'}
  };
  let queue=[], mappings={...defaultMap}, selected='', busy=false, lastMercariTabId=null, lastPreparedItemId=null;
  const QR=globalThis.ERFB_QUEUE_CLIENT;
  let queueWriteChain=Promise.resolve(),queueBase=[],queueWritesPending=0,queueConflict=false;
  let registrySnapshot={},mapsBase=null,currentEngineStatus='idle';
  const safeThumb = raw => { try { const u=new URL(raw); return u.protocol==='https:' && /(^|\.)ebayimg\.com$/i.test(u.hostname) ? u.href : ''; } catch {return '';} };
  const clampInt = (n,a,b) => Math.max(a,Math.min(b,Number(n)||a));
  const statusNames={queued:'Chưa xử lý',preparing:'Đang điền',prepared:'Đã chuẩn bị','awaiting-photos':'Thiếu ảnh','needs-review':'Cần kiểm tra','draft-navigation-observed':'Đã vào Drafts','draft-unverified':'Draft chưa rõ','publish-submitted-unverified':'Đã gửi lệnh đăng','publish-unverified':'Đăng chưa rõ kết quả','published-url-observed':'Đã thấy URL listing','published-confirmed':'Đã đăng ✓','draft-clicked-unverified':'Đã bấm lưu nháp'};
  function status(message,kind='') {
    $('mlt-status').textContent=message;
    $('mlt-status').className='substat '+(kind?'listing-status-'+kind:'');
  }
  async function log(code,data={},level='INFO') {
    try { await chrome.runtime.sendMessage({type:'MLT_UI_LOG',code,data,level}); }
    catch(e) { console.warn('[Mercari Queue]',code,e); }
  }
  const active = () => queue.find(r=>r.id===selected)||null;
  const getMap = id => mappings[id] || mappings.poster || Object.values(mappings)[0];
  function mapNeedsSize(id) {return NF.requiredFields(mappings[id]).includes('size');}
  function mapAcceptsSize(mappingId,label) {return Boolean(NF.resolveForMapping(label,mappings[mappingId]));}
  function sizeGroupsForMap(mappingId) {
    return NF.groupsForMapping(mappings[mappingId]);
  }
  function queueFiltered(){
    const query=String($('mlt-queue-search')?.value||'').trim().toLowerCase();
    const mapId=$('mlt-queue-filter-map')?.value||'';
    const state=$('mlt-queue-filter-state')?.value||'';
    return queue.filter(a=>(!query||(a.id+' '+(a.title||'')).toLowerCase().includes(query))&&
      (!mapId||a.mappingId===mapId)&&(!state||(state.startsWith('readiness:')?readiness(a).kind===state.slice(10):a.state===state)));
  }
  function setSizeGroupChoices(select,groups,placeholder='') {
    select.replaceChildren();if(placeholder)select.add(new Option(placeholder,''));
    for(const group of groups)select.add(new Option(NF.groupLabels[group],group));
  }
  function setSizeChoices(select,group,placeholder='Chọn Size') {
    select.replaceChildren();select.add(new Option(placeholder,''));
    for(const [value,label] of NF.groups[group]||[]) select.add(new Option(value,label));
  }
  function fillQueueNicheFilter(){
    const sel=$('mlt-queue-filter-map');if(!sel)return;
    const old=sel.value;sel.replaceChildren();sel.add(new Option('Tất cả ngách',''));
    Object.values(mappings).forEach(m=>sel.add(new Option(m.name,m.id)));
    sel.value=mappings[old]?old:'';
  }
