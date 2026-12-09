  function payerValue(){
    return {visible:tidy(q('#sellShippingPayerId [data-testid="ShippingPayerOption"][aria-haspopup="listbox"]')?.textContent,80),
      hidden:q('#sellShippingPayerId input[aria-hidden="true"]')?.value||''};
  }
  function payerIsYes(){const p=payerValue();return p.visible==='Yes (Recommended)' && p.hidden==='Yes (Recommended)';}

  async function stepShippingPayer(c) {
    if(c.freeShippingYes===false)return 'Free shipping auto-Yes disabled in Mapping';
    const root=q('#sellShippingPayerId');
    const trigger=()=>q('#sellShippingPayerId [data-testid="ShippingPayerOption"][aria-haspopup="listbox"]');
    const listbox=()=>q('#sellShippingPayerId [role="listbox"][data-testid="ShippingPayerOption"]');
    if(!root || !visible(trigger()))throw new Error('SHIPPING_PAYER_FIELD_MISSING');
    await waitFor(()=>['Yes (Recommended)','No'].includes(payerValue().visible),
      'Shipping payer Yes/No hydrated',5000);
    if(payerValue().visible!==payerValue().hidden)
      throw new Error('SHIPPING_PAYER_VISIBLE_HIDDEN_MISMATCH');
    if(payerIsYes() && !listbox()){
      lastVerifiedPayer={value:'Yes (Recommended)',at:now(),source:'current-DOM-value'};
      emit('SHIPPING_PAYER_ALREADY_YES',lastVerifiedPayer,'SUCCESS');
      return 'Offer buyers free shipping: already Yes';
    }
    async function openPayer() {
      if(listbox())return listbox();
      const el=trigger();
      if(!el||!visible(el))throw new Error('SHIPPING_PAYER_TRIGGER_NOT_VISIBLE');
      el.click();
      try{return await waitFor(()=>listbox(),'Free shipping dropdown DOM open',1300);}
      catch(_e){
        emit('SHIPPING_PAYER_CDP_FALLBACK',{reason:'DOM trigger did not open'},'WARN');
        await nativeFormClick(trigger(),'shipping-payer');
        return await waitFor(()=>listbox(),'Free shipping dropdown CDP open',5000);
      }
    }
    await openPayer();
    let option=q('#sellShippingPayerId [data-testid="FreeShippingYesButton"][role="option"]');
    if(!option||tidy(option.textContent,80)!=='Yes (Recommended)')throw new Error('SHIPPING_YES_OPTION_NOT_FOUND');
    option.click();
    try{await waitFor(()=>payerIsYes()&&!listbox(),'Shipping Yes React commit',2200);}
    catch(_e){
      emit('SHIPPING_PAYER_OPTION_CDP_RETRY',{wanted:'Yes (Recommended)'},'WARN');
      await openPayer();
      option=q('#sellShippingPayerId [data-testid="FreeShippingYesButton"][role="option"]');
      if(!option||tidy(option.textContent,80)!=='Yes (Recommended)')throw new Error('SHIPPING_YES_RETRY_NOT_FOUND');
      await nativeFormClick(option,'shipping-payer-option','Yes (Recommended)');
      await waitFor(()=>payerIsYes()&&!listbox(),'Shipping Yes after CDP option',5000);
    }
    await delay(300);
    if(!payerIsYes()||listbox())throw new Error('SHIPPING_YES_NOT_STABLE');
    lastVerifiedPayer={value:'Yes (Recommended)',at:now(),source:'verified-React-payer-input'};
    emit('SHIPPING_PAYER_VERIFIED',lastVerifiedPayer,'SUCCESS');
    return 'Offer buyers free shipping: Yes (Recommended)';
  }

