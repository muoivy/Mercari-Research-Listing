  // The saved selection and an unsaved create draft are separate state.
  let mappingCreateMode=false;
  const mappingFields=['mlt-niche-id','mlt-niche-name','mlt-template','mlt-carrier','mlt-weight','mlt-shipzip','mlt-category-path','mlt-no-brand','mlt-condition-new','mlt-shoebox','mlt-overwrite','mlt-requires-size','mlt-free-shipping-yes'];
  function syncMappingControls(){
    const blocked=busy||batchRunning||queueConflict;
    $('mlt-mapping-picker').disabled=blocked||mappingCreateMode;
    $('mlt-save-mapping').disabled=blocked;
    $('mlt-save-mapping').textContent=mappingCreateMode?'Tạo Mapping':'Lưu Mapping';
    $('mlt-add-mapping').disabled=blocked||mappingCreateMode;
    $('mlt-cancel-mapping').hidden=!mappingCreateMode;
    $('mlt-cancel-mapping').disabled=blocked;
    $('mlt-apply-bulk').disabled=blocked||mappingCreateMode;
    $('mlt-mapping-mode').hidden=!mappingCreateMode;
    for(const id of mappingFields)$(id).disabled=blocked;
  }
  function mappingFeedback(message='',kind=''){
    const el=$('mlt-mapping-feedback');el.textContent=message;el.hidden=!message;
    el.className='mapping-feedback'+(kind?' listing-status-'+kind:'');
    if(message)status(message,kind);
  }
  function loadSavedMappings(raw){
    mapsBase=QR.copy(raw??null);
    mappings={...defaultMap,...(raw&&typeof raw==='object'?raw:{})};
    mappings=Object.fromEntries(Object.entries(mappings).map(([id,m])=>[id,{...m,freeShippingYes:m.freeShippingYes!==false}]));
  }
  function fillMappingPicker() {
    const picker=$('mlt-mapping-picker');
    const old=picker.value;
    picker.replaceChildren();
    for(const m of Object.values(mappings))picker.add(new Option(m.name+' · '+m.id,m.id));
    fillQueueNicheFilter();
    picker.value=Object.hasOwn(mappings,old)?old:(mappings.poster?'poster':Object.keys(mappings)[0]);
    if(!mappingCreateMode)fillMapping();
    syncMappingControls();
    document.dispatchEvent(new Event('mrl:listing-mappings'));
  }
  function fillMapping() {
    if(mappingCreateMode)return;
    const m=getMap($('mlt-mapping-picker').value);
    if(!m)return;
    for (const [field,value] of [['mlt-niche-id',m.id],['mlt-niche-name',m.name],['mlt-template',m.template],
      ['mlt-carrier',m.carrier],['mlt-weight',m.weightOz],['mlt-shipzip',m.expectedShipsFrom],['mlt-category-path',m.categoryPath||'']]) $(field).value=String(value??'');
    $('mlt-no-brand').checked=!!m.noBrand;
    $('mlt-condition-new').checked=!!m.conditionNew;
    $('mlt-shoebox').checked=!!m.fitsInShoebox;
    $('mlt-overwrite').checked=!!m.overwrite;
    $('mlt-requires-size').checked=NF.requiredFields(m).includes('size');
    $('mlt-free-shipping-yes').checked=m.freeShippingYes!==false;
  }
  function startNewMapping(){
    if(busy||batchRunning||queueMutationPending||queueConflict||mappingCreateMode)return;
    mappingCreateMode=true;
    for(const id of ['mlt-niche-id','mlt-niche-name','mlt-template','mlt-category-path','mlt-weight','mlt-shipzip'])$(id).value='';
    $('mlt-carrier').value='USPS Ground Advantage';
    for(const id of ['mlt-no-brand','mlt-condition-new','mlt-shoebox','mlt-overwrite','mlt-requires-size'])$(id).checked=false;
    $('mlt-free-shipping-yes').checked=true;
    mappingFeedback();syncMappingControls();$('mlt-niche-id').focus();
  }
  function cancelNewMapping(){
    if(busy||batchRunning||queueConflict||!mappingCreateMode)return;
    mappingCreateMode=false;fillMapping();syncMappingControls();
    mappingFeedback('Đã hủy tạo Mapping. Không có dữ liệu nào bị thay đổi.','ok');
  }
  async function saveMapping(){
    if(busy||batchRunning||queueMutationPending||queueConflict)return;
    try{
      const m=readMapping(),old=$('mlt-mapping-picker').value;
      if(mappingCreateMode){
        if(Object.hasOwn(mappings,m.id))throw new Error('Mapping ID đã tồn tại. Nhập ID khác để tạo mới.');
        await setBusy(true);
        // Separate, serialized append; the selected profile and Queue are untouched.
        const next=await QR.createMapping(mapsBase,m);
        loadSavedMappings(next);
        mappingCreateMode=false;
        fillMappingPicker();fillBulkPicker();await render();
        mappingFeedback('Đã tạo Mapping '+m.name+' ('+m.id+'). Mapping đang chọn và Queue được giữ nguyên.','ok');
      }else{
        // Keep existing edit/rename behavior only in explicit edit mode.
        if(m.id!==old&&Object.hasOwn(mappings,m.id))throw new Error('Mapping ID đã tồn tại.');
        if(!Object.hasOwn(mappings,old))throw new Error('Mapping đang chọn không còn tồn tại.');
        await setBusy(true);
        const previousMaps=mappings,previousQueue=queue;
        mappings={...mappings};
        if(m.id!==old)delete mappings[old];
        mappings[m.id]=m;
        if(old!==m.id)queue=queue.map(a=>a.mappingId===old?{...a,mappingId:m.id}:a);
        try{await saveMapsAndQueue();}catch(e){mappings=previousMaps;queue=previousQueue;throw e;}
        fillMappingPicker();fillBulkPicker();$('mlt-mapping-picker').value=m.id;fillMapping();await render();
        mappingFeedback('Đã lưu Mapping '+m.name+' ('+m.id+').','ok');
      }
    }catch(e){mappingFeedback('LỖI: '+String(e.message||e),'error');}
    finally{if(!batchRunning)await setBusy(false);else syncMappingControls();}
  }
  function readMapping() {
    const id=$('mlt-niche-id').value.trim().toLowerCase();
    const expectedShipsFrom=$('mlt-shipzip').value.trim();
    if(!/^[a-z0-9_-]{2,40}$/.test(id)||['__proto__','constructor','prototype'].includes(id))throw new Error('Mapping ID: 2-40 ký tự a-z, số, _ hoặc -; không dùng tên hệ thống.');
    if(!/^\d{5}$/.test(expectedShipsFrom))throw new Error('Ships from ZIP phải gồm đúng 5 chữ số.');
    const weightOz=Number($('mlt-weight').value);
    if(!Number.isFinite(weightOz)||weightOz<=0||weightOz>1000)throw new Error('Weight từ 0.1 tới 1000 oz.');
    const name=$('mlt-niche-name').value.trim();
    const template=$('mlt-template').value.trim();
    const carrier=$('mlt-carrier').value.trim();
    if(!name||!carrier)throw new Error('Tên ngách và Carrier không được trống. Template chỉ bắt buộc cho Template Listing.');
    return {id,name,template,carrier,weightOz,expectedShipsFrom,
      noBrand:$('mlt-no-brand').checked,conditionNew:$('mlt-condition-new').checked,
      fitsInShoebox:$('mlt-shoebox').checked,overwrite:$('mlt-overwrite').checked,
      freeShippingYes:$('mlt-free-shipping-yes').checked,
      requiresSize:$('mlt-requires-size').checked||NF.knownTshirt({template,categoryPath:$('mlt-category-path').value.trim()})||NF.knownShoes({template,categoryPath:$('mlt-category-path').value.trim()}),categoryPath:$('mlt-category-path').value.trim()};
  }
