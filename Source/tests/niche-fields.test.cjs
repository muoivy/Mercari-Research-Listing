'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const ctx={};ctx.globalThis=ctx;
vm.runInNewContext(fs.readFileSync(path.join(__dirname,'..','niche-fields.js'),'utf8'),ctx);
const NF=ctx.ERFB_NICHE_FIELDS;
test('verified T-Shirt dropdown: 10 Regular + 7 Tall + 4 Big unique aria-labels',()=>{
  assert.equal(NF.all.length,50);
  assert.equal(NF.groups.Shoes.length,29);
  assert.equal(NF.all.filter(x=>x.group!=='Shoes').length,21);
  assert.equal(NF.groups.Regular.length,10);
  assert.equal(NF.groups.Tall.length,7);
  assert.equal(NF.groups.Big.length,4);
  assert.equal(new Set(NF.all.map(x=>x.label)).size,50);
  assert.equal(NF.resolve('Regular XL (46-48)').value,'XL (46-48)');
  assert.equal(NF.resolve('Tall XL').value,'XL');
  assert.notEqual(NF.resolve('Regular XL (46-48)').label,NF.resolve('Tall XL').label);
  assert.equal(NF.resolve('Regular XXXL+'),null);
  assert.equal(NF.resolve(''),null);
});
test('poster no size; T-Shirt exact size required',()=>{
  assert.equal(NF.validate({requiresSize:false},{}).length,0);
  assert.equal(NF.validate({requiresSize:true},{}).length,1);
  assert.equal(NF.validate({requiresSize:true},{sizeOptionLabel:'Regular XL (46-48)'}).length,0);
  assert.equal(NF.validate({requiresSize:true},{sizeOptionLabel:'XL'}).length,1);
});
test('unknown required dynamic fields fail closed instead of inventing selectors',()=>{
  assert.equal(NF.validate({requiredFields:['material']},{}).length,1);
  assert.deepEqual([...NF.requiredFields({requiredFields:['size'],requiresSize:true})],['size']);
});

test('legacy Tshirt profile requires size despite stored requiresSize:false',()=>{
  const m={template:'Tshirt',requiresSize:false};
  assert.equal(NF.knownTshirt(m),true);
  assert.deepEqual([...NF.requiredFields(m)],['size']);
  assert.equal(NF.validate(m,{}).length,1);
  assert.equal(NF.validate(m,{sizeOptionLabel:'Regular XL (46-48)'}).length,0);
});
test('observed Men > Tops > T-shirts category requires size',()=>{
  assert.equal(NF.requiredFields({template:'Other',categoryPath:'Men > Tops > T-shirts',requiresSize:false}).includes('size'),true);
  assert.equal(NF.requiredFields({template:'Poster',categoryPath:'Home > Artwork',requiresSize:false}).includes('size'),false);
});

test('Observed Shoes size exact labels and mapping family constraints',()=>{
  const shoes={template:'My Men Shoes',categoryPath:'Men > Shoes > Athletic Sneakers',requiresSize:false};
  assert.equal(NF.knownShoes(shoes),true);
  assert.equal(NF.requiredFields(shoes).includes('size'),true);
  assert.equal(NF.resolve('6.5 (39.5)').group,'Shoes');
  assert.equal(NF.resolveForMapping('6.5 (39.5)',shoes).value,'6.5 (39.5)');
  assert.equal(NF.resolveForMapping('Regular XL (46-48)',shoes),null);
  assert.equal(NF.validate(shoes,{sizeOptionLabel:'Regular XL (46-48)'}).length,1);
  assert.equal(NF.validate(shoes,{sizeOptionLabel:'6.5 (39.5)'}).length,0);
  const tshirt={template:'Tshirt',categoryPath:'Men > Tops > T-shirts'};
  assert.equal(NF.resolveForMapping('6.5 (39.5)',tshirt),null);
  assert.equal(NF.validate(tshirt,{sizeOptionLabel:'6.5 (39.5)'}).length,1);
});
