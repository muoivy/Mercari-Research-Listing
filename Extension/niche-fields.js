/* v3.4.10: Verified Mercari Men (21), Women (74), Shoes (29) Size contracts.
   Exact manually chosen size only; never convert between size systems. */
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
    // Women: exact labels from the supplied Women > Tops & blouses > T-shirts HTML.
    // Distinct internal keys prevent Men Tall and Women Tall from colliding.
    WomenStandard: Object.freeze([
      ["XXS (00)","Standard XXS (00)"],
      ["XS (0-2)","Standard XS (0-2)"],
      ["S (4-6)","Standard S (4-6)"],
      ["M (8-10)","Standard M (8-10)"],
      ["L (12-14)","Standard L (12-14)"],
      ["XL (16-18)","Standard XL (16-18)"],
      ["1X (16-18)","Standard 1X (16-18)"],
      ["2XL (20-22)","Standard 2XL (20-22)"],
      ["3XL (24-26)","Standard 3XL (24-26)"],
      ["4XL (28-30)","Standard 4XL (28-30)"],
      ["5XL (32-34)","Standard 5XL (32-34)"],
      ["One Size","Standard One Size"]
    ]),
    WomenPetite: Object.freeze([
      ["XXS (00)","Petite XXS (00)"],
      ["XS (0-2)","Petite XS (0-2)"],
      ["S (4-6)","Petite S (4-6)"],
      ["M (8-10)","Petite M (8-10)"],
      ["L (12-14)","Petite L (12-14)"],
      ["XL (16-18)","Petite XL (16-18)"],
      ["1X (16-18)","Petite 1X (16-18)"],
      ["2XL (20-22)","Petite 2XL (20-22)"],
      ["3XL (24-26)","Petite 3XL (24-26)"],
      ["4XL (28-30)","Petite 4XL (28-30)"],
      ["5XL (32-34)","Petite 5XL (32-34)"]
    ]),
    WomenMaternity: Object.freeze([
      ["XXS (00)","Maternity XXS (00)"],
      ["XS (0-2)","Maternity XS (0-2)"],
      ["S (4-6)","Maternity S (4-6)"],
      ["M (8-10)","Maternity M (8-10)"],
      ["L (12-14)","Maternity L (12-14)"],
      ["XL (16-18)","Maternity XL (16-18)"],
      ["1X (16-18)","Maternity 1X (16-18)"],
      ["2XL (20-22)","Maternity 2XL (20-22)"],
      ["3XL (24-26)","Maternity 3XL (24-26)"],
      ["4XL (28-30)","Maternity 4XL (28-30)"],
      ["5XL (32-34)","Maternity 5XL (32-34)"]
    ]),
    WomenTall: Object.freeze([
      ["XXS (00)","Tall XXS (00)"],
      ["XS (0-2)","Tall XS (0-2)"],
      ["S (4-6)","Tall S (4-6)"],
      ["M (8-10)","Tall M (8-10)"],
      ["L (12-14)","Tall L (12-14)"],
      ["XL (16-18)","Tall XL (16-18)"],
      ["1X (16-18)","Tall 1X (16-18)"],
      ["2XL (20-22)","Tall 2XL (20-22)"],
      ["3XL (24-26)","Tall 3XL (24-26)"],
      ["4XL (28-30)","Tall 4XL (28-30)"],
      ["5XL (32-34)","Tall 5XL (32-34)"]
    ]),
    WomenJuniors: Object.freeze([
      ["XS (0-1)","Juniors XS (0-1)"],
      ["S (3-5)","Juniors S (3-5)"],
      ["M (7-9)","Juniors M (7-9)"],
      ["L (11-13)","Juniors L (11-13)"],
      ["XL (15-17)","Juniors XL (15-17)"]
    ]),
    WomenWaist: Object.freeze([
      ["23 in.","Waist (Inch) 23 in."],
      ["24 in.","Waist (Inch) 24 in."],
      ["25 in.","Waist (Inch) 25 in."],
      ["26 in.","Waist (Inch) 26 in."],
      ["27 in.","Waist (Inch) 27 in."],
      ["28 in.","Waist (Inch) 28 in."],
      ["29 in.","Waist (Inch) 29 in."],
      ["30 in.","Waist (Inch) 30 in."],
      ["31 in.","Waist (Inch) 31 in."],
      ["32 in.","Waist (Inch) 32 in."],
      ["33 in.","Waist (Inch) 33 in."],
      ["34 in.","Waist (Inch) 34 in."],
      ["36 in.","Waist (Inch) 36 in."],
      ["38 in.","Waist (Inch) 38 in."],
      ["40 in.","Waist (Inch) 40 in."],
      ["42 in.","Waist (Inch) 42 in."],
      ["44 in.","Waist (Inch) 44 in."],
      ["46 in.","Waist (Inch) 46 in."],
      ["48 in.","Waist (Inch) 48 in."],
      ["50 in.","Waist (Inch) 50 in."],
      ["52 in.","Waist (Inch) 52 in."],
      ["54 in.","Waist (Inch) 54 in."],
      ["56 in.","Waist (Inch) 56 in."],
      ["58+ in.","Waist (Inch) 58+ in."]
    ]),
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
  // Legacy group keys and option labels are unchanged for persisted Queue cards.
  const groupLabels=Object.freeze({Regular:'Men — Regular',Tall:'Men — Tall',Big:'Men — Big',
    WomenStandard:'Women — Standard',WomenPetite:'Women — Petite',WomenMaternity:'Women — Maternity',
    WomenTall:'Women — Tall',WomenJuniors:'Women — Juniors',WomenWaist:'Women — Waist (Inch)',Shoes:'Shoes'});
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
    return template==='tshirt' || /^(?:men>tops|women>tops\s*&\s*blouses)>t-?shirts$/.test(category);
  }
  function knownShoes(mapping) {
    const category=String(mapping?.categoryPath||'').toLowerCase();
    const template=String(mapping?.template||'').toLowerCase();
    return /\b(shoes|footwear|sneakers|boots)\b/.test(category) ||
      /\b(shoes|sneakers|boots)\b/.test(template);
  }
  function sizeKind(mapping) {return knownShoes(mapping)?'shoes':knownTshirt(mapping)?'tshirt':null;}
  function groupsForMapping(mapping) {
    const kind=sizeKind(mapping);
    return Object.keys(groups).filter(group=>kind==='shoes'?group==='Shoes':kind==='tshirt'?group!=='Shoes':true);
  }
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
        if(!resolveForMapping(item?.sizeOptionLabel,mapping))issues.push('Chưa chọn Size hợp lệ (Men / Women / Shoes) cho sản phẩm.');
      } else issues.push('Trường bắt buộc chưa có bộ xử lý được kiểm chứng: '+key);
    }
    return issues;
  }
  globalThis.ERFB_NICHE_FIELDS=Object.freeze({version:'1.2.0',groups,groupLabels,groupsForMapping,all,resolve,resolveForMapping,requiredFields,validate,knownTshirt,knownShoes,sizeKind,
    sizeInputSelector:selector,sizeOptionSelector:optionSelector,
    supportedKeys:Object.freeze(['size'])});
})();
