  async function refreshDB(){
    rows=await dbSafe(DB.allProducts(),'đọc danh sách');
    const active=rows.filter(r=>LOCATION.status(r)!=='excluded');
    const verified=active.filter(LOCATION.isUS);
    const checked=verified.length;
    const sold=verified.filter(r=>Number.isSafeInteger(r.sold)&&r.sold>0).length;
    const pending=active.length-verified.length;
    const incomplete=verified.filter(r=>r.metricsStatus==='partial'||r.metricsStatus==='error').length;
    by('s-total').textContent=fmt(active.length);
    by('location-policy-summary').textContent=`US đã xác minh: ${fmt(checked)} · Chờ xác minh vị trí: ${fmt(pending)} · Đã loại: ${fmt(rows.length-active.length)}`;
    by('s-checked').textContent=fmt(checked);
    by('s-sold').textContent=fmt(sold);
    by('s-pending').textContent=fmt(pending);
    by('s-unknown').textContent=fmt(incomplete);
    by('s-both').textContent=fmt(verified.filter(r=>sourceInfo(r).hasBoth).length);
    const keys=[...new Set(active.flatMap(r=>r.keywords||[]))].sort();
    const pick=by('fetch-keyword'), previous=pick.value;
    pick.replaceChildren();
    const option=document.createElement('option');option.value='';option.textContent='Tất cả từ khóa';pick.append(option);
    for(const key of keys){const opt=document.createElement('option');opt.value=key;opt.textContent=key;pick.append(opt);}
    pick.value=keys.includes(previous)?previous:'';
    const fp=by('source-keyword'),oldFilter=fp.value;
    fp.replaceChildren();const opt=document.createElement('option');opt.value='';opt.textContent='Tất cả từ khóa';fp.append(opt);
    for(const key of keys){const x=document.createElement('option');x.value=key;x.textContent=key;fp.append(x);}
    fp.value=keys.includes(oldFilter)?oldFilter:'';
    drawTable();
  }
