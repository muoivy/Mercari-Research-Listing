  async function stepTemplate(c) {
    const desired = tidy(c.template).toLowerCase();
    if (!desired) throw new Error('Thiếu tên Template.');
    const category = safeText(q(testid('SellCategoryFieldButton'))).toLowerCase();
    if (q(testid('ListingTemplatesClearButton')) && lastTemplate === c.template &&
        lastTemplateCategory && category === lastTemplateCategory.toLowerCase() &&
        Boolean(q('#sellDescription')?.value?.trim())) {
      emit('TEMPLATE_REUSED_VERIFIED_IN_TAB', { desired: c.template, category,
        note: 'Reusing only a template previously selected by this content script in this tab, with unchanged category.' }, 'SUCCESS');
      return 'Đã chọn chính xác Template này trong lần test trước ở cùng tab.';
    }
    const button = requireElement(testid('ListingTemplatesEntryButton'));
    await clickEl(button, 'Open Template selector');
    const rows = await waitFor(() => qa(testid('TemplateDialogRow')).filter(visible).length > 0 && qa(testid('TemplateDialogRow')), 'Template rows load', 12000);
    const options = rows.map(row => ({
      row,
      name: tidy(safeText(row, 350).split(/\s+Edit\s+Use template\b/i)[0], 125)
    }));
    emit('TEMPLATE_CHOICES', { choices: options.map(o => o.name) });
    const exact = options.filter(item => item.name.toLowerCase() === desired);
    if (exact.length !== 1) throw new Error('Không tìm thấy duy nhất Template "' + c.template + '". Tìm được: ' + options.map(o=>o.name).join(' | '));
    await clickEl(exact[0].row.querySelector(testid('TemplateDialogUseButton')), 'Use template: ' + exact[0].name);
    const overwrite = q(testid('TemplateOverwriteAllButton')) ||
      await waitFor(() => q(testid('TemplateOverwriteAllButton')) || q(testid('ListingTemplatesClearButton')), 'Template apply or overwrite prompt', 5000);
    if (overwrite.matches?.(testid('TemplateOverwriteAllButton'))) {
      emit('TEMPLATE_OVERWRITE_REQUESTED', { allowOverwrite: Boolean(c.overwrite) }, 'WARN');
      if (!c.overwrite) throw new Error('Mercari hỏi OVERWRITE. Tích "Cho phép Overwrite" trong popup và chạy lại, hoặc tự xác nhận trên Mercari. Chưa ghi đè.');
      await clickEl(overwrite, 'Template Overwrite (explicitly allowed)');
    }
    await waitFor(() => q(testid('ListingTemplatesClearButton')) &&
      !visible(q(testid('TemplateDialog'))), 'Template applied and dialog closed', 10000);
    lastTemplate = c.template;
    lastVerifiedSize = null;
    lastVerifiedPayer = null;
    lastTemplateCategory = safeText(q(testid('SellCategoryFieldButton')), 120);
    emit('TEMPLATE_APPLIED', { template: lastTemplate, category: safeText(q(testid('SellCategoryFieldButton'))), descriptionLength: q('#sellDescription')?.value?.length || 0 }, 'SUCCESS');
    // Real Mercari trace 2026-11-11: Size was absent on the blank /sell/
    // form and appeared immediately after selecting the Tshirt template.
    // Do not continue filling other fields until the required field hydrates.
    if (NF.requiredFields(c).includes('size')) {
      const sizeInput = await waitFor(() => {
        const el = q('#sellSizeId input[data-testid="Size"]') || q(NF.sizeInputSelector);
        return el && visible(el) ? el : null;
      }, 'Required niche Size field after applying template', 15000);
      emit('NICHE_SIZE_HYDRATED', {
        template:lastTemplate, selector:'input[data-testid="Size"]',
        currentValue:sizeInput.value, groupCount:Object.keys(NF.groups).length
      }, 'SUCCESS');
    }
    return 'Đã áp dụng Template ' + c.template;
  }

  async function stepTitle(c) {
    if (!c.title || c.title.length > 80) throw new Error('Title phải có 1–80 ký tự.');
    const el = requireElement('#sellName');
    nativeSet(el, c.title);
    await pause(550,1000,'after title');
    el.blur();
    await waitFor(() => q('#sellName')?.value === c.title, 'React Title committed', 3500);
    await pause(900,1600,'suggestions'); // Brand suggestions are often rendered after Title is entered.
    emit('TITLE_VERIFIED', { length: c.title.length, suggestionsVisible: Boolean(q(testid('NoBrandLink'))) }, 'SUCCESS');
    return 'Title verified (' + c.title.length + '/80)';
  }

  async function stepBrand(c) {
    if (c.noBrand === false) return 'Skipped No Brand (disabled in mapping).';
    let control = await waitFor(noBrandControl, 'No Brand option appears after Title', 6000).catch(() => null);
    if (!control) {
      const brandField = c.listingMode==='direct'?(q('input'+testid('Brand'))||q('#sellBrandId')):q('#sellBrandId');
      if (brandField && !brandField.disabled) await clickEl(brandField, 'Open brand choices');
      control = await waitFor(noBrandControl, 'No brand label and associated checkbox', 6000);
    }
    if (!control.input.checked) {
      if(control.input.disabled || control.input.matches(':disabled') || control.input.getAttribute('aria-disabled')==='true')throw Error('No Brand checkbox disabled.');
      await clickEl(control.label, 'No brand / Not sure');
    }
    // React may replace the chip/input after selection. Verify the live node.
    await waitFor(() => noBrandControl()?.input.checked, 'No Brand checked', 3000);
    emit('NO_BRAND_VERIFIED', {checked: true}, 'SUCCESS');
    return 'No brand selected and checked';
  }

  async function stepCondition(c) {
    if (c.conditionNew === false) return 'Skipped Condition New (disabled in mapping).';
    const control = await waitFor(()=>{
      const label=q(testid('ConditionNew'));
      const radio=label&&q('input[type="radio"]',label);
      return label&&visible(label)&&radio&&!radio.disabled&&!radio.matches(':disabled')?{label,radio}:null;
    }, 'Condition New radio ready', 6000);
    if (!control.radio.checked) await clickEl(control.label, 'Condition New');
    await waitFor(() => {const label=q(testid('ConditionNew'));return !!label&&!!q('input[type="radio"]:checked',label);}, 'Condition New checked', 3000);
    emit('CONDITION_VERIFIED', { condition:'New' }, 'SUCCESS');
    return 'Condition New checked';
  }

  async function stepPrice(c) {
    const val = Number(c.price);
    if (!(val >= 1 && val <= 2000)) throw new Error('Price ngoài giới hạn 1–2000 USD.');
    const el = requireElement('#Price');
    nativeSet(el, String(val));
    await pause(550,950,'price settle');
    el.blur();
    await waitFor(() => {
      const current = Number(String(q('#Price')?.value || '').replace(/[$,\s]/g, ''));
      return Number.isFinite(current) && Math.abs(current - val) < .005;
    }, 'Price committed', 4000);
    emit('PRICE_VERIFIED', { usd: val }, 'SUCCESS');
    return 'Price set to $' + val;
  }

