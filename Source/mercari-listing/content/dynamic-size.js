  // v3.1.4: Exact DOM geometry + short-lived CDP input; not a page-level
  // synthetic MouseEvent. This was verified on the user's Mimic shoe form.
  async function nativeFormClick(el, kind, label='') {
    if(!el?.isConnected || !visible(el))throw new Error('Native form click target unavailable: '+kind);
    el.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});
    await delay(200);
    if(!el.isConnected || !visible(el))throw new Error('Native form target changed before click: '+kind);
    const r=el.getBoundingClientRect();
    const x=r.left+r.width/2, y=r.top+r.height/2;
    if(x<0||y<0||x>=innerWidth||y>=innerHeight)throw new Error('Native form target outside viewport: '+kind);
    const hit=document.elementFromPoint(x,y);
    if(!hit || !(hit===el || el.contains(hit)))throw new Error('Native form target obscured: '+kind);
    const result=await chrome.runtime.sendMessage({type:'MLT_SIZE_NATIVE_CLICK',kind,label,x,y});
    if(!result?.ok){
      emit('FORM_NATIVE_UNAVAILABLE',{kind,label,reason:String(result?.error||'unknown')},'ERROR');
      throw new Error('CDP native form click unavailable: '+String(result?.error||'unknown')+'. Close DevTools or conflicting debugger.');
    }
    emit('FORM_NATIVE_CLICK',{kind,label,transport:'chrome.debugger Input.dispatchMouseEvent'},'SUCCESS');
    await delay(150);
  }

  const sizeCategory=()=>safeText(q(testid('SellCategoryFieldButton')),500);
  function sizeVerified(wanted) {
    const input=q('#sellSizeId input[data-testid="Size"]');
    return Boolean(wanted&&lastVerifiedSize?.label===wanted.label&&lastVerifiedSize.group===wanted.group&&
      lastVerifiedSize.category===sizeCategory()&&input?.value===wanted.value&&
      !q('#sellSizeId ul[role="listbox"][data-testid="itemSizeId"]'));
  }
  function sizeSelectionError(c,wanted,rows,code) {
    const available=rows.map(el=>tidy(el.getAttribute('aria-label')||el.textContent,100));
    const message=code+': '+wanted.label+' · Category: '+(sizeCategory()||'chưa xác định')+
      ' · '+available.length+' lựa chọn. Kiểm tra đúng hệ Size trên card và Category thực tế; không tự quy đổi Size.';
    return new Error((c.listingMode==='direct'?'DIRECT_FORM_REVIEW: ':'')+message);
  }
  async function stepDynamicSize(c) {
    const declared=NF.requiredFields(c).includes('size');
    const getInput=()=>q('#sellSizeId input[data-testid="Size"]')||q(NF.sizeInputSelector);
    const rendered=Boolean(getInput()&&visible(getInput()));
    emit('NICHE_SIZE_DISCOVERY',{declared,rendered,template:c.template||null,
      requested:c.sizeOptionLabel||null,currentValue:getInput()?.value||null});
    lastVerifiedSize=null;
    if(!declared&&!rendered)return 'Size not present on this category.';
    const wanted=NF.resolveForMapping(c.sizeOptionLabel,c);
    if(!wanted)throw new Error('SIZE_MAPPING_MISSING: choose exact verified Men / Women / Shoes Size in the Queue.');
    const input=await waitFor(()=>{const el=getInput();return el&&visible(el)?el:null;},
      'Mercari required Size input',15000);
    if(!q('#sellSizeId'))throw new Error('Mercari Size wrapper #sellSizeId missing.');
    const listbox=()=>q('#sellSizeId ul[role="listbox"][data-testid="itemSizeId"]');
    const options=()=>listbox()?qa(NF.sizeOptionSelector,listbox()).filter(visible):[];
    const exactMatches=rows=>rows.filter(el=>{
      // Shirts have exact aria-label. Shoe options have no aria-label.
      return wanted.group==='Shoes'
        ? !el.getAttribute('aria-label') && tidy(el.textContent,100)===wanted.value
        : tidy(el.getAttribute('aria-label'),100)===wanted.label && tidy(el.textContent,100)===wanted.value;
    });
    const initialCategory=sizeCategory();
    const committed=()=>getInput()?.value?.trim()===wanted.value && !listbox() && sizeCategory()===initialCategory;

    // Primary path uses the complete CDP-open + DOM-pick sequence in ONE
    // debugger session, exactly as the user's standalone Mimic test passed.
    if(!listbox()) {
      let result;
      try {
        result=await chrome.runtime.sendMessage({
          type:'MLT_SIZE_CDP_PICK',label:wanted.label,
          expected:wanted.value,group:wanted.group
        });
      } catch(error) {
        result={ok:false,reason:'MESSAGE_FAILED',error:String(error.message||error)};
      }
      emit('NICHE_SIZE_CDP_PICK_RESULT',{
        success:!!result?.ok,reason:result?.reason||null,
        error:result?.error||null,steps:result?.logs?.map(x=>x.step)||[]
      },result?.ok?'SUCCESS':'WARN');
      if(result?.ok && committed()) {
        await delay(400);
        if(committed()) {
          lastVerifiedSize={label:wanted.label,value:wanted.value,group:wanted.group,
            at:now(),category:initialCategory,source:'single-CDP-session-DOM-option-React-verified'};
          emit('NICHE_SIZE_VERIFIED',{...lastVerifiedSize,closed:true},'SUCCESS');
          return 'Size confirmed: '+wanted.label;
        }
      }
      // An identical input value alone is not proof of a successful selection.
      // Women's Standard/Petite/Maternity/Tall can share the same visible value.
      // Always obtain a verified exact option click if the CDP attempt failed.
    }

    async function openDropdown(reason) {
      if(options().length)return options();
      const el=getInput();
      if(!el||!visible(el))throw new Error('SIZE_INPUT_NOT_VISIBLE');
      emit('NICHE_SIZE_OPEN_CDP',{reason,target:wanted.label});
      try {
        await nativeFormClick(el,'input');
        return await waitFor(()=>options().length?options():null,'Size dropdown after CDP',5000);
      } catch(e) {
        // JS opening failed on the observed Mimic form; retain a best-effort
        // DOM fallback for other browsers, but never silently mark it done.
        emit('NICHE_SIZE_OPEN_DOM_FALLBACK',{reason,error:String(e?.message||e)},'WARN');
        const current=getInput();
        current?.click();
        return await waitFor(()=>options().length?options():null,'Size dropdown after CDP/DOM',1700);
      }
    }

    const rows=await openDropdown('Select exact Size');
    const found=exactMatches(rows);
    emit('NICHE_SIZE_OPTIONS',{count:rows.length,kind:wanted.group==='Shoes'?'shoes':'tshirt',
      available:rows.map(el=>tidy(el.getAttribute('aria-label')||el.textContent,70)),
      target:wanted.label,matches:found.length});
    if(found.length!==1)throw sizeSelectionError(c,wanted,rows,'SIZE_OPTION_NOT_UNIQUE_OR_MISSING');

    // The browser test succeeded by DOM-clicking the LI after CDP opened list.
    found[0].click();
    emit('NICHE_SIZE_OPTION_DOM_CLICK',{label:wanted.label},'INFO');
    try {
      await waitFor(committed,'React Size commit and dropdown closure',2400);
    } catch(e) {
      emit('NICHE_SIZE_OPTION_CDP_RETRY',{label:wanted.label,error:String(e.message)},'WARN');
      const rerows=await openDropdown('Retry Size selection');
      const match=exactMatches(rerows);
      if(match.length!==1)throw sizeSelectionError(c,wanted,rerows,'SIZE_RETRY_OPTION_NOT_FOUND');
      await nativeFormClick(match[0],'option',wanted.label);
      await waitFor(committed,'React Size commit after CDP option click',5000);
    }
    await delay(450);
    if(!committed())throw new Error('SIZE_REACT_RESET: '+wanted.label);
    lastVerifiedSize={label:wanted.label,value:wanted.value,group:wanted.group,at:now(),
      category:initialCategory,source:'CDP-open-DOM-option-React-verified'};
    emit('NICHE_SIZE_VERIFIED',{...lastVerifiedSize,closed:true},'SUCCESS');
    return 'Size confirmed: '+wanted.label;
  }

  async function stepSizeRecheck(c) {
    const required=NF.requiredFields(c).includes('size');
    const input=q('#sellSizeId input[data-testid="Size"]');
    if(!required&&!input)return 'Size not required';
    const wanted=NF.resolveForMapping(c.sizeOptionLabel,c);
    if(!wanted)throw new Error('SIZE_RECHECK_MAPPING_MISSING');
    if(sizeVerified(wanted)){
      emit('SIZE_RECHECK_PASS',{label:wanted.label},'SUCCESS');
      return 'Size preserved after Shipping and Price';
    }
    emit('SIZE_RESET_DETECTED',{expected:wanted.value,actual:input?.value||null},'WARN');
    await stepDynamicSize(c); // One controlled attempt; no infinite recursion.
    if(!sizeVerified(wanted))
      throw new Error('SIZE_RECHECK_FAILED');
    return 'Size safely restored after other form fields';
  }

