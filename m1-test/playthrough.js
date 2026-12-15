const { chromium } = require('playwright-core');
const SHOTS = '/workspace/hex-conquest/screenshots-m2/';
const URL = 'http://127.0.0.1:8765/';
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
  const errs = []; p.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.type() + ': ' + m.text()); }); p.on('pageerror', e => errs.push('pageerror: ' + e.message));
  let fails = 0;
  const check = (label, cond, extra) => { console.log((cond ? 'PASS ' : 'FAIL ') + label + (cond ? '' : '  -> ' + (extra === undefined ? '' : JSON.stringify(extra)))); if (!cond) { fails++; process.exitCode = 1; } };
  const st = () => p.evaluate(() => { const S = HCGame.state, h = S.hero; return { turn: S.turn, pos: h.pos, ap: h.ap, water: h.water, food: h.food, fat: h.fatigue, hp: h.health, xp: h.xp, gold: h.gold, soldiers: h.soldiers, stock: Object.fromEntries(Object.entries(h.stock).filter(e => e[1])), owned: HCGame.ownedCount(), over: S.over }; });
  const tap = k => p.click('#hit-' + k.replace(',', '\\,'), { force: true });
  const txt = sel => p.innerText(sel);
  const force = arr => p.evaluate(a => HCGame._forceDice(a), arr);
  const endTurn = async (confirm) => { await p.click('#btn-end'); if (confirm) await p.click('#btn-confirm-yes'); await p.waitForTimeout(250); };
  const begin = async () => { await p.click('#btn-begin-turn'); await p.waitForTimeout(250); };
  const fresh = async () => { await p.goto(URL); await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(300); await p.click('#btn-new'); await p.click('#btn-begin'); await p.waitForTimeout(500); };

  // ================= GAME 1: several full turns =================
  await fresh();
  let s = await st();
  check('start: turn 1, 4 AP, 7 Water, 7 Food, 3 gold', s.turn === 1 && s.ap === 4 && s.water === 7 && s.food === 7 && s.gold === 3);
  // T1: a failed goat fight on the neighbouring plains, then back home with the last AP
  await tap('1,2'); await p.waitForTimeout(700);
  await force([1, 2]); await p.click('#btn-fight'); await p.waitForTimeout(400); await p.click('#btn-continue-m');
  s = await st(); check('T1 failed fight: -1 Health, 2 Fatigue, 1 AP left', s.hp === 5 && s.fat === 2 && s.ap === 1, s);
  await tap('0,3'); await p.waitForTimeout(400);
  s = await st(); check('T1 back home on the last AP', s.pos === '0,3' && s.ap === 0 && s.water === 5, s);
  await endTurn(false);
  check('turn report opens after End Turn', await p.isVisible('#modal-report'));
  const rep1 = await txt('#modal-report');
  check('report: nothing touches the ring, so no attack', /nothing attacked/i.test(rep1), rep1);
  check('report: home +1 Gold, Food 7 → 6, plains food', /Home town: \+1 Gold/.test(rep1) && /Food 7 → 6/.test(rep1) && /Plains.*\+1 Food/.test(rep1), rep1);
  check('actions blocked while the report is open', (await p.evaluate(() => HCGame.moveInfo('1,2').reason)) === 'Finish the turn report first');
  await begin();
  s = await st(); check('T2 start: 4 AP, gold 4, Food 6, stock Food 1, Health still 5 (no passive healing)', s.turn === 2 && s.ap === 4 && s.gold === 4 && s.food === 6 && s.stock.food === 1 && s.hp === 5 && s.fat === 2, s);
  check('preview shows next upkeep', /Food 6→5/.test(await txt('#preview')));
  await p.click('[data-use="food"]'); s = await st();
  check('eat stockpiled Food: gauge 7, stock 0', s.food === 7 && !s.stock.food, s);
  check('Rest button shown at the home town', await p.isVisible('#btn-rest'));
  await p.screenshot({ path: SHOTS + '01-home-rest-turn2.png' });
  await p.click('#btn-rest'); s = await st();
  check('rest: 1 AP, Water & Food full, Fatigue 2 → 0', s.ap === 3 && s.water === 7 && s.food === 7 && s.fat === 0, s);
  // T2: claim the forest (ring 2, touches the king)
  await tap('0,2'); await p.waitForTimeout(700);
  s = await st(); check('forest is rough: 2 AP, 2 Water, 1 Fatigue', s.ap === 1 && s.water === 5 && s.fat === 1, s);
  // only 1 AP left: mission needs 2
  check('mission blocked with 1 AP', (await p.evaluate(() => HCGame.attemptInfo().reason)) === 'Needs 2 AP');
  await p.click('#btn-later');
  // Go back, rest more? no: end this turn and try the fight next turn
  await endTurn(true);
  const rep2 = await txt('#modal-report');
  check('report: forest unowned, so still no attack', /nothing attacked/i.test(rep2), rep2);
  await begin();
  s = await st(); check('T3 start: 4 AP, hero standing on the forest', s.turn === 3 && s.ap === 4 && s.pos === '0,2' && s.food === 6, s);
  await p.click('#btn-open-mission'); await force([6, 6]); await p.click('#btn-fight'); await p.waitForTimeout(500); await p.click('#btn-continue-m');
  s = await st(); check('forest claimed: owner is the player, +1 lumber, +1 XP', s.owned === 2 && s.stock.lumber === 1 && s.xp === 1 && s.ap === 2, s);
  await p.screenshot({ path: SHOTS + '02-forest-claimed-threatened.png' });
  // End turn with the hero alone on the forest. King 6+3=9 vs hero 1+1+1(forest) = 3 (Fatigue 2 so no penalty) -> hero loses 1 Health
  await force([6, 1, 1]); await endTurn(true);
  const rep3 = await txt('#modal-report');
  check('king attack on hero-held forest shown', /Hills|Plains|Forest|Mountain|Desert|Swamp|Ruins|Lake/.test(rep3) && /−1 Health/.test(rep3) && /King 1d6\+3: 6\+3 = 9 vs 2d6\+1: 1\+1\+1 = 3/.test(rep3), rep3);
  await p.screenshot({ path: SHOTS + '03-report-king-hits-hero.png' });
  await begin();
  s = await st(); console.log(JSON.stringify(s));
  check('after attack+upkeep: Health 4, +1 lumber (forest), +1 gold (home; 6 total), Food 7→6, Forest still owned', s.hp === 4 && s.stock.lumber === 2 && s.gold === 6 && s.food === 6 && s.owned === 2, s);
  // T4: leave the forest empty. First attack fails (1+3=4 vs flat 5), second succeeds (6+3=9)
  await tap('0,3'); await p.waitForTimeout(400);
  await force([1]); await endTurn(true);
  const rep4 = await txt('#modal-report');
  check('empty forest defends a flat 5 and holds against a 4', /Held\./.test(rep4) && /empty tile: flat 5/.test(rep4), rep4);
  await begin();
  s = await st(); check('forest still owned and produced again', s.owned === 2 && s.stock.lumber === 3, s);
  await force([6]); await endTurn(true);
  const rep5 = await txt('#modal-report');
  check('undefended forest falls to a 9', /Tile lost!/.test(rep5), rep5);
  await begin();
  s = await st(); check('forest lost: owned back to 1, no more lumber', s.owned === 1 && s.stock.lumber === 3, s);
  // Hunger: Food 1 and Water 0 -> both cost Health at upkeep
  await p.evaluate(() => { const h = HCGame.state.hero; h.food = 1; h.water = 0; h.health = 6; });
  await p.evaluate(() => { HCGame.save(); });
  await endTurn(true);
  const rep6 = await txt('#modal-report');
  check('report shows Food at 0 and Water at 0 each cost 1 Health', /Food is at 0: −1 Health/.test(rep6) && /Water is at 0: −1 Health/.test(rep6), rep6);
  await begin();
  s = await st(); check('Health 6 → 4 from hunger and thirst', s.hp === 4 && s.food === 0, s);
  await p.click('#btn-rest'); s = await st();
  check('resting at home refills Water and Food', s.water === 7 && s.food === 7, s);
  // Running out of Water in the field
  await p.evaluate(() => { const h = HCGame.state.hero; h.water = 1; h.ap = 4; h.fatigue = 0; });
  await tap('1,2'); await p.waitForTimeout(700); s = await st();
  check('last Water spent entering unowned plains', s.water === 0 && s.pos === '1,2', s);
  await p.click('#btn-later');
  const w0 = await p.evaluate(() => { const S = HCGame.state; return HCGame.neighbors(S.hero.pos).filter(k => S.tiles[k].owner === null && S.tiles[k].t !== 'river').map(k => HCGame.moveInfo(k).reason); });
  check('0 Water: cannot enter more unowned land', w0.length > 0 && w0.every(r => /No Water/.test(r)), w0);
  await tap('0,3'); await p.waitForTimeout(400); s = await st();
  check('0 Water: may still walk home through owned land', s.pos === '0,3', s);
  // Death by starvation ends the game
  await p.evaluate(() => { const h = HCGame.state.hero; h.food = 1; h.health = 1; h.water = 5; });
  await endTurn(true);
  check('death report shows', /Food is at 0/.test(await txt('#modal-report')));
  await begin();
  check('game-over screen with the cause', await p.isVisible('#modal-over') && /hunger/i.test(await txt('#modal-over')), await txt('#modal-over'));
  check('a dead game is not offered as Continue', await p.evaluate(() => !HCGame.hasSave()));

  // ================= GAME 2: choices, soldiers, king vs guards, refill =================
  await p.reload(); await p.waitForTimeout(300); await p.click('#btn-new'); await p.click('#btn-begin'); await p.waitForTimeout(500);
  const setup = await p.evaluate(() => {
    const S = HCGame.state, T = S.tiles, out = {};
    const quiet = t => T[t].owner === null && T[t].ring >= 3 && HCGame.defenseInfo(t).attackers === 0;
    out.mountain = Object.keys(T).find(k => T[k].t === 'mountain' && quiet(k));
    out.desert = Object.keys(T).find(k => T[k].t === 'desert' && quiet(k));
    out.hills = Object.keys(T).find(k => T[k].t === 'hills' && quiet(k));
    out.guard = '0,2';
    [out.mountain, out.desert, out.hills].forEach(k => { T[k].owner = 'player'; });
    T['0,2'].owner = 'player'; T['0,2'].soldiers = 1;
    S.hero.soldiers = 4; // at the Leadership cap (3 + 1)
    HCGame.save();
    return out;
  });
  console.log('setup', JSON.stringify(setup));
  check('found quiet mountain/desert/hills test tiles', !!(setup.mountain && setup.desert && setup.hills), setup);
  await p.evaluate(() => { HCGame.state.tiles['0,1'].troops = 1; });
  await force([6, 1, 1]); await endTurn(true);
  const rep7 = await txt('#modal-report');
  check('king beats the stationed guard: -1 soldier, tile kept', /−1 soldier/.test(rep7), rep7);
  check('mountain and desert ask which resource', await p.isVisible('#rep-upkeep [data-opt="ore"]') && await p.isVisible('#rep-upkeep [data-opt="gems"]'));
  check('Hills at the cap stations the soldier on the tile', /stationed there/.test(rep7), rep7);
  await p.click('#rep-upkeep [data-opt="ore"]'); await p.click('#rep-upkeep [data-opt="gems"]');
  await p.screenshot({ path: SHOTS + '04-report-choices-and-guard.png' });
  await begin();
  s = await st();
  const st2 = await p.evaluate(k => ({ hillsSoldiers: HCGame.state.tiles[k].soldiers, guard: HCGame.state.tiles['0,2'].soldiers }), setup.hills);
  check('picked Ore and Gems', s.stock.ore === 1 && s.stock.gems === 1, s);
  check('hero kept 4 soldiers; hills stationed 1; guard lost 1', s.soldiers === 4 && st2.hillsSoldiers === 1 && st2.guard === 0, [s, st2]);
  // next turn: previous picks are remembered; ring refill happens when turn 3 begins
  await endTurn(true);
  check('pick buttons remember the last choice', await p.evaluate(() => [...document.querySelectorAll('#rep-upkeep button.sel')].map(b => b.dataset.opt).sort().join()) === 'gems,ore');
  const troops = await p.evaluate(() => HCGame.state.tiles['0,1'].troops);
  check('ring refills to 4 troops after 2 turns', troops === 4, troops);
  await begin();
  // hero + soldiers defend: hero alone with soldiers loses a soldier first
  await p.evaluate(() => { const S = HCGame.state; S.tiles['0,2'].owner = 'player'; S.tiles['0,2'].soldiers = 0; S.hero.pos = '0,2'; S.hero.soldiers = 2; HCGame.save(); });
  await force([6, 1, 1]); await endTurn(true);
  check('hero standing with soldiers loses a soldier, not Health', /−1 soldier/.test(await txt('#modal-report')));
  await begin(); s = await st(); check('soldiers 2 → 1, then +1 from the Hills at upkeep = 2; Health unchanged', s.soldiers === 2 && s.hp === 6, s);

  // ================= M1 save migration =================
  await p.evaluate(() => {
    const S = JSON.parse(localStorage.getItem('hexconquest.save.v1'));
    S.v = 1; delete S.turnReport; delete S.pendingUpkeep; delete S.pref; delete S.deathCause;
    Object.values(S.tiles).forEach(t => { delete t.soldiers; delete t.troops; });
    localStorage.setItem('hexconquest.save.v1', JSON.stringify(S));
  });
  await p.reload(); await p.waitForTimeout(300);
  check('M1-format save is offered as Continue', await p.isVisible('#btn-continue'));
  await p.click('#btn-continue'); await p.waitForTimeout(500);
  const mig = await p.evaluate(() => ({ v: HCGame.state.v, soldiers: HCGame.state.tiles['0,3'].soldiers, troops: HCGame.state.tiles['0,1'].troops, pend: HCGame.state.pendingUpkeep.length }));
  check('M1 save migrated to v2', mig.v === 2 && mig.soldiers === 0 && mig.troops === 4 && mig.pend === 0, mig);
  await endTurn(true); await begin();
  check('migrated game plays on', (await st()).turn >= 3);
  // reload while the report is open reopens it
  await endTurn(true);
  await p.reload(); await p.waitForTimeout(300); await p.click('#btn-continue'); await p.waitForTimeout(500);
  check('reload mid-report reopens the report', await p.isVisible('#modal-report'));
  await begin();
  // garbage save is ignored cleanly
  await p.evaluate(() => localStorage.setItem('hexconquest.save.v1', '{"v":99}'));
  await p.reload(); await p.waitForTimeout(300);
  check('unknown save is ignored, game starts fresh cleanly', await p.isHidden('#btn-continue'));
  await p.setViewportSize({ width: 1280, height: 720 }); await p.waitForTimeout(200);
  console.log('console errors/warnings:', JSON.stringify(errs));
  check('no console errors', errs.length === 0, errs);
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
  await b.close();
})();