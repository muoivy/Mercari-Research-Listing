/* Direct listing contract. Shared by dashboard, worker, and form. */
(() => {
  'use strict';
  const isDirect=c=>c?.listingMode==='direct';
  const conditions=['ConditionNew','ConditionLikeNew','ConditionGood','ConditionFair','ConditionPoor'];
  const defaultCondition='ConditionNew';
  // Legacy explicit condition selections are retained; new and unset cards default to New.
  const conditionFor=c=>c?.directCondition||defaultCondition;
  const formOverrides=c=>({listingMode:'direct',template:'',noBrand:true,directCondition:conditionFor(c),conditionNew:conditionFor(c)===defaultCondition});
  const normalize=s=>String(s||'').toLowerCase().replace(/\s*([>›])\s*/g,'>').replace(/\s+/g,' ').trim();
  const descriptionOK=s=>typeof s==='string'&&s.length<=1000&&s.trim().split(/\s+/).filter(Boolean).length>=5;
  function issues(c){const out=[];if(!descriptionOK(c.description))out.push('Description: 5+ từ, tối đa 1000 ký tự.');if(c.authorizedContent!==true)out.push('Cần xác nhận hàng hóa và quyền sử dụng nội dung/ảnh.');if(!conditions.includes(c.directCondition))out.push('Chọn Condition thực tế.');if(c.noBrand!==true)out.push('Bản Direct hiện chỉ hỗ trợ No Brand / Not sure hợp lệ.');return out;}
  // The selected category belongs to the live form, not the competitor reference.
  function categorySelected(actual){const a=normalize(actual);return !!a&&!/^(?:select|choose|add)(?: an?)? category\b|^(?:category|loading[.]*|[-—]+)$/.test(a);}
  const api=Object.freeze({isDirect,conditions,defaultCondition,conditionFor,formOverrides,descriptionOK,categorySelected,issues});
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else globalThis.MRL_DIRECT=api;
})();
