/* Source module: makeScriptGallery. Rebuild with node tools/build.mjs. */
function makeScriptGallery(core,domReader) {
  const {clean,visible,MAX_IMAGES,READER_VERSION}=core;
  const {amazonHires,chooseGallery,thumbnailRail,thumbnailArea,slotPosition,orderedUnique}=domReader;
  // Read only the data literal in Amazon's ImageBlockATF registration.
  // Decode the JavaScript string literal, then parse JSON; never execute it.
  function decodeScriptString(literal){
    let out='';
    for(let i=1;i<literal.length-1;i++){
      const c=literal[i];if(c!=='\\'){out+=c;continue;}
      const next=literal[++i];
      if(next==='\n')continue;
      if(next==='\r'){if(literal[i+1]==='\n')i++;continue;}
      const escapes={n:'\n',r:'\r',t:'\t',b:'\b',f:'\f',v:'\v',"'":"'",'"':'"','\\':'\\','/':'/'};
      if(Object.hasOwn(escapes,next)){out+=escapes[next];continue;}
      if(next==='u'||next==='x'){
        const count=next==='u'?4:2,hex=literal.slice(i+1,i+1+count);
        if(hex.length!==count||!/^[0-9a-f]+$/i.test(hex))throw new Error('Invalid script escape');
        out+=String.fromCharCode(parseInt(hex,16));i+=count;continue;
      }
      if(next==='0'&&!/\d/.test(literal[i+1]||'')){out+='\0';continue;}
      throw new Error('Unsupported script escape');
    }
    return out;
  }
  function scriptArray(text){
    const prefix=/["']colorImages["']\s*:\s*\{\s*["']initial["']\s*:\s*/.exec(text);
    if(!prefix)return null;
    const value=text.slice(prefix.index+prefix[0].length);
    const wrapped=/^(?:A\.\$\.parseJSON|JSON\.parse)\s*\(\s*('(?:\\[\s\S]|[^'\\])*'|"(?:\\[\s\S]|[^"\\])*")\s*\)/.exec(value);
    if(wrapped)return JSON.parse(decodeScriptString(wrapped[1]));
    // Some layouts embed an actual JSON array rather than a quoted payload.
    // Locate its closing bracket without interpreting arbitrary JS expressions.
    if(value[0]!=='[')return null;
    let depth=0,quoted=false,escaped=false;
    for(let i=0;i<value.length;i++){
      const c=value[i];
      if(quoted){if(escaped)escaped=false;else if(c==='\\')escaped=true;else if(c==='"')quoted=false;continue;}
      if(c==='"'){quoted=true;continue;}
      if(c==='[')depth++;
      if(c===']'&&--depth===0)return JSON.parse(value.slice(0,i+1));
    }
    return null;
  }
  function scriptPhoto(entry){
    if(!entry||typeof entry!=='object'||Array.isArray(entry)||entry.isVideo||entry.is360||entry.videoUrl)return null;
    const media=clean(entry.mediaType||entry.mediaFormat||entry.type).toUpperCase();
    if(/VIDEO|360|SPIN/.test(media)||/VIDEO|360|SPIN/.test(clean(entry.variant).toUpperCase()))return null;
    const hi=amazonHires(entry.hiRes),thumb=amazonHires(entry.thumb),large=amazonHires(entry.large);
    const main=entry.main&&typeof entry.main==='object'&&!Array.isArray(entry.main)?Object.entries(entry.main).flatMap(([url,size])=>{
      const image=amazonHires(url);
      if(!image||!Array.isArray(size)||size.length!==2||!size.every(n=>Number.isFinite(n)&&n>0))return [];
      return [{...image,area:size[0]*size[1],width:size[0],height:size[1]}];
    }).sort((a,b)=>b.area-a.area):[];
    const keys=new Set([hi?.key,thumb?.key,large?.key,...main.map(x=>x.key)].filter(Boolean));
    const physical=clean(entry.physicalIdForMedia);
    if(/^[A-Za-z0-9+_=-]{5,}$/.test(physical))keys.add(physical);
    return {hi,thumb,large,main,keys,physical};
  }
  function scriptGallery(doc,identity){
    // A registration can be left behind by a previous color/size selection.
    // Use exact ASIN when provided, plus any available live gallery evidence.
    // No explicit ASIN => require corroboration by the current image/thumbnail DOM.
    let dom=null,rail=null;
    try{dom=chooseGallery(doc).chosen;}catch{/* Script may be complete before any image renders. */}
    try{rail=thumbnailRail(doc);}catch{return null;}
    const liveThumbs=rail?.items.map(li=>amazonHires(li.querySelector('img')?.getAttribute('src'))?.key)||[];
    const coverNodes=[...doc.querySelectorAll('#landingImage')].filter(el=>visible(el)&&!el.closest(thumbnailArea));
    const coverKeys=coverNodes.map(el=>amazonHires(el.getAttribute('data-old-hires'))?.key||amazonHires(el.getAttribute('src'))?.key).filter(Boolean);
    const candidates=[];
    for(const script of doc.scripts){
      if(script.src||!['','text/javascript','application/javascript'].includes((script.getAttribute('type')||'').toLowerCase()))continue;
      const text=script.textContent||'';
      if(!text.includes('ImageBlockATF')||!text.includes('colorImages'))continue;
      const registrations=[...text.matchAll(/\.register\s*\(\s*['"]ImageBlockATF['"]\s*,/g)];
      for(let i=0;i<registrations.length;i++){
        const block=text.slice(registrations[i].index,registrations[i+1]?.index??text.length);
        const marker=/["']asin["']\s*:\s*['"]([A-Z0-9]{10})['"]/i.exec(block);
        const explicit=marker?.[1]?.toUpperCase()||null;
        if(explicit&&explicit!==identity.id)continue;
        let entries;try{entries=scriptArray(block);}catch{continue;}
        if(!Array.isArray(entries)||!entries.length)continue;
        // Ignore explicitly identified non-photo media, but do not silently lose
        // a photo entry with no usable URLs: let the older reader try instead.
        const photos=entries.map(scriptPhoto).filter(Boolean);
        if(!photos.length)continue;
        if(coverKeys.some(key=>!photos[0].keys.has(key)))continue;
        // Thumbnail order is an ordered subsequence of the script gallery (the
        // rail may be collapsed). Compare IDs, never rewrite the thumb URL.
        let ti=0;
        for(const photo of photos){if(liveThumbs[ti]&&photo.keys.has(liveThumbs[ti]))ti++;}
        if(ti!==liveThumbs.length)continue;
        if(dom){
          // Every already-hydrated slot must belong to this gallery. Check its
          // position too where the page exposes consistent slot indices.
          let di=0;
          for(const photo of photos){if(photo.keys.has(dom.images[di]?.key))di++;}
          if(di!==dom.images.length)continue;
          if(dom.slots.some((slot,j)=>{const pos=slotPosition(slot);return pos!==null&&dom.results[j].some(img=>!photos[pos-1]?.keys.has(img.key));}))continue;
        }
        if(!explicit&&!coverKeys.length&&!liveThumbs.length&&!dom?.images.length)continue;
        const images=[],fallbacks=[];
        for(let j=0;j<photos.length;j++){
          const photo=photos[j];
          const notThumb=img=>img&&img.url!==photo.thumb?.url&&!/(?:_SR\d+,\d+|_SX\d{1,2}_SY\d{1,2}_CR)/i.test(img.url);
          let selected=notThumb(photo.hi)?photo.hi:null;
          if(!selected){
            const domHi=dom?.images.find(img=>photo.keys.has(img.key)&&notThumb(img));
            // Main has actual dimensions; prefer the biggest declared rendition
            // (including Amazon's pack-count overlays), not a guessed resize.
            selected=domHi||photo.main.find(notThumb)||(notThumb(photo.large)?photo.large:null);
            if(selected&&!domHi)fallbacks.push(j+1);
          }
          if(!selected){images.length=0;break;}
          images.push(selected);
        }
        if(!images.length)continue;
        const unique=orderedUnique(images),out=unique.slice(0,MAX_IMAGES).map(x=>x.url);
        const warnings=[];
        if(fallbacks.length)warnings.push(`Ảnh ${fallbacks.join(', ')} không có hiRes; dùng URL main/large Amazon cung cấp (không bảo đảm SL1500).`);
        if(unique.length>MAX_IMAGES)warnings.push(`Chỉ lưu ${MAX_IMAGES} ảnh đầu.`);
        candidates.push({explicit:!!explicit,images:out,warning:warnings.join(' ')||null,galleryDiagnostics:{readerVersion:READER_VERSION,sourceMode:'ImageBlockATF/colorImages.initial',imageSlots:photos.length,slotsRead:images.length,readerImages:out.length,missingSlots:[]}});
      }
    }
    const pool=candidates.some(x=>x.explicit)?candidates.filter(x=>x.explicit):candidates;
    if(!pool.length)return null;
    // Never merge different script registrations or arbitrarily select one.
    if(pool.some(x=>JSON.stringify(x.images)!==JSON.stringify(pool[0].images)))return null;
    const {explicit,...result}=pool[0];return result;
  }
  return Object.freeze({scriptGallery});
}
