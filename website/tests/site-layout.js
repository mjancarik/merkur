// Run in the local preview's browser console. No test dependencies required.
(async () => {
  const frame = document.createElement('iframe');
  frame.style.cssText = 'position:fixed;top:0;left:0;height:900px;border:0';
  document.body.append(frame);
  const failures = [];
  const originalTheme = document.documentElement.dataset.theme;

  async function measure(path, theme, width) {
    frame.style.width = '1440px';
    await new Promise((resolve) => {
      frame.onload = resolve;
      frame.src = path;
    });
    const doc = frame.contentDocument;
    const root = doc.documentElement;
    for (let i = 0; root.dataset.hasHydrated !== 'true' && i < 100; i++) {
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    if (root.dataset.theme !== theme) {
      doc.querySelector('.navbar button[aria-label*="mode"]').click();
    }
    frame.style.width = `${width}px`;
    await doc.fonts.ready;
    await new Promise((resolve) => setTimeout(resolve, 400));
    if (root.dataset.theme !== theme || root.dataset.hasHydrated !== 'true') {
      throw new Error(`${path} did not hydrate in ${theme} mode`);
    }
    const navbar = doc.querySelector('.navbar');
    const footer = doc.querySelector('.footer');
    const positions = [...navbar.querySelectorAll('.navbar__brand, .navbar__link, .navbar__toggle')]
      .filter((item) => item.offsetWidth)
      .map((item) => Math.round(item.getBoundingClientRect().left));
    return {
      menu: positions.join(','),
      header: getComputedStyle(navbar).backgroundColor,
      footer: getComputedStyle(footer).backgroundColor,
      copyright: getComputedStyle(footer).color,
    };
  }

  try {
    for (const theme of ['light', 'dark']) {
      for (const width of [1440, 1024, 390]) {
        const home = await measure('/', theme, width);
        for (const path of ['/docs/intro', '/docs/plugins', '/demo']) {
          const page = await measure(path, theme, width);
          for (const key of Object.keys(home)) {
            if (page[key] !== home[key]) {
              failures.push(`${path} ${theme} ${width} ${key}: ${page[key]} vs ${home[key]}`);
            }
          }
        }
      }
    }
  } finally {
    frame.remove();
    if (document.documentElement.dataset.theme !== originalTheme) {
      document.querySelector('.navbar button[aria-label*="mode"]').click();
    }
  }
  if (failures.length) throw new Error(failures.join('\n'));
  return 'Header and footer match on all four routes in both themes at three widths.';
})();
