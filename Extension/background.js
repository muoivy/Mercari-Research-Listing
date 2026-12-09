/* Open the same dashboard, rather than spawning parallel fetchers. No background scraping. */
'use strict';
chrome.runtime.onInstalled.addListener(() => {
  // No network activity, alarm or periodic scanning on installation.
});
chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (message?.type !== 'ERFB_OPEN_DASHBOARD') return false;
  (async () => {
    const target=chrome.runtime.getURL('dashboard.html');
    const tabs=(await chrome.tabs.query({})).filter(t=>String(t.url||'').split('?')[0]===target);
    const tab=tabs.find(t=>t.id);
    if (tab) {
      await chrome.tabs.update(tab.id,{active:true});
      await chrome.windows.update(tab.windowId,{focused:true});
      respond({ok:true,tabId:tab.id,reused:true});
    }else{
      const next=await chrome.tabs.create({url:target,active:true});
      respond({ok:true,tabId:next.id,reused:false});
    }
  })().catch(error=>respond({ok:false,error:String(error.message||error)}));
  return true;
});

importScripts('product-source.js','mercari-listing/strategies/direct-contract.js', 'mercari-background.js', 'db.js', 'niche-fields.js', 'mercari-native-input.js', 'mercari-listing/queue/queue-contract.js', 'mercari-listing/queue/queue-repository.js', 'mercari-listing/engine/listing-recovery.js', 'mercari-listing/engine/page-readiness.js', 'mercari-listing/engine/tab-manager.js', 'persistent-runner.js');

importScripts('manual-research/manual-repository.js','manual-research/capture-service.js');
