  function releasePreviewURLs() {
    for (const url of photoUrls) URL.revokeObjectURL(url);
    photoUrls = [];
  }

  function openPhotoPanel() {
    if (photoPanel?.isConnected) { photoPanel.style.display='block'; return; }
    const host = document.createElement('div');
    host.id = 'mercari-listing-test-photo-panel';
    host.style.cssText = 'position:fixed;right:18px;top:70px;width:330px;z-index:2147483646;box-shadow:0 14px 50px rgba(0,0,0,.25);';
    const shadow = host.attachShadow({mode:'open'});
    shadow.innerHTML = `
      <style>
        *{box-sizing:border-box}section{font:13px/1.45 system-ui,-apple-system,Segoe UI,sans-serif;color:#22334b;background:#fff;border:2px solid #087f91;border-radius:13px;overflow:hidden}
        header{background:#102940;color:white;padding:13px 13px;display:flex;justify-content:space-between;align-items:center}
        h3{margin:0;font-size:14px}header small{display:block;color:#a7cada;font-size:10px;margin-top:2px}main{padding:13px}
        label{display:block;font-size:11px;font-weight:bold;margin:10px 0 4px;color:#4e6279}
        input[type=file],select{width:100%;border:1px solid #ccd8e6;border-radius:7px;padding:8px;background:#f8fbfe;color:#26384c}
        select{height:35px}button{border:1px solid #b7d3db;background:#ecf8fb;color:#116d7a;border-radius:7px;padding:9px 12px;font-weight:700;cursor:pointer}button:hover{filter:brightness(.96)}
        button.main{background:#087f91;color:#fff;width:100%;margin-top:12px;padding:12px}button.close{background:none;color:#fff;border:0;padding:3px 6px;font-size:18px}
        .row{display:flex;gap:12px;margin-top:10px}.row label{display:flex;align-items:center;gap:5px;font-size:12px;margin:0}
        .preview{display:flex;flex-wrap:wrap;gap:5px;margin-top:10px;max-height:105px;overflow:auto}.preview img{height:52px;width:52px;object-fit:contain;background:#fff;border-radius:6px;border:1px solid #d6e5ec}
        .info{font-size:11px;color:#657890;margin-top:8px;line-height:1.5}.status{border-radius:6px;background:#eef4f8;color:#53657c;padding:9px;margin-top:10px;font-size:11px;white-space:pre-wrap;max-height:120px;overflow:auto}
        .status.ok{background:#e8f8ee;color:#28754a}.status.error{background:#fff0ef;color:#a43c3e}
      </style>
      <section>
        <header><div><h3>Mercari Photo TEST v3.1.7</h3><small>File → Square Fit → Mercari Gallery</small></div><button class="close" id="close" title="Close panel">×</button></header>
        <main>
          <label>Chọn ảnh test từ máy (ảnh bạn có quyền sử dụng)</label>
          <input id="files" type="file" accept="image/*" multiple>
          <div class="row">
            <label><input type="radio" name="mode" value="all" checked> All Images</label>
            <label><input type="radio" name="mode" value="cover"> Cover Only</label>
          </div>
          <label>Cover image trong bộ file đã chọn</label>
          <select id="cover"><option value="0">Ảnh 1</option></select>
          <div class="preview" id="previews"></div>
          <div class="info" id="info">Chưa chọn file. Mercari tối đa 12 ảnh. Không tự mở tab khác.</div>
          <button class="main" id="upload">TEST Upload vào Mercari</button>
          <div class="status" id="status">Trước khi test, nên dùng form chưa có ảnh. Không bấm List/Publish.</div>
        </main>
      </section>`;
    document.documentElement.appendChild(host);
    photoPanel = host;
    const el = id => shadow.getElementById(id);
    const status = (text, cls='') => {el('status').textContent=text;el('status').className='status '+cls;};
    el('close').addEventListener('click', () => host.style.display='none');
    el('files').addEventListener('change', event => {
      chosenFiles = Array.from(event.target.files || []);
      const valid = chosenFiles.filter(f => f.type.startsWith('image/'));
      releasePreviewURLs();
      el('previews').replaceChildren();
      el('cover').replaceChildren();
      chosenFiles.forEach((file, index) => {
        const option = document.createElement('option');
        option.value=String(index); option.textContent='Ảnh '+(index+1);
        el('cover').appendChild(option);
        if (file.type.startsWith('image/')) {
          const url = URL.createObjectURL(file);
          photoUrls.push(url);
          const img = document.createElement('img'); img.src=url; img.alt='Local image '+(index+1);
          el('previews').appendChild(img);
        }
      });
      chosenCover = 0;
      const mb = chosenFiles.reduce((n,f)=>n+f.size,0)/1024/1024;
      el('info').textContent = `${chosenFiles.length} ảnh, ${mb.toFixed(2)} MB tổng. Hợp lệ MIME: ${valid.length}.`;
      status(chosenFiles.length>12 ? 'Quá 12 ảnh; hãy chọn lại.' : 'Đã chọn file. Bấm TEST Upload để kiểm tra.' +
        (chosenMode==='all' && chosenFiles.length===1 ? ' ALL với 1 ảnh chưa kiểm chứng upload nhiều ảnh.' : ''));
      emit('LOCAL_FILE_SELECTED', {fileCount:chosenFiles.length,totalMB:Number(mb.toFixed(2)),mimeTypes:chosenFiles.map(f=>f.type).slice(0,12)});
    });
    shadow.querySelectorAll('input[name=mode]').forEach(el => el.addEventListener('change', () => {
      chosenMode=shadow.querySelector('input[name=mode]:checked')?.value || 'all';
      emit('PHOTO_MODE_SET', {mode:chosenMode});
    }));
    el('cover').addEventListener('change', () => { chosenCover=Number(el('cover').value)||0; });
    el('upload').addEventListener('click', async () => {
      if (busy) return status('Đang có bước test khác chạy, không thể upload lúc này.','error');
      busy=true;
      el('upload').disabled=true;
      currentSession='photo-'+Date.now();
      status('Đang đưa file vào input Mercari và đếm thumbnail…');
      try { const message=await uploadSelected();status(message,'ok'); }
      catch(error) { status('FAIL: '+error.message,'error'); emit('PHOTO_UPLOAD_ERROR', {error:error.message,after:domSnapshot()},'ERROR'); }
      finally {busy=false;el('upload').disabled=false;}
    });
    emit('PHOTO_PANEL_CREATED', {siteInputFound:Boolean(q(testid('SellPhotoInput')))});
  }

