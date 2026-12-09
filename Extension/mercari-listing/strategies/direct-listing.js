  // Direct strategy never clicks template or category. Keep the category supplied by Mercari.
  const directMode=c=>c?.listingMode==='direct';
  function directCategoryReady(c){
    const node=q(testid('SellCategoryFieldButton'));
    return !!node&&visible(node)&&globalThis.MRL_DIRECT.categorySelected(safeText(node,500))&&node.getAttribute('aria-invalid')!=='true';
  }
  async function stepDescription(c){
    if(!globalThis.MRL_DIRECT.descriptionOK(c.description))throw Error('Invalid Description (5+ words, max 1000).');
    const el=requireElement('#sellDescription');nativeSet(el,c.description);el.blur();
    await waitFor(()=>q('#sellDescription')?.value===c.description,'Description committed',5000);
    return 'Description verified';
  }
  async function stepDirectCategory(c){
    const ready=await waitFor(()=>directCategoryReady(c),'Automatic category readiness',12000).catch(()=>false);
    if(!ready)throw Error('DIRECT_FORM_REVIEW: Category chưa được Mercari điền. Brand/Condition đã được xử lý; kiểm tra form, sau đó Tiếp tục Queue.');
    emit('DIRECT_CATEGORY_RETAINED',{actual:safeText(q(testid('SellCategoryFieldButton')),500),reference:c.categoryPath||null},'SUCCESS');
    return 'Existing category retained without selecting';
  }
  async function stepDirectCondition(c){
    if(c.directCondition===globalThis.MRL_DIRECT.defaultCondition)return stepCondition({...c,conditionNew:true});
    if(!globalThis.MRL_DIRECT.conditions.includes(c.directCondition))throw Error('Invalid Direct Condition.');
    const label=requireElement(testid(c.directCondition)),radio=q('input[type="radio"]',label);
    if(!radio)throw Error('Condition radio missing.');if(!radio.checked)await clickEl(label,'Direct Condition: '+c.directCondition);
    await waitFor(()=>q('input[type="radio"]',q(testid(c.directCondition)))?.checked,'Direct Condition verified',3000);
    return c.directCondition+' verified';
  }
  // Only the initial content and direct category/condition policy differ.
  // Every mapped package, carrier, price and payer step is shared.
  function listingSteps(c){
    const direct=directMode(c);
    return [...(direct?['title','description']:['template','title']),
      'brand',direct?'direct-condition':'condition',...(direct?['direct-category']:[]),
      'size',...NF.requiredFields(c).filter(x=>x!=='size'),
      'shipping','price','size-recheck','shipping-payer'];
  }
