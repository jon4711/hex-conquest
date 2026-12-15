const { chromium } = require('playwright-core');
const SHOTS = '/workspace/hex-conquest/screenshots-m2/';
const SHOTS3 = '/workspace/hex-conquest/screenshots-m3/';
require('fs').mkdirSync(SHOTS3, { recursive: true });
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
  // The M1/M2 checks below were written for a board where only the home town is yours. Milestone 3 starts you with 2 more towns and
  // 3 campsites (they produce every upkeep), so those legacy checks first strip the five extra structures ("baseline board").
  // The real Milestone 3 start is tested separately in GAME 3.
  const strip = async () => { await p.evaluate(() => { const S = HCGame.state; Object.keys(S.tiles).forEach(k => { const t = S.tiles[k]; if (t.s && t.s !== 'home') { t.s = null; t.owner = null; } }); HCGame.save(); }); await p.reload(); await p.waitForTimeout(300); await p.click('#btn-continue'); await p.waitForTimeout(500); };
  const fresh = async () => { await p.goto(URL); await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(300); await p.click('#btn-new'); await p.click('#btn-begin'); await p.waitForTimeout(500); };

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
  check('M1 save migrated all the way to v3 (colour, structures, gear)', mig.v === 3 && mig.soldiers === 0 && mig.troops === 4 && mig.pend === 0 && mig3.color === 'red' && mig3.town === 'town' && mig3.camp === 'camp' && mig3.own === 'player' && mig3.weapon === 1, [mig, mig3]);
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
  const newGameColor = async c => { await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(250); await p.click('#btn-new'); await p.click('#pick-' + c); await p.click('#btn-begin'); await p.waitForTimeout(600); };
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
  check('report: pick buttons for the two mountains and the desert camp', (await p.evaluate(() => document.querySelectorAll('#rep-upkeep .pickrow').length)) === 3, repP);
  await begin(); s = await st();
  check('upkeep: +3 Food (3 plains), +2 stone (2 mountains), +1 gold desert, +1 gold home = gold 5', s.stock.food === 3 && s.stock.stone === 2 && s.gold === 5 && s.owned === 6, s);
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
  check('M2 save upgraded to v3 (red, 6 structures, weapon kept)', m2.v === 3 && m2.color === 'red' && m2.town === 'town' && m2.own === 'player' && m2.home === 'home' && m2.w === 1 && m2.pieces === 6, m2);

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

  await p.setViewportSize({ width: 1280, height: 720 }); await p.waitForTimeout(200);
  console.log('console errors/warnings:', JSON.stringify(errs));
  check('no console errors', errs.length === 0, errs);
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
  await b.close();
})();