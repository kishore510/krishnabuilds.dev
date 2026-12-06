const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const b = await chromium.launch();
  const [file, out, w, h] = process.argv.slice(2);
  const p = await b.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: +(process.argv[6]||2) });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + path.resolve(file)); await p.waitForTimeout(300);
  await p.screenshot({ path: out });
  if (errs.length) console.log(errs.join('\n'));
  await b.close();
})();
