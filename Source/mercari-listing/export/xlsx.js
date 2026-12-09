  /* Minimal, dependency-free OOXML export. Text, USD numbers, links and trusted IMAGE formulas. */
  const listingXlsx = (() => {
    const xmlHead='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
    const sheetNS='http://schemas.openxmlformats.org/spreadsheetml/2006/main';
    const relNS='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
    const packageNS='http://schemas.openxmlformats.org/package/2006/relationships';
    const escape=value=>String(value??'').replace(/[^\u0009\u000A\u000D\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu,'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
    const textCell=(ref,value,style=2)=>`<c r="${ref}" s="${style}" t="inlineStr"><is><t xml:space="preserve">${escape(String(value??'').slice(0,32767))}</t></is></c>`;
    // Emit plain IMAGE for spreadsheet interoperability, without a future-function prefix.
    // Quote literal URLs as Excel strings, then XML-escape the full formula.
    // Split long literals to respect Excel's 255-character string literal limit.
    const imageCell=(ref,url)=>{
      if(!url)return `<c r="${ref}" s="2"/>`;
      const literal=Array.from(String(url)).reduce((parts,c)=>{
        if(!parts.length||parts[parts.length-1].length+c.length>200)parts.push('');
        parts[parts.length-1]+=c;return parts;
      },[]).map(part=>'"'+part.replace(/"/g,'""')+'"').join('&');
      return `<c r="${ref}" s="2"><f>${escape('IMAGE('+literal+')')}</f><v></v></c>`;
    };
    const relationship=(id,type,target,external=false)=>`<Relationship Id="${id}" Type="${relNS}/${type}" Target="${escape(target)}"${external?' TargetMode="External"':''}/>`;
    const relationships=items=>xmlHead+`<Relationships xmlns="${packageNS}">${items.join('')}</Relationships>`;
    // ZIP32 STORE method: no dependency on remote scripts. Only the fixed IMAGE formula is emitted.
    const crcTable=Uint32Array.from({length:256},(_,n)=>{for(let j=0;j<8;j++)n=n&1?0xedb88320^(n>>>1):n>>>1;return n>>>0;});
    function crc32(bytes){let c=0xffffffff;for(const b of bytes)c=crcTable[(c^b)&255]^(c>>>8);return (c^0xffffffff)>>>0;}
    function zip(files){
      const enc=new TextEncoder();
      const chunks=[],directory=[];let offset=0,dirLength=0;
      const header=n=>{const b=new Uint8Array(n);return [b,new DataView(b.buffer)];};
      for(const [path,content] of files){
        const name=enc.encode(path),data=typeof content==='string'?enc.encode(content):content;
        if(!(data instanceof Uint8Array)||data.length>=0xffffffff||offset+data.length+30+name.length>=0xffffffff||files.length>=65535)throw new Error('File Excel quá lớn cho ZIP32.');
        const crc=crc32(data),[local,l]=header(30),[central,c]=header(46);
        l.setUint32(0,0x04034b50,true);l.setUint16(4,20,true);l.setUint16(6,0x800,true);l.setUint16(12,33,true);l.setUint32(14,crc,true);l.setUint32(18,data.length,true);l.setUint32(22,data.length,true);l.setUint16(26,name.length,true);
        c.setUint32(0,0x02014b50,true);c.setUint16(4,20,true);c.setUint16(6,20,true);c.setUint16(8,0x800,true);c.setUint16(14,33,true);c.setUint32(16,crc,true);c.setUint32(20,data.length,true);c.setUint32(24,data.length,true);c.setUint16(28,name.length,true);c.setUint32(42,offset,true);
        chunks.push(local,name,data);directory.push(central,name);offset+=local.length+name.length+data.length;dirLength+=central.length+name.length;
      }
      if(offset+dirLength+22>=0xffffffff)throw new Error('File Excel quá lớn cho ZIP32.');
      const [end,e]=header(22);e.setUint32(0,0x06054b50,true);e.setUint16(8,files.length,true);e.setUint16(10,files.length,true);e.setUint32(12,dirLength,true);e.setUint32(16,offset,true);
      return new Blob([...chunks,...directory,end],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
    }
    const styles=xmlHead+`<styleSheet xmlns="${sheetNS}">
      <numFmts count="1"><numFmt numFmtId="164" formatCode="&quot;$&quot;#,##0.00"/></numFmts>
      <fonts count="4"><font><sz val="11"/><name val="Calibri"/><color rgb="FF24364B"/></font><font><b/><sz val="11"/><name val="Calibri"/><color rgb="FFFFFFFF"/></font><font><u/><sz val="11"/><name val="Calibri"/><color rgb="FF195D96"/></font><font><sz val="11"/><name val="Calibri"/><color rgb="FF176747"/></font></fonts>
      <fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF195D96"/><bgColor indexed="64"/></patternFill></fill></fills>
      <borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>
      <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
      <cellXfs count="5"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf><xf numFmtId="0" fontId="3" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf><xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf><xf numFmtId="164" fontId="3" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf></cellXfs>
      <cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
    function workbook(rows){
      if(rows.length>1048575)throw new Error('Vượt giới hạn số dòng Excel.');
      const sheetRels=[],links=[];
      const addLink=(ref,url)=>{if(!url)return;const id='rId'+(sheetRels.length+1);sheetRels.push(relationship(id,'hyperlink',url,true));links.push(`<hyperlink ref="${ref}" r:id="${id}"/>`);};
      const heads=['Product Link','Product Image','Mercari Title','Giá nguồn USD'];
      const rowXML=[`<row r="1" ht="27" customHeight="1">${heads.map((h,i)=>textCell(String.fromCharCode(65+i)+'1',h,1)).join('')}</row>`];
      for(let i=0;i<rows.length;i++){
        const r=rows[i],n=i+2;addLink('A'+n,r.link);
        const price=Number.isFinite(r.price)&&r.price>0?`<c r="D${n}" s="4"><v>${r.price}</v></c>`:`<c r="D${n}" s="4"/>`;
        rowXML.push(`<row r="${n}" ht="90" customHeight="1">${textCell('A'+n,r.link,3)}${imageCell('B'+n,r.imageUrl)}${textCell('C'+n,r.title)}${price}</row>`);
      }
      const contentTypes=xmlHead+`<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`;
      const files=[['[Content_Types].xml',contentTypes],['_rels/.rels',relationships([relationship('rId1','officeDocument','xl/workbook.xml')])],['xl/workbook.xml',xmlHead+`<workbook xmlns="${sheetNS}" xmlns:r="${relNS}"><bookViews><workbookView/></bookViews><sheets><sheet name="Completed Listings" sheetId="1" r:id="rId1"/></sheets><calcPr calcMode="auto" fullCalcOnLoad="1"/></workbook>`],['xl/_rels/workbook.xml.rels',relationships([relationship('rId1','worksheet','worksheets/sheet1.xml'),relationship('rId2','styles','styles.xml')])],['xl/styles.xml',styles],['xl/worksheets/sheet1.xml',xmlHead+`<worksheet xmlns="${sheetNS}" xmlns:r="${relNS}"><dimension ref="A1:D${rows.length+1}"/><sheetViews><sheetView showGridLines="0" workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="A2" sqref="A2"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="15"/><cols><col min="1" max="1" width="49" customWidth="1"/><col min="2" max="2" width="22" customWidth="1"/><col min="3" max="3" width="62" customWidth="1"/><col min="4" max="4" width="18" customWidth="1"/></cols><sheetData>${rowXML.join('')}</sheetData><autoFilter ref="A1:D${rows.length+1}"/>${links.length?'<hyperlinks>'+links.join('')+'</hyperlinks>':''}</worksheet>`]];
      if(sheetRels.length)files.push(['xl/worksheets/_rels/sheet1.xml.rels',relationships(sheetRels)]);
      return zip(files);
    }
    return Object.freeze({workbook});
  })();
