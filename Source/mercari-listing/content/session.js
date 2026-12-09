  if (globalThis.__ERFB_MLT_V240_CONTENT_ACTIVE__) return;
  globalThis.__ERFB_MLT_V240_CONTENT_ACTIVE__ = true;

  const VERSION = '@MRL_VERSION@';
  const PS=globalThis.ERFB_PRODUCT_SOURCE;
  const NF = globalThis.ERFB_NICHE_FIELDS;
  const q = (sel, root = document) => root.querySelector(sel);
  const qa = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
  const pause = async (min=750,max=1500,reason='UI settle') => { const ms=Math.round(min+Math.random()*(max-min)); await delay(ms); return ms; };
  const shipZipText = () => tidy(q('[data-testid="ShipsFrom"]')?.textContent || '',20);
  const preflight = (expected='') => {
    const zip=shipZipText();
    const title=Boolean(q('#sellName')?.value?.trim());
    const description=Boolean(q('#sellDescription')?.value?.trim());
    const photos=qa('[data-testid="UploadedPhoto"]').length;
    const price=Boolean(q('#Price')?.value?.trim());
    const pristine=!(title||description||photos||price);
    const hydrated=Boolean(q('#sellName') && q('[data-testid="SellPhotoInput"]'));
    const hasShipsFrom=/^\d{5}$/.test(zip);
    // Base fields must exist before starting image import. Size and category-
    // dependent fields are still checked after applying the listing template.
    const formReady=hydrated&&document.readyState!=='loading'&&Boolean(q('#sellDescription')&&q('#Price')&&
      (q('[data-testid="ListingTemplatesEntryButton"]')||q('[data-testid="ListingTemplatesClearButton"]')));

    // Diagnose only an unhydrated page, not product/user input text.
    const headings=qa('h1,h2,[role="heading"]').slice(0,8).map(el=>el.textContent||'').join(' ');
    const pageHeading=tidy((document.title||'')+' '+headings,500);
    let pageProblem=null;
    if(!hydrated){
      if(/\b(?:access denied|captcha|verify (?:that )?you are human|account verification|sign in|log in|too many requests|403 forbidden|429)\b/i.test(pageHeading))pageProblem='blocked';
      else if(/\b404\b|page not found|this page (?:could not|couldn't|cannot) be found|page (?:does not|doesn't) exist/i.test(pageHeading))pageProblem='not-found';
      else if(/\b(?:500|502|503|504)\b|internal server error|service unavailable|bad gateway/i.test(pageHeading))pageProblem='server-error';
    }
    return { pageProblem, hydrated, formReady, hasShipsFrom, zip, zipMatched:!expected || (hasShipsFrom && zip===String(expected)), pristine, photoCount:photos, titleFilled:title, priceFilled:price, templateFilled:description, path:location.pathname };
  };
  const tidy = (value, limit = 180) => String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, limit);
  const safeText = (el, limit = 180) => tidy(el?.innerText ?? el?.textContent ?? '', limit);
  const testid = id => `[data-testid="${id}"]`;
  let busy = false;
  let currentSession = 'init';
  let photoPanel = null;
  let chosenFiles = [];
  let chosenMode = 'all';
  let chosenCover = 0;
  let lastTemplate = null;
  let lastCarrier = null;
  let lastVerifiedShipping = null;
  let lastVerifiedSize = null;
  let lastVerifiedPayer = null;
  let lastTemplateCategory = null;
  let livePublishAttemptedThisTab = false;
  let photoUrls = [];

