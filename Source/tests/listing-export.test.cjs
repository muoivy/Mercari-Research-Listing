'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const PS=require('../product-source.js');
const source=fs.readFileSync(path.join(__dirname,'../listing.js'),'utf8');
const ctx={ERFB_PRODUCT_SOURCE:PS,URL,Blob,TextEncoder,Uint8Array};
vm.runInNewContext(source.replace(/^  init\(\)\.catch\(.*$/m,'  globalThis.testApi={listingExportEligible,listingExportRows,listingXlsx,listingSheets};'),ctx);
const {listingExportEligible:eligible,listingExportRows:rows,listingXlsx,listingSheets}=ctx.testApi;
const img='https://i.ebayimg.com/images/g/a/s-l1600.jpg';
const row={id:'254517900890',state:'draft-navigation-observed',title:'Current title',price:'21.72',sourcePrice:4.56,thumbnailUrl:img};
const asJson=x=>JSON.parse(JSON.stringify(x));
test('export successful states only, including verified drafts and confirmed live regardless of mode',()=>{
 for(const state of ['draft-navigation-observed','draft-verified','published-confirmed'])assert.equal(eligible({...row,state},{}),true);
 for(const state of ['queued','preparing','prepared','needs-review','draft-unverified','draft-clicked-unverified','draft-verify-partial','publish-unverified','published-url-observed','publish-submitted-unverified','awaiting-photos'])assert.equal(eligible({...row,state},{}),false);
 assert.equal(eligible({...row,state:'queued'},{[row.id]:{status:'confirmed'}}),true);
 assert.equal(eligible(row,{[row.id]:{status:'pending'}}),false);
 assert.equal(eligible({...row,id:'bad'},{}),false);
});
test('export exact current card values, single cover, original order, numeric source price and no writes',()=>{
 const sourceId='B079LMX8SR',url='https://www.amazon.com/dp/'+sourceId;
 const images=['https://m.media-amazon.com/images/I/71a._SL1500_.jpg','https://m.media-amazon.com/images/I/71b._SL1500_.jpg'];
 const amazon={id:'amazon:'+sourceId,manualProduct:{source:'amazon',id:sourceId,url,images},title:'Edited Amazon title',price:'32.99',sourcePrice:11.88,thumbnailUrl:images[1],state:'published-confirmed'};
 const variant={...row,id:'256482830491',manualProduct:{source:'ebay',id:'256482830491',url:'https://www.ebay.com/itm/256482830491?var=123456789012',images:[img]},title:'Catching Fire',price:'21.25',sourcePrice:4.37};
 const items=[row,amazon,variant,row,{...row,id:'123456789999',state:'queued'}];const before=structuredClone(items);
 assert.deepEqual(asJson(rows(items,{})),[{link:'https://www.ebay.com/itm/'+row.id,imageUrl:img,title:row.title,price:4.56},{link:url,imageUrl:images[1],title:amazon.title,price:11.88},{link:variant.manualProduct.url,imageUrl:img,title:variant.title,price:4.37}]);
 assert.deepEqual(items,before);
});
test('missing/unsafe cover and invalid source price never substitute another image or fabricate a price',()=>{
 const data=asJson(rows([{...row,thumbnailUrl:'https://example.com/cover.jpg',sourcePrice:null}],{}));assert.equal(data[0].imageUrl,'');assert.equal(data[0].price,null);
});
test('XLSX output has ZIP signature and spreadsheet MIME type',async()=>{
 const blob=listingXlsx.workbook(rows([row],{}));assert.equal(blob.type,'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');assert.deepEqual(Array.from(new Uint8Array(await blob.slice(0,4).arrayBuffer())),[80,75,3,4]);
});
test('XLSX emits actual IMAGE formulas, escapes URL quotes and XML, keeps titles as text, no drawing or media',async()=>{
 const data=[{link:'https://www.ebay.com/itm/254517900890',imageUrl:'https://i.ebayimg.com/images/g/a/s-l1600.jpg?a=1&b="text"',title:'=SUM(1,2)',price:21.72},{link:'',imageUrl:'',title:'No image',price:null}];
 const bytes=Buffer.from(await listingXlsx.workbook(data).arrayBuffer());
 const files=new Map();let offset=0;
 while(bytes.readUInt32LE(offset)===0x04034b50){const size=bytes.readUInt32LE(offset+18),nameLength=bytes.readUInt16LE(offset+26),extraLength=bytes.readUInt16LE(offset+28),start=offset+30+nameLength+extraLength;files.set(bytes.toString('utf8',offset+30,offset+30+nameLength),bytes.toString('utf8',start,start+size));offset=start+size;}
 const sheet=files.get('xl/worksheets/sheet1.xml');
 assert.ok(sheet.includes('<f>IMAGE(&quot;https://i.ebayimg.com/images/g/a/s-l1600.jpg?a=1&amp;b=&quot;&quot;text&quot;&quot;&quot;)</f>'));
 assert.ok(!sheet.includes('_xlfn.'));
 assert.ok(sheet.includes('<c r="B3" s="2"/>'));
 assert.match(sheet,/<c r="C2" s="2" t="inlineStr"><is><t xml:space="preserve">=SUM\(1,2\)<\/t>/);
 assert.ok(!Array.from(files.keys()).some(name=>name.startsWith('xl/media/')||name.startsWith('xl/drawings/')));
 assert.ok(files.get('xl/workbook.xml').includes('<calcPr calcMode="auto" fullCalcOnLoad="1"/>'));
});

test('Google Sheets copy is raw four-column TSV with IMAGE, no header or Excel evaluation',()=>{
 const data=asJson(rows([row,{...row,id:'256482830491',state:'draft-verified',title:'Title "with quotes"',price:'21.25',sourcePrice:4.37,thumbnailUrl:''},{...row,id:'256482830492',state:'queued'}],{}));
 const text=listingSheets.tsv(data),lines=text.split('\n').map(s=>s.split('\t'));
 assert.deepEqual(lines,[['https://www.ebay.com/itm/'+row.id,'=IMAGE("'+img+'")',row.title,'4.56'],['https://www.ebay.com/itm/256482830491','','Title "with quotes"','4.37']]);
 assert.ok(!text.includes('_xlfn.')&&!text.includes('#NAME?'));
});
test('Google Sheets TSV preserves four cells, protects formula-like titles, and retains full URL',()=>{
 const url='https://i.ebayimg.com/images/g/a/s-l1600.jpg?a=1&b="quoted"';
 for(const title of ['=SUM(1,2)','  +SUM(1,2)','-123','@test','\t=SUM(1,2)','\uFEFF=1','"quoted title"',"'title"]){
   const cells=listingSheets.tsv([{link:'https://www.ebay.com/itm/254517900890',imageUrl:url,title,price:null}]).split('\t');
   assert.equal(cells.length,4);assert.equal(cells[1],'=IMAGE("https://i.ebayimg.com/images/g/a/s-l1600.jpg?a=1&b=""quoted""")');assert.ok(cells[2].startsWith("'"));assert.equal(cells[3],'');
 }
 const text=listingSheets.tsv([{link:'',imageUrl:'',title:'Line 1\nLine 2\tLine 3',price:10}]);assert.deepEqual(text.split('\t'),['','','Line 1 Line 2 Line 3','10']);
});

test('source price is independent of selling price; legacy and invalid source prices stay blank in both exports',async()=>{
 const missing=[undefined,null,0,-1,NaN,Infinity,'','4.56',true];
 for(const sourcePrice of missing){
   const data=rows([{...row,sourcePrice,price:'78.88'}],{});
   assert.equal(data[0].price,null);assert.equal(listingSheets.tsv(data).split('\t')[3],'');
   const raw=Buffer.from(await listingXlsx.workbook(data).arrayBuffer()).toString('utf8');
   assert.ok(raw.includes('<c r="D2" s="4"/>'));
 }
 for(const price of ['78.88','99.99','',null])assert.equal(rows([{...row,price}],{})[0].price,4.56);
 });
