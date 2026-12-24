/* ── Crop care guides ──
   Used by crops/ and crops/other/. Each page holds its guides in full, with
   plain jump links, so it works without JavaScript. Here we upgrade it to
   tabs: one guide at a time, arrow keys, and links like /crops/#crop-basil. */
(function initCropGuides() {
  const tabList = document.getElementById('cropTabs');
  if (!tabList) return;

  const tabs = [...tabList.querySelectorAll('.crop-tab')];
  const panelsWrap = document.querySelector('.crop-panels');
  const panelOf = tab => document.getElementById(tab.dataset.crop);
  if (!tabs.length || !panelsWrap || tabs.some(tab => !panelOf(tab))) return;

  tabList.setAttribute('role', 'tablist');
  tabList.setAttribute('aria-label', 'Choose a crop');
  panelsWrap.classList.add('js-tabs');

  tabs.forEach(tab => {
    const panel = panelOf(tab);
    tab.id = `${tab.dataset.crop}-tab`;
    tab.setAttribute('role', 'tab');
    tab.setAttribute('aria-controls', panel.id);
    panel.setAttribute('role', 'tabpanel');
    panel.setAttribute('aria-labelledby', tab.id);
    panel.tabIndex = 0;
  });

  function select(tab, { focus = false } = {}) {
    tabs.forEach(t => {
      const on = t === tab;
      t.setAttribute('aria-selected', on);
      t.tabIndex = on ? 0 : -1;
      panelOf(t).hidden = !on;
    });
    if (focus) tab.focus();
  }

  const fromHash = () =>
    tabs.find(t => `#${t.dataset.crop}` === window.location.hash);

  tabs.forEach((tab, i) => {
    tab.addEventListener('click', e => {
      e.preventDefault();
      select(tab);
      history.replaceState(null, '', `#${tab.dataset.crop}`);
    });

    tab.addEventListener('keydown', e => {
      const last = tabs.length - 1;
      const next = {
        ArrowRight: tabs[i === last ? 0 : i + 1],
        ArrowDown:  tabs[i === last ? 0 : i + 1],
        ArrowLeft:  tabs[i === 0 ? last : i - 1],
        ArrowUp:    tabs[i === 0 ? last : i - 1],
        Home:       tabs[0],
        End:        tabs[last],
      }[e.key];
      if (!next) return;
      e.preventDefault();
      select(next, { focus: true });
      history.replaceState(null, '', `#${next.dataset.crop}`);
    });
  });

  /* Back/forward. */
  window.addEventListener('hashchange', () => {
    const match = fromHash();
    if (match) select(match);
  });

  const initial = fromHash();
  select(initial || tabs[0]);
  if (initial) {
    /* Opening the page on /crops/#crop-spinach. The browser scrolls to that guide
       itself once the page has loaded, and the site's smooth scrolling makes
       that a slow glide that can land the guide under the fixed navbar. So,
       just for this first jump, turn smooth scrolling off, then line the
       picker up once the browser has finished. */
    const root = document.documentElement;
    root.style.scrollBehavior = 'auto';
    tabList.scrollIntoView();
    const settle = () => setTimeout(() => {
      tabList.scrollIntoView();
      root.style.scrollBehavior = '';
    }, 150);
    if (document.readyState === 'complete') settle();
    else window.addEventListener('load', settle, { once: true });
  }
})();
