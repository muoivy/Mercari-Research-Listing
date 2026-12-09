/* Shared, read-only Queue snapshot helpers. */
(() => {
  'use strict';
  const copy=value=>JSON.parse(JSON.stringify(value));
  // Chrome storage may return object keys in a different order. Arrays keep their order.
  function same(a,b){
    if(a===b)return true;
    if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false;
    if(Array.isArray(a))return a.length===b.length&&a.every((x,i)=>same(x,b[i]));
    const keys=Object.keys(a);return keys.length===Object.keys(b).length&&keys.every(k=>Object.hasOwn(b,k)&&same(a[k],b[k]));
  }
  globalThis.ERFB_QUEUE_CONTRACT=Object.freeze({copy,same});
})();
