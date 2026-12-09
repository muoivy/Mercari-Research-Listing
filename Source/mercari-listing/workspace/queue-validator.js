  function configIssues(a,mode='draft') {
    const map=mappings[a.mappingId],issues=[];
    if(!map)return ['Mapping không tồn tại hoặc đã bị xóa.'];
    const direct=a.listingMode==='direct';if((!direct&&!String(map.template||'').trim())||!String(map.carrier||'').trim())issues.push('Thiếu Template hoặc Carrier.');if(direct){if(PS.source(a.id)!=='mercari')issues.push('Direct chỉ dành cho nguồn Mercari.');issues.push(...globalThis.MRL_DIRECT.issues({...map,...a,...globalThis.MRL_DIRECT.formOverrides(a)}));}
    if(!/^\d{5}$/.test(String(map.expectedShipsFrom||'')))issues.push('Ships from ZIP không hợp lệ.');
    if(!Number.isFinite(Number(map.weightOz))||Number(map.weightOz)<=0||Number(map.weightOz)>1000)issues.push('Cần cấu hình cân nặng (oz) hợp lệ.');
    if(!String(a.title||'').trim()||String(a.title).length>80)issues.push('Title phải 1–80 ký tự.');
    const price=Number(a.price);if(!Number.isFinite(price)||price<1||price>2000)issues.push('Giá bán phải 1–2000 USD.');
    issues.push(...NF.validate(map,a));
    if(!direct&&mode==='publish'&&(!map.noBrand||!map.conditionNew))issues.push('Live yêu cầu Mapping No Brand + New đã được xác minh.');
    return issues;
  }
  function galleryCounts(a){
    if(a.manualProduct){try{const total=PS.snapshot(a.manualProduct,a.id).images.length;return {total,used:Math.min(total,a.photoMode==='cover'?1:12)};}catch{return {total:0,used:0};}}
    const total=Math.max(0,Number(a.galleryCount)||0);return {total,used:Math.min(total,a.photoMode==='cover'?1:12)};
  }
  function readiness(a,mode=$('mlt-batch-mode')?.value||'draft'){
    const registered=registrySnapshot[a.id]?.status;
    if(registered==='confirmed'||a.state==='published-confirmed')return {kind:'done',issues:['Đã đăng.']};
    if(registered==='pending'||['published-url-observed','publish-unverified','publish-submitted-unverified','draft-unverified','draft-clicked-unverified'].includes(a.state))return {kind:'pending',issues:['Cần xác minh kết quả listing trước khi chạy lại.']};
    if(mode==='draft'&&['draft-navigation-observed','draft-verified'].includes(a.state))return {kind:'done',issues:['Đã lưu nháp.']};
    const issues=configIssues(a,mode);
    if(!galleryCounts(a).used)issues.push('Chưa có ảnh Gallery đã xác minh.');
    return {kind:issues.length?'review':'ready',issues};
  }
  function buildConfig(a) {
    const issues=configIssues(a);if(issues.length)throw new Error(issues.join(' '));
    const map=mappings[a.mappingId],price=Number(a.price);
    return {...map,title:a.title,price:String(price),weightOz:String(map.weightOz),
      ...(a.listingMode==='direct'?{...globalThis.MRL_DIRECT.formOverrides(a),description:a.description,categoryPath:a.referenceCategory,authorizedContent:a.authorizedContent===true}:{}),
      sizeOptionLabel:mapNeedsSize(a.mappingId)?a.sizeOptionLabel||'':'',
      freeShippingYes:map.freeShippingYes!==false,
      requiredFields:NF.requiredFields(map)};
  }
