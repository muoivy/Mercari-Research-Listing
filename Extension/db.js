/* IndexedDB: durable product snapshots, queue state, and diagnostic events. */
(() => {
  'use strict';
  const DB_NAME='erfb_bulk_research_v2';
  const DB_VERSION=1;
  let openPromise;
  function open(){
    if(openPromise)return openPromise;
    openPromise=new Promise((resolve,reject)=>{
      const req=indexedDB.open(DB_NAME,DB_VERSION);
      req.onupgradeneeded=()=>{
        const db=req.result;
        if(!db.objectStoreNames.contains('products')){
          const s=db.createObjectStore('products',{keyPath:'id'});
          s.createIndex('metricsStatus','metricsStatus',{unique:false});
          s.createIndex('lastSeenAt','lastSeenAt',{unique:false});
        }
        if(!db.objectStoreNames.contains('meta'))db.createObjectStore('meta',{keyPath:'key'});
        if(!db.objectStoreNames.contains('logs'))db.createObjectStore('logs',{keyPath:'seq',autoIncrement:true});
      };
      req.onsuccess=()=>resolve(req.result);
      req.onerror=()=>{openPromise=null;reject(req.error);};
    });
    return openPromise;
  }
  async function transact(storeName,mode,callback){
    const db=await open();
    return new Promise((resolve,reject)=>{
      let result;
      const tx=db.transaction(storeName,mode);
      const store=tx.objectStore(storeName);
      try{result=callback(store,tx);}catch(e){tx.abort();reject(e);return;}
      tx.oncomplete=()=>resolve(result);
      tx.onerror=()=>reject(tx.error||new Error('IndexedDB error'));
      tx.onabort=()=>reject(tx.error||new Error('IndexedDB transaction aborted'));
    });
  }
  async function allProducts(){
    const db=await open();
    return new Promise((resolve,reject)=>{
      const r=db.transaction('products','readonly').objectStore('products').getAll();
      r.onsuccess=()=>resolve(r.result||[]);r.onerror=()=>reject(r.error);
    });
  }
  async function product(id){
    const db=await open();
    return new Promise((resolve,reject)=>{
      const r=db.transaction('products','readonly').objectStore('products').get(String(id));
      r.onsuccess=()=>resolve(r.result||null);r.onerror=()=>reject(r.error);
    });
  }
  // The DB name/schema intentionally stays unchanged so v2.0.0 data survives updates.
  // A product has ONE canonical ID, and many search observations (keyword, mode, page).
  async function mergeSearchBatch(rows,keyword,page,searchMode='new'){
    const normalizedKeyword=String(keyword||'').trim().toLowerCase();
    const mode=searchMode==='best'?'best':'new';
    const pageNumber=Number(page);
    let added=0,updated=0;
    await transact('products','readwrite',(store)=>{
      const t=Date.now();
      for(const row of rows){
        const id=String(row.id||'');
        if(!/^\d{9,15}$/.test(id))continue;
        const req=store.get(id);
        req.onsuccess=()=>{
          const old=req.result;
          const keywords=[...new Set([...(old?.keywords||[]),normalizedKeyword])].slice(-25);
          const position=Number(row.position);
          const withinPage=Number.isInteger(position)&&position>=1&&position<=240?position:null;
          const rank=withinPage===null?null:(pageNumber-1)*240+withinPage;
          // Older v2.0.0 pages are known to be Newly Listed, but positions are unknown.
          const existing=(old?.sourceSnapshots||[]).length?old.sourceSnapshots:
            (old?.sourcePages||[]).map(s=>({keyword:s.keyword||normalizedKeyword,mode:'new',page:s.page,
              position:null,rank:null,seenAt:s.seenAt||old.firstSeenAt||t,legacy:true}));
          const snaps=existing.filter(s=>!(s.keyword===normalizedKeyword&&s.mode===mode&&s.page===pageNumber));
          snaps.push({keyword:normalizedKeyword,mode,page:pageNumber,position:withinPage,rank,seenAt:t});
          // Keep a bounded, recent history of individual source/page observations.
          snaps.sort((a,b)=>(a.seenAt||0)-(b.seenAt||0));
          const sourceSnapshots=snaps.slice(-120);
          const {position:ignoredPosition,rank:ignoredRank,...safeRow}=row;
          const merged={...old,...safeRow,id,keywords,sourceSnapshots,
            sourceModes:[...new Set(sourceSnapshots.map(x=>x.mode))],
            firstSeenAt:old?.firstSeenAt||t,lastSeenAt:t,metricsStatus:old?.metricsStatus||'unfetched',
            lastFetchAt:old?.lastFetchAt||null,attempts:old?.attempts||0,
            sold:old?.sold??null,watch:old?.watch??null,cart:old?.cart??null,
            listedUTC:old?.listedUTC||null,location:old?.location||null,
            soldSource:old?.soldSource||null,soldMissingKind:old?.soldMissingKind||null,
            fetchStatus:old?.fetchStatus||null,fetchError:old?.fetchError||null};
          if(old)updated++;else added++;
          store.put(merged);
        };
      }
    });
    return {added,updated};
  }
  async function updateItem(id,fields){
    const old=await product(id);
    if(!old)throw new Error('Item does not exist in database');
    return transact('products','readwrite',s=>s.put({...old,...fields,id:String(id)}));
  }
  async function writeMeta(key,value){return transact('meta','readwrite',s=>s.put({key,value}));}
  async function readMeta(key){
    const db=await open();
    return new Promise((resolve,reject)=>{
      const req=db.transaction('meta','readonly').objectStore('meta').get(key);
      req.onsuccess=()=>resolve(req.result?.value??null);req.onerror=()=>reject(req.error);
    });
  }
  async function appendLog(line){return transact('logs','readwrite',s=>s.add(line));}
  async function allLogs(){
    const db=await open();
    return new Promise((resolve,reject)=>{
      const req=db.transaction('logs','readonly').objectStore('logs').getAll();
      req.onsuccess=()=>resolve(req.result||[]);req.onerror=()=>reject(req.error);
    });
  }
  async function clearProducts(){return transact('products','readwrite',s=>s.clear());}
  async function clearLogs(){return transact('logs','readwrite',s=>s.clear());}
  globalThis.ERFB_DB={open,allProducts,product,mergeSearchBatch,updateItem,writeMeta,readMeta,appendLog,allLogs,clearProducts,clearLogs};
})();
