  async function applyBulk(scope='selected') {
    if(busy || batchRunning)throw new BulkEditValidationError('Không thể sửa hàng loạt khi đang chạy batch.');
    await flushCardSave();
    const targets=scope==='all'?queue:selectedItems();
    if(!targets.length)throw new BulkEditValidationError(scope==='all'?'Queue đang trống.':'Chọn ít nhất một thẻ, hoặc dùng nút Áp dụng toàn bộ Queue.');
    const mappingId=$('mlt-bulk-map').value;
    const photoMode=$('mlt-bulk-photos').value;
    const sizeGroup=$('mlt-bulk-size-group').value;
    const sizeOptionLabel=$('mlt-bulk-size').value;
    const enteredPrice=$('mlt-bulk-price').value.trim();
    const priceMode=enteredPrice?($('mlt-bulk-price-mode').value || 'fixed'):'';
    const amount=enteredPrice?Number(enteredPrice):null;
    const prefix=$('mlt-bulk-prefix').value;
    const suffix=$('mlt-bulk-suffix').value;
    const findText=$('mlt-bulk-find').value;
    const replaceText=$('mlt-bulk-replace').value;
    const titleRules=buildTitleRules(findText,replaceText);
    let titleChanged=0,titleMatches=0;
    if(mappingId && !mappings[mappingId])throw new BulkEditValidationError('Mapping hàng loạt không tồn tại.');
    if(priceMode && !Number.isFinite(amount))throw new BulkEditValidationError('Giá nhập không hợp lệ.');
    if($('mlt-bulk-price-mode').value && !enteredPrice && !mappingId&&!photoMode&&!prefix&&!suffix&&!titleRules.count)throw new BulkEditValidationError('Hãy nhập số tiền/%, hoặc bỏ chọn kiểu giá.');
    if(!mappingId&&!photoMode&&!priceMode&&!prefix&&!suffix&&!titleRules.count&&!sizeOptionLabel)throw new BulkEditValidationError('Chưa nhập hoặc chọn nội dung cần chỉnh sửa.');
    if(sizeGroup&&!sizeOptionLabel)throw new BulkEditValidationError('Chọn Size cụ thể sau khi chọn nhóm (Regular / Tall / Big / Shoes).');
    if(sizeOptionLabel && NF.resolve(sizeOptionLabel)?.group!==sizeGroup)throw new BulkEditValidationError('Nhóm Size và Size không khớp.');
    const changed=targets.map(a=>{
      const b={...a};
      if(mappingId){b.mappingId=mappingId;if(!mapNeedsSize(mappingId)||!mapAcceptsSize(mappingId,b.sizeOptionLabel))b.sizeOptionLabel='';}
      if(sizeOptionLabel){if(!mapNeedsSize(b.mappingId)||!mapAcceptsSize(b.mappingId,sizeOptionLabel))throw new BulkEditValidationError('Item #'+a.id+' có Mapping không tương thích với nhóm Size đã chọn.');b.sizeOptionLabel=sizeOptionLabel;}
      if(photoMode)b.photoMode=photoMode;
      if(priceMode){
        const current=Number(a.price);
        if(priceMode==='percent' && !(current>0))throw new BulkEditValidationError('Item #'+a.id+' chưa có Price để tăng/giảm %.');
        const n=priceMode==='fixed'?amount:current*(1+amount/100);
        if(!Number.isFinite(n)||n<1||n>2000)throw new BulkEditValidationError('Price của item #'+a.id+' ngoài mức 1–2000 USD.');
        b.price=n.toFixed(2);
      }
      if(prefix||suffix||titleRules.count){
        const oldTitle=String(a.title||'');
        const result=titleRules.apply(oldTitle);
        b.title=prefix+result.value+suffix;
        titleMatches+=result.matches;if(b.title!==oldTitle)titleChanged++;
        if(!b.title.trim()||b.title.length>80)throw new BulkEditValidationError('Title của #'+a.id+' vượt 80 ký tự hoặc trống. Sửa lại rồi áp dụng.');
      }
      b.updatedAt=new Date().toISOString();
      return b;
    });
    const byId=new Map(changed.map(a=>[a.id,a]));
    queue=queue.map(a=>byId.get(a.id)||a);
    await saveQueue();await render();
    await log('QUEUE_BULK_EDIT',{scope,count:changed.length,changes:{mappingId:!!mappingId,photoMode:!!photoMode,sizeOptionLabel:sizeOptionLabel||null,priceMode:priceMode||null,price:priceMode==='fixed'?amount:null,percent:priceMode==='percent'?amount:null,prefixLength:prefix.length,suffixLength:suffix.length,findLength:findText.length,replaceLength:replaceText.length,titleRuleCount:titleRules.count,titleMatches,titleChanged},sampleItemIds:changed.slice(0,8).map(x=>x.id)},'SUCCESS');
    const m='Đã cập nhật '+changed.length+' thẻ'+(priceMode==='fixed'?' · giá $'+amount.toFixed(2):priceMode==='percent'?' · '+amount+'%':'')+(prefix||suffix||titleRules.count?' · Title thay đổi: '+titleChanged+'/'+changed.length+(titleRules.count?' · '+titleMatches+' lượt khớp ('+titleRules.count+' cụm tìm)':''):'')+'. Đã lưu vào Queue.';
    $('mlt-bulk-summary').textContent=m;
    status(m,'ok');
  }
  async function applyBulkWithFeedback(scope) {
    try{await applyBulk(scope);}
    catch(error){
      const message=String(error.message||error);
      $('mlt-bulk-summary').textContent='Lỗi: '+message;
      if(!(error instanceof BulkEditValidationError))throw error;
      status('LỖI: '+message,'error');
      await log('QUEUE_BULK_REJECTED',{scope,message},'WARN');
    }
  }
