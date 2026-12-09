  // A comma or a new line separates literal phrases. Double-quoted fields may
  // contain commas; doubled quotes inside a quoted field represent a literal quote.
  function parseTitleList(raw) {
    const input=String(raw||'').trim();
    if(!input)return [];
    const fields=[];
    let i=0;
    const delimiter=c=>c===','||c==='\n'||c==='\r';
    while(i<=input.length){
      while(input[i]===' '||input[i]==='\t')i++;
      let field='';
      if(input[i]==='"'){
        // Recognize a CSV-style quoted field only when its closing quote is
        // followed by a separator or end. Ordinary title quotes remain literal.
        let j=i+1,quoted='',closed=false;
        while(j<input.length){
          if(input[j]!=='"'){quoted+=input[j++];continue;}
          if(input[j+1]==='"'){quoted+='"';j+=2;continue;}
          let k=j+1;while(input[k]===' '||input[k]==='\t')k++;
          if(k===input.length||delimiter(input[k])){closed=true;j=k;break;}
          break;
        }
        if(closed){field=quoted;i=j;}
        else while(i<input.length&&!delimiter(input[i]))field+=input[i++];
      }else while(i<input.length&&!delimiter(input[i]))field+=input[i++];
      fields.push(field.trim());
      if(i>=input.length)break;
      const separator=input[i++];
      // Treat a comma followed by a pasted line break as one separator.
      if(separator===','){
        const match=input.slice(i).match(/^[ \t]*\r?\n[ \t]*/);
        if(match)i+=match[0].length;
      }else if(separator==='\r'&&input[i]==='\n')i++;
    }
    return fields;
  }
  // A rejected user edit is validation, not an extension runtime crash.
  class BulkEditValidationError extends Error {
    constructor(message){super(message);this.name='BulkEditValidationError';}
  }
  function buildTitleRules(findText,replaceText) {
    const finds=parseTitleList(findText), replacements=parseTitleList(replaceText);
    if(!finds.length){
      if(String(replaceText||'').trim())throw new BulkEditValidationError('Nhập từ/cụm từ trong ô Tìm trong Title trước.');
      return {count:0,apply:title=>({value:title,matches:0})};
    }
    if(finds.some(x=>!x))throw new BulkEditValidationError('Ô Tìm trong Title có cụm trống. Kiểm tra dấu phẩy hoặc dòng trống.');
    if(replacements.length>1&&replacements.length!==finds.length)throw new BulkEditValidationError(`Có ${finds.length} cụm tìm và ${replacements.length} cụm thay. Hãy nhập cùng số lượng, một cụm thay chung, hoặc để trống để xóa tất cả.`);
    const pairs=new Map();
    finds.forEach((phrase,index)=>{
      const key=phrase.toLowerCase(),value=replacements.length<=1?(replacements[0]||''):replacements[index];
      if(pairs.has(key)&&pairs.get(key)!==value)throw new BulkEditValidationError('Cụm tìm bị trùng nhưng có nội dung thay khác nhau: '+phrase);
      pairs.set(key,value);
    });
    // Match original title once: prefer longer overlapping phrases, replace
    // all occurrences, and never feed replacement text back into other rules.
    const escapeRegex=value=>value.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
    const pattern=new RegExp([...pairs.keys()].sort((a,b)=>b.length-a.length).map(escapeRegex).join('|'),'gi');
    return {count:pairs.size,apply(title){
      let matches=0,removed=false;
      let value=title.replace(pattern,match=>{
        const replacement=pairs.get(match.toLowerCase());
        if(replacement===undefined)return match;
        matches++;if(!replacement)removed=true;
        return replacement;
      });
      if(removed){
        // Clean whitespace and orphaned, space-separated title delimiters only
        // after a deletion. Leave embedded hyphens (e.g. T-Shirt) untouched.
        value=value.replace(/\s{2,}/g,' ').trim();
        value=value.replace(/(?:\s+[-–—|,:;])+\s*$/u,'').replace(/^(?:[-–—|,:;]\s+)+/u,'').trim();
        value=value.replace(/(\s[-–—|]\s)(?:[-–—|]\s)+/gu,'$1').trim();
      }
      return {value,matches};
    }};
  }
  // Bulk changes validate every row BEFORE writing. Price entry alone implies fixed USD.
