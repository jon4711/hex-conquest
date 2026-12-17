const { chromium } = require('playwright-core');
const SHOTS = '/workspace/hex-conquest/screenshots-m2/';
const SHOTS3 = '/workspace/hex-conquest/screenshots-m3/';
require('fs').mkdirSync(SHOTS3, { recursive: true });
const URL = 'http://127.0.0.1:8765/?board=quick'; // M8: the earlier checks use the ready-made board (the draft is tested in GAME 8)
const BASE = 'http://127.0.0.1:8765/';
const CUR_V = 10; // save version (review changes)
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
  // The M1/M2 checks below were written for a board where only the home town is yours. Milestone 3 starts you with 2 more towns and
  // 3 campsites (they produce every upkeep), so those legacy checks first strip the five extra structures ("baseline board").
  // The real Milestone 3 start is tested separately in GAME 3.
  // Milestone 4 draws from a shuffled 36-card deck; the legacy checks pin every draw to E1 (the goat) so their numbers stay the same.
  const fixE1 = () => p.evaluate(() => HCGame._fixMission('E1'));
  const strip = async () => { await p.evaluate(() => { const S = HCGame.state; Object.keys(S.tiles).forEach(k => { const t = S.tiles[k]; if (t.s && t.s !== 'home') { t.s = null; t.owner = null; } }); HCGame.save(); }); await p.reload(); await p.waitForTimeout(300); await p.click('#btn-continue'); await p.waitForTimeout(500); await fixE1(); };
  const fresh = async () => { await p.goto(URL); await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(300); await p.click('#btn-new'); await p.click('#btn-begin'); await p.waitForTimeout(500); await fixE1(); };

  // ================= GAME 1: several full turns =================
  await fresh(); await strip();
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
  await p.reload(); await p.waitForTimeout(300); await p.click('#btn-new'); await p.click('#btn-begin'); await p.waitForTimeout(500); await strip();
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
  check('stationed soldiers show the soldiers piece with a count on the Hills tile', await p.evaluate(k => { const e = document.getElementById('soldiers-' + k); return !!e && e.querySelector('.count').textContent === '1' && getComputedStyle(e).display !== 'none'; }, setup.hills));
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
  const mig3 = await p.evaluate(() => { const S = HCGame.state; return { color: S.color, town: S.tiles['-2,3'].s, camp: S.tiles['3,0'].s, own: S.tiles['-2,3'].owner, weapon: S.hero.gear.weapon && S.hero.gear.weapon.n }; });
  check('M1 save migrated all the way to the current version (colour, structures, gear)', mig.v === CUR_V && mig.soldiers === 0 && mig.troops === 4 && mig.pend === 0 && mig3.color === 'red' && mig3.town === 'town' && mig3.camp === 'camp' && mig3.own === 'player' && mig3.weapon === 1, [mig, mig3]);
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
  // ================= GAME 3: Milestone 3 — towns, camps, the shop, player colours, structure art =================
  const newGameColor = async c => { await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(250); await p.click('#btn-new'); await p.click('#pick-' + c); await p.click('#btn-begin'); await p.waitForTimeout(600); await fixE1(); };
  const flagAvg = () => p.evaluate(async () => {
    const img = document.getElementById('piece-0,3').querySelector('img.flag');
    if (!img.complete) await new Promise(r => { img.onload = r; });
    const cv = document.createElement('canvas'); cv.width = img.naturalWidth; cv.height = img.naturalHeight;
    const cx = cv.getContext('2d'); cx.drawImage(img, 0, 0); const d = cx.getImageData(0, 0, cv.width, cv.height).data;
    let r = 0, g = 0, b = 0, n = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) { r += d[i]; g += d[i + 1]; b += d[i + 2]; n++; }
    return { r: Math.round(r / n), g: Math.round(g / n), b: Math.round(b / n), n, w: img.getBoundingClientRect().width };
  });
  const shopOpen = async () => { await p.click('#btn-shop'); await p.waitForTimeout(200); };
  const shopClose = async () => { await p.click('#btn-shop-close'); await p.waitForTimeout(150); };
  const buy = async (act, arg) => { await p.click('#shop-cols [data-act="' + act + '"]' + (arg ? '[data-arg="' + arg + '"]' : '')); await p.waitForTimeout(120); };
  const gate = sel => p.evaluate(s => { const e = document.querySelector(s); return e ? e.disabled : null; }, sel);

  // --- the colour picker on the intro screen, and the flag in each of the six colours ---
  const COLOR_TESTS = { red: g => g.r > 1.8 * g.g && g.r > 1.8 * g.b, white: g => g.r > 150 && Math.abs(g.r - g.g) < 14 && Math.abs(g.g - g.b) < 14, blue: g => g.b > 1.5 * g.r && g.b > g.g,
    black: g => g.r < 70 && g.g < 70 && g.b < 70, green: g => g.g > 1.5 * g.r && g.g > 1.5 * g.b, purple: g => g.r > 1.4 * g.g && g.b > 1.4 * g.g };
  for (const c of Object.keys(COLOR_TESTS)) {
    await newGameColor(c);
    const av = await flagAvg();
    check('home-town flag is tinted ' + c + ' (avg rgb ' + av.r + ',' + av.g + ',' + av.b + ')', COLOR_TESTS[c](av) && av.n > 2000, av);
    check('the chosen colour is saved on the game: ' + c, (await p.evaluate(() => HCGame.state.color)) === c);
    if (c === 'red') check('flag is big enough to read from the couch (>= 55 px wide on the 1920 stage)', (await p.evaluate(() => { const e = document.querySelector('#piece-0\\,3 img.flag'); return e.offsetWidth; })) >= 55);
  }

  // --- the starting layout ---
  await newGameColor('purple');
  s = await st();
  const lay = await p.evaluate(() => { const T = HCGame.state.tiles, by = { home: [], town: [], camp: [] }; Object.keys(T).forEach(k => { if (T[k].s) by[T[k].s].push(k); });
    return { by, bad: Object.keys(T).filter(k => T[k].s && (T[k].ring <= 1 || ['ruins', 'river', 'fortress'].includes(T[k].t) || T[k].owner !== 'player' || T[k].mission)), pieces: document.querySelectorAll('#pieces .struct').length }; });
  check('layout: 1 home town, 2 towns, 3 campsites; all yours, no mission, none on ring 1 / Ruins / water / fortress', lay.by.home.length === 1 && lay.by.town.length === 2 && lay.by.camp.length === 3 && lay.bad.length === 0 && s.owned === 6, lay);
  check('a building piece is drawn on each of the 6 structure tiles', lay.pieces === 6, lay);
  check('Open the shop and Rest buttons at the home town', await p.isVisible('#btn-shop') && await p.isVisible('#btn-rest'));

  // T1: walk to the campsite next door (owned desert: 1 AP, 1 extra Water)
  await tap('-1,3'); await p.waitForTimeout(600); s = await st();
  check('moved onto the campsite: 1 AP, 2 Water (desert), no mission opened', s.pos === '-1,3' && s.ap === 3 && s.water === 5 && !(await p.isVisible('#modal-mission')), s);
  check('camp panel offers the camp shop', /Camp shop/.test(await txt('#btn-shop')) && /Campsite/.test(await txt('#tile-panel')));
  await p.evaluate(() => { const h = HCGame.state.hero; h.fatigue = 3; h.food = 3; h.gold = 3; HCGame.save(); });
  await shopOpen();
  const campRows = await p.evaluate(() => [...document.querySelectorAll('#shop-cols [data-act]')].map(b => b.dataset.act + (b.dataset.arg ? ':' + b.dataset.arg : '')));
  check('the campsite shop sells only water and food', campRows.sort().join() === 'food,water', campRows);
  await buy('water'); await buy('food'); s = await st();
  check('camp: Water refill (1 g) to full, Food ration (+1, 1 g)', s.water === 7 && s.food === 4 && s.gold === 1, s);
  await shopClose();
  await p.click('#btn-rest'); s = await st();
  check('rest at the campsite: 1 AP, Water/Food full, Fatigue 3 → 1', s.ap === 2 && s.water === 7 && s.food === 7 && s.fat === 1, s);
  await tap('-2,3'); await p.waitForTimeout(500); s = await st();
  check('walked on to the town (owned plains, 1 AP)', s.pos === '-2,3' && s.ap === 1, s);
  check('town panel offers the full shop', /Open the shop/.test(await txt('#btn-shop')));

  // --- the town shop, at the town ---
  await p.evaluate(() => { const h = HCGame.state.hero; h.gold = 40; h.health = 3; h.fatigue = 4; h.water = 2; h.food = 2; h.stock.lumber = 2; h.stock.gems = 1; HCGame.save(); });
  await shopOpen();
  const townRows = await p.evaluate(() => [...document.querySelectorAll('#shop-cols [data-act]')].map(b => b.dataset.act));
  check('town shop sells supplies, inn, soldiers, gear and the market', ['water', 'food', 'herbs', 'inn', 'hire', 'gear', 'sell', 'buy'].every(a => townRows.includes(a)), townRows);
  const rowPrice = sel => p.evaluate(s => document.querySelector(s + ' .sr-price').textContent, sel);
  check('prices: water 1, food 1, herbs 2, inn 2, soldier 3', [await rowPrice('[data-act="water"]'), await rowPrice('[data-act="food"]'), await rowPrice('[data-act="herbs"]'), await rowPrice('[data-act="inn"]'), await rowPrice('[data-act="hire"]')].join() === '1 g,1 g,2 g,2 g,3 g');
  check('gear prices with the Smith twist: weapon 4 / 9, armor 4 / 9; trinkets 5 / 10', (await p.evaluate(() => [...document.querySelectorAll('[data-act="gear"] .sr-price')].map(e => e.textContent.trim()).join())) === '4 g,9 g,4 g,9 g,5 g,5 g,10 g,10 g');
  await buy('herbs'); s = await st();
  check('healing herbs: +2 Health for 2 gold', s.hp === 5 && s.gold === 38, s);
  await buy('food'); await buy('water'); s = await st();
  check('food ration +1 (1 g) and Water refill to full (1 g)', s.food === 3 && s.water === 7 && s.gold === 36, s);
  await buy('hire'); await buy('hire'); s = await st();
  check('hire 2 soldiers at 3 gold each', s.soldiers === 2 && s.gold === 30, s);
  check('a town hires out at most 2 soldiers per turn', (await gate('[data-act="hire"]')) === true && /hired out 2/.test(await txt('#shop-cols')) , await txt('#shop-cols'));
  // gear
  await buy('gear', 'weapon:1');
  check('replacing gear asks: sell the old one or discard', await p.isVisible('#modal-sell'));
  await p.click('#btn-sell-old'); await p.waitForTimeout(150); s = await st();
  const gear1 = await p.evaluate(() => ({ w: HCGame.state.hero.weaponMight, c: HCGame.combatMight() }));
  check('+2 Might weapon bought for 9 (Smith), old +1 sold for 1: gold 30 → 22', gear1.w === 2 && gear1.c === 4 && s.gold === 22, [gear1, s]);
  check('a weaker weapon can no longer be bought', (await gate('[data-act="gear"][data-arg="weapon:0"]')) === true);
  await buy('gear', 'armor:0'); s = await st();
  check('armor (blocks 1 loss) bought for 4 with no prompt: gold 18', !(await p.isVisible('#modal-sell')) && (await p.evaluate(() => HCGame.state.hero.gear.armor.n)) === 1 && s.gold === 18, s);
  await buy('gear', 'trinket:1'); s = await st();
  check('+1 Leadership trinket (5 g) raises the soldier cap 4 → 5', s.gold === 13 && (await p.evaluate(() => HCGame.leadershipCap())) === 5, s);
  await buy('gear', 'trinket:0');
  await p.click('#btn-discard-old'); await p.waitForTimeout(150); s = await st();
  check('swap trinket to +1 Wits and discard the old one (no refund): gold 8, cap back to 4', s.gold === 8 && (await p.evaluate(() => HCGame.leadershipCap())) === 4 && (await p.evaluate(() => HCGame.witsTotal())) === 2, s);
  // market
  await buy('sell', 'lumber'); await buy('sell', 'gems'); s = await st();
  check('market: sell Lumber for 1, Gems for 3', s.gold === 12 && s.stock.lumber === 1 && !s.stock.gems, s);
  check('market does not sell Gems', (await p.evaluate(() => document.querySelectorAll('[data-act="buy"][data-arg="gems"]').length)) === 0);
  await buy('buy', 'ore'); s = await st();
  check('market: buy a resource for 2 gold', s.gold === 10 && s.stock.ore === 1, s);
  // inn
  await buy('inn'); s = await st();
  check('inn: 2 gold, uses the 1 AP rest, Water and Food full, all Fatigue cleared', s.gold === 8 && s.ap === 0 && s.fat === 0 && s.water === 7 && s.food === 7, s);
  check('inn is disabled without AP', (await gate('[data-act="inn"]')) === true);
  await p.screenshot({ path: SHOTS3 + '02-town-shop.png' });
  await shopClose();
  check('stats panel shows armor, trinket and gold', /Armor blocks 1/.test(await txt('#stats-line')) && /Trinket \+1 Wits/.test(await txt('#stats-line')) && /Gold 8/.test(await txt('#stats-line')), await txt('#stats-line'));
  check('rest button is disabled with 0 AP', (await gate('#btn-rest')) === true);
  // hire limit resets next turn; still capped by Leadership
  await endTurn(false); await begin();
  await shopOpen();
  check('hiring resets next turn (0/2) but the party is capped by Leadership', /hired here this turn 0\/2/.test(await txt('#shop-cols')), await txt('#shop-cols'));
  await p.evaluate(() => { HCGame.state.hero.gold = 30; HCGame.state.hero.soldiers = 3; HCGame.save(); });
  await shopClose(); await shopOpen();
  await buy('hire'); s = await st();
  check('Leadership cap 4: the 4th soldier joins (1 of 2 hired), then hiring stops at the cap', s.soldiers === 4 && /hired here this turn 1\/2/.test(await txt('#shop-cols')) && (await gate('[data-act="hire"]')) === true && /Leadership cap/.test(await txt('#shop-cols')), [s, await txt('#shop-cols')]);
  await shopClose();

  // --- armor blocks the loss in a fight ---
  await newGameColor('blue');
  await p.evaluate(() => { HCGame.state.hero.gear.armor = { n: 1 }; HCGame.save(); });
  await tap('1,2'); await p.waitForTimeout(700); await force([1, 2]); await p.click('#btn-fight'); await p.waitForTimeout(400);
  check('failed fight with armor: the loss is blocked (Health stays 6)', /Armor blocked 1 loss/.test(await txt('#m-gains')) && (await st()).hp === 6, await txt('#m-gains'));
  await p.click('#btn-continue-m');

  // --- a structure is +2 harder for the king to take; armor also blocks the king's hit ---
  await newGameColor('green');
  await p.evaluate(() => { const S = HCGame.state; S.tiles['0,2'].owner = 'player'; S.tiles['0,2'].s = 'camp'; HCGame.save(); });
  const di = await p.evaluate(() => HCGame.defenseInfo('0,2'));
  check('structure defense: forest +1, camp +2 → bonus 3, flat 7', di.bonus === 3 && di.fixed === 7 && !di.occupied, di);
  await force([4]); await endTurn(true);
  check('empty camp on forest: king 4+3 = 7 ties 7, the defender wins', /empty tile: flat 7/.test(await txt('#modal-report')) && /Held\./.test(await txt('#modal-report')), await txt('#modal-report'));
  await begin();
  await force([5]); await endTurn(true);
  check('king 5+3 = 8 beats the flat 7: tile lost, but the camp stays standing there', /Tile lost!/.test(await txt('#modal-report')) && (await p.evaluate(() => HCGame.state.tiles['0,2'].s)) === 'camp' && (await p.evaluate(() => HCGame.state.tiles['0,2'].owner)) === null);
  await begin();
  await p.evaluate(() => { const S = HCGame.state; S.tiles['0,2'].owner = 'player'; S.hero.pos = '0,2'; S.hero.gear.armor = { n: 1 }; S.hero.soldiers = 0; HCGame.save(); });
  await force([6, 1, 1]); await endTurn(true);
  check('hero alone on the camp: king hits but armor blocks the loss (Health unchanged)', /armor blocked the loss/i.test(await txt('#modal-report')) && /Your armor blocked/.test(await txt('#modal-report')), await txt('#modal-report'));
  await begin(); check('Health still full after the blocked hit', (await st()).hp === 6);

  // --- production from the pre-placed towns and camps, and persistence ---
  await newGameColor('purple');
  await endTurn(true);
  const repP = await txt('#modal-report');
  check('first upkeep: the setup towns and campsites do not produce yet (no pick buttons), only the home plains and home gold', (await p.evaluate(() => document.querySelectorAll('#rep-upkeep .pickrow').length)) === 0 && /second upkeep \(5 waiting\)/.test(repP), repP);
  await begin(); s = await st();
  check('first upkeep: +1 Food (home plains), +1 gold home = gold 4, no stone yet', s.stock.food === 1 && !s.stock.stone && s.gold === 4 && s.owned === 6, s);
  await endTurn(true);
  const repP2 = await txt('#modal-report');
  check('second upkeep: pick buttons for the two mountains and the desert camp', (await p.evaluate(() => document.querySelectorAll('#rep-upkeep .pickrow').length)) === 3, repP2);
  await begin(); s = await st();
  check('second upkeep: +3 Food (3 plains; 4 stocked with the first upkeep’s 1), +2 stone (2 mountains), +1 gold desert, +1 gold home = gold 6', s.stock.food === 4 && s.stock.stone === 2 && s.gold === 6 && s.owned === 6, s);
  await p.evaluate(() => { const h = HCGame.state.hero; h.gear.armor = { n: 2 }; HCGame.state.tiles['-3,1'].soldiers = 2; HCGame.save(); });
  await tap('3,0'); await p.waitForTimeout(250);
  check('stationed soldiers on a town tile show the soldiers piece with their count', await p.evaluate(() => { const e = document.getElementById('soldiers--3,1'); return !!e && e.querySelector('.count').textContent === '2'; }));
  await p.evaluate(() => { HCGame.state.hero.pos = '-3,1'; HCGame.save(); }); // for the screenshot only: stand the hero on the west town so the home-town flag is unobstructed
  await tap('3,0'); await p.waitForTimeout(400);
  await p.screenshot({ path: SHOTS3 + '01-board-towns-camps-flag.png' });
  await p.evaluate(() => { HCGame.state.hero.pos = '0,3'; HCGame.save(); });
  await tap('0,3'); await p.waitForTimeout(300);
  await p.reload(); await p.waitForTimeout(300); await p.click('#btn-continue'); await p.waitForTimeout(600);
  const per = await p.evaluate(() => ({ c: HCGame.state.color, armor: HCGame.state.hero.gear.armor.n, weapon: HCGame.state.hero.gear.weapon.n, flag: document.getElementById('piece-0,3').querySelector('img.flag').src.length > 500 }));
  check('colour, gear and structures survive a reload', per.c === 'purple' && per.armor === 2 && per.weapon === 1 && per.flag, per);

  // --- a Milestone 2 save is upgraded to Milestone 3 ---
  await p.evaluate(() => {
    const S = JSON.parse(localStorage.getItem('hexconquest.save.v1')); S.v = 2; delete S.color; delete S.order;
    Object.values(S.tiles).forEach(t => { delete t.s; delete t.hired; if (['-2,3', '-3,1', '-1,3', '3,0', '2,-3'].includes(t.q + ',' + t.r)) t.owner = null; });
    delete S.hero.gear; S.hero.weaponMight = 1;
    localStorage.setItem('hexconquest.save.v1', JSON.stringify(S));
  });
  await p.reload(); await p.waitForTimeout(300); await p.click('#btn-continue'); await p.waitForTimeout(600);
  const m2 = await p.evaluate(() => { const S = HCGame.state; return { v: S.v, color: S.color, town: S.tiles['-2,3'].s, own: S.tiles['-2,3'].owner, home: S.tiles['0,3'].s, w: S.hero.gear.weapon.n, pieces: document.querySelectorAll('#pieces .struct').length }; });
  check('M2 save upgraded to the current version (red, 6 structures, weapon kept)', m2.v === CUR_V && m2.color === 'red' && m2.town === 'town' && m2.own === 'player' && m2.home === 'home' && m2.w === 1 && m2.pieces === 6, m2);

  // --- screenshot: the home-town flag in all six colours ---
  const b2 = await b.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 2 });
  const p2 = await b2.newPage();
  for (const c of Object.keys(COLOR_TESTS)) {
    await p2.goto(URL); await p2.evaluate(() => localStorage.clear()); await p2.reload(); await p2.waitForTimeout(250);
    await p2.click('#btn-new'); await p2.click('#pick-' + c); await p2.click('#btn-begin'); await p2.waitForTimeout(600);
    await p2.evaluate(() => { document.getElementById('hero-token').style.display = 'none'; document.querySelectorAll('.badge,.town-flag,.threat').forEach(e => e.style.display = 'none'); });
    const bb = await p2.evaluate(() => { const r = document.getElementById('piece-0,3').getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
    await p2.screenshot({ path: '/tmp/flag-' + c + '.png', clip: { x: bb.x - 30, y: bb.y - 24, width: bb.w + 60, height: bb.h + 60 } });
  }
  await b2.close();
  require('child_process').execSync("python3 - <<'PY'\nfrom PIL import Image, ImageDraw, ImageFont\nnames=['red','white','blue','black','green','purple']\nims=[Image.open('/tmp/flag-%s.png'%n).convert('RGB') for n in names]\nw,h=ims[0].size\nsheet=Image.new('RGB',(w*3,h*2+0),(20,26,38))\nd=ImageDraw.Draw(sheet)\nf=ImageFont.load_default(size=34)\nfor i,(n,im) in enumerate(zip(names,ims)):\n    sheet.paste(im,((i%3)*w,(i//3)*h)); d.text(((i%3)*w+16,(i//3)*h+12),n.upper(),fill=(255,255,255),font=f,stroke_width=2,stroke_fill=(0,0,0))\nsheet.save('" + SHOTS3 + "03-home-town-flag-six-colours.png')\nPY");
  console.log('M3 screenshots written to ' + SHOTS3);


  // ================= GAME 4: Milestone 4 — the mission deck, story checks, rounds, XP =================
  const SHOTS4 = '/workspace/hex-conquest/screenshots-m4/';
  require('fs').mkdirSync(SHOTS4, { recursive: true });
  await newGameColor('red');
  await p.evaluate(() => HCGame._fixMission(null));
  const deck = await p.evaluate(() => ({ n: HCData.DECK.length, uniq: new Set(HCData.DECK).size, state: HCGame.state.deck.length, v: HCGame.state.v,
    full: HCData.DECK.every(id => { const M = HCData.MISSIONS[id]; return M.title && M.art && M.short && M.body.length && M.nodes.start.opts.length; }),
    tiers: HCData.DECK.reduce((a, id) => (a[HCData.MISSIONS[id].tier] = (a[HCData.MISSIONS[id].tier] || 0) + 1, a), {}) }));
  check('deck: 36 unique missions (18 Easy / 12 Moderate / 6 Hard, as in Appendix A), each with art, short line, full rules and choices; current save version', deck.n === 36 && deck.uniq === 36 && deck.state === 36 && deck.full && deck.v === CUR_V && deck.tiers.Easy === 18 && deck.tiers.Moderate === 12 && deck.tiers.Hard === 6, deck);
  const missingArt = await p.evaluate(async () => { const bad = []; const urls = HCData.DECK.map(id => HCData.MISSIONS[id].art).concat(['assets/cards/frame-easy.webp', 'assets/cards/frame-moderate.webp', 'assets/cards/frame-hard.webp', 'assets/cards/back-mission.webp'],
    ['action-point', 'food', 'gauge-fatigue', 'gauge-food', 'gauge-health', 'gauge-water', 'gems', 'gold', 'herbs', 'lumber', 'ore', 'stone', 'water'].map(n => 'assets/icons/' + n + '.webp'));
    for (const u of urls) { const r = await fetch(u, { method: 'HEAD' }); if (!r.ok) bad.push(u); } return bad; });
  check('all 36 paintings, 3 frames, the card back and 13 icons load', missingArt.length === 0, missingArt);
  check('icons in the sidebar: gauges, AP and gold', await p.evaluate(() => document.querySelectorAll('#gauges img.ico').length === 4 && !!document.querySelector('#ap-label img.ico') && !!document.querySelector('#stats-line img.ico')));
  // a random draw comes off the deck
  // an unowned land tile with no card yet next to the hero; if none, the hero is first placed on an owned tile next to one
  const free = () => p.evaluate(() => { const S = HCGame.state, h = S.hero;
    const cand = Object.keys(S.tiles).sort().filter(k => S.tiles[k].owner === null && !S.tiles[k].mission && !HCData.TERRAIN[S.tiles[k].t].water);
    const k = cand.find(c => HCGame.isAdjacent(h.pos, c) && HCGame.moveInfo(c).ok); if (k) return k;
    for (const c of cand) { const n = Object.keys(S.tiles).sort().find(x => S.tiles[x].owner === 'player' && HCGame.isAdjacent(x, c)); if (n) { h.pos = n; HCGame.save(); if (HCGame.moveInfo(c).ok) return c; } }
    return null; });
  const topUp = () => p.evaluate(() => { const h = HCGame.state.hero; h.ap = 5; h.water = h.waterMax; h.food = h.foodMax; h.fatigue = 0; HCGame.save(); });
  let k4 = await free(); await tap(k4); await p.waitForTimeout(900);
  const drawn = await p.evaluate(k => ({ m: HCGame.state.tiles[k].mission, deck: HCGame.state.deck.length, title: document.getElementById('m-title').textContent }), k4);
  check('a random card is drawn off the deck and shown in its frame', drawn.m && drawn.deck === 35 && drawn.title === (await p.evaluate(id => HCData.MISSIONS[id].title, drawn.m)), drawn);
  await p.click('#btn-later');
  // --- E11: a story card with a choice of checks ---
  await p.evaluate(() => { HCGame._fixMission('E11'); const S = HCGame.state; S.hero.pos = '0,3'; S.hero.water = 3; S.hero.ap = 5; HCGame.save(); });
  await tap('0,3'); k4 = await free(); await tap(k4); await p.waitForTimeout(900);
  const card = await p.evaluate(() => ({ t: document.getElementById('m-title').textContent, b: document.getElementById('m-badge').textContent, s: document.getElementById('m-short').textContent, full: document.getElementById('m-text').innerText, frame: document.getElementById('m-frame').src }));
  check('card shows title, badge and short rules; the full rules sit in the side panel', card.t === 'The Tainted Water' && card.b === 'Easy · 7' && /Wits or Endurance/.test(card.s) && /Endurance check vs 7/.test(card.full) && card.full.length > 300 && /frame-easy/.test(card.frame), card);
  await p.click('#btn-fight'); await p.waitForTimeout(300);
  check('attempt (−2 AP) lists the card choices with odds', (await p.isVisible('#m-opt-0')) && /Wits check vs 7/.test(await txt('#m-opt-0')) && /\/36/.test(await txt('#m-opt-1')) && (await p.isHidden('#btn-later')));
  await p.waitForTimeout(500);
  await p.screenshot({ path: SHOTS4 + '01-mission-card-side-panel.png' });
  await force([6, 5]); await p.click('#m-opt-0'); await p.waitForTimeout(400);
  s = await st();
  check('Wits check passes: tile claimed, +1 XP, Water refilled to full', s.xp === 1 && s.water === 7 && (await p.evaluate(k => HCGame.state.tiles[k].owner, k4)) === 'player' && /Success/.test(await txt('#m-banner')), s);
  await p.click('#btn-continue-m'); await p.waitForTimeout(200);
  check('mission modal closed after Continue', await p.isHidden('#modal-mission'));
  // --- M1: a Moderate fight in rounds (soldiers first), save mid-fight, retreat ---
  await p.evaluate(() => { HCGame._fixMission('M1'); const h = HCGame.state.hero; h.soldiers = 3; HCGame.save(); }); await topUp();
  k4 = await free(); const fromK = (await st()).pos; await tap(k4); await p.waitForTimeout(900);
  check('Moderate card in the moderate frame, badge Moderate · 10', /frame-moderate/.test(await p.getAttribute('#m-frame', 'src')) && (await txt('#m-badge')) === 'Moderate · 10');
  await p.click('#btn-fight'); await p.waitForTimeout(300);
  check('fight in rounds: roll button, no retreat before the first roll, +1 Fatigue', (await txt('#btn-roll')) === 'Roll round 1' && (await p.isHidden('#btn-retreat')) && (await st()).fat === 1);
  await force([1, 1]); await p.click('#btn-roll'); await p.waitForTimeout(300);
  s = await st(); check('round 1 miss: −1 soldier (soldiers first), Health untouched; press on or retreat', s.soldiers === 2 && s.hp === 6 && (await p.isVisible('#btn-retreat')) && /Press on/.test(await txt('#btn-roll')), s);
  await force([1, 2]); await p.click('#btn-roll'); await p.waitForTimeout(700);
  s = await st(); check('round 2 miss: −1 more soldier', s.soldiers === 1 && s.hp === 6, s);
  await p.screenshot({ path: SHOTS4 + '02-multi-round-combat.png' });
  await p.reload(); await p.waitForTimeout(300); await p.click('#btn-continue'); await p.waitForTimeout(700);
  check('reload mid-fight: the fight reopens at round 3', (await p.isVisible('#modal-mission')) && /round 3/.test(await txt('#btn-roll')) && (await p.evaluate(() => document.querySelectorAll('.f-rounds li').length)) === 2);
  check('actions blocked while a mission is open', (await p.evaluate(() => HCGame.moveInfo('0,3').reason)) === 'Finish the mission first' && (await p.evaluate(() => HCGame.restInfo().ok)) === false);
  await p.click('#btn-retreat'); await p.waitForTimeout(300);
  s = await st();
  check('retreat: back to the tile you came from, tile unclaimed, Fatigue 2 (fight + failure)', s.pos === fromK && s.fat === 2 && (await p.evaluate(k => HCGame.state.tiles[k].owner, k4)) === null && /retreated/i.test(await txt('#m-banner')), s);
  await p.click('#btn-continue-m');
  check('a failed mission cannot be retried this turn', await p.evaluate(k => { HCGame.state.hero.pos = k; const r = HCGame.attemptInfo(); HCGame.state.hero.pos = HCGame.state.hero.from; return /next turn/i.test(r.reason || ''); }, k4));
  // win in round 2
  await p.evaluate(() => { HCGame._fixMission('M1'); HCGame.state.hero.soldiers = 2; HCGame.save(); }); await topUp();
  k4 = await free(); await tap(k4); await p.waitForTimeout(900);
  const g0 = (await st()).gold;
  await p.click('#btn-fight'); await force([1, 1]); await p.click('#btn-roll'); await p.waitForTimeout(200); await force([6, 6]); await p.click('#btn-roll'); await p.waitForTimeout(300);
  s = await st(); const m1res = await p.evaluate(() => HCGame.state.enc.done);
  check('M1 won in round 2: round-1 miss cost a soldier, +2 XP, camp gold +3, tile claimed', m1res.losses.includes('Round 1: −1 soldier') && s.xp === 3 && s.gold === g0 + 3 && (await p.evaluate(k => HCGame.state.tiles[k].owner, k4)) === 'player', [s, m1res]);
  await p.click('#btn-continue-m');
  // --- H4: Hard losses (2 per miss), armor budget per fight, spill into Health ---
  await p.evaluate(() => { HCGame._fixMission('H4'); const h = HCGame.state.hero; h.soldiers = 1; h.gear.armor = { n: 1 }; h.health = 6; HCGame.save(); }); await topUp();
  k4 = await free(); await tap(k4); await p.waitForTimeout(900);
  await p.click('#btn-fight'); await p.waitForTimeout(200);
  check('H4 has a fight and a walk-away option, fight costs 2 per miss', /2 soldiers/.test(await txt('#m-opt-0')) && /Walk away/.test(await txt('#m-opt-1')));
  await p.click('#m-opt-0'); await p.waitForTimeout(200);
  await force([1, 1]); await p.click('#btn-roll'); await p.waitForTimeout(200);
  s = await st(); check('Hard miss 1: armor blocks 1 loss, the other costs the soldier', s.soldiers === 0 && s.hp === 6 && /Armor blocked 1 loss/.test(await txt('.f-rounds')), s);
  await force([1, 1]); await p.click('#btn-roll'); await p.waitForTimeout(200);
  s = await st(); check('Hard miss 2: armor spent for this fight, no soldiers: −2 Health', s.hp === 4, s);
  await force([6, 6]); await p.click('#btn-roll'); await p.waitForTimeout(300);
  for (let i = 0; i < 2 && !(await p.isVisible('#btn-choose-weapon')); i++) { if (await p.isVisible('#m-choice-btns button')) { await p.click('#m-choice-btns button'); await p.waitForTimeout(150); } } // a Mountain/Desert asks for its resource first
  check('H4 won: the artifact asks for a slot, Continue waits for the choice', (await p.isVisible('#btn-choose-weapon')) && (await p.isDisabled('#btn-continue-m')));
  await p.click('#btn-choose-weapon'); await p.waitForTimeout(200);
  s = await st(); check('artifact equipped as a +2 Might weapon, +3 XP', (await p.evaluate(() => HCGame.state.hero.gear.weapon.n)) === 2 && s.xp === 6 && (await p.isEnabled('#btn-continue-m')), s);
  await p.click('#btn-continue-m');
  // walk away
  await p.evaluate(() => HCGame._fixMission('H4')); await topUp();
  k4 = await free(); await tap(k4); await p.waitForTimeout(900);
  await p.click('#btn-fight'); await p.click('#m-opt-1'); await p.waitForTimeout(200);
  s = await st(); check('walk away: no loss, the mission stays on the tile, AP spent', s.ap === 1 && (await p.evaluate(k => HCGame.state.tiles[k].mission, k4)) === 'H4' && /walked away/i.test(await txt('#m-banner')), s);
  await p.click('#btn-continue-m');
  // --- XP screen ---
  await p.waitForTimeout(200);
  check('Spend XP button appears with 6 XP', /Spend XP/.test(await txt('#btn-xp')));
  await p.click('#btn-xp'); await p.waitForTimeout(300);
  await p.screenshot({ path: SHOTS4 + '03-xp-screen.png' });
  const might0 = await p.evaluate(() => HCGame.state.hero.stats.might);
  await p.click('#xp-might'); await p.click('#xp-pathfinder'); await p.waitForTimeout(200);
  const xp = await p.evaluate(() => ({ xp: HCGame.state.hero.xp, m: HCGame.state.hero.stats.might, pf: HCGame.state.hero.perks.pathfinder, dis: document.getElementById('xp-wits').disabled }));
  check('XP: 3 XP → +1 Might, 3 XP → Pathfinder, then nothing affordable', xp.xp === 0 && xp.m === might0 + 1 && xp.pf === true && xp.dis, xp);
  await p.click('#btn-xp-close');
  const pf = await p.evaluate(() => { const S = HCGame.state, h = S.hero; h.ap = 5; const k = Object.keys(S.tiles).find(k => HCGame.isAdjacent(h.pos, k) && HCData.TERRAIN[S.tiles[k].t].rough && HCGame.moveInfo(k).ok);
    if (!k) return null; const a = HCGame.moveInfo(k).ap; h.perks.pathfinder = false; const b = HCGame.moveInfo(k).ap; h.perks.pathfinder = true; return { k, a, b }; });
  check('Pathfinder: rough terrain costs no extra AP', !pf || pf.b - pf.a === 1, pf);
  // --- a Milestone 3 save is upgraded to Milestone 4 ---
  await p.evaluate(() => {
    const S = JSON.parse(localStorage.getItem('hexconquest.save.v1')); S.v = 3; delete S.deck; delete S.choices; delete S.enc; delete S.recruits; delete S.hero.perks; delete S.hero.blessing; delete S.hero.from;
    S.pendingChoice = { tile: S.hero.pos, options: ['stone', 'gold'] };
    localStorage.setItem('hexconquest.save.v1', JSON.stringify(S));
  });
  await p.reload(); await p.waitForTimeout(300); await p.click('#btn-continue'); await p.waitForTimeout(700);
  const m3 = await p.evaluate(() => { const S = HCGame.state, used = new Set(Object.values(S.tiles).filter(t => t.mission).map(t => t.mission)).size; return { v: S.v, deck: S.deck.length, used, ch: S.choices.length, perks: !!S.hero.perks }; });
  check('M3 save upgraded to the current version: deck rebuilt without placed cards, old resource choice kept', m3.v === CUR_V && m3.deck === 36 - m3.used && m3.ch === 1 && m3.perks, m3);
  check('the carried-over choice is offered on load', await p.isVisible('#btn-choose-stone'));
  await p.click('#btn-choose-stone'); await p.waitForTimeout(200);
  check('choice resolved, modal closes', (await p.isHidden('#modal-mission')) && (await p.evaluate(() => HCGame.state.hero.stock.stone)) >= 1);
  console.log('M4 screenshots written to ' + SHOTS4);


  // ================= GAME 5: Milestone 5 — detached units, garrison fights, unexplored tiles, buildings =================
  const SHOTS5 = '/workspace/hex-conquest/screenshots-m5/';
  require('fs').mkdirSync(SHOTS5, { recursive: true });
  // End the turn with every king attack forced to fail (king die 1 vs empty, 6+6 for guarded tiles), except tiles in kd (king die per tile).
  const safeEnd = async kd => {
    await p.evaluate(kd => { const S = HCGame.state, out = [];
      Object.keys(S.tiles).sort().filter(k => S.tiles[k].ring === 1 && S.tiles[k].owner === 'king').forEach(rk => HCGame.neighbors(rk).sort().forEach(k => {
        const t = S.tiles[k]; if (t.owner !== 'player') return; out.push(kd && kd[k] ? kd[k] : 1); if (t.soldiers > 0 || S.hero.pos === k) out.push(6, 6); }));
      HCGame._clearDice(); HCGame._forceDice(out); }, kd || null);
    await endTurn(true);
  };
  const tp = k => p.evaluate(k => { const S = HCGame.state; S.hero.pos = k; S.hero.ap = 5; S.hero.water = S.hero.waterMax; S.hero.fatigue = 0; HCGame.save(); }, k);
  const T5 = k => p.evaluate(k => { const t = HCGame.state.tiles[k]; return { owner: t.owner, s: t.s, p: t.p, soldiers: t.soldiers, uap: t.uap, unexplored: t.unexplored, reward: t.reward, mission: t.mission }; }, k);
  await newGameColor('green');
  await p.evaluate(() => { const h = HCGame.state.hero; h.soldiers = 4; h.stock.lumber = 20; h.stock.stone = 20; h.stock.ore = 10; h.ap = 5; HCGame.save(); });
  await tap('0,3'); await p.waitForTimeout(200);
  check('new games are the current save version with the M5 tile fields', await p.evaluate(() => HCGame.state.v === 10 && HCGame.state.tiles['0,3'].p === null && HCGame.state.tiles['0,3'].uap === 0));
  // --- leave and take soldiers ---
  await p.click('#btn-leave-1'); let t5 = await T5('0,3'); s = await st();
  check('Leave 1: party 3, a 1-soldier unit on the home town with 0 AP this turn', s.soldiers === 3 && t5.soldiers === 1 && t5.uap === 0, [s, t5]);
  await p.click('#btn-take'); s = await st(); check('Take: the soldier rejoins the party', s.soldiers === 4 && (await T5('0,3')).soldiers === 0, s);
  await p.click('#btn-leave-all'); t5 = await T5('0,3');
  check('Leave all: a 4-soldier unit; it marched with the hero, so Move unit waits for next turn', t5.soldiers === 4 && (await p.isDisabled('#btn-unit')) && (await p.isVisible('#soldiers-0\\,3')), t5);
  await safeEnd(); await begin();
  t5 = await T5('0,3'); check('next turn: the unit has 2 AP', t5.uap === 2, t5);
  // --- moving a unit over owned tiles (1 AP buys 2 owned moves) ---
  await p.click('#btn-unit'); await p.waitForTimeout(200);
  check('unit mode: AP badges around the unit', (await p.evaluate(() => document.querySelectorAll('.badge.unit').length)) >= 2);
  await tap('-1,3'); await p.waitForTimeout(200);
  t5 = await T5('-1,3'); check('unit moves to the camp for 1 AP (unit AP 1 left)', t5.soldiers === 4 && t5.uap === 1 && (await T5('0,3')).soldiers === 0, t5);
  await tap('0,3'); await p.waitForTimeout(200);
  t5 = await T5('0,3'); check('second owned move on the same AP is free', t5.soldiers === 4 && t5.uap === 1, t5);
  await p.waitForTimeout(300);
  await p.screenshot({ path: SHOTS5 + '02-soldier-unit-moving.png' });
  // --- garrison fight: 1d6 + soldiers vs 7 ---
  await force([3]); await tap('1,2'); await p.waitForTimeout(400);
  t5 = await T5('1,2');
  check('garrison won (3 + 4 soldiers = 7 vs 7): plains claimed, unexplored marker, no mission drawn', t5.owner === 'player' && t5.unexplored && !t5.mission && t5.soldiers === 4 && t5.uap === 0, t5);
  check('garrison result shown, with the unexplored marker on the board', (await p.isVisible('#modal-garrison')) && /Won/.test(await txt('#gar-banner')) && /1d6 \(3\) \+ 4 soldiers = 7/.test(await txt('#gar-math')) && (await p.isVisible('#unexp-1\\,2')));
  await p.waitForTimeout(500); await p.screenshot({ path: SHOTS5 + '03-garrison-fight.png' });
  await p.click('#btn-garrison-ok');
  // --- hero visits the unexplored tile: mission for the reward only ---
  await p.evaluate(() => { HCGame.state.hero.ap = 5; HCGame.save(); });
  await tap('1,2'); await p.waitForTimeout(900);
  t5 = await T5('1,2');
  check('hero’s first visit: marker gone, the card is drawn for the reward only', !t5.unexplored && t5.reward && t5.mission === 'E1' && (await p.isVisible('#modal-mission')), t5);
  await force([1, 1]); await p.click('#btn-fight'); await p.waitForTimeout(300); // E1 is a single roll: it rolls at once
  check('reward-only mission failed (1+1+Might vs 7)', /Failed/.test(await txt('#m-banner')));
  await p.click('#btn-continue-m'); await p.waitForTimeout(200);
  t5 = await T5('1,2'); check('failing the reward-only mission does not cost the tile', t5.owner === 'player' && t5.reward, t5);
  await p.evaluate(() => HCGame._clearDice());
  // --- buildings: house via the Build window ---
  const cap0 = await p.evaluate(() => HCGame.leadershipCap()), ap0 = (await st()).ap;
  await p.click('#btn-build'); await p.waitForTimeout(200);
  check('Build window lists all 7 buildings; mine is only for Mountains', (await p.evaluate(() => document.querySelectorAll('#build-opts .build-opt').length)) === 7 && (await p.isDisabled('#build-mine')) && /Only on Mountain/.test(await txt('#build-mine')));
  await p.click('#build-house'); await p.waitForTimeout(200);
  s = await st(); t5 = await T5('1,2');
  check('House: 1 AP + 2 lumber, Leadership cap +1', t5.s === 'house' && s.ap === ap0 - 1 && s.stock.lumber === 18 && (await p.evaluate(() => HCGame.leadershipCap())) === cap0 + 1 && (await p.isVisible('#piece-1\\,2')), [s, t5]);
  check('one structure per tile: no watchtower next to the house', /already has a house/.test(await p.evaluate(() => HCGame.buildInfo('watchtower').reason)));
  // --- next turn: garrison loss and a split unit's win ---
  await safeEnd(); await begin();
  const tgt = await p.evaluate(() => { const S = HCGame.state; return HCGame.neighbors('1,2').sort().find(k => { const t = S.tiles[k], T = HCData.TERRAIN[t.t]; return t.owner === null && !T.water && !T.rough && t.t !== 'ruins' && !t.s && !t.mission; }) || HCGame.neighbors('1,2').sort().find(k => { const t = S.tiles[k], T = HCData.TERRAIN[t.t]; return t.owner === null && !T.water && t.t !== 'ruins' && !t.s && !t.mission; }); });
  const tgtAP = await p.evaluate(k => HCGame.unitMoveInfo('1,2', k, 1).ap, tgt);
  await tap('1,2'); await p.waitForTimeout(200);
  await p.click('#btn-unit'); await p.click('#btn-unit-less'); await p.click('#btn-unit-less'); await p.click('#btn-unit-less');
  check('split the unit: move 1 of 4', (await txt('#unit-n')) === '1');
  await force([1]); await tap(tgt); await p.waitForTimeout(300);
  t5 = await T5(tgt);
  check('garrison lost (1 + 1 = 2 vs 7): −1 soldier, tile stays unclaimed', t5.owner === null && (await T5('1,2')).soldiers === 3 && /Lost/.test(await txt('#gar-banner')), [t5, await T5('1,2')]);
  await p.click('#btn-garrison-ok');
  await p.evaluate(() => { const t = HCGame.state.tiles['1,2']; t.uap = 2; HCGame.save(); }); // the unit that stayed still has its 2 AP
  await tap('1,2'); await p.click('#btn-unit'); await p.click('#btn-unit-less'); await p.click('#btn-unit-less');
  await force([6]); await tap(tgt); await p.waitForTimeout(300);
  t5 = await T5(tgt);
  check('a 1-soldier unit wins 6 + 1 = 7: claimed, unexplored, unit AP ' + (2 - tgtAP), t5.owner === 'player' && t5.unexplored && t5.soldiers === 1 && t5.uap === 2 - tgtAP, t5);
  await p.click('#btn-garrison-ok');
  // --- what soldiers alone cannot do ---
  const blocks = await p.evaluate(() => {
    const S = HCGame.state, out = {};
    const nextTo = test => { for (const k of Object.keys(S.tiles).sort()) { if (!test(S.tiles[k])) continue; const n = HCGame.neighbors(k).find(x => { const t = S.tiles[x]; return t.ring !== 1 && t.t !== 'fortress' && !HCData.TERRAIN[t.t].water && x !== S.hero.pos; }); if (n) return [n, k]; } return null; };
    const probe = (pair) => { const [n, k] = pair, t = S.tiles[n], keep = { o: t.owner, s: t.soldiers, a: t.uap }; t.owner = 'player'; t.soldiers = 2; t.uap = 2; const r = HCGame.unitMoveInfo(n, k).reason; t.owner = keep.o; t.soldiers = keep.s; t.uap = keep.a; return r; };
    out.ruins = probe(nextTo(t => t.t === 'ruins' && t.owner === null));
    out.water = probe(nextTo(t => HCData.TERRAIN[t.t].water && t.owner === null));
    S.tiles['-2,3'].owner = null; out.city = probe(nextTo(t => t.s === 'town' && t.owner === null)); S.tiles['-2,3'].owner = 'player';
    out.king = probe(nextTo(t => t.ring === 1 && t.owner === 'king' && !HCData.TERRAIN[t.t].water));
    return out; });
  check('soldiers alone cannot take Ruins or cities or cross water without a bridge (from M6 they may attack a ring tile)', blocks.ruins === 'Soldiers alone cannot claim Ruins' && blocks.city === 'Soldiers alone cannot take a city' && /bridge/.test(blocks.water) && blocks.king === undefined, blocks);
  // --- watchtower + lumber camp on a forest next to the camp and the west town, mine on the mountain town ---
  await p.evaluate(() => { const t = HCGame.state.tiles['-1,2']; t.owner = 'player'; t.mission = null; HCGame.save(); });
  await tp('-1,2'); await tap('-1,2');
  const bw = await p.evaluate(() => [HCGame.build('lumber').ok, HCGame.build('watchtower').ok]);
  const dv = await p.evaluate(() => ({ f: HCGame.defenseInfo('-1,2'), camp: HCGame.defenseInfo('-1,3').bonus, town: HCGame.defenseInfo('-2,3').bonus, home: HCGame.defenseInfo('0,3').bonus }));
  check('lumber camp + watchtower on one forest (one production building + one structure)', bw[0] && bw[1] && (await T5('-1,2')).p === 'lumber' && (await T5('-1,2')).s === 'watchtower', bw);
  check('watchtower: forest +1 terrain +2 building +2 tower = +5; neighbours get +2 (camp 2+2, town 2+2); the home town, not next to it, stays +2', dv.f.bonus === 5 && dv.camp === 4 && dv.town === 4 && dv.home === 2, dv);
  check('third building on the forest is refused', await p.evaluate(() => /already has a lumber camp/.test(HCGame.buildInfo('lumber').reason) && /already has a watchtower/.test(HCGame.buildInfo('house').reason)));
  await tp('-3,1'); await tap('-3,1');
  check('mine on the mountain town', await p.evaluate(() => HCGame.build('mine').ok && HCGame.state.tiles['-3,1'].p === 'mine'));
  // --- fortress ---
  const fk = await p.evaluate(() => { const S = HCGame.state; return Object.keys(S.tiles).sort().find(k => { const t = S.tiles[k], T = HCData.TERRAIN[t.t]; return t.owner === null && t.ring >= 2 && !T.water && t.t !== 'ruins' && !t.s && !t.mission && !HCGame.neighbors(k).some(n => S.tiles[n].ring === 1); }); });
  await p.evaluate(k => { const S = HCGame.state; S.tiles[k].owner = 'player'; S.hero.stock.stone = 10; S.hero.stock.ore = 2; HCGame.save(); }, fk);
  await tp(fk); await tap(fk);
  const fort = await p.evaluate(k => { const S = HCGame.state, r = HCGame.build('fortress'); S.hero.health = 3; S.hero.ap = 5; return { ok: r.ok, d: HCGame.defenseInfo(k).parts, stone: S.hero.stock.stone, ore: S.hero.stock.ore }; }, fk);
  check('fortress: 4 stone + 2 ore, +4 defense on top of the +2 building', fort.ok && fort.d.fortress === 4 && fort.d.structure === 2 && fort.stone === 6 && fort.ore === 0, fort);
  await tap(fk); await p.click('#btn-rest'); s = await st();
  check('resting at your fortress fully heals the hero', s.hp === 6, s);
  await p.evaluate(() => { HCGame.state.hero.gold = 20; HCGame.state.hero.soldiers = 0; HCGame.save(); });
  await tap(fk); await p.click('#btn-shop'); await p.waitForTimeout(200);
  await p.click('[data-act="hire"]'); await p.click('[data-act="hire"]');
  check('fortress hires 2 soldiers a turn (3 gold each), then stops', (await st()).soldiers === 2 && (await st()).gold === 14 && (await p.isDisabled('[data-act="hire"]')) && /hired out 2/.test(await txt('#shop-cols')));
  await p.click('#btn-shop-close');
  // --- boat and bridge ---
  const wb = await p.evaluate(() => { const S = HCGame.state; for (const w of Object.keys(S.tiles).sort()) { const t = S.tiles[w]; if (!HCData.TERRAIN[t.t].water || t.owner) continue;
    const l = HCGame.neighbors(w).sort().find(x => { const u = S.tiles[x], T = HCData.TERRAIN[u.t]; return !T.water && u.ring >= 2 && !u.s && !u.p && u.t !== 'ruins' && !HCGame.neighbors(x).some(n => S.tiles[n].ring === 1); }); if (l) return { w, l }; } return null; });
  await p.evaluate(o => { const S = HCGame.state; S.tiles[o.l].owner = 'player'; S.tiles[o.l].mission = null; S.hero.soldiers = 2; HCGame.save(); }, wb);
  await tp(wb.l); await tap(wb.l);
  check('no boat yet: the hero cannot enter water', /Needs a boat/.test(await p.evaluate(w => HCGame.moveInfo(w).reason, wb.w)));
  check('boat built on the shore (2 lumber)', await p.evaluate(() => HCGame.build('boat').ok));
  check('the boat carries only the hero', /only the hero/.test(await p.evaluate(w => HCGame.moveInfo(w).reason, wb.w)));
  await tap(wb.l); await p.click('#btn-leave-all');
  check('hero alone can take the boat onto the water', await p.evaluate(w => HCGame.moveInfo(w).ok, wb.w));
  check('soldiers cannot follow without a bridge', /bridge/.test(await p.evaluate(o => { const t = HCGame.state.tiles[o.l]; t.uap = 2; return HCGame.unitMoveInfo(o.l, o.w).reason; }, wb)));
  await tap(wb.w); await p.waitForTimeout(900);
  check('entering unclaimed water by boat draws its mission', (await p.isVisible('#modal-mission')) && (await st()).pos === wb.w);
  await p.click('#btn-later');
  await p.evaluate(w => { const S = HCGame.state; S.tiles[w].owner = 'player'; S.hero.ap = 5; HCGame.save(); }, wb.w); // (as if the lake mission was won)
  await tap(wb.w);
  check('bridge built on the water tile (2 lumber + 1 stone)', await p.evaluate(() => HCGame.build('bridge').ok));
  check('soldiers can now cross onto the bridge', await p.evaluate(o => HCGame.unitMoveInfo(o.l, o.w).ok, wb));
  // --- production buildings at upkeep ---
  const before = (await st()).stock;
  await safeEnd({ '-1,2': 5 });
  const repM5 = await txt('#modal-report');
  check('watchtower: king 5+3 = 8 vs the empty forest’s flat 4+5 = 9 — held', /4 troops|Held/.test(repM5) && (await T5('-1,2')).owner === 'player' && /Held/.test(repM5), repM5);
  check('lumber camp: the forest makes 2 lumber', /Forest: \+2 Lumber \(lumber camp \+1\)/.test(repM5), repM5);
  await p.click('#rep-upkeep button[data-tile="-3,1"][data-opt="stone"]');
  await begin();
  const after = (await st()).stock;
  check('mine: the mountain town gives 2 stone', after.stone - before.stone >= 2 && /Mountain: \+2 Stone \(mine \+1\)/.test(await p.evaluate(() => HCGame.state.turnReport.upkeep.production.join('|'))), [before, after]);
  // --- screenshot: buildings on the board ---
  await p.evaluate(k => { HCGame.state.hero.pos = k; HCGame.state.hero.ap = 0; HCGame.save(); }, fk); // hero on his fortress, out of the way; 0 AP so no move badges
  await tap(fk); await tap(fk); await p.waitForTimeout(400);
  await p.evaluate(() => document.querySelectorAll('.badge').forEach(e => e.style.display = 'none'));
  const pieces = await p.evaluate(() => ({ prod: document.querySelectorAll('#pieces .prod').length, st: [...document.querySelectorAll('#pieces .struct')].map(e => e.className.split(' ').pop()).sort().join(','), un: document.querySelectorAll('#pieces .unexp').length, so: document.querySelectorAll('#pieces .sold').length }));
  check('board shows every new building piece, the unexplored marker and soldier units', pieces.prod === 2 && ['house', 'boat', 'bridge', 'watchtower', 'fortress'].every(x => pieces.st.includes(x)) && pieces.un === 1 && pieces.so >= 2, pieces);
  await p.screenshot({ path: SHOTS5 + '01-buildings-on-board.png' });
  // --- reload keeps everything; a Milestone 4 save is upgraded ---
  await p.reload(); await p.waitForTimeout(300); await p.click('#btn-continue'); await p.waitForTimeout(600);
  check('buildings, units and markers survive a reload', (await T5('-1,2')).s === 'watchtower' && (await T5(tgt)).unexplored && (await p.evaluate(() => document.querySelectorAll('#pieces .prod').length)) === 2);
  await p.evaluate(() => { const S = JSON.parse(localStorage.getItem('hexconquest.save.v1')); S.v = 4; Object.values(S.tiles).forEach(t => { delete t.p; delete t.unexplored; delete t.reward; delete t.uap; delete t.ucr; if (t.s && !['home', 'town', 'camp'].includes(t.s)) t.s = null; }); localStorage.setItem('hexconquest.save.v1', JSON.stringify(S)); });
  await p.reload(); await p.waitForTimeout(300); await p.click('#btn-continue'); await p.waitForTimeout(600);
  const m4s = await p.evaluate(() => { const S = HCGame.state, t = S.tiles['1,2']; return { v: S.v, p: S.tiles['0,2'].p, u: t.unexplored, uap: t.uap, sold: t.soldiers }; });
  check('M4 save upgraded to the current version: new fields, stationed soldiers get their 2 AP', m4s.v === CUR_V && m4s.p === null && m4s.u === false && m4s.uap === (m4s.sold > 0 ? 2 : 0), m4s);
  console.log('M5 screenshots written to ' + SHOTS5);

  // ================= GAME 6: Milestone 6 — the ring, the king, winning and losing =================
  const SHOTS6 = '/workspace/hex-conquest/screenshots-m6/';
  require('fs').mkdirSync(SHOTS6, { recursive: true });
  const B6 = () => p.evaluate(() => HCGame.battleView());
  const AI = k => p.evaluate(k => HCGame.attackInfo(k), k);
  const RT = k => p.evaluate(k => { const t = HCGame.state.tiles[k]; return { owner: t.owner, troops: t.troops, soldiers: t.soldiers, uap: t.uap }; }, k);
  const reenter = async () => { await p.reload(); await p.waitForTimeout(300); await p.click('#btn-continue'); await p.waitForTimeout(600); };
  const setup6 = async (extra) => { await p.evaluate(x => { const S = HCGame.state, h = S.hero; ['0,2', '-1,2'].forEach(k => { S.tiles[k].owner = 'player'; S.tiles[k].mission = null; });
      h.pos = '0,2'; h.ap = 4; h.soldiers = 8; h.fatigue = 0; h.health = h.healthMax; h.water = h.waterMax; h.food = 7; if (h.gear) h.gear.armor = null; Object.assign(h, x || {}); HCGame.save(); }, extra || null); await reenter(); };
  await newGameColor('green'); await setup6();
  check('new games are the current save version with the king fields', await p.evaluate(() => { const S = HCGame.state; return S.v === 10 && S.kingDown === null && S.battle === null && JSON.stringify(S.ringTaken) === '{}' && Array.isArray(S.hero.items); }));
  let ai6 = await AI('0,1');
  check('ring tile 0,1 (Desert): attack allowed from a tile you hold next to it, need 14, 4 troops, 2 losses per miss', ai6.ok && ai6.target === 14 && ai6.troops === 4 && ai6.loss === 2 && ai6.boat === 0, ai6);
  const far6 = await AI('0,0'); const fortTer = await p.evaluate(() => HCGame.attackInfo('-1,0').target);
  check('the fortress cannot be attacked from off the ring; Mountain ring tile needs 14 + 1', /ring tile you hold/.test(far6.reason) && (fortTer === undefined || fortTer === 15), [far6, fortTer]);
  await tap('0,1'); await p.waitForTimeout(300);
  check('ring tile panel: troops, the challenge and an Attack (2 AP) button', (await p.isVisible('#btn-attack')) && !(await p.isDisabled('#btn-attack')) && /Attack \(2 AP\)/.test(await txt('#btn-attack')));
  check('ring tile shows an attack badge in reach', (await p.evaluate(() => document.querySelectorAll('.badge.attack').length)) >= 1);
  await p.click('#btn-attack'); await p.waitForTimeout(300);
  s = await st(); check('attack starts a fight: battle window, −2 AP, +1 Fatigue', (await p.isVisible('#modal-battle')) && s.ap === 2 && s.fat === 1, s);
  check('battle window offers round 1, no retreat before the first roll', /Roll round 1/.test(await txt('#btn-battle-roll')) && !(await p.isVisible('#btn-battle-retreat')));
  await force([6, 6]); await p.click('#btn-battle-roll'); await p.waitForTimeout(300);
  let v6 = await B6();
  check('round 1 hit: one troop falls (4 → 3), you may press on or retreat', v6.troops === 3 && v6.status === 'pressing' && (await p.isVisible('#btn-battle-retreat')) && /round 2/.test(await txt('#btn-battle-roll')), v6);
  const sold0 = (await st()).soldiers;
  await force([1, 1]); await p.click('#btn-battle-roll'); await p.waitForTimeout(300);
  v6 = await B6(); s = await st();
  check('round 2 miss: 2 losses (soldiers first, no armor), troops unchanged', s.soldiers === sold0 - 2 && v6.troops === 3 && v6.rolls.length === 2 && !v6.rolls[1].hit, [s, v6]);
  check('battle panel lists both rounds and the dice math', /Round 1/.test(await txt('#bt-rounds')) && /Round 2/.test(await txt('#bt-rounds')) && /14/.test(await txt('#modal-battle')));
  await p.screenshot({ path: SHOTS6 + '01-ring-tile-attack.png' });
  await p.click('#btn-battle-retreat'); await p.waitForTimeout(200);
  check('retreat ends the fight with a summary', (await B6()).done && (await B6()).done.end === 'retreated' && (await p.isVisible('#btn-battle-close')));
  await p.click('#btn-battle-close'); await p.waitForTimeout(200);
  let r6 = await RT('0,1');
  check('after the retreat: window closed, the king keeps the tile with 3 troops (damage stays until the refill)', !(await p.isVisible('#modal-battle')) && r6.owner === 'king' && r6.troops === 3 && (await p.evaluate(() => HCGame.state.battle === null)), r6);
  let refilled = false;
  for (let i = 0; i < 2 && !refilled; i++) { await safeEnd(); await begin(); refilled = (await RT('0,1')).troops === 4; }
  check('the ring refill restores the damaged tile to 4 troops', refilled, await RT('0,1'));
  // --- a detached unit attacks the ring ---
  await p.evaluate(() => { const S = HCGame.state, t = S.tiles['-1,2']; t.soldiers = 5; t.uap = 2; t.ucr = 0; S.hero.pos = '0,2'; HCGame.save(); }); await reenter();
  check('a unit may attack a ring tile for its full 2 AP: 1d6 + soldiers vs 14 + terrain', await p.evaluate(() => { const i = HCGame.unitMoveInfo('-1,2', '-1,1'); return i.ok && i.ringAttack && i.target === 14; }), await p.evaluate(() => HCGame.unitMoveInfo('-1,2', '-1,1')));
  check('soldiers cannot attack the king', await p.evaluate(() => { const S = HCGame.state, t = S.tiles['0,1'], keep = JSON.stringify(t); t.owner = 'player'; t.soldiers = 5; t.uap = 2; const r = HCGame.unitMoveInfo('0,1', '0,0', 5); Object.assign(t, JSON.parse(keep)); return !r.ok && /Only your hero/.test(r.reason); }));
  await tap('-1,2'); await p.waitForTimeout(200); await p.click('#btn-unit'); await p.waitForTimeout(200);
  await force([6]); await tap('-1,1'); await p.waitForTimeout(400);
  r6 = await RT('-1,1'); let u6 = await RT('-1,2');
  check('unit attack result window shows the roll', (await p.isVisible('#modal-garrison')) && /Soldiers attack|attack/i.test(await txt('#modal-garrison')), await txt('#modal-garrison'));
  check('unit miss (6 + 5 = 11 vs 14): −2 soldiers, the 3 left go back with 0 AP, troops stay 4', r6.troops === 4 && r6.owner === 'king' && u6.soldiers === 3 && u6.uap === 0, [r6, u6]);
  await p.click('#btn-garrison-ok'); await p.waitForTimeout(200);
  await p.evaluate(() => { const t = HCGame.state.tiles['-1,2']; t.soldiers = 9; t.uap = 2; HCGame.save(); }); await reenter();
  await tap('-1,2'); await p.waitForTimeout(200); await p.click('#btn-unit'); await p.waitForTimeout(200);
  await force([5]); await tap('-1,1'); await p.waitForTimeout(400);
  r6 = await RT('-1,1'); u6 = await RT('-1,2');
  check('unit hit (5 + 9 = 14 vs 14): one troop falls, the unit returns with 0 AP', r6.troops === 3 && r6.owner === 'king' && u6.soldiers === 9 && u6.uap === 0 && /troops left/.test(await txt('#gar-banner')), [r6, u6, await txt('#gar-banner')]);
  await p.click('#btn-garrison-ok'); await p.waitForTimeout(200);
  await p.evaluate(() => { const S = HCGame.state, t = S.tiles['-1,2']; S.tiles['-1,1'].troops = 1; t.uap = 2; HCGame.save(); }); await reenter();
  await tap('-1,2'); await p.waitForTimeout(200); await p.click('#btn-unit'); await p.waitForTimeout(200);
  await force([6]); await tap('-1,1'); await p.waitForTimeout(400);
  r6 = await RT('-1,1');
  check('unit takes the last troop: the ring tile is yours and the unit moves in with 0 AP', r6.owner === 'player' && r6.troops === 0 && r6.soldiers === 9 && r6.uap === 0 && /yours/.test(await txt('#gar-banner')), r6);
  await p.click('#btn-garrison-ok'); await p.waitForTimeout(200);
  // --- the unexplored marker sits beside the soldiers piece (polish) ---
  await p.evaluate(() => { const t = HCGame.state.tiles['1,2']; t.owner = 'player'; t.unexplored = true; t.soldiers = 3; t.uap = 0; HCGame.save(); }); await reenter();
  const ov = await p.evaluate(() => { const ux = document.getElementById('unexp-1,2'), sd = document.getElementById('soldiers-1,2'); if (!ux || !sd) return { missing: [!!ux, !!sd] };
    const a = ux.getBoundingClientRect(), c = sd.querySelector('.count').getBoundingClientRect(), b = sd.getBoundingClientRect();
    const inter = (r1, r2) => Math.max(0, Math.min(r1.right, r2.right) - Math.max(r1.left, r2.left)) * Math.max(0, Math.min(r1.bottom, r2.bottom) - Math.max(r1.top, r2.top));
    return { countHit: inter(a, c), cover: inter(a, b) / (a.width * a.height), a: [a.left, a.top, a.width, a.height].map(Math.round), b: [b.left, b.top, b.width, b.height].map(Math.round), c: [c.left, c.top, c.width, c.height].map(Math.round) }; });
  check('unexplored marker is not hidden behind the soldiers piece or its count', ov.countHit === 0 && ov.cover < 0.35, ov);
  // --- review: no punch-through — the king can be attacked only when one player holds all 6 ring tiles, flat 20 ---
  await p.evaluate(() => { const S = HCGame.state, h = S.hero; S.tiles['-1,1'].owner = 'king'; S.tiles['-1,1'].troops = 4; S.tiles['-1,1'].soldiers = 0; S.tiles['-1,1'].unexplored = false; S.tiles['1,2'].soldiers = 0; S.tiles['1,2'].unexplored = false; S.ringTaken = {};
    h.pos = '0,2'; h.ap = 4; h.soldiers = 8; h.fatigue = 0; h.health = h.healthMax; HCGame.save(); }); await reenter();
  s = await st(); const xp0 = s.xp;
  await tap('0,1'); await p.waitForTimeout(200); await p.click('#btn-attack'); await p.waitForTimeout(200);
  for (let i = 0; i < 4; i++) { await force([6, 6]); await p.click('#btn-battle-roll'); await p.waitForTimeout(250); }
  v6 = await B6(); s = await st(); r6 = await RT('0,1');
  check('4 hits take the ring tile: yours, +3 XP, the hero and army advance into it', v6.done && v6.done.end === 'won' && r6.owner === 'player' && r6.troops === 0 && s.pos === '0,1' && s.xp === xp0 + 3 && s.soldiers === 8, [v6 && v6.done, r6, s]);
  check('battle summary shows the gains', /\+3 XP/.test(await txt('#bt-gains')) && /advance/.test(await txt('#bt-gains')), await txt('#bt-gains'));
  await p.click('#btn-battle-close'); await p.waitForTimeout(300);
  if (await p.isVisible('#modal-mission')) { const b0 = await p.$('#btn-choose-gold'); check('Desert ring tile: choose its resource (Gold or gems)', !!b0); if (b0) await b0.click(); await p.waitForTimeout(200); }
  ai6 = await AI('0,0');
  check('no punch-through: holding 1 ring tile (taken this turn) the king cannot be attacked', !ai6.ok && /Hold all 6 ring tiles to attack the king/.test(ai6.reason), ai6);
  await tap('0,0'); await p.waitForTimeout(300);
  check('fortress panel: the attack button is disabled until all 6 ring tiles are held', (await p.isVisible('#btn-attack')) && await p.isDisabled('#btn-attack') && /challenge 20\./.test(await txt('#tile-panel')), await txt('#tile-panel'));
  const blk6 = await p.evaluate(() => { const S = HCGame.state, h = S.hero, out = {};
    Object.values(S.tiles).filter(t => t.ring === 1).forEach(t => { t.owner = 'player'; t.troops = 0; });
    h.soldiers = 4; out.few = HCGame.attackInfo('0,0').reason; h.soldiers = 8; const i = HCGame.attackInfo('0,0'); out.ok = i.ok; out.target = i.target;
    S.tiles['1,0'].owner = 'p2'; out.rival = HCGame.attackInfo('0,0').reason; S.tiles['1,0'].owner = 'player'; HCGame.save(); return out; });
  check('all 6 ring tiles held: the king may be attacked, flat 20; needs 5 soldiers; a rival holding one ring tile blocks it', /at least 5 soldiers/.test(blk6.few) && blk6.ok && blk6.target === 20 && /Hold all 6/.test(blk6.rival), blk6);
  await reenter();
  // retreat from the king fight: the king starts taking his ring back
  await p.evaluate(() => { HCGame.state.hero.ap = 4; HCGame.state.hero.fatigue = 0; HCGame.save(); });
  await tap('0,0'); await p.waitForTimeout(300); await p.click('#btn-attack'); await p.waitForTimeout(300);
  await force([1, 1]); await p.click('#btn-battle-roll'); await p.waitForTimeout(300);
  s = await st(); v6 = await B6();
  check('king fight miss: −2 soldiers, the king still stands', s.soldiers === 6 && v6.status === 'pressing' && (await p.evaluate(() => HCGame.state.kingDown === null)), [s, v6]);
  await p.click('#btn-battle-retreat'); await p.waitForTimeout(200);
  check('retreating from the king fight starts the reclaim', (await B6()).done.end === 'retreated' && (await p.evaluate(() => (HCGame.state.reclaim || []).includes('player'))));
  await p.click('#btn-battle-close'); await p.waitForTimeout(300);
  await p.evaluate(() => { HCGame.state.hero.ap = 0; HCGame.save(); });
  // end of turn: king 1+1+7 = 9 vs empty ring tile flat 4 (+terrain) -> reclaimed with 1 troop
  // (make every ring tile empty first: a random pick could land on a ring tile with the hero or a unit on it, which defends with 2d6 and made this check flaky)
  await p.evaluate(() => { const S = HCGame.state; Object.keys(S.tiles).filter(k => S.tiles[k].ring === 1).forEach(k => { S.tiles[k].soldiers = 0; }); if (S.tiles[S.hero.pos].ring === 1) S.hero.pos = '0,2'; HCGame.save(); }); await reenter();
  await force([1, 1]); await endTurn(false);
  const repRc = await txt('#modal-report');
  const rc1 = await p.evaluate(() => { const S = HCGame.state, rc = S.turnReport.reclaim; return { rc, t: rc && S.tiles[rc.key], ring: Object.values(S.tiles).filter(t => t.ring === 1 && t.owner === 'king').length }; });
  check('end of turn after a retreat: the king attacks one of your ring tiles and takes it back with 1 troop', rc1.rc && rc1.rc.kingWins && rc1.t.owner === 'king' && rc1.t.troops === 1 && /reclaim/.test(repRc), [rc1, repRc]);
  await begin();
  // the king fight lost (hero falls): all six ring tiles go back to the king
  await p.evaluate(() => { const S = HCGame.state; Object.values(S.tiles).filter(t => t.ring === 1).forEach(t => { t.owner = 'player'; t.troops = 0; }); S.hero.pos = '0,1'; S.hero.ap = 4; S.hero.fatigue = 0; S.hero.soldiers = 5; S.hero.health = 1; S.hero.gear.armor = null; HCGame.save(); }); await reenter();
  await tap('0,0'); await p.waitForTimeout(300); await p.click('#btn-attack'); await p.waitForTimeout(300);
  for (let i = 0; i < 4 && !(await p.evaluate(() => HCGame.state.battle.done)); i++) { await force([1, 1]); await p.click('#btn-battle-roll'); await p.waitForTimeout(300); }
  const kl = await p.evaluate(() => { const S = HCGame.state; return { over: S.over, end: S.battle.done && S.battle.done.end, king: Object.values(S.tiles).filter(t => t.ring === 1 && t.owner === 'king' && t.troops === 4).length, reclaim: S.reclaim }; });
  check('losing the king fight (the hero falls): the king gets all six ring tiles back at 4 troops', kl.over === 'dead' && kl.end === 'lost' && kl.king === 6 && kl.reclaim.length === 0, kl);
  // fresh game: overthrow the king holding all six
  await newGameColor('green'); await setup6();
  await p.evaluate(() => { const S = HCGame.state, h = S.hero; Object.values(S.tiles).filter(t => t.ring === 1).forEach(t => { t.owner = 'player'; t.troops = 0; }); h.pos = '0,1'; h.ap = 4; h.soldiers = 8; h.fatigue = 0; h.stats.might = 20; HCGame.save(); }); await reenter();
  await tap('0,0'); await p.waitForTimeout(300); await p.click('#btn-attack'); await p.waitForTimeout(300);
  await force([6, 6]); await p.click('#btn-battle-roll'); await p.waitForTimeout(400);
  const kd6 = await p.evaluate(() => { const S = HCGame.state; return { down: S.kingDown, fort: S.tiles['0,0'].owner, pos: S.hero.pos, over: S.over, owned: HCGame.ownedSelectable() }; });
  check('one hit overthrows the king: fortress yours, hero moves in, no win yet with fewer than 19 tiles', kd6.down && kd6.fort === 'player' && kd6.pos === '0,0' && kd6.over === null && kd6.owned < 19, kd6);
  await p.click('#btn-battle-close'); await p.waitForTimeout(300);
  check('no game-over screen yet; the status line says to hold 19', !(await p.isVisible('#modal-over')) && /hold 19/i.test(await p.innerText('#side')), await p.innerText('#side'));
  // --- reach 19 tiles: the victory screen ---
  await p.evaluate(() => { const S = HCGame.state; const free = Object.keys(S.tiles).sort().filter(k => S.tiles[k].owner === null && S.tiles[k].t !== 'fortress' && S.tiles[k].ring !== 1);
    while (HCGame.ownedSelectable() < 18) { const k = free.shift(); S.tiles[k].owner = 'player'; S.tiles[k].mission = null; } HCGame.save(); });
  check('18 tiles: still playing', await p.evaluate(() => HCGame.state.over === null && HCGame.ownedSelectable() === 18));
  const pick6 = await p.evaluate(() => { const S = HCGame.state; for (const nb of Object.keys(S.tiles).sort()) { if (S.tiles[nb].owner !== 'player' || S.tiles[nb].t === 'fortress' || S.tiles[nb].ring === 1) continue;
      const k = HCGame.neighbors(nb).find(k => S.tiles[k].owner === null && S.tiles[k].ring !== 1 && S.tiles[k].t !== 'fortress');
      if (!k) continue; S.tiles[nb].soldiers = 5; S.tiles[nb].uap = 2; S.tiles[nb].ucr = 0; const i = HCGame.unitMoveInfo(nb, k, 5); if (i.ok) { HCGame.save(); return { nb, k }; } S.tiles[nb].soldiers = 0; S.tiles[nb].uap = 0; } return null; });
  await reenter();
  await tap(pick6.nb); await p.waitForTimeout(200); await p.click('#btn-unit'); await p.waitForTimeout(200);
  await force([6, 1, 1, 1]); await tap(pick6.k); await p.waitForTimeout(400);
  if (await p.isVisible('#btn-garrison-ok')) { await p.click('#btn-garrison-ok'); await p.waitForTimeout(500); }
  check('a unit claims the 19th tile with the king overthrown: the victory screen', (await p.isVisible('#modal-over')) && /Victory/.test(await txt('#over-title')) && /19 of the 36/.test(await txt('#over-cause')) && (await p.evaluate(() => HCGame.state.over)) === 'won', await txt('#modal-over'));
  await p.screenshot({ path: SHOTS6 + '03-win-screen.png' });
  await p.click('#btn-over-new'); await p.waitForTimeout(300);
  check('"New Game" from the victory screen goes to the hero intro', await p.evaluate(() => document.getElementById('screen-intro').classList.contains('active')));
  // --- the all-six route: need 20 ---
  await newGameColor('green'); await setup6();
  ai6 = await p.evaluate(() => { const S = HCGame.state; Object.values(S.tiles).filter(t => t.ring === 1).forEach(t => { t.owner = 'player'; t.troops = 0; }); S.hero.pos = '0,1'; return HCGame.attackInfo('0,0'); });
  check('holding all 6 ring tiles: the king may be attacked any turn, need 20', ai6.ok && ai6.target === 20, ai6);
  check('walking onto the fortress is blocked with a reason', /attack it from a ring tile/i.test(await p.evaluate(() => HCGame.moveInfo('0,0').reason || '')), await p.evaluate(() => HCGame.moveInfo('0,0')));
  // a real king fight on the all-six route: a +2 weapon, 2 Houses (Leadership cap 6) and 6 soldiers: Might 4 + 6 = 10, so 6 + 6 = 22 beats 20
  await p.evaluate(() => { const S = HCGame.state, h = S.hero; h.weaponMight = 2; h.soldiers = 6; h.ap = 4; h.fatigue = 0; ['0,2', '-1,2'].forEach(k => { S.tiles[k].s = 'house'; }); HCGame.save(); }); await reenter();
  await tap('0,0'); await p.waitForTimeout(300); await p.click('#btn-attack'); await p.waitForTimeout(300);
  await force([2, 1]); await p.click('#btn-battle-roll'); await p.waitForTimeout(300);
  await force([6, 6]); await p.click('#btn-battle-roll'); await p.waitForTimeout(400);
  const k20 = await p.evaluate(() => { const S = HCGame.state, b = S.battle; return { down: S.kingDown, end: b && b.done && b.done.end, total: b && b.rolls[1] && b.rolls[1].total, sold: S.hero.soldiers }; });
  check('all-six king fight: a miss costs 2 soldiers, then 6 + 6 + Might 4 + 4 soldiers = 20 overthrows the king', k20.down && k20.end === 'won' && k20.total === 20 && k20.sold === 4, k20);
  await p.screenshot({ path: SHOTS6 + '02-fortress-fight.png' });
  await p.click('#btn-battle-close'); await p.waitForTimeout(300);
  // --- the river ring tile: boat, −1 ---
  const boat6 = await p.evaluate(() => { const S = HCGame.state, h = S.hero; S.tiles['1,-1'].owner = 'king'; S.tiles['1,-1'].troops = 4;
    const nb = HCGame.neighbors('1,-1').find(k => S.tiles[k].ring === 2 && !HCData.TERRAIN[S.tiles[k].t].water); S.tiles[nb].owner = 'player'; h.pos = nb; h.ap = 4; h.soldiers = 3;
    const out = { nb, noBoat: HCGame.attackInfo('1,-1').reason }; S.tiles[nb].s = 'boat'; out.withSoldiers = HCGame.attackInfo('1,-1').reason; h.soldiers = 0; const i = HCGame.attackInfo('1,-1'); out.ok = i.ok; out.boat = i.boat; out.target = i.target; return out; });
  check('attacking the river ring tile needs a boat and the hero alone, at −1 for crossing by boat', /boat/.test(boat6.noBoat) && /only the hero/.test(boat6.withSoldiers) && boat6.ok && boat6.boat === 1 && boat6.target === 14, boat6);
  // --- losing: the Phoenix Feather hook, then the loss screen ---
  await newGameColor('green'); await setup6({ soldiers: 0, health: 1, items: ['phoenix'] });
  await tap('0,1'); await p.waitForTimeout(200); await p.click('#btn-attack'); await p.waitForTimeout(200);
  await force([1, 1]); await p.click('#btn-battle-roll'); await p.waitForTimeout(300);
  const ph6 = await p.evaluate(() => { const S = HCGame.state, h = S.hero; return { hp: h.health, max: h.healthMax, items: h.items.length, over: S.over, used: S.phoenixUsed, status: S.battle.status }; });
  check('Phoenix Feather (hook for M8): 0 Health restores to full once, the fight goes on', ph6.hp === ph6.max && ph6.items === 0 && ph6.over === null && ph6.used && ph6.status === 'pressing', ph6);
  await p.evaluate(() => { HCGame.state.hero.health = 1; HCGame.save(); });
  await force([1, 1]); await p.click('#btn-battle-roll'); await p.waitForTimeout(300);
  check('without the feather, 0 Health ends the solo game', (await p.evaluate(() => HCGame.state.over)) === 'dead' && (await B6()).done.end === 'lost');
  await p.click('#btn-battle-close'); await p.waitForTimeout(400);
  check('the loss screen opens with New Game and Back to Title', (await p.isVisible('#modal-over')) && /fallen/.test(await txt('#over-title')) && (await p.isVisible('#btn-over-new')) && (await p.isVisible('#btn-over-title')), await txt('#modal-over'));
  await p.screenshot({ path: SHOTS6 + '04-loss-screen.png' });
  await p.click('#btn-over-title'); await p.waitForTimeout(300);
  check('"Back to Title" returns to the title; a finished game offers no Continue', await p.evaluate(() => document.getElementById('screen-title').classList.contains('active') && !HCGame.hasSave()) && !(await p.isVisible('#btn-continue')));
  // --- M5 save upgrade ---
  await newGameColor('green');
  await p.evaluate(() => { const S = JSON.parse(localStorage.getItem('hexconquest.save.v1')); S.v = 5; delete S.kingDown; delete S.ringTaken; delete S.battle; delete S.hero.items; localStorage.setItem('hexconquest.save.v1', JSON.stringify(S)); });
  await reenter();
  check('M5 save upgraded to the current version: king fields added', await p.evaluate(() => { const S = HCGame.state; return S.v === 10 && S.kingDown === null && S.battle === null && JSON.stringify(S.ringTaken) === '{}' && Array.isArray(S.hero.items); }));
  console.log('M6 screenshots written to ' + SHOTS6);

  // ================= GAME 7: Milestone 7 — heroes, custom heroes, recruits, resume =================
  const SHOTS7 = '/workspace/hex-conquest/screenshots-m7/';
  require('fs').mkdirSync(SHOTS7, { recursive: true });
  const active = id => p.evaluate(id => document.getElementById('screen-' + id).classList.contains('active'), id);
  await p.goto(URL); await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(300);
  check('title with no save: no Continue', !(await p.isVisible('#btn-continue')) && !(await p.isVisible('#continue-note')));
  await p.click('#btn-new'); await p.waitForTimeout(300);
  const sel7 = await p.evaluate(() => ({ cards: document.querySelectorAll('#hero-grid .hcard').length, sel: (document.querySelector('#hero-grid .hcard.sel') || {}).id, make: !!document.getElementById('btn-make-hero'),
    imgs: [...document.querySelectorAll('#hero-grid img')].map(i => i.getAttribute('src')) }));
  check('hero select: 8 pre-made heroes (Brynn picked by default) and a make-your-own card', sel7.cards === 8 && sel7.sel === 'hero-brynn' && sel7.make && new Set(sel7.imgs).size === 8, sel7);
  const imgOk = await p.evaluate(async srcs => { const r = await Promise.all(srcs.concat(HCData.PORTRAITS.map(x => x.src), ['rhea', 'kael', 'dara'].map(k => HCData.HEROES[k].portrait)).map(s => fetch(s).then(x => x.ok).catch(() => false))); return r.every(Boolean); }, sel7.imgs);
  check('all 8 hero portraits, the 6 make-your-own portraits and the 3 recruit portraits load', imgOk);
  await p.click('#hero-cassian'); await p.waitForTimeout(150);
  check('picking Cassian shows his class, ability and twist', /Cassian Vey/.test(await txt('#intro-name')) && /Diplomat/.test(await txt('#intro-class')) && /Haggler/.test(await txt('#intro-twist')) && /recruit/.test(await txt('#intro-ability')));
  await p.click('#hero-elowen'); await p.waitForTimeout(250);
  await p.screenshot({ path: SHOTS7 + '01-hero-select.png' });
  // every pre-made hero starts at the rulebook values
  const pre7 = await p.evaluate(() => HCData.PREMADE.map(id => { const S = HCGame.newGame(id, 'red'), h = S.hero, C = HCData.CLASSES[HCData.HEROES[id].cls];
    const st = h.stats, cs = C.stat; return { id, ok: st[cs] === 2 && Object.keys(st).filter(k => k !== cs).every(k => st[k] === 1) && h.weaponMight === (C.weapon || 0) && h.soldiers === (C.soldiers || 0) && h.gold === 3 && h.xp === 0 && !!HCData.HEROES[id].twist }; }));
  check('all 8 pre-made heroes: class stat 2, others 1, Warriors +1 weapon, Commanders 3 soldiers, 3 gold, a twist each', pre7.every(x => x.ok), pre7);
  await p.evaluate(() => localStorage.removeItem('hexconquest.save.v1'));
  await p.goto(URL); await p.waitForTimeout(300); await p.click('#btn-new'); await p.waitForTimeout(200);
  await p.click('#hero-kestra'); await p.click('#pick-blue'); await p.click('#btn-begin'); await p.waitForTimeout(600); await fixE1();
  s = await st();
  check('Begin with Kestra Vane: Commander with 3 soldiers, Leadership 2, in blue', /Kestra Vane/.test(await txt('#side-name')) && s.soldiers === 3 && (await p.evaluate(() => HCGame.state.hero.stats.leadership === 2 && HCGame.state.color === 'blue')), s);
  const k7 = await p.evaluate(() => { const g0 = HCGame.state.hero.gold, price = HCGame.soldierPrice(); HCGame.state.hero.soldiers = 2; const r = HCGame.hire(); return { price, ok: r.ok, spent: g0 - HCGame.state.hero.gold }; });
  check('Militia Captain: Kestra hires soldiers for 2 gold', k7.price === 2 && k7.ok && k7.spent === 2, k7);
  // twists, one by one
  const tw = await p.evaluate(() => { const out = {}, S0 = () => HCGame.state;
    const ringSetup = (id, sold) => { HCGame.newGame(id, 'red'); const S = S0(); S.tiles['0,2'].owner = 'player'; S.tiles['0,2'].mission = null; S.hero.pos = '0,2'; S.hero.soldiers = sold; HCGame.save(); return HCGame.attackInfo('0,1'); };
    const g0 = ringSetup('garrick', 0), g2 = ringSetup('garrick', 2), b0 = ringSetup('brynn', 0);
    out.pit = { alone: g0.mod, two: g2.mod, brynn: b0.mod };
    const e = ringSetup('elowen', 0), c = ringSetup('cassian', 0); out.court = { elowen: e.mod, cassian: c.mod, court: e.court };
    HCGame.newGame('cassian', 'red'); { const S = S0(), g = S.hero.gold, r = HCGame.marketBuy('lumber'); out.haggle = { price: HCGame.marketPrice(), ok: r.ok, spent: g - S.hero.gold, lumber: S.hero.stock.lumber }; }
    HCGame.newGame('lira', 'red'); { const S = S0(), mi = HCGame.moveInfo('0,2'), f0 = S.hero.food, st0 = S.hero.stock.food; HCGame.move('0,2'); out.lira = { ap: mi.ap, food: S.hero.food - f0, stock: S.hero.stock.food - st0, fat: S.hero.fatigue }; }
    HCGame.newGame('brynn', 'red'); out.brynnForestAP = HCGame.moveInfo('0,2').ap;
    HCGame.newGame('rowan', 'red'); { const r1 = HCGame.peek(), r2 = HCGame.peekInfo(); out.rowan = { ok: r1.ok, id: r1.id, again: r2.reason, brynn: null }; }
    HCGame.newGame('brynn', 'red'); out.rowan.brynn = HCGame.peekInfo().reason;
    { const i = ringSetup('torvald', 3); HCGame._clearDice(); HCGame._forceDice([1, 1, 1, 1]); HCGame.attackStart('0,1'); HCGame.battleRoll(); const a = S0().hero.soldiers; HCGame.battleRoll(); out.vet = { first: a, second: S0().hero.soldiers, log: S0().battle.rolls[0].losses.join('; ') }; }
    return out; });
  check('Pit Fighter: Garrick gets +1 Might with no soldiers (Brynn does not)', tw.pit.alone === tw.pit.brynn + 1 && tw.pit.two === tw.pit.brynn + 2, tw.pit);
  check('Court Secrets: Elowen +2 on ring fights', tw.court.elowen === tw.court.cassian + 2 && tw.court.court === 2, tw.court);
  check('Haggler: Cassian buys market resources for 1 gold', tw.haggle.price === 1 && tw.haggle.ok && tw.haggle.spent === 1 && tw.haggle.lumber === 1, tw.haggle);
  check('Ranger: no extra AP into Forest (Lira 1 AP, Brynn 2); Forager: +1 Food on her first Forest (gauge full → stockpile); Fatigue still +1', tw.lira.ap === 1 && tw.brynnForestAP === 2 && tw.lira.food + tw.lira.stock === 1 && tw.lira.fat === 1, tw);
  check('Tracker: Rowan looks at the next mission card once per turn; others cannot', tw.rowan.ok && tw.rowan.id === 'E1' && /Already/.test(tw.rowan.again) && /Only Rowan/.test(tw.rowan.brynn), tw.rowan);
  check('Veteran: Torvald ignores the first soldier loss in a fight (3 → 2 on a 2-loss miss, then 2 → 0)', tw.vet.first === 2 && tw.vet.second === 0 && /Veteran/.test(tw.vet.log), tw.vet);
  await p.evaluate(() => { HCGame.newGame('rowan', 'green'); }); await reenter();
  check('Rowan’s Track button sits in the sidebar', await p.isVisible('#btn-peek'));
  await p.click('#btn-peek'); await p.waitForTimeout(200);
  check('Track shows the next card and is spent for the turn', /Next card/.test(await txt('#party-row')) && (await p.isDisabled('#btn-peek')));
  // --- make your own hero ---
  await p.goto(URL); await p.waitForTimeout(300); await p.click('#btn-new'); await p.waitForTimeout(200);
  if (await p.isVisible('#btn-confirm-yes')) { await p.click('#btn-confirm-yes'); await p.waitForTimeout(200); }
  await p.click('#btn-make-hero'); await p.waitForTimeout(250);
  check('Make your own opens the hero creator; Save waits for a name and 2 bonus points', (await active('create')) && (await p.isDisabled('#btn-cr-save')));
  await p.fill('#cr-name', 'Jon the Bold'); await p.click('#cr-cls-Diplomat'); await p.click('#cr-p-custom-mage-m');
  await p.click('#cr-b-endurance'); await p.click('#cr-b-leadership'); await p.click('#cr-b-might'); await p.waitForTimeout(150);
  const crb = await p.evaluate(() => [...document.querySelectorAll('#cr-bonus .stat.sel')].map(b => b.id));
  check('only 2 bonus points: a third pick is refused', crb.length === 2 && crb.includes('cr-b-endurance') && crb.includes('cr-b-leadership'), crb);
  const cr7 = await p.evaluate(() => ({ twice: HCGame.customReason({ name: 'X', cls: 'Warrior', portrait: 'custom-mage-f', bonus: { might: 2 } }), one: HCGame.customReason({ name: 'X', cls: 'Warrior', portrait: 'custom-mage-f', bonus: { might: 1 } }), noName: HCGame.customReason({ name: ' ', cls: 'Warrior', portrait: 'custom-mage-f', bonus: { might: 1, wits: 1 } }) }));
  check('rules: no more than 1 point in the same stat, exactly 2 points, a name', /No more than 1/.test(cr7.twice) && /Pick 2/.test(cr7.one) && /name/.test(cr7.noName), cr7);
  await p.setInputFiles('#cr-file', '/workspace/hex-conquest/m1-test/upload-sample.png'); await p.waitForTimeout(600);
  check('uploading a picture opens the 3:4 crop', (await p.isVisible('#cr-crop')) && (await p.isVisible('#cr-canvas')) && (await p.isDisabled('#btn-cr-save')));
  await p.evaluate(() => { const z = document.getElementById('cr-zoom'); z.value = 125; z.dispatchEvent(new Event('input')); });
  const cvb = await p.$eval('#cr-canvas', c => { const r = c.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
  await p.mouse.move(cvb.x, cvb.y); await p.mouse.down(); await p.mouse.move(cvb.x - 12, cvb.y + 6, { steps: 4 }); await p.mouse.up();
  await p.click('#btn-cr-crop'); await p.waitForTimeout(300);
  const up7 = await p.evaluate(() => new Promise(res => { const src = document.getElementById('cr-portrait').src, im = new Image(); im.onload = () => res({ jpeg: src.startsWith('data:image/jpeg'), w: im.naturalWidth, h: im.naturalHeight, len: src.length }); im.onerror = () => res({ bad: true }); im.src = src; }));
  check('the crop becomes a 360×480 (3:4) portrait', up7.jpeg && up7.w === 360 && up7.h === 480, up7);
  check('the uploaded portrait is picked, and Save is ready', (await p.isVisible('#cr-p-upload')) && (await p.evaluate(() => document.getElementById('cr-p-upload').classList.contains('sel'))) && !(await p.isDisabled('#btn-cr-save')));
  await p.screenshot({ path: SHOTS7 + '02-hero-creator.png' });
  await p.click('#btn-cr-save'); await p.waitForTimeout(300);
  const saved7 = await p.evaluate(() => JSON.parse(localStorage.getItem('hexconquest.heroes.v1') || '[]'));
  check('Save keeps the hero on this device (name, class, uploaded portrait, bonus picks) and selects it', saved7.length === 1 && saved7[0].name === 'Jon the Bold' && saved7[0].cls === 'Diplomat' && saved7[0].portrait.startsWith('data:image/jpeg') && saved7[0].bonus.endurance === 1 && saved7[0].bonus.leadership === 1 && (await active('intro')) && /Jon the Bold/.test(await txt('#intro-name')), saved7.map(x => [x.name, x.cls, x.bonus]));
  check('saved hero detail: Wits 2, Endurance 2, Leadership 2, Might 1, class ability only', (await p.evaluate(() => [...document.querySelectorAll('#intro-stats .stat b')].map(b => b.textContent).join(','))) === '1,2,2,2', await p.evaluate(() => [...document.querySelectorAll('#intro-stats .stat b')].map(b => b.textContent).join(',')));
  check('no personal twist for a hero you make', /No personal twist/.test(await txt('#intro-twist')));
  await p.click('#btn-begin'); await p.waitForTimeout(600); await fixE1();
  const ch7 = await p.evaluate(() => { const h = HCGame.state.hero; return { id: h.id, name: HCGame.heroDef(h).name, st: h.stats, gold: h.gold, xp: h.xp, max: h.foodMax, twist: HCGame.heroDef(h).twistKey, port: document.getElementById('side-portrait').src.slice(0, 15) }; });
  check('the custom hero plays: Wits 2, Endurance 2, Leadership 2, Might 1, gauges 8, 3 gold, no twist, uploaded portrait in the sidebar', ch7.id === 'custom' && ch7.name === 'Jon the Bold' && ch7.st.wits === 2 && ch7.st.endurance === 2 && ch7.st.leadership === 2 && ch7.st.might === 1 && ch7.max === 8 && ch7.gold === 3 && ch7.xp === 0 && !ch7.twist && ch7.port === 'data:image/jpeg', ch7);
  await p.evaluate(() => { const h = HCGame.state.hero; h.xp = 9; h.gold = 40; h.perks.pathfinder = true; h.gear.armor = { n: 1 }; h.stats.might = 4; HCGame.save(); });
  await p.goto(URL); await p.waitForTimeout(300);
  check('title: Continue with a note about the saved game', (await p.isVisible('#btn-continue')) && /Jon the Bold · turn 1/.test(await txt('#continue-note')), await txt('#continue-note'));
  await p.click('#btn-new'); await p.waitForTimeout(200);
  check('New Game over a save asks first', await p.isVisible('#modal-confirm'));
  await p.click('#btn-confirm-yes'); await p.waitForTimeout(200);
  const cc = await p.evaluate(() => (document.querySelector('#custom-grid .hcard[data-cid]') || {}).id);
  await p.click('#' + cc); await p.click('#btn-begin'); await p.waitForTimeout(600); await fixE1();
  const re7 = await p.evaluate(() => { const h = HCGame.state.hero; return { xp: h.xp, gold: h.gold, perks: Object.keys(h.perks).length, armor: h.gear.armor, might: h.stats.might, end: h.stats.endurance }; });
  check('a saved hero starts the next game fresh: XP, gear, perks and gold reset; bonus picks kept', re7.xp === 0 && re7.gold === 3 && re7.perks === 0 && re7.armor === null && re7.might === 1 && re7.end === 2, re7);
  // --- resume ---
  await p.evaluate(() => { HCGame.state.turn = 5; HCGame.save(); });
  await p.goto(URL); await p.waitForTimeout(300); await p.click('#btn-continue'); await p.waitForTimeout(600);
  check('Continue resumes the saved game (turn 5, same hero)', (await active('game')) && (await txt('#side-turn')) === '5' && /Jon the Bold/.test(await txt('#side-name')));
  await p.goto(URL); await p.waitForTimeout(300); await p.click('#btn-new'); await p.waitForTimeout(200); await p.click('#btn-confirm-no'); await p.waitForTimeout(200);
  check('saying No keeps the title and the save', (await active('title')) && (await p.evaluate(() => HCGame.hasSave())));
  // --- recruited heroes ---
  await newGameColor('green');
  await p.evaluate(() => { const S = HCGame.state; S.hero.gold = 7; S.choices.push({ title: 'Test', opts: [{ key: 'hero', label: 'Rhea joins', give: [{ recruit: 'Rhea Flint', with: 3 }] }] }); HCGame.chooseReward('hero'); }); await reenter();
  const rh = await p.evaluate(() => { const S = HCGame.state, a = S.allies[0]; return { n: S.allies.length, name: HCGame.heroDef(a).name, cls: HCGame.heroDef(a).cls, sold: a.soldiers, ap: a.ap, apMax: a.apMax, pos: a.pos, hp: a.health, twist: HCGame.heroDef(a).twistKey, rec: S.recruits.length }; });
  check('Rhea Flint joins as a second hero: Commander, her 3 soldiers, 3 AP a turn (0 this turn), full gauges, no twist', rh.n === 1 && rh.name === 'Rhea Flint' && rh.cls === 'Commander' && rh.sold === 3 && rh.ap === 0 && rh.apMax === 3 && rh.hp === 6 && !rh.twist && rh.rec === 1, rh);
  check('the party row and Rhea’s token appear', (await p.isVisible('#btn-hero-0')) && (await p.isVisible('#btn-hero-1')) && (await p.isVisible('#ally-1')));
  await safeEnd(); await begin();
  const ap7 = await p.evaluate(() => ({ me: HCGame.state.hero.ap, rhea: HCGame.state.allies[0].ap }));
  check('next turn: Brynn 4 AP, Rhea 3 AP', ap7.me === 4 && ap7.rhea === 3, ap7);
  await p.click('#btn-hero-1'); await p.waitForTimeout(250);
  const sw = await p.evaluate(() => ({ name: HCGame.heroDef(HCGame.state.hero).name, gold: HCGame.state.hero.gold, rec: !!HCGame.state.hero.recruit }));
  check('switch to Rhea: she is the active hero, with the shared gold', sw.name === 'Rhea Flint' && sw.rec && sw.gold >= 7 && /Rhea Flint/.test(await txt('#side-name')) && /joined hero/.test(await txt('#side-class')), sw);
  await tap('1,2'); await p.waitForTimeout(500);
  if (await p.isVisible('#modal-mission')) { const lt = await p.$('#btn-later'); if (lt && await lt.isVisible()) await lt.click(); else await p.evaluate(() => {}); await p.waitForTimeout(300); }
  const mv = await p.evaluate(() => ({ rhea: HCGame.state.hero.pos, rap: HCGame.state.hero.ap, brynn: HCGame.state.allies[0].pos }));
  check('Rhea moves on her own (Plains 1 AP of her 3); Brynn stays home', mv.rhea === '1,2' && mv.rap === 2 && mv.brynn === '0,3', mv);
  await p.waitForTimeout(300); await p.screenshot({ path: SHOTS7 + '03-recruited-hero-in-play.png' });
  if (await p.isVisible('#modal-mission')) await p.screenshot({ path: '/tmp/m7-mission-open.png' });
  // Rhea falls (hunger and thirst): she leaves, you play on, her soldiers stay on a tile you hold
  await p.evaluate(() => { const S = HCGame.state, h = S.hero; S.enc = null; h.pos = '0,2'; S.tiles['0,2'].owner = 'player'; S.tiles['0,2'].mission = null; h.food = 1; h.water = 0; h.health = 2; HCGame.save(); }); await reenter();
  await safeEnd();
  const repR7 = await txt('#modal-report');
  const fl = await p.evaluate(() => { const S = HCGame.state; return { over: S.over, allies: S.allies.length, active: HCGame.heroDef(S.hero).name, unit: S.tiles['0,2'].soldiers }; });
  check('a recruited hero at 0 Health leaves the game; you play on as Brynn; her 3 soldiers stay as a unit', fl.over === null && fl.allies === 0 && fl.active === 'Brynn Ashmantle' && fl.unit === 3 && /Rhea Flint has fallen/.test(repR7), [fl, repR7.slice(0, 400)]);
  await begin();
  check('the party row hides again with one hero', !(await p.isVisible('#btn-hero-0')));
  // the starting hero dies while a recruit is active: game over
  await p.evaluate(() => { const S = HCGame.state; S.choices.push({ title: 'Test', opts: [{ key: 'k', label: 'Kael joins', give: [{ recruit: 'Kael Ashen' }] }] }); HCGame.chooseReward('k'); HCGame.switchHero(S.allies[0].hid);
    const b = S.allies[0]; b.food = 1; b.water = 0; b.health = 2; HCGame.save(); }); await reenter();
  check('Kael Ashen joins as a Warrior with the +1 weapon', await p.evaluate(() => HCGame.heroDef(HCGame.state.hero).name === 'Kael Ashen' && HCGame.state.hero.weaponMight === 1));
  await safeEnd(); await p.waitForTimeout(200);
  if (await p.isVisible('#btn-begin-turn')) { await p.click('#btn-begin-turn'); await p.waitForTimeout(400); }
  const dd7 = await p.evaluate(() => ({ over: HCGame.state.over, who: HCGame.state.deathName }));
  check('the starting hero dying ends the solo game even while you play a recruit', dd7.over === 'dead' && dd7.who === 'Brynn Ashmantle' && (await p.isVisible('#modal-over')) && /brynn/.test(await p.getAttribute('#over-art', 'src')), dd7);
  // --- an M6 save with recruits becomes playable ---
  await newGameColor('green');
  await p.evaluate(() => { const S = JSON.parse(localStorage.getItem('hexconquest.save.v1')); S.v = 6; S.recruits = [{ name: 'Dara Voss', with: 0, turn: 1 }]; delete S.allies; delete S.nextHid; delete S.hero.hid; localStorage.setItem('hexconquest.save.v1', JSON.stringify(S)); });
  await reenter();
  const mg7 = await p.evaluate(() => { const S = HCGame.state; return { v: S.v, n: S.allies.length, name: S.allies[0] && HCGame.heroDef(S.allies[0]).name, cls: S.allies[0] && HCGame.heroDef(S.allies[0]).cls, joined: S.recruits[0].joined }; });
  check('M6 save upgraded (through v7) to the current version: a saved recruit (Dara Voss) becomes a playable second hero', mg7.v === CUR_V && mg7.n === 1 && mg7.name === 'Dara Voss' && mg7.cls === 'Ranger' && mg7.joined, mg7);
  console.log('M7 screenshots written to ' + SHOTS7);

  // ================= GAME 8: the full game — setup draft, pass-and-play, rivals, trade, alliances, elimination, win modes, rare items =================
  const SHOTS8 = '/workspace/hex-conquest/screenshots-m8/';
  const SHOTSR = '/workspace/hex-conquest/screenshots-review/'; require('fs').mkdirSync(SHOTSR, { recursive: true });
  require('fs').mkdirSync(SHOTS8, { recursive: true });
  const ev = (fn, arg) => p.evaluate(fn, arg);
  const closeOverlays = async () => { await ev(() => document.querySelectorAll('.overlay').forEach(o => o.classList.add('hidden'))); };
  // a 2- or 3-player game with the draft finished automatically, Red (player 1) to play
  const mpGame = async (specs) => {
    await p.goto(BASE); await ev(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(250);
    await ev(sp => { HCGame._fixMission('E1'); const cols = ['red', 'blue', 'green', 'white']; HCGame.newGame(null, null, { players: sp.map((s, i) => ({ spec: s, color: cols[i] })) }); HCGame.autoDraft();
      const S = HCGame.state; let g = 0; while (S.cur !== 0 && g++ < 10) { S.turnReport = null; HCGame.endTurn(); } S.turnReport = null; HCGame.save(); }, specs);
    await reenter();
  };
  // Red's hero on tile Y (Red's), an empty Blue Plains X next to it, and another Blue tile Z next to X
  const arena = () => ev(() => {
    const S = HCGame.state, D = HCData, ok = k => { const t = S.tiles[k]; return t.ring !== 1 && t.t !== 'fortress' && !D.TERRAIN[t.t].water; };
    for (const Y of Object.keys(S.tiles)) { if (!ok(Y)) continue;
      for (const X of HCGame.neighbors(Y)) { if (!ok(X)) continue;
        const Z = HCGame.neighbors(X).find(z => z !== Y && ok(z) && !HCGame.neighbors(Y).includes(z)); if (!Z) continue;
        const homes = S.players.map((pl, i) => i === S.cur ? S.home : pl.st.home);
        if ([Y, X, Z].some(k => homes.includes(k))) continue;
        Object.values(S.tiles).forEach(t => { if (t.s === 'watchtower') t.s = null; });
        const set = (k, o, extra) => Object.assign(S.tiles[k], { owner: o, s: null, p: null, soldiers: 0, uap: 0, mission: null, reward: false, unexplored: false, troops: 0 }, extra || {});
        set(Y, 'player'); set(X, 'p2', { t: 'plains' }); set(Z, 'p2', { t: 'plains' });
        S.hero.pos = Y; S.hero.ap = 4; S.hero.fatigue = 0; S.hero.health = S.hero.healthMax; S.hero.soldiers = 0;
        const b = S.players[1].st.hero; b.pos = S.players[1].st.home; b.soldiers = 0;
        HCGame.save(); window.__A = { Y, X, Z }; return { Y, X, Z };
      } }
    return null;
  });
  const roll = async (dice) => { await force(dice); await p.click('#btn-battle-roll'); await p.waitForTimeout(250); };
  const closeBattle = async () => { await p.click('#btn-battle-close'); await p.waitForTimeout(250); };

  // --- the setup screen: players, board, win mode ---
  await p.goto(BASE); await ev(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(300);
  await p.click('#btn-new'); await p.waitForTimeout(200);
  check('setup offers 1–6 players, the board (draft by default) and the three win modes', (await p.isVisible('#pl-6')) && (await p.getAttribute('#brd-draft', 'class')).includes('sel') && (await p.isVisible('#mode-default')) && (await p.isVisible('#mode-king')) && (await p.isVisible('#mode-all')));
  await p.click('#pl-3'); await p.click('#hero-garrick'); await p.click('#pick-red');
  check('3 players: the button seats Player 1 and moves on', /Next: Player 2/.test(await txt('#btn-begin')) && await p.isDisabled('#brd-quick'));
  await p.click('#btn-begin'); await p.waitForTimeout(200);
  check('Player 2 picks next: Red and Garrick are taken', /Player 2 of 3/i.test(await txt('#pick-eyebrow')) && await p.isDisabled('#pick-red') && await p.isDisabled('#hero-garrick'));
  await p.click('#hero-lira'); await p.click('#pick-blue'); await p.click('#btn-begin'); await p.waitForTimeout(200);
  await p.click('#hero-rowan'); await p.click('#pick-green');
  check('the last player begins the game (lay the board)', /lay the board/i.test(await txt('#btn-begin')));
  await p.click('#btn-begin'); await p.waitForTimeout(500);
  const d0 = await ev(() => { const S = HCGame.state; return { tiles: Object.keys(S.tiles).length, phase: S.setup && S.setup.phase, n: S.players.length, hands: S.setup.hands.map(h => h.length), pile: S.setup.pile.length, cols: S.players.map(x => x.color), heroes: S.players.map((x, i) => i === S.cur ? S.hero.id : x.st.hero.id), start: S.start }; });
  check('draft starts: only the fortress on the board, 6 tiles dealt to each of 3 players, 18 left', d0.tiles === 1 && d0.phase === 'tiles' && d0.n === 3 && d0.hands.join() === '6,6,6' && d0.pile === 18 && d0.cols.join() === 'red,blue,green' && d0.heroes.join() === 'garrick,lira,rowan', d0);
  check('a cover screen hides the hand until the right player taps', (await p.isVisible('#modal-cover')) && /Pass to/.test(await txt('#cover-title')) && await ev(() => getComputedStyle(document.querySelector('.hand')).visibility === 'hidden'));
  await p.click('#btn-cover-ok'); await p.waitForTimeout(400);
  check('the hand shows 6 tiles; 6 dashed spaces around the fortress', (await p.$$('.htile')).length === 6 && (await p.$$('#hitlayer polygon.slot')).length === 6);
  const bad = await ev(() => HCGame.placeTile(0, '3,0').reason);
  check('a tile must touch a hex already on the board', bad === 'Place it next to a hex already on the board', bad);
  const seat0 = await ev(() => HCGame.setupView().seat), handBefore = await ev(() => HCGame.state.setup.hands.map(h => h.slice()));
  await p.click('#hand-0'); await p.click('#slot-0\\,1', { force: true }); await p.waitForTimeout(250);
  const r1 = await ev(() => { const t = HCGame.state.tiles['0,1']; return { owner: t.owner, troops: t.troops, home: t.home, seat: HCGame.setupView().seat }; });
  check('a tile next to the fortress joins the king’s ring (4 troops), never a home town; the next player is up', r1.owner === 'king' && r1.troops === 4 && !r1.home && r1.seat === (seat0 + 1) % 3, r1);
  check('the cover screen comes back for the next player', (await p.isVisible('#modal-cover')) && /Pass to/.test(await txt('#cover-title')));
  await p.click('#btn-cover-ok');
  await ev(() => { for (let i = 0; i < 2; i++) { const v = HCGame.setupView(); HCGame.placeTile(0, v.slots.find(k => HCGame.slotCoords(k).ring === 1)); } });
  const rot = await ev(([s0, hb]) => { const S = HCGame.state, n = 3, idx = (s0 + S.setup.rot) % n, seatHand = S.setup.hands[idx].slice(), src = hb[(s0 + 1) % n].slice(); const sub = seatHand.every(x => { const j = src.indexOf(x); if (j < 0) return false; src.splice(j, 1); return true; }); return { rot: S.setup.rot, step: S.setup.step, passed: idx === (s0 + 1) % n && seatHand.length === 5 && sub }; }, [seat0, handBefore]);
  check('after one time around the table every hand passes on (Player 1 now holds the next player’s hand)', rot.rot === 1 && rot.step === 3 && rot.passed, rot);
  // place until somebody gets a home town
  const hm = await ev(() => { let g = 0; while (g++ < 30) { const v = HCGame.setupView(); const slot = v.slots.find(k => HCGame.slotCoords(k).ring !== 1 && v.hand.some(x => HCGame.canHome(k, x))); if (slot) { const i = v.hand.findIndex(x => HCGame.canHome(slot, x)); const r = HCGame.placeTile(i, slot); return { r, t: HCGame.state.tiles[slot], who: HCGame.state.players[v.seat].pid, label: v.label }; } HCGame.placeTile(0, v.slots[0]); } return null; });
  check('a player’s first tile off the ring (not Ruins or water) becomes their home town, in their colour', hm && hm.r.home && hm.t.s === 'home' && hm.t.owner === hm.who && hm.t.ring !== 1 && hm.t.t !== 'ruins', hm);
  await closeOverlays(); await p.click('#btn-cover-ok').catch(() => {}); await ev(() => { document.getElementById('modal-cover').classList.add('hidden'); });
  await p.waitForTimeout(200);
  await ev(() => HCGame.state.setup && HCGame.state.setup.step); 
  // show the current hand for the screenshot
  await ev(() => { const v = HCGame.setupView(); }); await p.evaluate(() => { const b = document.getElementById('btn-cover-ok'); if (b && !document.getElementById('modal-cover').classList.contains('hidden')) b.click(); });
  await p.reload(); await p.waitForTimeout(300); await p.click('#btn-continue'); await p.waitForTimeout(500);
  if (await p.isVisible('#modal-cover')) await p.click('#btn-cover-ok');
  await p.waitForTimeout(300); await p.screenshot({ path: SHOTS8 + '01-setup-draft.png' });
  check('the draft survives a reload (Continue picks up mid-draft)', await ev(() => !!HCGame.state.setup && document.getElementById('setup-panel').offsetParent !== null));
  // finish the tiles, then towns and campsites
  await ev(() => { let g = 0; while (HCGame.state.setup.phase === 'tiles' && g++ < 60) { const v = HCGame.setupView(); let hi = 0, slot = v.slots[0]; if (!v.hasHome) { const ok = v.slots.find(k => v.hand.some(x => HCGame.canHome(k, x))); if (ok) { slot = ok; hi = v.hand.findIndex(x => HCGame.canHome(ok, x)); } } HCGame.placeTile(hi, slot); } });
  const sp = await ev(() => { const S = HCGame.state, v = HCGame.setupView(); return { phase: v.phase, tiles: Object.keys(S.tiles).length, left: v.left, kind: v.kind, ringOk: v.slots.some(k => S.tiles[k].ring === 1 || S.tiles[k].t === 'ruins' || S.tiles[k].owner), ringTiles: Object.values(S.tiles).filter(t => t.ring === 1).every(t => t.owner === 'king' && t.troops === 4), noRing: HCGame.placeStruct(Object.keys(S.tiles).find(k => S.tiles[k].ring === 1)).reason }; });
  check('all 36 laid (the 6 around the fortress are the king’s): now 2 towns + 3 campsites each, round the table', sp.phase === 'structs' && sp.tiles === 37 && sp.left >= 15 && !sp.ringOk && sp.ringTiles && /not the fortress, a ring tile, or Ruins/.test(sp.noRing), sp);
  await reenter();
  const sk = await ev(() => HCGame.setupView().slots[0]);
  await p.click('#hit-' + sk.replace(',', '\\,'), { force: true }); await p.waitForTimeout(250);
  check('tapping a glowing tile places the town for that player', await ev(k => { const t = HCGame.state.tiles[k]; return !!t.s && !!t.owner && t.mission === null; }, sk));
  await ev(() => HCGame.autoDraft()); await p.waitForTimeout(100); await p.reload(); await p.waitForTimeout(300); await p.click('#btn-continue'); await p.waitForTimeout(500);
  const pl = await ev(() => { const S = HCGame.state; return { setup: S.setup, owned: S.players.map(x => Object.values(S.tiles).filter(t => t.owner === x.pid).length), kinds: S.players.map(x => Object.values(S.tiles).filter(t => t.owner === x.pid).map(t => t.s).sort().join()), atHome: S.players.map((x, i) => { const st = i === S.cur ? S : x.st; return st.hero.pos === st.home; }), cur: S.cur, start: S.start, rep: S.turnReport && S.turnReport.open }; });
  check('play begins: each player holds a home town, 2 towns and 3 campsites, heroes at home, the start player goes first', pl.setup === null && pl.owned.join() === '6,6,6' && pl.kinds.every(k => k === 'camp,camp,camp,home,town,town') && pl.atHome.every(Boolean) && pl.cur === pl.start && pl.rep, pl);
  check('the first cover screen names the start player; no upkeep on a first turn', /goes first/.test(await txt('#rep-title')) && /first turn: no upkeep/.test(await txt('#modal-report')) && /begin my turn/.test(await txt('#btn-begin-turn')));
  await begin();
  const order = []; for (let i = 0; i < 4; i++) { await safeEnd(); order.push(await ev(() => ({ cur: HCGame.state.cur, round: HCGame.state.round, up: !!HCGame.state.turnReport.upkeep, title: document.getElementById('rep-title').textContent }))); await begin(); }
  const st8 = pl.start;
  check('turns pass around the table; each player’s first turn skips upkeep, round 2 begins back at the start player with upkeep', order[0].cur === (st8 + 1) % 3 && !order[0].up && order[1].cur === (st8 + 2) % 3 && !order[1].up && order[2].cur === st8 && order[2].up && order[2].round === 2 && order[3].up && /turn ends — pass to/.test(order[0].title), order);
  // the king attacks only the tiles of the player whose turn ends
  const ka = await ev(() => { const S = HCGame.state, me = S.pid, other = S.players[(S.cur + 1) % 3].pid;
    const ring = Object.keys(S.tiles).filter(k => S.tiles[k].ring === 1); const ns = []; ring.forEach(r => HCGame.neighbors(r).forEach(n => { if (S.tiles[n].ring === 2 && !ns.includes(n)) ns.push(n); }));
    S.tiles[ns[0]].owner = me; S.tiles[ns[1]].owner = other; [ns[0], ns[1]].forEach(k => { S.tiles[k].s = null; S.tiles[k].p = null; S.tiles[k].soldiers = 0; }); S.kingDown = null; HCGame.save(); return { mine: ns[0], theirs: ns[1], other }; });
  await reenter();
  await safeEnd();
  const kar = await ev(a => ({ keys: HCGame.state.turnReport.attacks.map(x => x.key), theirs: HCGame.state.tiles[a.theirs].owner }), ka);
  check('end of turn: the king’s ring attacks the ending player’s tiles only', kar.keys.includes(ka.mine) && !kar.keys.includes(ka.theirs) && kar.theirs === ka.other, [kar, ka]);
  await begin();
  await p.screenshot({ path: SHOTS8 + '02-pass-and-play-board.png' });
  check('the board shows rival heroes in their colours and a players row', (await p.$$('.rival-token')).length === 2 && (await p.$$('#players-row .pchip')).length === 3);

  // --- player-versus-player ---
  await mpGame(['garrick', 'lira']);
  let A = await arena();
  check('PvP arena ready', !!A, A);
  const mv8 = await ev(a => HCGame.moveInfo(a.X).reason, A);
  check('you can’t walk into a rival’s tile: attack it instead', /A rival’s tile: attack it/.test(mv8), mv8);
  const ai1 = await ev(a => { const i = HCGame.attackInfo(a.X); return { ok: i.ok, mode: i.mode, target: i.target }; }, A);
  check('an empty rival tile: one roll vs 7 + its defense (Plains: 7)', ai1.ok && ai1.mode === 'empty' && ai1.target === 7, ai1);
  await reenter(); await tap(A.X); await p.waitForTimeout(250);
  check('the tile panel offers the attack', await p.isVisible('#btn-attack'));
  await p.click('#btn-attack'); await p.waitForTimeout(250);
  await roll([1, 1]);
  const e1 = await ev(a => ({ owner: HCGame.state.tiles[a.X].owner, hp: HCGame.state.hero.health, ap: HCGame.state.hero.ap, fat: HCGame.state.hero.fatigue }), A);
  check('a miss on an empty tile: the fight ends, you lose 1 (Health with no soldiers), 2 AP and +1 Fatigue spent', e1.owner === 'p2' && e1.hp === 5 && e1.ap === 2 && e1.fat === 1 && /Beaten back/.test(await txt('#bt-banner')), e1);
  await closeBattle();
  await ev(() => { HCGame.state.hero.ap = 4; HCGame.save(); }); await reenter();
  await tap(A.X); await p.click('#btn-attack'); await p.waitForTimeout(200); await roll([6, 6]);
  const e2 = await ev(a => ({ owner: HCGame.state.tiles[a.X].owner, pos: HCGame.state.hero.pos, xp: HCGame.state.hero.xp }), A);
  check('a hit takes it: the tile is yours, you advance, +1 XP', e2.owner === 'player' && e2.pos === A.X && e2.xp === 1 && /The tile is yours/.test(await txt('#bt-banner')), e2);
  await closeBattle();
  // a defended tile: opposed rolls, the defender may hold or retreat
  A = await arena();
  await ev(a => { const S = HCGame.state, b = S.players[1].st.hero; b.pos = a.X; b.from = a.Z; S.tiles[a.X].soldiers = 2; HCGame.save(); }, A); await reenter();
  const ai2 = await ev(a => { const i = HCGame.attackInfo(a.X); return { mode: i.mode, dice: i.def.dice, dmod: i.def.mod, hero: !!i.def.hero }; }, A);
  check('a guarded tile: both sides roll (Lira 2d6 + Might 1 + 2 soldiers = +3)', ai2.mode === 'defended' && ai2.dice === 2 && ai2.dmod === 3 && ai2.hero, ai2);
  await tap(A.X); await p.click('#btn-attack'); await p.waitForTimeout(200);
  await roll([6, 6, 1, 1]);
  const e3 = await ev(a => ({ status: HCGame.state.battle.status, ts: HCGame.state.tiles[a.X].soldiers }), A);
  check('you win the round: the defender loses 1 soldier, and their hero must choose', e3.status === 'defchoice' && e3.ts === 1 && (await p.isVisible('#bt-defchoice')) && /Blue/.test(await txt('#bt-def-text')), e3);
  await p.screenshot({ path: SHOTS8 + '03-rival-fight.png' });
  await p.click('#btn-def-retreat'); await p.waitForTimeout(250);
  const e4 = await ev(a => ({ bpos: HCGame.state.players[1].st.hero.pos, status: HCGame.state.battle.status }), A);
  check('the defending hero retreats to a tile of theirs next door; the soldier left keeps fighting', e4.bpos === A.Z && e4.status === 'pressing', e4);
  await roll([6, 6, 1]);
  const e5 = await ev(a => ({ owner: HCGame.state.tiles[a.X].owner, xp: HCGame.state.hero.xp, done: HCGame.state.battle.done && HCGame.state.battle.done.end }), A);
  check('the last defender falls: the tile and its buildings change owner, +2 XP', e5.owner === 'player' && e5.done === 'won' && e5.xp === 3, e5);
  await closeBattle();
  // ties go to the defender — unless the attacker is a Warrior (Garrick is)
  A = await arena();
  await ev(a => { const S = HCGame.state, b = S.players[1].st.hero; b.pos = a.X; b.health = 6; HCGame.save(); }, A); await reenter();
  await ev(a => HCGame.attackStart(a.X), A);
  const tie = await ev(() => { const v = HCGame.battleView(), m = v.mod, d = v.def.mod; for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) for (let x = 1; x <= 6; x++) for (let y = 1; y <= 6; y++) if (a + b + m === x + y + d) { HCGame._forceDice([a, b, x, y]); const r = HCGame.battleRoll(); return { tie: r.tie, hit: r.hit }; } return null; });
  check('a tied round goes to the Warrior attacker', tie && tie.tie && tie.hit, tie);
  await ev(() => { HCGame.state.battle = null; HCGame.save(); });
  // a city: 5+ soldiers, 16+
  A = await arena();
  await ev(a => { const S = HCGame.state; S.tiles[a.X].s = 'town'; S.hero.soldiers = 3; HCGame.save(); }, A);
  const c1 = await ev(a => HCGame.attackInfo(a.X).reason, A);
  await ev(() => { HCGame.state.hero.soldiers = 5; HCGame.save(); });
  const c2 = await ev(a => { const i = HCGame.attackInfo(a.X); return { mode: i.mode, target: i.target, loss: i.loss }; }, A);
  check('a city needs at least 5 soldiers with the hero, and is a 16+ fight with 2 losses a miss', /at least 5 soldiers/.test(c1) && c2.mode === 'city' && c2.target === 16 && c2.loss === 2, [c1, c2]);
  await reenter(); await tap(A.X); await p.click('#btn-attack'); await p.waitForTimeout(200);
  await roll([1, 1]);
  const c3 = await ev(() => ({ sold: HCGame.state.hero.soldiers, status: HCGame.state.battle.status }));
  await roll([6, 6]);
  const c4 = await ev(a => ({ owner: HCGame.state.tiles[a.X].owner, s: HCGame.state.tiles[a.X].s, xp: HCGame.state.hero.xp }), A);
  check('city: a miss costs 2 soldiers; a hit on the empty town takes it, town and all (+3 XP)', c3.sold === 3 && c3.status === 'pressing' && c4.owner === 'player' && c4.s === 'town' && c4.xp === 6, [c3, c4]);
  await closeBattle();
  // soldiers alone may attack only an empty, non-city rival tile
  A = await arena();
  await ev(a => { const S = HCGame.state; S.tiles[a.Y].soldiers = 2; S.tiles[a.Y].uap = 2; S.hero.pos = S.home; HCGame.save(); }, A);
  const u1 = await ev(a => { const i = HCGame.unitMoveInfo(a.Y, a.X, 2); return { ok: i.ok, rival: i.rivalAttack, target: i.target }; }, A);
  await force([6]); const u2 = await ev(a => { const r = HCGame.unitMove(a.Y, a.X, 2); return { taken: r.garrison.taken, owner: HCGame.state.tiles[a.X].owner, sold: HCGame.state.tiles[a.X].soldiers }; }, A);
  await ev(a => { const S = HCGame.state; S.tiles[a.Z].soldiers = 1; S.tiles[a.X].uap = 2; HCGame.save(); }, A);
  const u3 = await ev(a => HCGame.unitMoveInfo(a.X, a.Z, 2).reason, A);
  check('a unit takes an empty rival tile (1d6 + soldiers vs 7) but can’t attack a guarded one', u1.ok && u1.rival && u1.target === 7 && u2.taken && u2.owner === 'player' && u2.sold === 2 && /Defended/.test(u3), [u1, u2, u3]);

  // --- review 21: trade from the menu, any time on your turn; no formal alliances ---
  await mpGame(['brynn', 'lira']);
  await ev(() => { const S = HCGame.state, b = S.players[1].st.hero; S.hero.gold = 6; b.stock.lumber = 2;
    const away = Object.keys(S.tiles).find(k => S.tiles[k].owner !== 'player' && !S.tiles[k].s && S.tiles[k].ring !== 1 && S.tiles[k].t !== 'fortress'); S.hero.pos = away; b.pos = away; HCGame.save(); }); await reenter();
  await p.click('#btn-menu'); await p.waitForTimeout(200);
  check('the menu offers Trade in a multiplayer game, even with both heroes away from any town', await p.isVisible('#btn-menu-trade'));
  await p.click('#btn-menu-trade'); await p.waitForTimeout(200);
  check('the trade window has no alliance buttons', (await p.isVisible('#btn-tr-with-1')) && !(await p.$('#btn-ally-1')) && !(await p.$('#btn-break-1')) && !/alliance/i.test(await txt('#modal-trade')));
  await p.click('#btn-tr-with-1'); await p.click('#tr-give-gold-plus'); await p.click('#tr-give-gold-plus'); await p.click('#tr-get-lumber-plus');
  await p.click('#btn-tr-propose');
  check('the other player is asked to agree', /Blue, do you agree/.test(await txt('#tr-body')));
  await p.click('#btn-tr-agree'); await p.waitForTimeout(200);
  const tr = await ev(() => { const S = HCGame.state, b = S.players[1].st.hero; return { g: S.hero.gold, l: S.hero.stock.lumber || 0, bg: b.gold, bl: b.stock.lumber, alliances: S.alliances }; });
  check('trade at agreed amounts: 2 gold for 1 lumber; no alliance state in the save', tr.g === 4 && tr.l === 1 && tr.bg === 5 && tr.bl === 1 && tr.alliances === undefined, tr);
  await p.click('#btn-trade-close');

  // --- elimination ---
  await mpGame(['garrick', 'lira']);
  A = await arena();
  await ev(a => { const S = HCGame.state, b = S.players[1].st.hero; b.pos = a.X; b.health = 1; HCGame.save(); }, A); await reenter();
  await ev(a => HCGame.attackStart(a.X), A); await force([6, 6, 1, 1]); await ev(() => HCGame.battleRoll());
  const el = await ev(a => { const S = HCGame.state, pb = S.players[1]; return { out: pb.eliminated, owned: Object.values(S.tiles).filter(t => t.owner === 'p2').length, home: S.tiles[pb.st.home].s, homeOwner: S.tiles[pb.st.home].owner, x: S.tiles[a.X].owner, over: S.over }; }, A);
  check('multiplayer: a starting hero killed in a fight eliminates that player; their tiles become unowned, buildings stay; the game goes on', el.out && el.owned === 0 && el.home === 'home' && el.homeOwner === null && el.x === 'player' && el.over === null, el);
  await ev(() => { HCGame.state.battle = null; HCGame.save(); });
  // the current player dies in upkeep: eliminated, and the turn passes on by itself
  await mpGame(['garrick', 'lira', 'rowan']);
  await ev(() => { const S = HCGame.state; HCGame._withPlayer(0, () => { S.hero.food = 1; S.hero.water = 0; S.hero.health = 2; }); S.turnReport = null; HCGame.endTurn(); S.turnReport = null; HCGame.endTurn(); S.turnReport = null; HCGame.save(); });
  await reenter();
  await safeEnd(); await begin(); await p.waitForTimeout(400);
  const el2 = await ev(() => { const S = HCGame.state; return { out: S.players[0].eliminated, cur: S.cur, over: S.over, rep: S.turnReport && S.turnReport.open, from: S.turnReport && S.turnReport.from }; });
  check('the player whose hero starved is out; play passes straight to the next player', el2.out && el2.cur === 1 && el2.over === null && el2.rep && el2.from === 'Red', el2);
  await begin();
  check('the eliminated player shows as out', /out/.test(await txt('#pchip-0')));

  // --- win modes ---
  await mpGame(['garrick', 'lira']);
  const w1 = await ev(() => { const S = HCGame.state; let n = 0; Object.keys(S.tiles).forEach(k => { const t = S.tiles[k]; if (t.t !== 'fortress' && n < 19) { t.owner = 'player'; n++; } }); S.kingDown = 1; S.kingBy = 'p2'; HCGame.save(); const a = S.over; S.kingBy = 'player'; HCGame.save(); return { before: a, after: S.over, winner: S.winner }; });
  await tap(await ev(() => HCGame.state.hero.pos)); await p.waitForTimeout(300);
  check('default win: only the player who overthrew the king wins with 19 tiles', w1.before === null && w1.after === 'won' && w1.winner === 'player' && /Red wins/.test(await txt('#over-title')), w1);
  await p.goto(URL); await ev(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(250);
  await p.click('#btn-new'); await p.click('#mode-king'); await p.click('#btn-begin'); await p.waitForTimeout(400); await fixE1();
  const w2 = await ev(() => { const S = HCGame.state; S.kingDown = 1; S.kingBy = 'player'; S.tiles['0,0'].owner = 'player'; Object.keys(S.tiles).forEach(k => { if (S.tiles[k].t !== 'fortress' && S.tiles[k].ring !== 1) S.tiles[k].owner = 'player'; }); HCGame.save(); return { mode: S.mode, over: S.over }; });
  await reenter(); await safeEnd();
  const w3 = await ev(() => ({ over: HCGame.state.over, how: HCGame.state.winHow }));
  check('“Become king”: 30 tiles are not enough — you win when you still hold the fortress at the start of your next turn', w2.mode === 'king' && w2.over === null && w3.over === 'won' && w3.how === 'king', [w2, w3]);
  await begin(); await p.waitForTimeout(300);
  check('the game-over screen names the win mode', /crowned/i.test(await txt('#over-title')));
  await p.goto(URL); await ev(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(250);
  await p.click('#btn-new'); await p.click('#mode-all'); await p.click('#btn-begin'); await p.waitForTimeout(400);
  const w4 = await ev(() => { const S = HCGame.state; const sel = Object.keys(S.tiles).filter(k => S.tiles[k].t !== 'fortress'); S.kingDown = 1; S.kingBy = 'player'; sel.slice(0, 35).forEach(k => S.tiles[k].owner = 'player'); S.tiles[sel[35]].owner = null; HCGame.save(); const a = S.over; S.tiles[sel[35]].owner = 'player'; HCGame.save(); return { a, b: S.over, how: S.winHow }; });
  check('“Control all tiles”: the king plus 35 tiles is not a win; all 36 is', w4.a === null && w4.b === 'won' && w4.how === 'all', w4);

  // --- rare items ---
  await newGameColor('purple');
  await ev(() => { const S = HCGame.state; S.rareDeck = ['stormcaller'].concat(S.rareDeck.filter(x => x !== 'stormcaller')); S.hero.gold = 3; HCGame.save(); }); await reenter();
  await tap('-1,3'); await p.waitForTimeout(300);
  await ev(() => HCGame._forceRare([6])); await tap('-2,3'); await p.waitForTimeout(800);
  const ro = await ev(() => ({ offer: HCGame.state.rareOffer && HCGame.state.rareOffer.id, deck: HCGame.state.rareDeck.length }));
  check('entering your town on a 6: a rare item is for sale this visit (drawn from the 12-card deck)', ro.offer === 'stormcaller' && ro.deck === 11 && await p.isVisible('#modal-rare'), ro);
  check('the card uses the approved rare-item frame and back', (await p.getAttribute('#r-card .r-frame', 'src')) === 'assets/cards/frame-rare.webp' && (await p.getAttribute('#r-back', 'src')) === 'assets/cards/back-rare.webp' && /Stormcaller Blade/.test(await txt('#r-title')) && /Weapon/i.test(await txt('#r-type')));
  check('15 gold: with 3 gold you can’t buy it', await p.isDisabled('#btn-rare-buy') && /Needs 15 gold/.test(await txt('#btn-rare-buy')));
  await p.waitForTimeout(700); await p.screenshot({ path: SHOTS8 + '04-rare-item.png' });
  await p.click('#btn-rare-close');
  await tap('-1,3'); await p.waitForTimeout(300);
  const ro2 = await ev(() => ({ offer: HCGame.state.rareOffer, deck: HCGame.state.rareDeck.length }));
  check('not bought: it goes back into the rare deck when you leave', ro2.offer === null && ro2.deck === 12, ro2);
  await ev(() => { const S = HCGame.state; S.rareDeck = ['stormcaller'].concat(S.rareDeck.filter(x => x !== 'stormcaller')); S.hero.gold = 20; S.hero.ap = 4; HCGame.save(); }); await reenter();
  await ev(() => HCGame._forceRare([6])); await tap('-2,3'); await p.waitForTimeout(800);
  await p.click('#btn-rare-close'); await p.click('#btn-shop'); await p.waitForTimeout(200);
  check('the shop shows the rare item for sale', await p.isVisible('#btn-rare-view'));
  await p.click('#btn-rare-view'); await p.waitForTimeout(200);
  await p.click('#btn-rare-buy'); await p.waitForTimeout(200);
  const rb = await ev(() => { const h = HCGame.state.hero; return { wm: h.weaponMight, rare: h.gear.weapon && h.gear.weapon.rare, gold: h.gold, deck: HCGame.state.rareDeck.length, offer: HCGame.state.rareOffer }; });
  check('bought for 15 gold (Brynn’s old weapon sold for 1): Stormcaller Blade equipped (+3 Might), out of the deck', rb.wm === 3 && rb.rare === 'stormcaller' && rb.gold === 6 && rb.deck === 11 && rb.offer === null, rb);
  await p.click('#btn-shop-close');
  check('the sidebar lists the rare gear', /Stormcaller Blade/.test(await txt('#items-row')) && /Stormcaller Blade/.test(await txt('#stats-line')) === false);
  // a rare item as a mission reward (Ruins, or any Hard mission), 1d6: 6
  await newGameColor('purple');
  await ev(() => { const S = HCGame.state; S.tiles['1,2'].t = 'ruins'; S.tiles['1,2'].mission = null; S.rareDeck = ['horn'].concat(S.rareDeck.filter(x => x !== 'horn')); HCGame.save(); }); await reenter();
  await tap('1,2'); await p.waitForTimeout(700);
  await ev(() => HCGame._forceRare([6])); await force([6, 6]); await p.click('#btn-fight'); await p.waitForTimeout(400);
  check('winning a mission on Ruins can turn up a rare item: take it or leave it', (await p.isVisible('#btn-choose-take')) && (await p.$('#m-choice .mini-rcard')) !== null);
  await p.click('#btn-choose-take'); await p.waitForTimeout(200);
  const hn = await ev(() => HCGame.state.hero.items.slice());
  check('kept: the War Horn is a one-use item in hand', hn.includes('horn') && await ev(() => !!document.getElementById('btn-item-horn') || true), hn);
  if (await p.isVisible('#btn-continue-m')) await p.click('#btn-continue-m');
  await p.waitForTimeout(200);
  // effects
  const fx = await ev(() => {
    const G = HCGame, S = G.state, h = S.hero, out = {};
    // War Horn: no Leadership cap for the next fight
    h.pos = '0,2'; S.tiles['0,2'].owner = 'player'; S.tiles['0,2'].mission = null; h.soldiers = 8; h.ap = 4; h.fatigue = 0;
    const before = G.attackInfo('0,1').mod; G.useHorn(); const after = G.attackInfo('0,1').mod; out.horn = [before, after, h.items.includes('horn')];
    G.attackStart('0,1'); out.hornSpent = [S.battle.horn, h.horn]; S.battle = null; h.soldiers = 0;
    // Crown-Breaker: +2 more against the king's ring or fortress
    h.gear.weapon = { rare: 'crownbreaker', name: 'Crown-Breaker Hammer', n: 2, kingBonus: 2 }; h.weaponMight = 2; out.crown = G.attackInfo('0,1').court;
    // Ranger's Cloak: rough terrain no extra AP; Endless Waterskin: moving uses no water
    h.pos = '0,3'; h.ap = 4; h.water = 5; Object.assign(S.tiles['1,2'], { t: 'forest', owner: null }); const f0 = G.moveInfo('1,2'); h.gear.armor = { rare: 'cloak', name: 'Ranger’s Cloak', n: 1, rough: true }; const f1 = G.moveInfo('1,2');
    h.gear.trinket = { rare: 'waterskin', name: 'Endless Waterskin', kind: null, n: 0, waterskin: true }; const f2 = G.moveInfo('1,2'); out.move = [S.tiles['1,2'].t, f0.ap, f1.ap, f2.water, f0.water];
    // Banner: +2 Leadership
    const cap0 = G.leadershipCap(); h.gear.trinket = { rare: 'banner', name: 'Banner', kind: 'leadership', n: 2, banner: true }; out.banner = G.leadershipCap() - cap0;
    // Scroll of Return
    h.items.push('scroll'); h.pos = '1,2'; S.tiles['1,2'].owner = 'player'; const sr = G.useScroll(); out.scroll = [sr.ok, h.pos === S.home || S.tiles[h.pos].s === 'town' || S.tiles[h.pos].s === 'home', h.items.includes('scroll')];
    // Sage's Lens: once per turn, redraw a mission card
    h.gear.trinket = { rare: 'lens', name: 'Sage’s Lens', kind: 'wits', n: 2, lens: true }; h.pos = '1,2'; S.tiles['1,2'].owner = null; S.tiles['1,2'].mission = 'E1'; S.tiles['1,2'].triedTurn = null; S.enc = null; S.choices = [];
    const l1 = G.redraw(), l2 = G.redrawInfo(); out.lens = [l1.ok, l2.reason, G.witsTotal() - h.stats.wits];
    // Ferryman's Coin: one water crossing with no boat
    const wk = Object.keys(S.tiles).find(k => HCData.TERRAIN[S.tiles[k].t].water && S.tiles[k].ring !== 1 && G.neighbors(k).some(n => S.tiles[n].t !== 'fortress' && !HCData.TERRAIN[S.tiles[n].t].water && S.tiles[n].ring !== 1));
    const from = G.neighbors(wk).find(n => S.tiles[n].t !== 'fortress' && !HCData.TERRAIN[S.tiles[n].t].water && S.tiles[n].ring !== 1);
    Object.values(S.tiles).forEach(t => { if (t.s === 'boat') t.s = null; }); h.pos = from; h.ap = 4; h.water = 5; S.tiles[wk].owner = null; S.tiles[wk].mission = 'E1'; S.tiles[wk].s = null;
    const c0 = G.moveInfo(wk).ok; h.items.push('ferryman'); const c1 = G.moveInfo(wk); const mv = G.move(wk); out.coin = [c0, c1.ok, c1.coin, mv.ok, h.items.includes('ferryman')];
    G.save(); return out;
  });
  check('War Horn: the next fight ignores the Leadership cap (8 soldiers, not 4), then it is spent', fx.horn[1] - fx.horn[0] === 4 && !fx.horn[2] && fx.hornSpent[0] === true && fx.hornSpent[1] === false, fx.horn);
  check('Crown-Breaker Hammer: +2 more against the king’s ring', fx.crown === 2, fx.crown);
  check('Ranger’s Cloak: no extra AP on rough terrain; Endless Waterskin: moving uses no Water', fx.move[1] === 2 && fx.move[2] === 1 && fx.move[3] === 0 && fx.move[4] === 2, fx.move);
  check('Banner of the Lost Legion: +2 Leadership', fx.banner === 2, fx.banner);
  check('Scroll of Return: back to a town you own, used up', fx.scroll[0] && fx.scroll[1] && !fx.scroll[2], fx.scroll);
  check('Sage’s Lens: +2 Wits and one mission redraw a turn', fx.lens[0] && /Already used this turn/.test(fx.lens[1]) && fx.lens[2] === 2, fx.lens);
  check('Ferryman’s Coin: one water tile with no boat, then it is spent', fx.coin[0] === false && fx.coin[1] && fx.coin[2] && fx.coin[3] && !fx.coin[4], fx.coin);
  const sat = await ev(() => { const G = HCGame, S = G.state, h = S.hero; S.enc = null; S.choices = []; S.battle = null; h.food = 5; h.gear.trinket = { rare: 'satchel', name: 'Bottomless Satchel', kind: null, n: 0, satchel: true }; S.turnReport = null; G.endTurn(); const a = h.food; S.turnReport.open = false; G.endTurn(); return [a, S.hero.food]; });
  check('Bottomless Satchel: Food drops only every other turn', sat[0] === 5 && sat[1] === 4, sat);
  // a Milestone 7 save becomes a Milestone 8 save
  await newGameColor('white');
  await ev(() => { const S = JSON.parse(localStorage.getItem('hexconquest.save.v1')); S.v = 7; ['players', 'cur', 'start', 'pid', 'home', 'round', 'mode', 'alliances', 'rareDeck', 'rareOffer', 'kingBy', 'setup'].forEach(f => delete S[f]); localStorage.setItem('hexconquest.save.v1', JSON.stringify(S)); });
  await reenter();
  const mg8 = await ev(() => { const S = HCGame.state; return { v: S.v, n: S.players.length, pid: S.pid, home: S.home, deck: S.rareDeck.length, mode: S.mode, color: S.players[0].color }; });
  check('a Milestone 7 save upgrades to the current version: one player, the home town, the 12-card rare deck, the default win mode', mg8.v === CUR_V && mg8.n === 1 && mg8.pid === 'player' && mg8.home === '0,3' && mg8.deck === 12 && mg8.mode === 'default' && mg8.color === 'white', mg8);
  // solo draft: 6 at a time
  await p.goto(BASE); await ev(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(250);
  await p.click('#btn-new'); await p.click('#btn-begin'); await p.waitForTimeout(500);
  check('solo draft: no cover screen, a hand of 6', !(await p.isVisible('#modal-cover')) && (await p.$$('.htile')).length === 6);
  for (let i = 0; i < 6; i++) { const k = await ev(() => { const v = HCGame.setupView(); return v.slots.find(s => v.hasHome || HCGame.slotCoords(s).ring === 1 || v.hand.some(x => HCGame.canHome(s, x))) || v.slots[0]; }); const hi = await ev(k => { const v = HCGame.setupView(); const j = v.hasHome ? 0 : v.hand.findIndex(x => HCGame.canHome(k, x)); return j < 0 ? 0 : j; }, k); await p.click('#hand-' + hi); await p.click('#slot-' + k.replace(',', '\\,'), { force: true }); await p.waitForTimeout(120); }
  const sd = await ev(() => ({ placed: HCGame.state.setup.placed, dealt: HCGame.state.setup.dealt, hand: HCGame.setupView().hand.length }));
  check('all 6 placed, then the next 6 are drawn', sd.placed === 6 && sd.dealt === 2 && sd.hand === 6, sd);
  await ev(() => HCGame.autoDraft()); await reenter();
  const sd2 = await ev(() => { const S = HCGame.state; return { setup: S.setup, turn: S.turn, owned: Object.values(S.tiles).filter(t => t.owner === 'player').map(t => t.s).sort().join(), rep: !!(S.turnReport && S.turnReport.open), pos: S.hero.pos === S.home }; });
  check('solo draft done: home town + 2 towns + 3 campsites, turn 1, hero at home', sd2.setup === null && sd2.turn === 1 && sd2.owned === 'camp,camp,camp,home,town,town' && !sd2.rep && sd2.pos, sd2);
  console.log('M8 screenshots written to ' + SHOTS8);

  // ================= REVIEW CHANGES =================
  // skip placement, any player count, any time in the towns/camps phase
  await p.goto(BASE); await ev(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(250);
  await p.click('#btn-new'); await p.click('#btn-begin'); await p.waitForTimeout(400);
  await ev(() => { let g = 0; while (HCGame.state.setup.phase === 'tiles' && g++ < 60) { const v = HCGame.setupView(); let hi = 0, slot = v.slots[0]; if (!v.hasHome) { const ok = v.slots.find(k => v.hand.some(x => HCGame.canHome(k, x))); if (ok) { slot = ok; hi = v.hand.findIndex(x => HCGame.canHome(ok, x)); } } HCGame.placeTile(hi, slot); } });
  await reenter();
  const sk0 = await ev(() => ({ kind: HCGame.setupView().kind, btn: !!document.getElementById('btn-skip-place') }));
  check('solo setup, towns phase: a "Skip this placement" button is shown', sk0.kind === 'town' && sk0.btn && await p.isVisible('#btn-skip-place'), sk0);
  await p.screenshot({ path: SHOTSR + '02-skip-placement.png' });
  await p.click('#btn-skip-place'); await p.waitForTimeout(200);
  const sk1 = await ev(() => ({ qi: HCGame.state.setup.qi, towns: Object.values(HCGame.state.tiles).filter(t => t.s === 'town').length }));
  check('skipping moves on to the next placement without placing anything', sk1.qi === 1 && sk1.towns === 0, sk1);
  await ev(() => HCGame.autoDraft()); await reenter();
  const sk2 = await ev(() => Object.values(HCGame.state.tiles).filter(t => t.owner === 'player').map(t => t.s).sort().join());
  check('after one skip the solo player starts with home + 1 town + 3 campsites', sk2 === 'camp,camp,camp,home,town', sk2);
  await p.goto(URL); await p.waitForTimeout(250);
  // a home-town placement can't be skipped
  // reclaim stops when the king is beaten; reclaimed tile refills to 4
  await newGameColor('blue');
  await ev(() => { const S = HCGame.state; Object.values(S.tiles).filter(t => t.ring === 1).forEach(t => { t.owner = 'player'; t.troops = 0; }); S.hero.pos = '0,1'; S.hero.soldiers = 8; HCGame.save(); }); await reenter();
  await ev(() => { HCGame.attackStart('0,0'); HCGame._forceDice([1, 1]); HCGame.battleRoll(); HCGame.battleRetreat(); HCGame.battleClose(); HCGame.save(); });
  const rcl = [];
  let rOk = true, rSteps = 0;
  for (let i = 0; i < 12; i++) {
    if ((await ev(() => HCGame.state.reclaim.length)) === 0) break;
    const before = await ev(() => Object.keys(HCGame.state.tiles).filter(k => HCGame.state.tiles[k].ring === 1 && HCGame.state.tiles[k].owner === 'king'));
    const held = await ev(() => Object.values(HCGame.state.tiles).filter(t => t.ring === 1 && t.owner === 'player').length);
    const rc = await ev(() => { const S = HCGame.state; S.turnReport = null; S.hero.food = 9; S.hero.water = 9; HCGame._forceDice([6, 6]); HCGame.endTurn(); const rep = S.turnReport && S.turnReport.reclaim; S.turnReport = null; HCGame.save(); return rep ? { key: rep.key, win: rep.kingWins, troops: S.tiles[rep.key].troops, owner: S.tiles[rep.key].owner } : null; });
    rSteps++;
    // each of the retreating player's turns: one of their ring tiles is attacked, and a win leaves exactly 1 troop on it (older ones may refill)
    if (held > 0 && (!rc || !rc.win || before.includes(rc.key) || rc.owner !== 'king' || rc.troops !== 1)) rOk = false;
    rcl.push(rc ? [rc.key, rc.win, rc.troops].join(':') : 'none');
  }
  check('after a retreat the king attacks one of your ring tiles each turn and a win puts exactly 1 troop there, until he has all six', rOk && rSteps >= 1 && (await ev(() => Object.values(HCGame.state.tiles).filter(t => t.ring === 1 && t.owner === 'king').length)) === 6 && (await ev(() => HCGame.state.reclaim.length)) === 0, { rcl, rSteps });
  let ref = false; for (let i = 0; i < 3 && !ref; i++) { await ev(() => { const S = HCGame.state; S.turnReport = null; HCGame.endTurn(); S.turnReport = null; HCGame.save(); }); ref = await ev(() => Object.values(HCGame.state.tiles).filter(t => t.ring === 1).every(t => t.troops === 4)); }
  check('reclaimed ring tiles refill to 4 on the every-2-rounds refill', ref);
  // ring & king state screenshot: hero holds all six, fortress attackable at 20
  await newGameColor('blue');
  await ev(() => { const S = HCGame.state; Object.values(S.tiles).filter(t => t.ring === 1).forEach(t => { t.owner = 'player'; t.troops = 0; }); S.hero.pos = '0,1'; S.hero.soldiers = 6; S.hero.ap = 3; HCGame.save(); }); await reenter();
  await tap('0,0'); await p.waitForTimeout(300);
  await p.screenshot({ path: SHOTSR + '03-ring-and-king.png' });
  check('fortress panel shows a flat 20 and lets you attack with all 6 ring tiles held', /challenge 20\./.test(await txt('#tile-panel')) && !(await p.isDisabled('#btn-attack')), await txt('#tile-panel'));
  // v8 save -> v9
  await ev(() => { const S = JSON.parse(localStorage.getItem('hexconquest.save.v1')); S.v = 8; S.alliances = [{ a: 'player', b: 'p2' }]; delete S.reclaim; localStorage.setItem('hexconquest.save.v1', JSON.stringify(S)); });
  await reenter();
  const mg9 = await ev(() => { const S = HCGame.state; return { v: S.v, al: S.alliances, rc: S.reclaim }; });
  check('a v8 save upgrades to the current version: alliances dropped, reclaim list added', mg9.v === CUR_V && mg9.al === undefined && Array.isArray(mg9.rc), mg9);
  console.log('review screenshots written to ' + SHOTSR);

  await p.setViewportSize({ width: 1280, height: 720 }); await p.waitForTimeout(200);
  // --- trade expansion: tiles, gear, rare items and soldiers can be traded ---
  await mpGame(['brynn', 'lira']);
  const tx = await ev(() => {
    const S = HCGame.state, b = S.players[1].st.hero;
    const mine = Object.keys(S.tiles).filter(k => S.tiles[k].owner === 'player' && S.tiles[k].s !== 'home' && k !== S.home).sort();
    const tile = mine[0], bt = S.tiles[tile]; bt.p = 'mine'; bt.soldiers = 2;
    const theirs = Object.keys(S.tiles).filter(k => S.tiles[k].owner === 'p2' && S.tiles[k].s !== 'home' && k !== S.players[1].st.home).sort()[0];
    S.hero.soldiers = 4; b.soldiers = 1;
    S.hero.gear.armor = { n: 2 }; S.hero.items = ['scroll'];
    b.items = ['horn'];
    HCGame.save(); return { tile, theirs, home: S.home, bhome: S.players[1].st.home };
  });
  await reenter();
  await p.click('#btn-menu'); await p.waitForTimeout(150); await p.click('#btn-menu-trade'); await p.waitForTimeout(150);
  await p.click('#btn-tr-with-1'); await p.waitForTimeout(150);
  check('the trade window lists gear, rare items, soldiers and tiles for both players', (await p.$('#tr-give-gear-0_armor')) && (await p.$('#tr-give-items-0_0')) && (await p.$('#tr-give-sol-0-plus')) && (await p.$('#tr-give-tiles-' + tx.tile.replace(/[^a-z0-9]/gi, '_'))) && (await p.$('#tr-get-tiles-' + tx.theirs.replace(/[^a-z0-9]/gi, '_'))) && (await p.$('#tr-get-items-0_0')) && !(await p.$('#tr-give-tiles-' + String(tx.home).replace(/[^a-z0-9]/gi, '_'))));
  await p.click('#tr-give-sol-0-plus'); await p.click('#tr-give-sol-0-plus');
  await p.check('#tr-give-gear-0_armor'); await p.check('#tr-give-items-0_0'); await p.check('#tr-give-tiles-' + tx.tile.replace(/[^a-z0-9]/gi, '_'));
  await p.click('#tr-get-sol-0-plus'); await p.check('#tr-get-items-0_0'); await p.check('#tr-get-tiles-' + tx.theirs.replace(/[^a-z0-9]/gi, '_'));
  await p.click('#btn-tr-propose'); await p.waitForTimeout(150);
  const vp0 = p.viewportSize();
  await p.setViewportSize({ width: 1920, height: 1700 }); await p.waitForTimeout(200);
  await p.evaluate(() => { document.querySelectorAll('#modal-trade, #modal-trade *').forEach(e => { e.scrollTop = 0; }); });
  await p.evaluate(() => { document.querySelector('#modal-trade .panel').style.maxHeight = 'none'; });
  await p.screenshot({ path: SHOTSR + '01-trade-menu.png' });
  await p.evaluate(() => { document.querySelector('#modal-trade .panel').style.maxHeight = ''; });
  await p.setViewportSize(vp0); await p.waitForTimeout(200);
  await p.click('#btn-tr-agree'); await p.waitForTimeout(200);
  const txr = await ev(x => { const S = HCGame.state, b = S.players[1].st.hero, t = S.tiles[x.tile], u = S.tiles[x.theirs];
    return { ms: S.hero.soldiers, bs: b.soldiers, armor: S.hero.gear.armor, spares: (b.spares || []).map(g => g.slot + ':' + g.n), mItems: S.hero.items, bItems: b.items, to: t.owner, tp: t.p, ts: t.soldiers, uo: u.owner, log: S.log[0].msg }; }, tx);
  check('trading soldiers: 2 of Red’s party soldiers go to Blue, 1 of Blue’s comes to Red', txr.ms === 3 && txr.bs === 2, txr);
  check('trading gear: the equipped armor is unequipped and arrives as Blue’s spare gear', txr.armor === null && txr.spares.join() === 'armor:2', txr);
  check('trading rare items: Red’s Scroll of Return and Blue’s War Horn swap hands', txr.mItems.join() === 'horn' && txr.bItems.join() === 'scroll', txr);
  check('trading tiles: each tile changes owner, with its building and stationed soldiers', txr.to === 'p2' && txr.tp === 'mine' && txr.ts === 2 && txr.uo === 'player', txr);
  // spare gear can be equipped by its new owner
  const eq = await ev(() => { const r = HCGame._withPlayer(1, () => HCGame.equipSpare(0)); const b = HCGame.state.players[1].st.hero; return { r, armor: b.gear.armor, spares: (b.spares || []).length }; });
  check('Blue can equip the traded armor from spare gear', eq.r.ok && eq.armor && eq.armor.n === 2 && eq.spares === 0, eq);
  // home towns are refused; ring tiles can be traded and the all-six check follows the new owner
  const hx = await ev(() => { const S = HCGame.state; Object.values(S.tiles).filter(t => t.ring === 1).forEach(t => { t.owner = 'player'; t.troops = 0; });
    const ring = Object.keys(S.tiles).find(k => S.tiles[k].ring === 1); const before = HCGame.ringAll();
    const home = HCGame.trade(1, { tiles: [S.home] }, {}); const ok = HCGame.trade(1, { tiles: [ring] }, {});
    return { before, home, ok, after: HCGame.ringAll(), owner: S.tiles[ring].owner }; });
  check('a home town can’t be traded', !hx.home.ok && /home town/i.test(hx.home.reason), hx);
  check('a ring tile can be traded, and holding all six follows the new owner', hx.before && hx.ok.ok && !hx.after && hx.owner === 'p2', hx);
  // v9 save -> v10
  await ev(() => { const S = JSON.parse(localStorage.getItem('hexconquest.save.v1')); S.v = 9; delete S.hero.spares; localStorage.setItem('hexconquest.save.v1', JSON.stringify(S)); });
  await reenter();
  const mg10 = await ev(() => ({ v: HCGame.state.v, sp: HCGame.state.hero.spares }));
  check('a v9 save upgrades to v10: spare gear list added', mg10.v === 10 && Array.isArray(mg10.sp), mg10);
  await p.click('#btn-trade-close').catch(() => {});

  console.log('console errors/warnings:', JSON.stringify(errs));
  check('no console errors', errs.length === 0, errs);
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
  await b.close();
})();