  /* Plain-text clipboard export. Sheets evaluates IMAGE itself; Excel is not involved. */
  const listingSheets = (() => {
    // Keep each title inside one cell and prevent pasted source titles becoming formulas.
    const textCell=value=>{
      const text=String(value??'').replace(/[\u0000-\u001F\u007F-\u009F\u2028\u2029]+/g,' ').trim();
      return /^[=+\-@'"\uFEFF]/u.test(text)?"'"+text:text;
    };
    const imageFormula=url=>url?'=IMAGE("'+String(url).replace(/"/g,'""')+'")':'';
    function tsv(rows){
      return rows.map(r=>[textCell(r.link),imageFormula(r.imageUrl),textCell(r.title),Number.isFinite(r.price)&&r.price>0?String(r.price):''].join('\t')).join('\n');
    }
    return Object.freeze({tsv});
  })();
