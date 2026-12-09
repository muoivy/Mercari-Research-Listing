'use strict';
// Test the actual private title-rule builder without shipping a test hook.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../listing.js'),'utf8');
const tail=source.match(/^  init\(\)\.catch\(.*$/m)?.[0];
assert.ok(source.includes(tail));
const ctx={};
vm.runInNewContext(source.replace(tail,'  globalThis.testApi={parseTitleList,buildTitleRules};'),ctx);
const {buildTitleRules,parseTitleList}=ctx.testApi;
const edit=(title,find,replacement='')=>buildTitleRules(find,replacement).apply(title).value;
test('remove multiple phrases, case-insensitively, and clean dangling separators',()=>{
  assert.equal(edit('Christmas Ornament - Harry Houdini Magician Poster Style - FREE SHIPPING','FREE SHIPPING, Poster Style'),'Christmas Ornament - Harry Houdini Magician');
  assert.equal(edit('A - free shipping - Poster Style - B','FREE SHIPPING,Poster Style'),'A - B');
});
test('pair replacements by position and replace every occurrence',()=>{
  assert.equal(edit('Vintage Poster, Vintage Poster','Vintage, Poster','Retro, Wall Art'),'Retro Wall Art, Retro Wall Art');
});
test('one replacement is shared by every phrase',()=>assert.equal(edit('Blue Red BLUE','blue, red','Black'),'Black Black Black'));
test('a blank replacement slot deletes only its paired phrase',()=>{
  assert.equal(edit('Vintage Poster - FREE SHIPPING','Vintage, FREE SHIPPING','Retro,'),'Retro Poster');
  assert.equal(edit('FREE SHIPPING - Vintage Poster','FREE SHIPPING,Vintage',',Retro'),'Retro Poster');
});
test('no cascading replacements and longest overlapping phrase wins at same position',()=>{
  assert.equal(edit('A B','A,B','B,C'),'B C');
  assert.equal(edit('Poster Style Poster','Poster,Poster Style','Print,Wall Art'),'Wall Art Print');
});
test('punctuation and replacement dollar syntax are literal',()=>assert.equal(edit('A+B (New) $5 A+B','A+B, (New), $5','$&, [Open], $10'),'$& [Open] $10 $&'));
test('quoted comma phrases, quoted replacements, CRLF and pasted comma-newline',()=>{
  assert.equal(edit('Black, White Poster','"Black, White",\r\nPoster','"Red, Blue"\nPrint'),'Red, Blue Print');
  assert.equal(edit('He said "Hi" and Bye','"He said ""Hi""",Bye','Hello,Goodbye'),'Hello and Goodbye');
  assert.deepEqual(Array.from(parseTitleList('a\r\nb, c')),['a','b','c']);
});
test('unmatched title unchanged and no title rules is identity',()=>{
  assert.equal(edit('A-B   C','FREE SHIPPING'),'A-B   C');
  assert.equal(edit('Keep exact spacing  ','',''),'Keep exact spacing  ');
});
test('invalid counts, duplicate conflict, empty search and orphan replacement rejected',()=>{
  assert.throws(()=>buildTitleRules('a,b,c','x,y'));
  assert.throws(()=>buildTitleRules('a,A','x,y'));
  assert.throws(()=>buildTitleRules('a,,b','x'));
  assert.throws(()=>buildTitleRules('','x'));
});
test('duplicate identical mappings are harmless',()=>assert.equal(edit('A a','a,A','x,x'),'x x'));
