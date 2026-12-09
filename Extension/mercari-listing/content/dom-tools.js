  function now() { return new Date().toISOString(); }
  function emit(code, data = {}, level = 'INFO') {
    const entry = { timestamp: now(), version: VERSION, sessionId: currentSession, level, code, data };
    // Chrome's extension error list stringifies object arguments as [object Object].
    // Preserve true errors and include their readable cause in the first string.
    const details = [data.step && 'step='+data.step, data.action && 'action='+data.action,
      data.error || data.message || (Array.isArray(data.issues) && data.issues.join('; '))].filter(Boolean).join(' | ');
    const label='[Mercari TEST] '+code+(details?' | '+details:'');
    if(level==='ERROR')console.error(label);
    else console.info(label,data);
    try {
      chrome.runtime.sendMessage({ type: 'MLT_LOG', entry }, () => {
        if (chrome.runtime.lastError) console.warn('[Mercari TEST] log channel:', chrome.runtime.lastError.message);
      });
    } catch (error) { console.warn('[Mercari TEST] log dispatch failed:', error); }
  }

  // One resolver for the action and the read-only verification. Mercari can
  // render the checkbox as a sibling of its label inside NoBrandLink.
  function noBrandControl() {
    const exact=el=>/^No brand\s*\/\s*Not sure$/i.test(safeText(el,100));
    const pair=label=>{
      const input=label.control || q('input[type="checkbox"]',label) ||
        (label.htmlFor ? document.getElementById(label.htmlFor) : null);
      return input?.matches('input[type="checkbox"]') ? {label,input} : null;
    };
    const preferred=qa(testid('NoBrandLink')).flatMap(root=>{
      const labels=[...(root.matches('label')?[root]:[]),...qa('label',root),root.closest('label')].filter(Boolean);
      return labels.filter(exact).map(pair).filter(x=>x&&visible(x.label));
    });
    const distinct=rows=>[...new Map(rows.map(x=>[x.input,x])).values()];
    const scoped=distinct(preferred);
    if(scoped.length)return scoped.length===1?scoped[0]:null;
    const fallback=distinct(qa('label').filter(el=>visible(el)&&exact(el)).map(pair).filter(Boolean));
    return fallback.length===1?fallback[0]:null;
  }

  function domSnapshot() {
    const brandCheck = noBrandControl()?.input;
    const cond = qa('[data-testid^="Condition"]').find(el => q('input[type="radio"]:checked', el));
    const input = q(testid('SellPhotoInput'));
    const fileImages = qa(testid('UploadedPhoto'));
    const previews = qa('img' + testid('PreviewThumbnail'));
    const saveButton = q(testid('SaveDraftButton'));
    const price = q('#Price')?.value || '';
    const shipping = safeText(q(testid('SelectShippingHelperText')), 140);
    const notice = qa(testid('SellFormError'))
      .map(el => safeText(el, 120)).filter(Boolean).slice(0, 8);
    return {
      page: location.origin + location.pathname,
      titleLength: q('#sellName')?.value?.length || 0,
      descriptionLength: q('#sellDescription')?.value?.length || 0,
      templateApplied: Boolean(q(testid('ListingTemplatesClearButton'))),
      templateLastPicked: lastTemplate,
      category: safeText(q(testid('SellCategoryFieldButton')), 120),
      noBrandChecked: brandCheck ? Boolean(brandCheck.checked) : null,
      condition: cond?.getAttribute('data-testid') || null,
      price: price ? (Number(price.replace(/[$,\s]/g, '')) || 'entered') : null,
      sizeValue: q('input[data-testid="Size"]')?.value||null,
      sizeLastVerified: lastVerifiedSize ? {...lastVerifiedSize} : null,
      freeShippingValue: safeText(q('#sellShippingPayerId [data-testid="ShippingPayerOption"][aria-haspopup="listbox"]'),70)||null,
      freeShippingHidden: q('#sellShippingPayerId input[aria-hidden="true"]')?.value||null,
      freeShippingVerified: lastVerifiedPayer?{...lastVerifiedPayer}:null,
      prepaidSelected: Boolean(q('#MERCARI')?.checked),
      shippingSummary: shipping,
      ounces: numericField(testid('ItemWeightInOunces')),
      pounds: numericField(testid('ItemWeightInPounds')),
      // Null means no Shoebox control is observable (modal closed or weight-only layout), not false.
      fitsInShoebox: q(testid('FitsInShoeboxYes')) ? Boolean(q(testid('FitsInShoeboxYes')).checked) : null,
      carrierLastPicked: lastCarrier,
      lastVerifiedShippingInTab: lastVerifiedShipping ? {...lastVerifiedShipping} : null,
      photoInputPresent: Boolean(input),
      photoInputAccept: input?.accept || null,
      photoInputMultiple: input?.multiple ?? null,
      photoInputFileCount: input?.files?.length || 0,
      uploadedPhotoCount: fileImages.length,
      loadedPreviewCount: previews.filter(el => el.complete && el.naturalWidth > 0).length,
      selectedLocalPhotoCount: chosenFiles.length,
      saveDraftDisabled: saveButton?.disabled ?? null,
      listButtonDisabled: q(testid('ListButton'))?.disabled ?? null,
      errors: notice
    };
  }

  function numericField(selector) {
    const input = q(selector);
    if (!input) return null;
    const raw = input.value.trim();
    return /^\d+(?:\.\d+)?$/.test(raw) ? Number(raw) : null;
  }

  function visible(el) {
    if (!el) return false;
    const rect = el.getBoundingClientRect();
    const css = getComputedStyle(el);
    return css.display !== 'none' && css.visibility !== 'hidden' && rect.width > 0 && rect.height > 0;
  }

  async function waitFor(check, reason, timeoutMs = 10000) {
    const started = Date.now();
    let result;
    while (Date.now() - started < timeoutMs) {
      result = check();
      if (result) return result;
      await delay(140);
    }
    throw new Error('Timeout: ' + reason + ' (' + timeoutMs + ' ms)');
  }

  function requireElement(selector, reason = selector) {
    const el = q(selector);
    if (!el) throw new Error('Không tìm thấy DOM: ' + reason + ' / ' + selector);
    return el;
  }

  async function clickEl(el, label) {
    if (!el) throw new Error('Missing click target: ' + label);
    if (el.disabled) throw new Error('Element bị disabled: ' + label);
    el.scrollIntoView({block: 'nearest', inline: 'nearest'});
    await pause(550,1150,'before click');
    emit('DOM_CLICK', { label, targetTestId: el.getAttribute('data-testid') || null, tag: el.localName });
    el.click();
    await pause(700,1450,'after click');
  }

  // Fallback for custom React listboxes that listen to pointer/mouse down
  // rather than HTMLElement.click(). These are DOM events, not CDP/browser-trusted
  // input. Always verify the resulting React state; never assume success.
  function dispatchPointerSequence(el, label) {
    if (!el || !el.isConnected) throw new Error('Size option detached before fallback: '+label);
    const init={bubbles:true,cancelable:true,composed:true,button:0,buttons:1};
    for(const type of ['pointerdown','mousedown','pointerup','mouseup','click']) {
      const Ctor=(type.startsWith('pointer') && typeof PointerEvent==='function')
        ? PointerEvent : MouseEvent;
      el.dispatchEvent(new Ctor(type,init));
    }
    emit('NICHE_SIZE_POINTER_FALLBACK',{label,reason:'normal DOM click did not commit Size'},'WARN');
  }

  function nativeSet(el, value) {
    if (!el || el.disabled) throw new Error('Không nhập được vào field (missing/disabled).');
    const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    const descriptor = Object.getOwnPropertyDescriptor(proto, 'value');
    if (!descriptor?.set) throw new Error('Native value setter unavailable.');
    el.focus();
    descriptor.set.call(el, String(value));
    el.dispatchEvent(new Event('input', {bubbles:true}));
    el.dispatchEvent(new Event('change', {bubbles:true}));
    emit('FIELD_SET', { selector: el.id ? '#' + el.id : testid(el.getAttribute('data-testid')), type: el.type || el.localName,
      value: el.id === 'Price' || /ItemWeight/.test(el.getAttribute('data-testid') || '') ? String(value) : '[TEXT_OMITTED]',
      length: String(value).length });
  }

