/* Service-worker-only Queue persistence. Dashboard requests commits; Engine patches the same serialized store. */
(() => {
  'use strict';
  if(globalThis.ERFB_QUEUE_REPOSITORY)return;
  const KEY='erfb_mercari_queue_v1',ENGINE='erfb_mercari_engine_v300',UNDO='erfb_mercari_queue_last_clear_v1',MAP='erfb_mercari_mappings_v1';
  const {copy,same}=globalThis.ERFB_QUEUE_CONTRACT;
  const list=value=>Array.isArray(value)?value:[];
  const active=s=>['running','stopping'].includes(s?.status);
  // All mutations are routed to this worker instance. Re-read storage inside the serialized task.
  // MV3 has one active worker per extension/profile; no in-memory data is authoritative.
  let tail=Promise.resolve();
  function locked(fn){const work=tail.then(fn);tail=work.catch(()=>{});return work;}
  async function commit(expected,next,extra={},guard={}){
    const base=copy(expected),snapshot=copy(next),additional=copy(extra);
    return locked(async()=>{
      const stored=await chrome.storage.local.get([KEY,ENGINE,UNDO,MAP]);
      const current=list(stored[KEY]);
      if(!same(current,base))throw new Error('QUEUE_CONFLICT: Queue đã thay đổi ở cửa sổ khác hoặc Engine. Làm mới Dashboard trước khi sửa lại.');
      if(Object.hasOwn(guard,'undo')&&!same(stored[UNDO]??null,guard.undo??null))throw new Error('QUEUE_CONFLICT: Bản hoàn tác đã thay đổi. Làm mới Dashboard.');
      if(Object.hasOwn(guard,'maps')&&!same(stored[MAP]??null,guard.maps??null))throw new Error('QUEUE_CONFLICT: Mapping đã thay đổi. Làm mới Dashboard.');
      if(same(current,snapshot)&&!Object.keys(additional).length)return copy(current);
      if(active(stored[ENGINE]))throw new Error('Engine đang chạy; không ghi Queue từ Dashboard.');
      await chrome.storage.local.set({[KEY]:snapshot,...additional});return copy(snapshot);
    });
  }
  async function createMapping(expectedMaps,profile){
    const expected=copy(expectedMaps),m=copy(profile);
    if(!m||typeof m!=='object'||Array.isArray(m)||typeof m.id!=='string'||
      !/^[a-z0-9_-]{2,40}$/.test(m.id)||['__proto__','constructor','prototype'].includes(m.id)||
      ![m.name,m.carrier].every(v=>typeof v==='string'&&v.trim())||typeof m.template!=='string'||
      typeof m.expectedShipsFrom!=='string'||!/^\d{5}$/.test(m.expectedShipsFrom)||
      !Number.isFinite(m.weightOz)||m.weightOz<=0||m.weightOz>1000)throw new Error('Mapping mới không hợp lệ.');
    return locked(async()=>{
      const stored=await chrome.storage.local.get([MAP,ENGINE]);
      const current=stored[MAP]??null;
      if(!same(current,expected))throw new Error('QUEUE_CONFLICT: Mapping đã thay đổi. Làm mới Dashboard.');
      if(current!==null&&(typeof current!=='object'||Array.isArray(current)))throw new Error('Database Mapping không hợp lệ.');
      if(active(stored[ENGINE]))throw new Error('Engine đang chạy; không tạo Mapping lúc này.');
      if(['poster','tshirt'].includes(m.id)||Object.hasOwn(current||{},m.id))throw new Error('Mapping ID đã tồn tại.');
      const next={...(current||{}),[m.id]:m};
      // Do not normalize existing profiles or write the Queue/undo/registry keys.
      await chrome.storage.local.set({[MAP]:next});return copy(next);
    });
  }
  async function patch(id,fields){
    return locked(async()=>{
      const current=list((await chrome.storage.local.get(KEY))[KEY]);
      const index=current.findIndex(x=>String(x.id)===String(id));
      if(index<0)return false;
      current[index]={...current[index],...copy(fields)};
      await chrome.storage.local.set({[KEY]:current});return true;
    });
  }
  globalThis.ERFB_QUEUE_REPOSITORY=Object.freeze({commit,createMapping,patch,locked,same,copy});
  chrome.runtime.onMessage.addListener((message,sender,reply)=>{
    if(!['MRL_QUEUE_COMMIT','MRL_MAPPING_CREATE'].includes(message?.type))return false;
    const source=String(sender.url||sender.tab?.url||'').split(/[?#]/)[0];
    if(source!==chrome.runtime.getURL('dashboard.html')){reply({ok:false,error:'Only the extension Dashboard can update Queue.'});return false;}
    if(message.type==='MRL_MAPPING_CREATE'){
      if(!Object.hasOwn(message,'expectedMaps')||!message.profile){reply({ok:false,error:'Invalid Mapping create request.'});return false;}
      createMapping(message.expectedMaps,message.profile).then(mappings=>reply({ok:true,mappings}),e=>reply({ok:false,error:String(e.message||e)}));
      return true;
    }
    if(!Array.isArray(message.expected)||!Array.isArray(message.next)||!message.extra||typeof message.extra!=='object'||Array.isArray(message.extra)||Object.keys(message.extra).some(k=>![UNDO,MAP].includes(k))){reply({ok:false,error:'Invalid Queue commit request.'});return false;}
    commit(message.expected,message.next,message.extra,message.guard||{}).then(queue=>reply({ok:true,queue}),e=>reply({ok:false,error:String(e.message||e)}));
    return true;
  });
})();
