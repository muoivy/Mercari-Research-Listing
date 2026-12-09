/* v3.1.4: Verified Mercari T-Shirt (21) + Shoes (29) Size option contracts.
   Never infer sizes; the selected category/template must match the size family. */
(() => {
  'use strict';
  if (globalThis.ERFB_NICHE_FIELDS) return;
  const groups = Object.freeze({
    Regular: Object.freeze([
      ['XS (30-32)','Regular XS (30-32)'],['S (34-36)','Regular S (34-36)'],
      ['M (38-40)','Regular M (38-40)'],['L (42-44)','Regular L (42-44)'],
      ['XL (46-48)','Regular XL (46-48)'],['XXL (50-52)','Regular XXL (50-52)'],
      ['3XL (54-56)','Regular 3XL (54-56)'],['4XL (58-60)','Regular 4XL (58-60)'],
      ['5XL (62-64)','Regular 5XL (62-64)'],['One Size','Regular One Size']
    ]),
    Tall: Object.freeze([
      ['M','Tall M'],['L','Tall L'],['XL','Tall XL'],['XXL','Tall XXL'],
      ['XXXL+','Tall XXXL+'],['4XL (58-60)','Tall 4XL (58-60)'],
      ['5XL (62-64)','Tall 5XL (62-64)']
    ]),
    Big: Object.freeze([['Big 1X','Big Big 1X'],['Big 2X','Big Big 2X'],
      ['Big 3X','Big Big 3X'],['Big 4X+','Big Big 4X+']]),
    // Captured on Mercari /sell/, 2026-11-12. Shoe options have NO aria-label.
    Shoes: Object.freeze([
      ["5.5 and below (38.5)","5.5 and below (38.5)"],["5 (38)","5 (38)"],["5.5 (38.5)","5.5 (38.5)"],["6 (39)","6 (39)"],
      ["6.5 (39.5)","6.5 (39.5)"],["7 (40)","7 (40)"],["7.5 (40.5)","7.5 (40.5)"],["8 (41)","8 (41)"],
      ["8.5 (41.5)","8.5 (41.5)"],["9 (42)","9 (42)"],["9.5 (42.5)","9.5 (42.5)"],["10 (43)","10 (43)"],
      ["10.5 (43.5)","10.5 (43.5)"],["11 (44)","11 (44)"],["11.5 (44.5)","11.5 (44.5)"],["12 (45)","12 (45)"],
      ["12.5 (45.5)","12.5 (45.5)"],["13 (46)","13 (46)"],["13.5 (46.5)","13.5 (46.5)"],["14 (47)","14 (47)"],
      ["14.5 (47.5)","14.5 (47.5)"],["15 (48)","15 (48)"],["15.5 (48.5)","15.5 (48.5)"],["16 (49)","16 (49)"],
      ["17 (49.5)","17 (49.5)"],["18 (50)","18 (50)"],["19 (50.5)","19 (50.5)"],["20 (51)","20 (51)"],
      ["13 + (50)","13 + (50)"]
    ])
  });
  const all = Object.freeze(Object.entries(groups).flatMap(([group, options]) =>
    options.map(([value,label]) => Object.freeze({group,value,label}))));
  const byLabel = new Map(all.map(row=>[row.label,row]));
  const selector='input[data-testid="Size"]';
  const optionSelector='li[data-testid="Size-option"][role="option"]';
  function resolve(label) {return byLabel.get(String(label||''))||null;}
  // Mercari's observed 'Tshirt' template exposes a required Size field.
  // Recognize legacy mappings even when a persisted profile predates requiresSize.
  function knownTshirt(mapping) {
    const template=String(mapping?.template||'').trim().toLowerCase();
    const category=String(mapping?.categoryPath||'').trim().toLowerCase().replace(/\s*([>›])\s*/g,'>');
    return template==='tshirt' || /^men>tops>t-?shirts$/.test(category);
  }
  function knownShoes(mapping) {
    const category=String(mapping?.categoryPath||'').toLowerCase();
    const template=String(mapping?.template||'').toLowerCase();
    return /\b(shoes|footwear|sneakers|boots)\b/.test(category) ||
      /\b(shoes|sneakers|boots)\b/.test(template);
  }
  function sizeKind(mapping) {return knownShoes(mapping)?'shoes':knownTshirt(mapping)?'tshirt':null;}
  function resolveForMapping(label,mapping) {
    const option=resolve(label);
    const kind=sizeKind(mapping);
    if(!option)return null;
    if(kind==='shoes' && option.group!=='Shoes')return null;
    if(kind==='tshirt' && option.group==='Shoes')return null;
    return option;
  }
  function requiredFields(mapping) {
    const fields = Array.isArray(mapping?.requiredFields) ? mapping.requiredFields : [];
    return [...new Set([...fields,...((mapping?.requiresSize||knownTshirt(mapping)||knownShoes(mapping))?['size']:[])])];
  }
  function validate(mapping, item) {
    const issues=[];
    for (const key of requiredFields(mapping)) {
      if(key==='size') {
        if(!resolveForMapping(item?.sizeOptionLabel,mapping))issues.push('Chưa chọn Size hợp lệ (T-Shirt Regular/Tall/Big hoặc Shoes) cho sản phẩm.');
      } else issues.push('Trường bắt buộc chưa có bộ xử lý được kiểm chứng: '+key);
    }
    return issues;
  }
  globalThis.ERFB_NICHE_FIELDS=Object.freeze({version:'1.1.0',groups,all,resolve,resolveForMapping,requiredFields,validate,knownTshirt,knownShoes,sizeKind,
    sizeInputSelector:selector,sizeOptionSelector:optionSelector,
    supportedKeys:Object.freeze(['size'])});
})();
