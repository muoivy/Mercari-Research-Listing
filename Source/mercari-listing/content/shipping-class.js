  // Shipping weight / carrier selection. The newer weight-only modal omits
  // the shoe-box question entirely (observed in the supplied Shipping HTML).
  // Never treat a missing selector as a checked checkbox.
  function shippingModal() {
    const outer = qa(testid('EditShippingClassModal')).find(visible);
    if (outer) return outer;
    return qa(testid('DialogBody')).find(el => visible(el) && (
      safeText(q(testid('EditShippingClassModalTitle'),el),80)==='Shipping' ||
      visible(q(testid('SelectCarrierSaveButton'),el)) ||
      qa(testid('AvailableShippingOption'),el).some(visible))) || null;
  }

  function shippingWeightField(root, id) { return root ? q(testid(id),root) : null; }

  function shippingTotalOz(root) {
    const pounds = shippingWeightField(root,'ItemWeightInPounds');
    const ounces = shippingWeightField(root,'ItemWeightInOunces');
    if (!ounces) return null;
    const parse = el => {
      const value = String(el?.value ?? '').trim();
      return value === '' ? 0 : /^\d+(?:\.\d+)?$/.test(value) ? Number(value) : NaN;
    };
    const total = parse(pounds)*16 + parse(ounces);
    return Number.isFinite(total) ? total : null;
  }

  function hasShoeboxPrompt(root) {
    return !!root && (Boolean(q('[data-testid^="FitsInShoebox"], [name*="shoebox" i], [id*="shoebox" i]',root)) ||
      /shoe[\s-]*box/i.test(safeText(root,4000)));
  }

  function knownWeightOnlyShipping(root) {
    if (!root || hasShoeboxPrompt(root)) return false;
    const title = q(testid('EditShippingClassModalTitle'),root);
    const note = q(testid('PackageWeightNote'),root);
    const weights = q(testid('PackageWeights'),root);
    const next = q(testid('SelectCarrierButton'),root);
    return visible(title) && safeText(title,80)==='Shipping' &&
      visible(note) && /how heavy will the package be/i.test(safeText(note,300)) &&
      visible(weights) && visible(shippingWeightField(weights,'ItemWeightInPounds')) &&
      visible(shippingWeightField(weights,'ItemWeightInOunces')) &&
      visible(next) && !next.disabled && safeText(next,40)==='Next';
  }

  // Only allow not-present after recognizing a stable weight-only screen.
  // A renamed, incomplete or delayed legacy prompt must not be silently skipped.
  async function resolveShoeboxStep(c, oz) {
    let stableSince = null;
    const state = await waitFor(() => {
      const root = shippingModal();
      if (!root || shippingTotalOz(root) !== oz) { stableSince=null; return null; }
      const yes = q(testid('FitsInShoeboxYes'),root);
      if (yes) return {kind:'legacy',yes};
      if (c.fitsInShoebox !== true) return {kind:'not-requested'};
      if (!knownWeightOnlyShipping(root)) { stableSince=null; return null; }
      if (stableSince===null) stableSince=Date.now();
      return Date.now()-stableSince>=900 ? {kind:'not-present'} : null;
    }, 'Shipping: Shoebox control or recognized weight-only layout', 5000);
    if (state.kind==='legacy') {
      if (c.fitsInShoebox===true) {
        if (!state.yes.checked) await clickEl(state.yes, 'Fits in shoebox YES');
        await waitFor(() => {
          const root=shippingModal();
          return root && q(testid('FitsInShoeboxYes'),root)?.checked;
        }, 'Shoebox Yes checked', 3000);
      }
      const root=shippingModal();
      const yes=root && q(testid('FitsInShoeboxYes'),root);
      if (!yes) throw new Error('Shipping: Shoebox control disappeared before Next.');
      return {fitsInShoebox:Boolean(yes.checked),shoeboxStatus:'present'};
    }
    if(state.kind==='not-present') {
      emit('SHIPPING_SHOEBOX_NOT_PRESENT', {layout:'recognized-weight-only', requested:true},'INFO');
    }
    return {fitsInShoebox:null,shoeboxStatus:state.kind};
  }

  function shippingShoeboxVerified(config, shipping) {
    return !config.fitsInShoebox || !!shipping && (
      shipping.fitsInShoebox===true ||
      (shipping.fitsInShoebox===null && shipping.shoeboxStatus==='not-present'));
  }

  // Match the service identity, not the row's presentation text (badges,
  // price and transit time can precede/follow the actual carrier name).
  function shippingCarrierName(row) {
    if (row.hasAttribute('data-display-name')) {
      return tidy(row.getAttribute('data-display-name'));
    }
    // Legacy layouts without the explicit attribute: isolate the service name
    // before the rate or separator. Never use a prefix/substring match.
    return tidy(safeText(row, 400).replace(/^New\s+/i, '').split(/\$|\|/,1)[0]);
  }

  function shippingCarrierRows() {
    const root = shippingModal();
    if (!root) return [];
    const list = q(testid('shipping-choices'),root) || root;
    return qa(testid('AvailableShippingOption'),list).filter(visible);
  }

  function shippingCarrierMatches(rows, desiredCarrier) {
    const wanted = tidy(desiredCarrier).toLowerCase();
    return rows.filter(row => shippingCarrierName(row).toLowerCase() === wanted);
  }

  function carrierChoiceError(desiredCarrier, rows) {
    const choices = rows.map(row => shippingCarrierName(row) || '(unnamed option)');
    return new Error('Carrier not unique/not found: ' + desiredCarrier + '. Candidates: ' + (choices.join(' | ') || '(none)'));
  }

  async function waitForMappedCarrier(desiredCarrier) {
    let stableSince = 0, previous = null;
    try {
      return await waitFor(() => {
        const rows = shippingCarrierRows();
        const matches = shippingCarrierMatches(rows,desiredCarrier);
        const row = matches.length===1 ? matches[0] : null;
        if (!row) {stableSince=0;previous=null;return null;}
        // Wait for a short stable list, not merely the first carrier rendered.
        const signature = rows.map(el => [shippingCarrierName(el),el.getAttribute('data-shipping-class-id'),q('input[type="radio"]',el)?.value].join(':')).join('|');
        if (signature!==previous) {previous=signature;stableSince=Date.now();}
        return Date.now()-stableSince>=350 ? row : null;
      }, 'Mapped shipping carrier: '+desiredCarrier, 16000);
    } catch (_) {
      throw carrierChoiceError(desiredCarrier,shippingCarrierRows());
    }
  }

  // A label/value can remain the initial placeholder even after Mercari
  // enables this read-only input. Use real DOM availability and verify that
  // the site's normal Shipping dialog opens. Never enable a disabled input.
  function shippingEntry(){
    const controls=qa(testid('SelectShipping'));
    const available=el=>visible(el)&&!el.disabled&&!el.matches(':disabled')&&
      !el.closest('[aria-disabled="true"], [inert]');
    if(controls.length){
      const shown=controls.filter(visible);
      return shown.length===1&&available(shown[0])?shown[0]:null;
    }
    const wrappers=qa(testid('ShippingClass')).filter(visible);
    const wrapper=wrappers.length===1?wrappers[0]:null;
    // Legacy wrapper-only markup; do not use it to bypass a disabled field.
    return wrapper&&available(wrapper)&&!q('input:disabled,button:disabled,[aria-disabled="true"],[inert]',wrapper)?wrapper:null;
  }
  async function waitShippingEntry(c){
    const direct=directMode(c);
    try{
      return await waitFor(()=> (!direct||directCategoryReady(c))&&shippingEntry(), 'Mapped Shipping control enabled',12000);
    }catch(error){
      const op=q(testid('SelectShipping'));
      emit('SHIPPING_ENTRY_NOT_READY',{direct,category:safeText(q(testid('SellCategoryFieldButton')),160),
        present:!!op,disabled:op?Boolean(op.disabled||op.matches(':disabled')):null,
        ariaDisabled:op?.closest('[aria-disabled="true"]')!==null&&!!op,
        value:op?.value||null},'WARN');
      if(direct){
        if(!directCategoryReady(c))throw Error('DIRECT_FORM_REVIEW: Category chưa được Mercari điền. Kiểm tra form, sau đó Tiếp tục Queue.');
        throw Error('DIRECT_FORM_REVIEW: Category đã có nhưng Shipping vẫn khóa hoặc chưa có nút hợp lệ. Kiểm tra form, sau đó Tiếp tục Queue.');
      }
      throw error;
    }
  }

  async function stepShipping(c) {
    lastVerifiedShipping = null;
    const oz = Number(c.weightOz);
    if (!(oz > 0 && oz <= 1000)) throw new Error('Shipping oz không hợp lệ.');
    const desiredCarrier = tidy(c.carrier);
    if (!desiredCarrier) throw new Error('Shipping carrier missing.');
    const prepaid = q('#MERCARI');
    if (!prepaid?.checked) await clickEl(requireElement(testid('MercariShipping')), 'Select prepaid shipping');
    await waitFor(() => q('#MERCARI')?.checked, 'Mercari prepaid selected', 3500);
    const op=await waitShippingEntry(c);
    emit('SHIPPING_ENTRY_READY',{mode:directMode(c)?'direct':'template',carrier:desiredCarrier,weightOz:oz,
      value:op.value||null,target:op.getAttribute('data-testid')},'INFO');
    // Reacquire after the normal UI pacing; React can replace the node.
    op.scrollIntoView({block:'nearest',inline:'nearest'});
    await pause(550,1150,'before click');
    const entry=shippingEntry();
    if(!entry|| (directMode(c)&&!directCategoryReady(c)))
      throw new Error('Shipping control changed or became disabled before opening.');
    emit('DOM_CLICK',{label:'Open Shipping modal',targetTestId:entry.getAttribute('data-testid'),tag:entry.localName});
    entry.click();
    await pause(700,1450,'after click');
    await waitFor(shippingModal, 'Shipping modal opened', 5500);
    const visibleOunces=()=>{
      const el=shippingWeightField(shippingModal(),'ItemWeightInOunces');
      return visible(el) ? el : null;
    };
    await waitFor(visibleOunces, 'Ounces input visible', 4500);
    const pounds = shippingWeightField(shippingModal(),'ItemWeightInPounds');
    if (pounds) nativeSet(pounds, ''); // Preserve the existing input convention: total oz, empty lb.
    nativeSet(await waitFor(visibleOunces,'Ounces input after pounds update',2500), String(oz));
    await pause(550,950,'weight settle');
    await waitFor(() => shippingTotalOz(shippingModal())===oz, 'Shipping weight verification: '+oz+' oz total',3500);
    const {fitsInShoebox:actualShoebox,shoeboxStatus}=await resolveShoeboxStep(c,oz);
    const next = await waitFor(() => {
      const root=shippingModal();
      if(!root || shippingTotalOz(root)!==oz) return null;
      const yes=q(testid('FitsInShoeboxYes'),root);
      if(c.fitsInShoebox===true && (shoeboxStatus==='present' ? !yes?.checked : !knownWeightOnlyShipping(root))) return null;
      const el=q(testid('SelectCarrierButton'),root);
      return visible(el)&&!el.disabled ? el : null;
    }, 'Shipping weight, Shoebox (if present) and Next ready', 4000);
    emit('WEIGHT_VERIFIED', { weightOz:oz, ounces:numericField(testid('ItemWeightInOunces')),
      pounds:numericField(testid('ItemWeightInPounds')), fitsInShoebox:actualShoebox, shoeboxStatus },'SUCCESS');
    await clickEl(next, 'Next: Carrier choices');
    const row = await waitForMappedCarrier(desiredCarrier);
    const rows = shippingCarrierRows();
    if (c.fitsInShoebox === true && shoeboxStatus === 'not-present' && shippingModal() && hasShoeboxPrompt(shippingModal())) {
      throw new Error('Shipping: Shoebox field appeared after Next; inspect carrier layout before saving.');
    }
    emit('SHIPPING_CHOICES', { choices: rows.map(shippingCarrierName) });
    const radio = q('input[type="radio"]',row);
    if (!radio || radio.disabled || row.getAttribute('aria-disabled')==='true') {
      throw new Error('Mapped carrier radio missing or disabled: ' + desiredCarrier);
    }
    if (!radio.checked) await clickEl(radio, 'Carrier: ' + desiredCarrier);
    // React can replace the row/radio after selection. Re-read the live DOM,
    // require exactly one matching service and one selected shipping radio.
    const selectedRow = () => {
      const current = shippingCarrierRows();
      const matches = shippingCarrierMatches(current,desiredCarrier);
      if(matches.length!==1) return null;
      const input=q('input[type="radio"]',matches[0]);
      if(!input?.checked || input.disabled || matches[0].getAttribute('aria-disabled')==='true') return null;
      return current.filter(el=>q('input[type="radio"]',el)?.checked).length===1 ? matches[0] : null;
    };
    const checked = await waitFor(selectedRow, 'Mapped carrier checked: '+desiredCarrier, 3500);
    lastCarrier = desiredCarrier;
    emit('CARRIER_SELECTED', { selected: shippingCarrierName(checked), shippingClassId:checked.getAttribute('data-shipping-class-id'), checked: true }, 'SUCCESS');
    const saveButton=await waitFor(()=>{
      const root=shippingModal();
      if(!root || !selectedRow()) return null;
      const el=q(testid('SelectCarrierSaveButton'),root);
      return visible(el)&&!el.disabled&&el.getAttribute('aria-disabled')!=='true' ? el : null;
    }, 'Shipping Save enabled with mapped carrier selected', 5000);
    const saveModal=shippingModal();
    // Keep the existing click pacing, but revalidate immediately before Save.
    // Do not click if the selected carrier changes during a render or delay.
    saveButton.scrollIntoView({block:'nearest',inline:'nearest'});
    await pause(550,1150,'before click');
    if(!selectedRow() || !saveButton.isConnected || !visible(saveButton) || saveButton.disabled ||
       saveButton.getAttribute('aria-disabled')==='true' || q(testid('SelectCarrierSaveButton'),shippingModal()||document)!==saveButton) {
      throw new Error('Shipping selection changed before Save: '+desiredCarrier);
    }
    emit('DOM_CLICK',{label:'Save Shipping carrier',targetTestId:'SelectCarrierSaveButton',tag:saveButton.localName});
    saveButton.click();
    await pause(700,1450,'after click');
    await waitFor(() => (!saveModal || !saveModal.isConnected || !visible(saveModal)) && !shippingModal() &&
      Boolean(safeText(q(testid('SelectShippingHelperText')))), 'Shipping modal saved', 11500);
    const summary = safeText(q(testid('SelectShippingHelperText')), 140);
    lastVerifiedShipping = {carrier:desiredCarrier, weightOz:oz, fitsInShoebox:actualShoebox, shoeboxStatus,
      summary, verifiedAt:now(), scope:'in_current_tab_only_not_server_persistence'};
    emit('SHIPPING_VERIFIED', { carrier:desiredCarrier,weightOz:oz, fitsInShoebox:actualShoebox, shoeboxStatus, summary }, 'SUCCESS');
    return 'Shipping saved: ' + oz + ' oz / ' + desiredCarrier + ' / ' + summary;
  }

