'use strict';
const btn=document.getElementById('open');
btn.addEventListener('click',async()=>{
  btn.disabled=true;
  try{
    const r=await chrome.runtime.sendMessage({type:'ERFB_OPEN_DASHBOARD'});
    document.getElementById('status').textContent=r?.ok?'Dashboard đã mở.':String(r?.error||'Không mở được');
    if(r?.ok)window.close();
  }catch(e){document.getElementById('status').textContent=String(e.message||e);}
  finally{btn.disabled=false;}
});
