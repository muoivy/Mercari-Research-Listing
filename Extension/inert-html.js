/* Read untrusted eBay markup as data, never as a navigable/live document.
 * A template's contents belong to an inert document. Do not append, adopt,
 * clone into the live DOM, or execute any of these nodes. Preserve original
 * URL attributes and JSON-LD/text for the existing extraction algorithms.
 */
(() => {
  'use strict';
  function parse(html) {
    const template = document.createElement('template');
    template.innerHTML = String(html ?? '');
    const root = template.content;
    // Defense in depth: remove event handlers after inert parsing, without
    // rewriting raw HTML or script JSON (which is used for item metadata).
    for (const el of root.querySelectorAll('*')) {
      for (const name of el.getAttributeNames()) {
        if (/^on/i.test(name)) el.removeAttribute(name);
      }
    }
    // Only expose the read operations required by the research parsers.
    // A fragment has no document.title or document.scripts of its own.
    return {
      title: Array.from(root.querySelectorAll('title')).find(el => el.namespaceURI === 'http://www.w3.org/1999/xhtml')?.textContent || '',
      scripts: root.querySelectorAll('script'),
      querySelector: root.querySelector.bind(root),
      querySelectorAll: root.querySelectorAll.bind(root)
    };
  }
  globalThis.ERFB_INERT_HTML = Object.freeze({parse});
})();
