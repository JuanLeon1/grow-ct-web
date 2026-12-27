/* ── Languages ──
   Adds the English / Español / Português bars above the navbar and swaps the
   page's text. English lives in the HTML; the translations are in i18n/, looked
   up by the English text, and must load before this file. Without JavaScript
   the page is in English, without the bars.

   A MutationObserver also translates text that other scripts add later (form
   messages, the 3D Grow Pod), so those scripts just write English. */
(function initLanguages() {
  const LANGUAGES = [['en', 'English'], ['es', 'Español'], ['pt-BR', 'Português']];
  const ATTRIBUTES = ['alt', 'aria-label', 'placeholder'];
  /* smart-garden.js translates its own [data-i18n] text. */
  const SKIP = 'script, style, [translate="no"], [data-i18n]';
  const translations = window.TRANSLATIONS || {};
  const seen = new WeakMap(); // node → { field: { english, shown } }
  let index = 0;              // position in LANGUAGES

  function swap(node, field, current) {
    if (!seen.has(node)) seen.set(node, {});
    const memo = seen.get(node);
    if (memo[field]?.shown !== current) memo[field] = { english: current };
    const { english } = memo[field];
    const [, before, text, after] = english.match(/^(\s*)([\s\S]*?)(\s*)$/);
    const translated = translations[text.replace(/\s+/g, ' ')]?.[index - 1];
    return memo[field].shown = translated ? before + translated + after : english;
  }

  function translateText(node) {
    const next = swap(node, 'text', node.data);
    if (next !== node.data) node.data = next;
  }

  function translateAttribute(el, name) {
    const current = el.getAttribute(name);
    if (!current) return;
    const next = swap(el, name, current);
    if (next !== current) el.setAttribute(name, next);
  }

  function translate(root) {
    if ((root.nodeType === Node.TEXT_NODE ? root.parentElement : root).closest?.(SKIP)) return;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, node =>
      node.nodeType === Node.ELEMENT_NODE && node.matches(SKIP) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT);
    for (let node = root; node; node = walker.nextNode()) {
      if (node.nodeType === Node.TEXT_NODE) translateText(node);
      else if (node.nodeType === Node.ELEMENT_NODE) ATTRIBUTES.forEach(name => translateAttribute(node, name));
    }
  }

  const bar = document.createElement('div');
  bar.className = 'lang-bar';
  bar.setAttribute('role', 'group');
  bar.setAttribute('aria-label', 'Language / Idioma');
  bar.setAttribute('translate', 'no');
  const buttons = LANGUAGES.map(([code, name], i) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.lang = code;
    button.textContent = name;
    button.addEventListener('click', () => {
      setLanguage(i);
      try { localStorage.setItem('language', code); } catch { /* storage blocked: lasts for this page */ }
    });
    return button;
  });
  bar.append(...buttons);

  function setLanguage(i) {
    index = i;
    document.documentElement.lang = LANGUAGES[i][0];
    buttons.forEach((button, n) => button.setAttribute('aria-pressed', n === i));
    translate(document.body);
    document.title = swap(document, 'title', document.title);
    document.dispatchEvent(new Event('sitelanguage')); // for main.js and smart-garden.js
  }

  /* Links like /smart-garden/#es open the page in that language. */
  function start() {
    const linked = LANGUAGES.findIndex(([code]) => `#${code.slice(0, 2)}` === location.hash);
    let saved = null;
    try {
      if (linked >= 0) localStorage.setItem('language', LANGUAGES[linked][0]);
      saved = localStorage.getItem('language');
    } catch { /* storage blocked */ }
    if (linked >= 0) history.replaceState(null, '', location.pathname + location.search);
    setLanguage(linked >= 0 ? linked : Math.max(0, LANGUAGES.findIndex(([code]) => code === saved)));
  }

  document.body.prepend(bar);
  start();
  window.addEventListener('hashchange', () => { if (/^#(en|es|pt)$/.test(location.hash)) start(); });
  /* The back button can restore a page as it was before the language changed. */
  window.addEventListener('pageshow', e => { if (e.persisted) start(); });

  new MutationObserver(changes => changes.forEach(({ type, target, attributeName, addedNodes }) => {
    if (type === 'childList') addedNodes.forEach(node => { if (node.isConnected) translate(node); });
    else if (target.isConnected && !(target.closest ? target : target.parentElement).closest(SKIP)) {
      if (type === 'attributes') translateAttribute(target, attributeName);
      else translateText(target);
    }
  })).observe(document.body, {
    subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRIBUTES,
  });
})();
