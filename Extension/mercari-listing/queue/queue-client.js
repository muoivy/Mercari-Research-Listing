/* Dashboard gateway; this module never writes storage. */
(() => {
  'use strict';
  const {copy,same}=globalThis.ERFB_QUEUE_CONTRACT;
  async function commit(expected,next,extra={},guard={}){
    const response=await chrome.runtime.sendMessage({type:'MRL_QUEUE_COMMIT',expected,next,extra,guard});
    if(!response?.ok||!Array.isArray(response.queue))throw new Error(response?.error||'Queue service did not confirm the save. Reload Dashboard.');
    return response.queue;
  }
  async function createMapping(expectedMaps,profile){
    const response=await chrome.runtime.sendMessage({type:'MRL_MAPPING_CREATE',expectedMaps,profile});
    if(!response?.ok||!response.mappings||typeof response.mappings!=='object'||Array.isArray(response.mappings))throw new Error(response?.error||'Mapping service did not confirm the save. Reload Dashboard.');
    return response.mappings;
  }
  globalThis.ERFB_QUEUE_CLIENT=Object.freeze({copy,same,commit,createMapping});
})();
