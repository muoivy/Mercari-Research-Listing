  // Verification reads a separately reopened draft page, after Mercari's client-side UI hydrates.
  // It never contacts private APIs, sends form contents, or clicks Save/List.
  async function verifyReopenedDraft(config, reason = 'manual') {
    if (!/^\/sell\/draft\/[^/]+\/?$/.test(location.pathname)) {
      throw new Error('Mở trực tiếp một bản nháp tại /sell/draft/... rồi chạy Verify Reopened Draft.');
    }
    const currentPath = location.pathname;
    emit('DRAFT_VERIFICATION_START', {reason, path:currentPath,
      initial:domSnapshot(), note:'Waiting for client-side form hydration before comparing.'});
    const stored = await chrome.storage.local.get(['mlt_pending_draft_verification']);
    const pending = stored.mlt_pending_draft_verification || null;
    const hydrated = await waitFor(() => {
      const title = q('#sellName') || q(testid('Title'));
      const price = q('#Price') || q(testid('Price'));
      const media = q(testid('UploadedPhoto'));
      return title || price || media || null;
    }, 'draft form hydration', 22000).catch(() => null);
    if (!hydrated) {
      const found = {
        titleFields:qa('#sellName, [data-testid="Title"]').length,
        priceFields:qa('#Price, [data-testid="Price"]').length,
        photoItems:qa(testid('UploadedPhoto')).length,
        dialogs:qa('[role="dialog"]').length,
        bodyLength:document.body?.innerText?.length || 0
      };
      emit('DRAFT_FORM_NOT_READY', {path:currentPath, reason, dom:found,
        note:'No form fields became visible during the wait. Draft persistence cannot be assessed.'},'WARN');
      return {ok:true,partial:true,message:'Draft page opened, but no form fields hydrated. Export JSON for diagnosis.'};
    }
    await delay(1800);
    const observed = domSnapshot();
    const titleValue = q('#sellName')?.value ?? q(testid('Title'))?.value ?? '';
    const checks = [];
    const add = (name, expected, actual, canInspect = true) => {
      let status = 'NOT_OBSERVABLE';
      if (canInspect) status = expected === actual ? 'PASS' : 'MISMATCH';
      checks.push({field:name,expected,actual,status});
    };
    const expect = pending?.snapshot || null;
    if (expect) {
      add('titleLength',expect.titleLength,observed.titleLength, Boolean(q('#sellName') || q(testid('Title'))));
      add('descriptionLength',expect.descriptionLength,observed.descriptionLength, Boolean(q('#sellDescription')));
      add('category',expect.category,observed.category, Boolean(q(testid('SellCategoryFieldButton'))));
      add('price',expect.price,observed.price, Boolean(q('#Price')));
      add('condition',expect.condition,observed.condition, observed.condition !== null);
      add('noBrandChecked',expect.noBrandChecked,observed.noBrandChecked, observed.noBrandChecked !== null);
      add('uploadedPhotoCount',expect.uploadedPhotoCount,observed.uploadedPhotoCount, Boolean(q(testid('PhotoUploadSection')) || q(testid('UploadedPhoto')) || q(testid('ZeroPhotos'))));
      add('loadedPreviewCount',expect.loadedPreviewCount,observed.loadedPreviewCount, Boolean(q(testid('PhotoUploadSection')) || q(testid('UploadedPhoto')) || q(testid('ZeroPhotos'))));
      // Shipping summary text can vary with price updates; do not mark mismatch from missing UI.
      if (expect.shippingSummary) {
        checks.push({field:'shippingSummary',expected:expect.shippingSummary,
          actual:observed.shippingSummary,status:observed.shippingSummary ?
          (observed.shippingSummary===expect.shippingSummary ? 'PASS' : 'MISMATCH') : 'NOT_OBSERVABLE'});
      }
    }
    if (config?.title && (q('#sellName') || q(testid('Title')))) {
      add('titleExactMatch',true,titleValue===config.title);
    }
    const mismatches = checks.filter(c=>c.status==='MISMATCH');
    const observedChecks = checks.filter(c=>c.status==='PASS').length;
    const unobserved = checks.filter(c=>c.status==='NOT_OBSERVABLE').length;
    const hasComparable = checks.length>0 && observedChecks>0;
    const result = {
      path:currentPath,
      referenceCapturedAt:pending?.capturedAt || null,
      referenceSourcePath:pending?.sourcePath || null,
      referenceIsMostRecentSaveClick:!!pending,
      originalSaveTabId:pending?.sourceTabId || null,
      observed,
      checks,
      counts:{pass:observedChecks,mismatch:mismatches.length,notObservable:unobserved},
      note:'Compares visible DOM of reopened draft with the latest Save Draft attempt; does not prove server-side backend state beyond loaded page. Verify that this is the same intended draft.'
    };
    const code = !pending ? 'DRAFT_BASELINE_ONLY' :
      mismatches.length ? 'DRAFT_REOPEN_MISMATCH' :
      !hasComparable || unobserved ? 'DRAFT_REOPEN_PARTIAL' : 'DRAFT_REOPEN_DOM_VERIFIED';
    const level = mismatches.length ? 'WARN' : hasComparable ? 'SUCCESS' : 'WARN';
    emit(code,result,level);
    if (!pending) return {ok:true,partial:true,message:'Đã đọc Draft sau hydrate; chưa có baseline Save Draft để đối chiếu. Export JSON.'};
    if (mismatches.length) return {ok:true,partial:true,message:'Draft có '+mismatches.length+' trường không khớp. Export JSON để phân tích.'};
    if (unobserved) return {ok:true,partial:true,message:'Draft: '+observedChecks+' trường khớp, '+unobserved+' trường chưa đọc được. Export JSON.'};
    return {ok:true,message:'Draft đã được mở lại, '+observedChecks+' trường khớp bản trước khi Save. Export JSON.'};
  }

