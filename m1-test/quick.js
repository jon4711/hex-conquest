const { chromium } = require('playwright-core');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
  const errs = []; p.on('console', m => { if (m.type() === 'error' || m.type()==='warning') errs.push(m.type()+': '+m.text()); }); p.on('pageerror', e => errs.push('pageerror: ' + e.message));
  await p.goto('http://127.0.0.1:8765/'); await p.evaluate(() => localStorage.clear()); await p.reload();
  await p.click('#btn-new'); console.log(await p.evaluate(()=>[...document.querySelectorAll('.screen.active')].map(e=>e.id).join(',')), JSON.stringify(errs)); await p.click('#btn-begin'); await p.waitForTimeout(800);
  await p.screenshot({ path: '/tmp/hc_board.png' });
  console.log(JSON.stringify(errs));
  await b.close();
})();