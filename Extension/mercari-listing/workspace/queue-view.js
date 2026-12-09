  // Product cards show at most 36 entries per page to keep large queues responsive.
  // All user-origin strings are assigned with textContent/value; never interpolated into HTML.
  function renderQueueTable() {
    const host=$('mlt-queue-body');host.replaceChildren();
    $('mlt-queue-count').textContent=queue.length+' sản phẩm';
    if(!queue.length){selected='';const label=document.createElement('p');label.className='listing-queue-empty';label.textContent='Queue trống. Thêm sản phẩm từ Bulk, Manual hoặc Shop Research.';host.append(label);}
    if(!queue.some(x=>x.id===selected))selected=queue[0]?.id||'';
    const visibleRows=queueFiltered();
    const totalVisible=visibleRows.length;
    if(!totalVisible&&queue.length){const empty=document.createElement('p');empty.className='listing-queue-empty';empty.textContent='Không có listing khớp bộ lọc. Hãy đổi từ khóa, trạng thái hoặc ngách.';host.append(empty);}
    const visibleCount=$('mlt-queue-visible-count');if(visibleCount)visibleCount.textContent=totalVisible+' / '+queue.length+' sản phẩm khớp bộ lọc';
    const pages=Math.max(1,Math.ceil(visibleRows.length/CARD_PAGE_SIZE));
    cardPage=Math.min(cardPage,pages-1);
    $('mlt-cards-page').textContent='Trang '+(cardPage+1)+' / '+pages;
    $('mlt-cards-prev').disabled=cardPage<=0;
    $('mlt-cards-next').disabled=cardPage+1>=pages;
    $('mlt-selected-count').textContent=checkedIds.size+' đã chọn';
    updateBatchStartLabel();
    updateClearQueueControls();
    const options=Object.values(mappings);
    for(const a of visibleRows.slice(cardPage*CARD_PAGE_SIZE,(cardPage+1)*CARD_PAGE_SIZE)) {
      const card=document.createElement('article');
      card.className='listing-item-card'+(checkedIds.has(a.id)?' is-checked':'');
      card.dataset.itemId=a.id;
      const top=document.createElement('div');top.className='listing-card-top';
      const thumb=listingProductThumb(a);
      const media=thumb?document.createElement('img'):document.createElement('div');
      media.className=thumb?'listing-card-thumb':'listing-card-fallback';
      if(thumb){media.src=thumb;media.loading='lazy';media.alt='Ảnh sản phẩm #'+PS.sourceId(a.id);media.referrerPolicy='no-referrer';}
      else media.textContent='Chưa có ảnh';
      top.append(media);
      const identity=document.createElement('div');identity.className='listing-card-identity';
      const checkLabel=document.createElement('label');checkLabel.className='listing-card-check';
      const check=document.createElement('input');check.type='checkbox';check.dataset.queueCheck=a.id;check.checked=checkedIds.has(a.id);
      const checkText=document.createElement('span');checkText.textContent='Chọn để sửa / chạy batch';
      check.disabled=busy||batchRunning;checkLabel.append(check,checkText);identity.append(checkLabel);
      const idline=document.createElement('div');idline.className='listing-card-itemid';
      const link=document.createElement('a');link.href=listingProductLink(a);link.target='_blank';link.rel='noopener noreferrer';link.textContent='#'+PS.sourceId(a.id)+' · Mở '+(PS.source(a.id)==='amazon'?'Amazon':PS.source(a.id)==='mercari'?'Mercari':'eBay');idline.append(link);identity.append(idline);
      const badge=document.createElement('span');badge.className='listing-card-state state-'+String(a.state||'queued').replace(/[^a-z0-9-]/gi,'');badge.textContent=statusNames[a.state]||String(a.state||'queued');identity.append(badge);
      if(a.lastResultUrl && parseMercariResult(a.lastResultUrl)){const live=document.createElement('a');live.href=a.lastResultUrl;live.target='_blank';live.rel='noopener noreferrer';live.textContent='Xem Mercari · '+(a.mercariId||'listing');identity.append(live);}
      const count=document.createElement('span');count.className='listing-card-count';count.dataset.gallerySummary='';const photos=galleryCounts(a);count.textContent=photos.used+' / '+photos.total+' ảnh sẽ dùng'+(a.photoMode==='cover'?' · Ảnh bìa':' · Tối đa 12');identity.append(count);
      const cost=document.createElement('span');cost.className='listing-source-price';cost.textContent='Giá nguồn: '+(typeof a.sourcePrice==='number'&&Number.isFinite(a.sourcePrice)?'$'+a.sourcePrice.toFixed(2):'—');cost.title='Giá nguồn tại lúc thêm Queue; — nếu bản ghi cũ không lưu giá nguồn. Không thay đổi khi chỉnh giá bán.';identity.append(cost);if(a.listingMode==='direct'){const d=document.createElement('small');d.textContent='Direct · Giá tham chiếu $'+Number(a.referencePrice).toFixed(2);identity.append(d);}
      top.append(identity);card.append(top);
      const titleWrap=document.createElement('div');titleWrap.className='listing-card-titlebox';
      const titleLabel=document.createElement('label');titleLabel.textContent='Mercari Title (tối đa 80 ký tự)';
      const title=document.createElement('textarea');title.value=a.title||'';title.maxLength=200;title.dataset.queueField='title';title.dataset.itemId=a.id;title.spellcheck=false;title.disabled=busy||batchRunning;if(title.value.length>80)title.style.borderColor='#c54a38';
      const titleCount=document.createElement('small');titleCount.className='listing-title-count';titleCount.dataset.titleCount='';titleWrap.append(titleLabel,title,titleCount);card.append(titleWrap);
      if(a.listingMode==='direct'){
        const wrap=document.createElement('div');wrap.className='listing-card-titlebox';const label=document.createElement('label');label.textContent='Description (5+ từ · tối đa 1000 ký tự)';const desc=document.createElement('textarea');desc.rows=5;desc.value=a.description||'';desc.dataset.queueField='description';desc.dataset.itemId=a.id;desc.disabled=busy||batchRunning;const count=document.createElement('small');count.dataset.descriptionCount='';wrap.append(label,desc,count);card.append(wrap);
        const category=document.createElement('small');category.textContent='Category: giữ Mercari tự điền · Tham chiếu: '+(a.referenceCategory||'—')+' · Brand: No brand / Not sure';card.append(category);
        const condition=document.createElement('select');condition.dataset.queueField='directCondition';condition.dataset.itemId=a.id;condition.disabled=busy||batchRunning;condition.add(new Option('Chọn Condition thực tế',''));for(const [value,name] of [['ConditionNew','New'],['ConditionLikeNew','Like new'],['ConditionGood','Good'],['ConditionFair','Fair'],['ConditionPoor','Poor']])condition.add(new Option(name,value));condition.value=globalThis.MRL_DIRECT.conditionFor(a);const cl=document.createElement('label');cl.textContent='Condition (nguồn: '+(a.referenceCondition||'—')+')';cl.append(condition);card.append(cl);
      }
      const fields=document.createElement('div');fields.className='listing-card-inline';
      const field=(label,el)=>{const l=document.createElement('label');const text=document.createElement('span');text.textContent=label;l.append(text,el);return l;};
      const price=document.createElement('input');price.type='number';price.min='1';price.max='2000';price.step='0.01';price.value=a.price||'';price.dataset.queueField='price';price.dataset.itemId=a.id;price.className='listing-inline-control';price.disabled=busy||batchRunning;
      const map=document.createElement('select');map.dataset.queueField='mappingId';map.dataset.itemId=a.id;map.className='listing-inline-control';map.disabled=busy||batchRunning;
      options.forEach(x=>map.add(new Option(x.name,x.id)));map.value=a.mappingId;
      const mode=document.createElement('select');mode.dataset.queueField='photoMode';mode.dataset.itemId=a.id;mode.className='listing-inline-control';mode.disabled=busy||batchRunning;
      mode.add(new Option('All images','all'));mode.add(new Option('Cover only','cover'));mode.value=a.photoMode;
      fields.append(field('Giá bán USD',price),field(a.listingMode==='direct'?'Shipping Mapping':'Mapping',map),field('Photos',mode));card.append(fields);
      const sizes=document.createElement('div');sizes.className='listing-size-fields';
      sizes.hidden=!mapNeedsSize(a.mappingId);
      const groupSel=document.createElement('select');groupSel.dataset.queueField='sizeGroup';groupSel.dataset.itemId=a.id;groupSel.disabled=busy||batchRunning;
      const groups=sizeGroupsForMap(a.mappingId);
      for(const key of groups)groupSel.add(new Option(key,key));
      const known=NF.resolveForMapping(a.sizeOptionLabel,mappings[a.mappingId]);
      groupSel.value=known?.group||groups[0];
      const sizeSel=document.createElement('select');sizeSel.dataset.queueField='sizeOptionLabel';sizeSel.dataset.itemId=a.id;sizeSel.disabled=busy||batchRunning;
      setSizeChoices(sizeSel,groupSel.value,'— Chưa chọn Size —');sizeSel.value=known?.label||'';
      if(!known && mapNeedsSize(a.mappingId))sizeSel.classList.add('niche-size-required');
      sizes.append(field('Size group',groupSel),field('Mercari Size',sizeSel));card.append(sizes);
      if(mapNeedsSize(a.mappingId) && !known){const note=document.createElement('p');note.className='listing-field-warning';note.textContent='Size bắt buộc: chọn đúng nhóm và Size thật trước khi đăng.';card.append(note);}
      const preflight=document.createElement('div');preflight.className='listing-preflight';preflight.dataset.preflight='';card.append(preflight);
      const actions=document.createElement('div');actions.className='listing-card-actions';
      for(const [label,attr,klass] of [
        ['▶ Prepare','queuePrepare','primary'],['Ảnh local','queuePhoto','light'],
        ['Save Draft','queueDraft','light'],['Verify Draft','queueVerify','light'],
        ['↑','queueUp','light'],['↓','queueDown','light'],['Bỏ','queueRemove','danger-ghost']
      ]) {
        const btn=document.createElement('button');btn.className=klass;btn.textContent=label;btn.dataset[attr]=a.id;btn.disabled=busy||batchRunning;
        if(attr==='queuePrepare')btn.title=a.listingMode==='direct'?'Chuẩn bị Direct Listing: ảnh, title, description, xác minh Category':'Chuẩn bị listing này trên Mercari: lấy ảnh, chọn template, điền form';
        actions.append(btn);
      }
      card.append(actions);
      if(registrySnapshot[a.id]?.status==='pending'){
        const recovery=document.createElement('div');recovery.className='listing-recovery';
        const note=document.createElement('small');note.textContent='Chỉ retry sau khi kiểm tra Mercari: chưa đăng, không có Draft và đã đóng tab listing cũ.';
        const btn=document.createElement('button');btn.className='light';btn.textContent='Retry Listing';btn.dataset.queueRetry=a.id;btn.disabled=busy||batchRunning||queueConflict||queueMutationPending;
        btn.title='Mở khóa riêng lần đăng chưa xác minh; không tự đăng.';
        recovery.append(note,btn);card.append(recovery);
      }
      if(a.lastError){const err=document.createElement('div');err.className='listing-card-error';err.textContent='Lỗi: '+String(a.lastError).slice(0,180);card.append(err);}host.append(card);updateCardValidation(card,a);
    }
    updateReadinessSummary();
  }
  function updateCardValidation(card,a){
    if(!card)return;const result=readiness(a),names={ready:'Sẵn sàng',review:'Cần sửa',done:'Hoàn thành',pending:'Chờ xác minh'};
    const box=card.querySelector('[data-preflight]');if(box){box.dataset.kind=result.kind;box.textContent=names[result.kind]+(result.issues.length?' · '+result.issues.join(' '):' · Kiểm tra dữ liệu cục bộ đạt.');}
    const desc=card.querySelector('[data-description-count]');if(desc)desc.textContent=String(a.description||'').length+' / 1000 ký tự';
    const title=card.querySelector('[data-title-count]');if(title){const n=String(a.title||'').length;title.textContent=n+' / 80 ký tự';title.dataset.invalid=String(n===0||n>80);}
    const count=card.querySelector('[data-gallery-summary]');if(count){const photos=galleryCounts(a);count.textContent=photos.used+' / '+photos.total+' ảnh sẽ dùng'+(a.photoMode==='cover'?' · Ảnh bìa':' · Tối đa 12');}
  }
  function updateReadinessSummary(){
    const totals={ready:0,review:0,done:0,pending:0};for(const a of queue)totals[readiness(a).kind]++;
    for(const [k,n] of Object.entries(totals)){const el=$('mlt-count-'+k);if(el)el.textContent=String(n);}
    const hint=$('mlt-selected-ready');if(hint)hint.textContent=selectedItems().filter(a=>readiness(a).kind==='ready').length+' sẵn sàng / '+checkedIds.size+' đã chọn';
  }
