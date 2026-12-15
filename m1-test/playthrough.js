const { chromium } = require('playwright-core');
const SHOTS = '/workspace/hex-conquest/screenshots-m1/';
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
  const errs = []; p.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.type() + ': ' + m.text()); }); p.on('pageerror', e => errs.push('pageerror: ' + e.message));
  const st = () => p.evaluate(() => { const S = HCGame.state, h = S.hero; return { turn: S.turn, pos: h.pos, ap: h.ap, water: h.water, food: h.food, fat: h.fatigue, hp: h.health, xp: h.xp, gold: h.gold, stock: JSON.stringify(Object.fromEntries(Object.entries(h.stock).filter(e=>e[1]))), owned: HCGame.ownedCount(), credit: S.ownedCredit }; });
  const check = (label, cond) => { console.log((cond ? 'PASS ' : 'FAIL ') + label); if (!cond) process.exitCode = 1; };
  const tap = k => p.click('#hit-' + k.replace(',', '\\,'), { force: true });
  await p.goto('http://127.0.0.1:8765/'); await p.evaluate(() => localStorage.clear()); await p.reload();
  await p.waitForTimeout(300);
  await p.screenshot({ path: '/tmp/hc_title.png' });
  check('no Continue on fresh device', await p.isHidden('#btn-continue'));
  await p.click('#btn-new'); await p.click('#btn-begin'); await p.waitForTimeout(600);
  await p.screenshot({ path: SHOTS + '01-board-start.png' });
  let s = await st(); console.log(JSON.stringify(s));
  check('start: 4 AP, 7 Water, home 0,3', s.ap === 4 && s.water === 7 && s.pos === '0,3');
  const info = await p.evaluate(() => ({ ring: HCGame.moveInfo('0,1'), far: HCGame.moveInfo('2,-2') }));
  check('cannot enter far tile: ' + info.far.reason, !info.far.ok);
  // Move onto the unowned plains next door
  await tap('1,2'); await p.waitForTimeout(700);
  check('mission modal opened', await p.isVisible('#modal-mission'));
  s = await st(); check('move cost 1 AP / 1 Water', s.ap === 3 && s.water === 6 && s.pos === '1,2');
  await p.screenshot({ path: SHOTS + '02-mission-card.png' });
  // Force a failure: dice 1+2 + Might 3 = 6 vs 7
  await p.evaluate(() => HCGame._forceDice([1, 2]));
  await p.click('#btn-fight'); await p.waitForTimeout(600);
  s = await st(); console.log(JSON.stringify(s));
  check('failure: -1 Health, +2 Fatigue, 1 AP left, tile unclaimed', s.hp === 5 && s.fat === 2 && s.ap === 1 && s.owned === 1);
  await p.click('#btn-continue-m');
  const ai = await p.evaluate(() => HCGame.attemptInfo());
  check('retry blocked same turn: ' + ai.reason, !ai.ok);
  // End turn (confirm because AP remain)
  await p.click('#btn-end'); await p.click('#btn-confirm-yes'); await p.waitForTimeout(300);
  s = await st(); check('turn 2 with 4 AP', s.turn === 2 && s.ap === 4);
  // Retry from the panel button, force success 4+3+3=10
  await p.click('#btn-open-mission'); await p.evaluate(() => HCGame._forceDice([4, 3]));
  await p.click('#btn-fight'); await p.waitForTimeout(700);
  await p.screenshot({ path: SHOTS + '03-mission-success.png' });
  await p.click('#btn-continue-m');
  s = await st(); console.log(JSON.stringify(s));
  check('success: tile owned, +1 XP, food gauge full so stockpile food 2', s.owned === 2 && s.xp === 1 && s.stock === '{"food":2}' && s.ap === 2 && s.fat === 3);
  // Owned-tile movement: 1 AP buys 2 moves
  await tap('0,3'); await p.waitForTimeout(400); s = await st();
  check('owned move costs 1 AP + 1 Water', s.ap === 1 && s.water === 5 && s.credit === 1);
  await tap('1,2'); await p.waitForTimeout(400); s = await st();
  check('second owned move is free', s.ap === 1 && s.water === 5 && s.pos === '1,2');
  await tap('0,3'); await p.waitForTimeout(400); s = await st();
  check('third owned move costs another AP', s.ap === 0 && s.water === 4);
  // Next turn: desert (extra Water) and a two-resource choice
  await p.click('#btn-end'); await p.waitForTimeout(300);
  await tap('-1,3'); await p.waitForTimeout(700); s = await st();
  check('desert: 1 AP, 2 Water', s.ap === 3 && s.water === 2 && s.pos === '-1,3');
  await p.evaluate(() => HCGame._forceDice([6, 6]));
  await p.click('#btn-fight'); await p.waitForTimeout(500);
  check('gold/gems choice shown', await p.isVisible('#btn-choose-gold'));
  await p.click('#btn-choose-gold'); await p.click('#btn-continue-m');
  s = await st(); check('chose gold: 4 gold, 3 tiles', s.gold === 4 && s.owned === 3);
  // Forest (rough) costs 2 AP but only 1 AP left -> blocked
  const fi = await p.evaluate(() => HCGame.moveInfo('-1,2'));
  console.log('neighbor -1,2', JSON.stringify(fi));
  // Persistence
  const before = await st();
  await p.reload(); await p.waitForTimeout(300);
  check('Continue button shown after reload', await p.isVisible('#btn-continue'));
  await p.click('#btn-continue'); await p.waitForTimeout(500);
  const after = await st();
  check('state restored from localStorage', JSON.stringify(before) === JSON.stringify(after));
  await p.screenshot({ path: SHOTS + '04-board-after-claims.png' });
  // Water runs out: can't enter unowned land at 0 Water
  await p.evaluate(() => { HCGame.state.hero.water = 0; HCGame.state.hero.ap = 4; });
  const w0 = await p.evaluate(() => { const S = HCGame.state; return HCGame.neighbors(S.hero.pos).map(k => [k, S.tiles[k].owner, HCGame.moveInfo(k).reason || 'ok']); });
  console.log('at 0 water:', JSON.stringify(w0));

  // Swamp hazard + Fatigue lockout (logic checks)
  const sw = await p.evaluate(() => {
    const S = HCGame.state; S.hero.water = 7; S.hero.ap = 4; S.hero.fatigue = 0;
    const swamp = Object.keys(S.tiles).find(k => S.tiles[k].t === 'swamp' && S.tiles[k].owner === null && HCGame.neighbors(k).some(n => S.tiles[n].owner !== 'king' && S.tiles[n].t !== 'river' && S.tiles[n].t !== 'fortress'));
    const from = HCGame.neighbors(swamp).find(n => S.tiles[n].owner !== 'king' && S.tiles[n].t !== 'river' && S.tiles[n].t !== 'fortress');
    S.hero.pos = from; S.ownedCredit = 0; S.hero.fatigue = 0;
    HCGame._forceDice([1, 1]);
    const r = HCGame.move(swamp);
    const out = { swamp, fatigue: S.hero.fatigue, ap: S.hero.ap, ev: r.event };
    S.hero.fatigue = S.hero.fatigueMax;
    out.locked = HCGame.moveInfo(from).reason; out.attempt = HCGame.attemptInfo().reason;
    return out;
  });
  console.log(JSON.stringify(sw));
  check('swamp: 2 AP, +1 rough +1 failed check = 2 Fatigue', sw.fatigue === 2 && sw.ap === 2 && sw.ev && sw.ev.pass === false);
  check('full Fatigue blocks moving and missions', /tired/i.test(sw.locked) && /tired/i.test(sw.attempt));
  // TV-ish smaller viewport sanity (1280x720 scales the 1920x1080 stage)
  await p.setViewportSize({ width: 1280, height: 720 }); await p.waitForTimeout(300);
  await p.screenshot({ path: '/tmp/hc_720.png' });
  console.log('console errors/warnings:', JSON.stringify(errs));
  check('no console errors', errs.length === 0);
  await b.close();
})();