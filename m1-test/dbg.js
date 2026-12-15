const { chromium } = require('playwright-core');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
  p.on('console', m => console.log('console', m.type(), m.text(), JSON.stringify(m.location())));
  p.on('pageerror', e => console.log('pageerror', e.message));
  await p.goto('http://127.0.0.1:8765/');
  console.log(await p.evaluate(() => { try { const b=document.getElementById('btn-new'); if(!b.onclick) return 'no handler'; b.click(); return [...document.querySelectorAll('.screen')].map(e=>e.id+':'+e.className+':'+getComputedStyle(e).display).join(' | '); } catch(e) { return 'ERR '+e.message; } return [...document.querySelectorAll('.screen.active')].map(e=>e.id).join(',') + ' modal:' + document.getElementById('modal-confirm').className; }));
  await b.close();
})();