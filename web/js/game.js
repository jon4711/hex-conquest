/* Hex Conquest — Milestone 1–7 rules engine. Whole numbers only. */
window.HCGame = (function () {
  const D = window.HCData, R = D.RULES;
  const SAVE_KEY = "hexconquest.save.v1"; // same key as M1; the save itself carries v:2 and M1 saves are migrated on load
  const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, -1], [-1, 1]];
  let S = null;
  const forced = []; // test hook: queued die results

  function d6() { return forced.length ? forced.shift() : 1 + Math.floor(Math.random() * 6); }
  function key(q, r) { return q + "," + r; }
  function neighbors(k) { const [q, r] = k.split(",").map(Number); return DIRS.map(([dq, dr]) => key(q + dq, r + dr)).filter(n => S.tiles[n]); }
  function isAdjacent(a, b) { return neighbors(a).includes(b); }

  // heroSpec: a pre-made hero id ("brynn"), or a made-your-own / saved custom hero { name, cls, portrait, bonus: { stat: 1, ... } }
  function newGame(heroSpec, colorKey) {
    const board = D.buildBoard();
    const tiles = {};
    Object.keys(board).forEach(k => {
      const b = board[k];
      tiles[k] = { q: b.q, r: b.r, ring: b.ring, t: b.t, owner: b.ring === 1 ? "king" : null, home: k === D.HOME, s: null, mission: null, triedTurn: null, soldiers: 0, troops: b.ring === 1 ? R.ringTroops : 0, hired: { turn: 0, n: 0 }, p: null, unexplored: false, reward: false, uap: 0, ucr: 0 };
    });
    tiles[D.HOME].owner = "player"; tiles[D.HOME].s = "home";
    Object.keys(D.STRUCTURES).forEach(k => { if (tiles[k]) { tiles[k].s = D.STRUCTURES[k]; tiles[k].owner = "player"; tiles[k].mission = null; } });
    S = {
      v: 7, kingDown: null, ringTaken: {}, battle: null, color: D.COLORS[colorKey] ? colorKey : "red", turn: 1, over: null, deathCause: null, ownedCredit: 0, choices: [], enc: null, deck: newDeck(), recruits: [], lastRoll: null, turnReport: null, pendingUpkeep: [], pref: {},
      allies: [], nextHid: 1,
      hero: makeHero(heroSpec || "brynn", D.HOME, false),
      tiles, log: []
    };
    S.hero.hid = 0;
    const H = heroDef(S.hero);
    log("Turn 1. " + H.name + " sets out from " + (H.pron || "their") + " home town.");
    save();
    return S;
  }

  // ---------- Milestone 7: heroes ----------
  const STATS = ["might", "wits", "endurance", "leadership"];
  // A custom hero's two bonus points: exactly R.customBonusPoints, no more than 1 in the same stat.
  function bonusReason(bonus) {
    const b = bonus || {}, keys = Object.keys(b).filter(k => b[k]);
    if (keys.some(k => !STATS.includes(k) || b[k] !== 1)) return "No more than 1 bonus point in the same stat";
    if (keys.length !== R.customBonusPoints) return "Pick " + R.customBonusPoints + " bonus points (" + keys.length + " picked)";
    return null;
  }
  function customReason(spec) {
    if (!spec || typeof spec !== "object") return "No hero";
    if (!D.CLASSES[spec.cls]) return "Pick a class";
    if (!spec.name || !String(spec.name).trim()) return "Give your hero a name";
    if (String(spec.name).trim().length > 24) return "Names are 24 letters at most";
    if (!spec.portrait) return "Pick a portrait";
    return bonusReason(spec.bonus);
  }
  function customStats(cls, bonus) { const s = { might: 1, wits: 1, endurance: 1, leadership: 1 }; s[D.CLASSES[cls].stat] = 2; STATS.forEach(k => { if (bonus && bonus[k] === 1) s[k] += 1; }); return s; }
  // A fresh hero at the normal starting values. Recruits have 3 AP a turn.
  function makeHero(spec, pos, recruit) {
    const pre = typeof spec === "string" ? (D.HEROES[spec] || D.HEROES.brynn) : null;
    const cls = pre ? pre.cls : spec.cls, C = D.CLASSES[cls] || D.CLASSES.Warrior;
    const st = pre ? Object.assign({}, pre.stats) : customStats(cls, spec.bonus);
    const end = st.endurance, max = R.gaugeBase + end, wm = C.weapon || 0;
    const ap = recruit ? R.recruitAP : end >= 4 ? R.apEndurance4 : R.apBase;
    const h = {
      id: pre ? pre.id : "custom", pos, stats: st, weaponMight: wm,
      gear: { weapon: wm ? { n: wm } : null, armor: null, trinket: null },
      water: max, waterMax: max, food: max, foodMax: max, fatigue: 0, fatigueMax: max,
      health: R.gaugeBase, healthMax: R.gaugeBase, apMax: ap, ap,
      xp: 0, gold: R.startGold, soldiers: C.soldiers || 0, perks: {}, blessing: 0, from: null, items: [],
      stock: { lumber: 0, water: 0, stone: 0, ore: 0, food: 0, gems: 0, herbs: 0 }
    };
    if (!pre) h.def = { name: String(spec.name).trim(), cls, pron: "their", blurb: "Your own hero.", portrait: spec.portrait, custom: true, cid: spec.cid || null,
      bonus: Object.assign({}, spec.bonus || {}), stats: customStats(cls, {}), weaponMight: wm, classAbility: C.ability, twistKey: null, twist: null };
    if (recruit) h.recruit = true;
    return h;
  }
  function heroDef(h) { h = h || S.hero; return h.def || D.HEROES[h.id] || D.HEROES.brynn; }
  function twist(k) { return heroDef(S.hero).twistKey === k; }
  function allHeroes() { return [S.hero].concat(S.allies || []); }
  // Every hero you control, starting hero first, then recruits in the order they joined.
  function party() { return allHeroes().slice().sort((a, b) => a.hid - b.hid).map(h => ({ hid: h.hid, name: heroDef(h).name, portrait: heroDef(h).portrait, cls: heroDef(h).cls, recruit: !!h.recruit, active: h === S.hero, pos: h.pos, ap: h.ap, apMax: h.apMax, health: h.health, healthMax: h.healthMax, soldiers: h.soldiers })); }
  // Gold and the stockpile belong to you, not to one hero: they travel with whichever hero you are playing.
  function shareTo(a, b) { if (a === b) return; b.gold = a.gold; b.stock = Object.assign({}, a.stock); }
  function withHero(x, fn) { if (!x || x === S.hero) return fn(); const keep = S.hero; shareTo(keep, x); S.hero = x; try { return fn(); } finally { shareTo(x, keep); S.hero = keep; } }
  function heroAt(k) { return allHeroes().find(x => x.pos === k && !x.fallen) || null; }
  function switchInfo(hid) {
    if (S.over) return NO("Game over");
    if (reportOpen()) return NO("Finish the turn report first");
    if (busy()) return NO("Finish what you are doing first");
    if (S.hero.hid === hid) return NO("Already playing this hero");
    if (!(S.allies || []).some(x => x.hid === hid)) return NO("No such hero");
    return { ok: true };
  }
  function switchHero(hid) {
    const i = switchInfo(hid); if (!i.ok) return i;
    const j = S.allies.findIndex(x => x.hid === hid), old = S.hero, nw = S.allies[j];
    shareTo(old, nw); old.oc = S.ownedCredit; S.ownedCredit = nw.oc || 0;
    S.allies[j] = old; S.hero = nw;
    log("Now playing " + heroDef(nw).name + ".");
    save(); return { ok: true };
  }
  // A hero who joins you (H2 Rhea Flint, H3 Kael Ashen, H5 Dara Voss): their own gauges at the usual starting values, 3 AP a turn from next turn.
  function joinHero(name, withN, pos) {
    const id = D.RECRUIT_IDS[name]; if (!id) return null;
    const nh = makeHero(id, pos, true);
    nh.soldiers = Math.max(nh.soldiers, withN || 0); // Rhea's garrison of 3 = her Commander's 3 soldiers (not 6)
    nh.ap = 0; nh.hid = S.nextHid++; nh.joined = S.turn;
    S.allies.push(nh);
    return nh;
  }
  // A recruited hero at 0 Health leaves the game. Their party soldiers stay behind as a unit on a tile you hold (else they scatter).
  function removeFallen() {
    const gone = allHeroes().filter(x => x.fallen);
    if (!gone.length) return [];
    gone.forEach(x => {
      const here = S.tiles[x.pos], back = x.from && S.tiles[x.from];
      const stay = here && here.owner === "player" ? here : back && back.owner === "player" ? back : null;
      if (x.soldiers > 0 && stay) { addStationed(stay, x.soldiers); log(plural(x.soldiers, "soldier") + " of " + heroDef(x).name + " stay on the " + D.TERRAIN[stay.t].name + "."); }
    });
    if (S.hero.fallen) {
      const j = S.allies.findIndex(x => !x.fallen && !x.recruit) >= 0 ? S.allies.findIndex(x => !x.fallen && !x.recruit) : S.allies.findIndex(x => !x.fallen);
      const nw = S.allies[j]; shareTo(S.hero, nw); S.allies.splice(j, 1); S.hero = nw; S.ownedCredit = nw.oc || 0;
    }
    S.allies = S.allies.filter(x => !x.fallen);
    return gone.map(x => heroDef(x).name);
  }
  // Rowan Hale's Tracker twist: once per turn, look at the top mission card before entering a tile.
  function topCard() {
    if (fixedMission) return fixedMission;
    if (!S.deck || !S.deck.length) { S.deck = newDeck(Object.values(S.tiles).map(t => t.mission).filter(Boolean)); if (!S.deck.length) S.deck = newDeck(); log("The mission deck was reshuffled."); }
    return S.deck[0];
  }
  function peekInfo() {
    if (!twist("tracker")) return NO("Only Rowan Hale can track (Tracker)");
    if (S.over) return NO("Game over");
    if (reportOpen() || busy()) return NO("Finish what you are doing first");
    if (S.hero.peekTurn === S.turn) return NO("Already looked this turn");
    return { ok: true };
  }
  function peek() {
    const i = peekInfo(); if (!i.ok) return i;
    const id = topCard(); S.hero.peekTurn = S.turn; S.hero.peeked = id;
    log("Tracker: the next mission card is " + D.MISSIONS[id].title + " (" + D.MISSIONS[id].tier + ").");
    save(); return { ok: true, id, title: D.MISSIONS[id].title, tier: D.MISSIONS[id].tier };
  }
  function soldierPrice() { return heroDef(S.hero).soldierPrice || R.shop.soldier; }
  function marketPrice() { return heroDef(S.hero).marketBuy || R.shop.marketBuy; }
  function kingFightBonus() { return heroDef(S.hero).kingFightBonus || 0; }
  // Saved custom heroes live on this device (name, class, portrait, bonus picks); XP, gear, perks and gold reset every game.
  const HEROES_KEY = "hexconquest.heroes.v1";
  function customHeroes() { try { const a = JSON.parse(localStorage.getItem(HEROES_KEY) || "[]"); return Array.isArray(a) ? a.filter(x => !customReason(x)) : []; } catch (e) { return []; } }
  function saveCustomHero(spec) {
    const why = customReason(spec); if (why) return NO(why);
    const list = customHeroes(), rec = { cid: spec.cid || ("c" + Date.now().toString(36) + Math.floor(Math.random() * 1e4)), name: String(spec.name).trim(), cls: spec.cls, portrait: spec.portrait, bonus: Object.assign({}, spec.bonus) };
    const i = list.findIndex(x => x.cid === rec.cid); if (i >= 0) list[i] = rec; else list.push(rec);
    try { localStorage.setItem(HEROES_KEY, JSON.stringify(list)); } catch (e) { return NO("This device’s storage is full (try a smaller picture)"); }
    return { ok: true, hero: rec };
  }
  function deleteCustomHero(cid) { const list = customHeroes().filter(x => x.cid !== cid); try { localStorage.setItem(HEROES_KEY, JSON.stringify(list)); } catch (e) {} return { ok: true }; }

  function log(msg) { S.log.unshift({ turn: S.turn, msg }); if (S.log.length > 40) S.log.length = 40; }
  function save() { checkWin(); try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch (e) { /* storage full or blocked */ } }
  function migrate(s) {
    if (!s || ![1, 2, 3, 4, 5, 6, 7].includes(s.v) || !s.tiles || !s.hero) return null;
    if (s.v === 1) { // Milestone 1 save -> Milestone 2
      Object.keys(s.tiles).forEach(k => { const t = s.tiles[k]; t.soldiers = t.soldiers || 0; t.troops = t.ring === 1 && t.owner === "king" ? R.ringTroops : 0; });
      s.deathCause = s.over ? "Fell in a fight." : null; s.turnReport = null; s.pendingUpkeep = []; s.pref = {}; s.v = 2;
    }
    if (s.v === 2) { // Milestone 2 save -> Milestone 3: colour, structures, gear
      s.color = "red";
      Object.keys(s.tiles).forEach(k => { const t = s.tiles[k]; t.s = t.home ? "home" : null; t.hired = { turn: 0, n: 0 }; });
      Object.keys(D.STRUCTURES).forEach(k => { const t = s.tiles[k]; if (t && t.owner !== "king") { t.s = D.STRUCTURES[k]; t.owner = "player"; t.mission = null; } });
      const wm = s.hero.weaponMight || 0;
      s.hero.gear = { weapon: wm ? { n: wm } : null, armor: null, trinket: null };
      s.v = 3;
    }
    if (s.v === 3) { // Milestone 3 save -> Milestone 4: mission deck, reward-choice queue, encounters, XP perks
      s.choices = [];
      if (s.pendingChoice && s.pendingChoice.options) s.choices.push({ title: "Choose this tile’s resource", terrain: true, opts: s.pendingChoice.options.map(r => ({ key: r, label: D.RES_LABEL[r], give: [{ res: r }] })) });
      delete s.pendingChoice;
      s.enc = null; s.recruits = [];
      const used = Object.values(s.tiles).map(t => t.mission).filter(Boolean);
      s.deck = shuffle(D.DECK.filter(id => !used.includes(id)));
      s.hero.perks = {}; s.hero.blessing = 0; s.hero.from = null;
      s.v = 4;
    }
    if (s.v === 4) { // Milestone 4 save -> Milestone 5: production buildings, unexplored tiles, detached soldier units
      Object.values(s.tiles).forEach(t => { t.p = t.p || null; t.unexplored = false; t.reward = false; t.uap = t.soldiers > 0 ? R.unitAP : 0; t.ucr = 0; });
      s.v = 5;
    }
    if (s.v === 5) { // Milestone 5 save -> Milestone 6: the king can fall; battles; rare-item hook
      s.kingDown = null; s.ringTaken = {}; s.battle = null; s.hero.items = s.hero.items || [];
      s.v = 6;
    }
    if (s.v === 6) { // Milestone 6 save -> Milestone 7: recruited heroes become playable second heroes
      s.hero.hid = 0; s.allies = []; s.nextHid = 1;
      (s.recruits || []).forEach(r => {
        const id = D.RECRUIT_IDS[r.name]; if (!id || r.joined) return;
        const nh = makeHero(id, s.hero.pos, true); nh.soldiers = Math.max(nh.soldiers, r.with || 0); nh.hid = s.nextHid++; nh.joined = r.turn || s.turn;
        s.allies.push(nh); r.joined = true;
      });
      s.v = 7;
    }
    return s;
  }
  function load() { try { const raw = localStorage.getItem(SAVE_KEY); if (!raw) return null; const s = migrate(JSON.parse(raw)); if (!s) return null; S = s; return S; } catch (e) { return null; } }
  function hasSave() { try { const s = migrate(JSON.parse(localStorage.getItem(SAVE_KEY) || "null")); return !!(s && !s.over); } catch (e) { return false; } }
  function savedSummary() { try { const s = migrate(JSON.parse(localStorage.getItem(SAVE_KEY) || "null")); if (!s || s.over) return null; const st = [s.hero].concat(s.allies || []).find(x => !x.hid) || s.hero, H = st.def || D.HEROES[st.id] || D.HEROES.brynn; return { name: H.name, cls: H.cls, portrait: H.portrait, turn: s.turn, owned: Object.values(s.tiles).filter(t => t.owner === "player").length, allies: (s.allies || []).length }; } catch (e) { return null; } }
  function clearSave() { try { localStorage.removeItem(SAVE_KEY); } catch (e) {} }

  const hero = () => S.hero;
  function trinketBonus(kind) { const t = S.hero.gear && S.hero.gear.trinket; return t && t.kind === kind ? t.n : 0; }
  function armorBlocks() { const a = S.hero.gear && S.hero.gear.armor; return a ? a.n : 0; }
  function houses() { return Object.values(S.tiles).filter(t => t.owner === "player" && t.s === "house").length; }
  function leadershipCap() { return 3 + S.hero.stats.leadership + trinketBonus("leadership") + houses() * R.houseLeadership; } // each House you hold: +1
  function witsTotal() { return S.hero.stats.wits + trinketBonus("wits"); }
  function playerColor() { return D.COLORS[S.color] || D.COLORS.red; }
  function fatiguePenalty() { return S.hero.fatigue >= R.fatiguePenaltyAt ? 1 : 0; }
  function exhausted() { return S.hero.fatigue >= S.hero.fatigueMax; }
  function combatMight(sold) { return S.hero.stats.might + S.hero.weaponMight + (sold === 0 && twist("pitfighter") ? 1 : 0); } // Garrick: +1 Might in a fight with no soldiers

  // What would it cost to move the hero into tile k? Returns {ok, ap, water, reason}
  function reportOpen() { return !!(S.turnReport && S.turnReport.open); }
  function moveInfo(k) {
    const h = S.hero, t = S.tiles[k], T = D.TERRAIN[t.t];
    if (S.over) return { ok: false, reason: "Game over" };
    if (reportOpen()) return { ok: false, reason: "Finish the turn report first" };
    if (busy()) return { ok: false, reason: "Finish the mission first" };
    if (!isAdjacent(h.pos, k)) return { ok: false, reason: "Not next to you" };
    if (t.t === "fortress" && t.owner !== "player") return { ok: false, reason: "The king’s fortress: attack it from a ring tile you hold" };
    if (t.owner === "king") return { ok: false, reason: "King’s troops: attack from next to it (2 AP)" };
    if (T.water) { const w = waterPass(k, true); if (!w.ok) return w; }
    if (exhausted()) return { ok: false, reason: "Too tired to move" };
    const owned = t.owner === "player";
    if (!owned && h.water <= 0) return { ok: false, reason: "No Water: can’t enter unowned land" };
    const base = owned ? (S.ownedCredit > 0 ? 0 : 1) : R.unownedMoveAP;
    const ranger = heroDef(h).cls === "Ranger" && (t.t === "forest" || t.t === "hills"); // Ranger class: no extra AP into Forest or Hills
    const ap = base + (T.rough && !(h.perks && h.perks.pathfinder) && !ranger ? R.roughExtraAP : 0); // Pathfinder: no extra AP for rough terrain
    const water = ap + (T.extraWater || 0);
    if (h.ap < ap) return { ok: false, ap, water, reason: "Needs " + ap + " AP" };
    return { ok: true, ap, water, base, owned };
  }

  function move(k) {
    const info = moveInfo(k);
    if (!info.ok) return { ok: false, reason: info.reason };
    const h = S.hero, t = S.tiles[k], T = D.TERRAIN[t.t];
    h.ap -= info.ap;
    h.water = Math.max(0, h.water - info.water);
    S.ownedCredit = info.owned ? (info.base === 1 ? R.ownedMovesPerAP - 1 : 0) : 0;
    h.from = h.pos; h.pos = k;
    const notes = [];
    if (info.ap === 0) notes.push("free (second owned-tile move on the same AP)");
    else notes.push("−" + info.ap + " AP, −" + info.water + " Water");
    if (T.rough && h.stats.endurance < R.roughFatigueEnduranceImmune) { h.fatigue = Math.min(h.fatigueMax, h.fatigue + 1); notes.push("+1 Fatigue (rough)"); }
    if (t.t === "forest" && twist("forager") && h.forageTurn !== S.turn) { // Lira: +1 Food the first time she enters a Forest each turn
      h.forageTurn = S.turn;
      if (h.food < h.foodMax) { h.food += 1; notes.push("+1 Food (Forager)"); } else { h.stock.food = (h.stock.food || 0) + 1; notes.push("+1 Food to the stockpile (Forager; the gauge is full)"); }
    }
    let event = null;
    if (T.sickness) {
      const a = d6(), b = d6(), pen = fatiguePenalty(), total = a + b + h.stats.endurance - pen;
      const pass = total >= R.swampCheck;
      if (!pass) { h.fatigue = Math.min(h.fatigueMax, h.fatigue + 1); }
      event = { kind: "swamp", dice: [a, b], mod: h.stats.endurance - pen, total, target: R.swampCheck, pass };
      notes.push("Swamp check " + total + " vs 7: " + (pass ? "no sickness" : "sick, +1 Fatigue"));
    }
    log("Moved to " + T.name + ": " + notes.join("; ") + ".");
    let mission = null;
    if (t.unexplored) { // claimed by soldiers alone: the hero's first visit draws its mission, for the reward only
      t.unexplored = false;
      if (!t.mission) t.mission = drawMission();
      t.reward = true;
      log("First visit to this unexplored tile: drew " + D.MISSIONS[t.mission].title + " (for the reward only — the tile is already yours).");
    }
    if (t.owner !== "player" || t.reward) {
      if (!t.mission) { t.mission = drawMission(); log("Drew a mission: " + D.MISSIONS[t.mission].title + "."); }
      mission = t.mission;
    }
    save();
    return { ok: true, event, mission };
  }

  // ---------- Milestone 4: the mission deck and encounters ----------
  let fixedMission = null; // test hook: every draw returns this card (kept in localStorage so it survives reloads in tests)
  try { fixedMission = localStorage.getItem("hexconquest.test.fixMission") || null; } catch (e) { /* no storage */ }
  function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const x = a[i]; a[i] = a[j]; a[j] = x; } return a; }
  function newDeck(exclude) { return shuffle(D.DECK.filter(id => !(exclude || []).includes(id))); }
  function drawMission() {
    if (fixedMission) return fixedMission;
    if (!S.deck || !S.deck.length) { S.deck = newDeck(Object.values(S.tiles).map(t => t.mission).filter(Boolean)); if (!S.deck.length) S.deck = newDeck(); log("The mission deck was reshuffled."); }
    return S.deck.shift();
  }
  function busy() { return !!(S.enc || S.battle || (S.choices && S.choices.length)); }

  function attemptInfo() {
    const h = S.hero, t = S.tiles[h.pos];
    if (S.over) return { ok: false, reason: "Game over" };
    if (reportOpen()) return { ok: false, reason: "Finish the turn report first" };
    if (S.enc) return { ok: false, reason: "Mission in progress" };
    if (!t.mission || (t.owner === "player" && !t.reward)) return { ok: false, reason: "No mission here" };
    if (t.triedTurn === S.turn) return { ok: false, reason: "Already tried this turn — try again next turn" };
    if (exhausted()) return { ok: false, reason: "Too tired — rest at a town or camp first" };
    if (h.ap < R.missionAP) return { ok: false, reason: "Needs " + R.missionAP + " AP" };
    return { ok: true };
  }

  function statVal(st) { const h = S.hero; return st === "might" ? combatMight() : st === "wits" ? witsTotal() : st === "leadership" ? h.stats.leadership + trinketBonus("leadership") : h.stats[st]; }
  const STAT_LABEL = { might: "Might", wits: "Wits", endurance: "Endurance", leadership: "Leadership" };
  function chance(mod, target) { let n = 0; for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) if (a + b + mod >= target) n++; return n; }
  function ctx() { const e = S.enc; return e ? { f: e.f, t: S.tiles[e.tile], fight: e.fight, M: D.MISSIONS[e.id] } : null; }
  const val = (x, c) => typeof x === "function" ? x(c) : x;
  function node() { const e = S.enc; return D.MISSIONS[e.id].nodes[e.node]; }
  function optAct(nodeName, i) { const o = D.MISSIONS[S.enc.id].nodes[nodeName].opts[i]; return val(o.act, ctx()); }
  function fightSoldiers(f) { return f.noSoldiers ? 0 : Math.min(S.hero.soldiers, leadershipCap()); }

  // What the player can do right now in the open encounter.
  function encounterView() {
    const e = S.enc; if (!e) return null;
    const M = D.MISSIONS[e.id], c = ctx(), h = S.hero, pen = fatiguePenalty(), bl = h.blessing ? 1 : 0;
    const v = { id: e.id, M, node: e.node, trail: e.trail, done: e.done, fight: null, opts: [], prompt: "" };
    if (e.done) return v;
    if (e.fight) {
      const f = e.fight, sold = fightSoldiers(f), bonus = (f.round === 0 ? f.firstBonus : 0) + bl;
      const mod = combatMight(sold) + sold + f.sheriff + bonus - pen;
      v.fight = Object.assign({}, f, { soldiersNow: sold, mod, need: Math.max(2, f.target - mod), chance: chance(mod, f.target), canRoll: f.status === "ready" || f.status === "missed",
        canRetreat: f.status === "missed" && !f.single, retreatTo: retreatTile(), modParts: { might: combatMight(sold), soldiers: sold, sheriff: f.sheriff, bonus, penalty: pen } });
      return v;
    }
    const nd = node();
    v.prompt = val(nd.prompt, c) || "";
    v.opts = nd.opts.map((o, i) => {
      const act = val(o.act, c), why = o.req ? o.req(S, c) : null;
      const out = { i, label: o.label, reason: why, kind: act.check ? "check" : act.fight ? "fight" : "go", desc: "", odds: null };
      if (act.check) {
        const target = val(act.target, c) || M.challenge, mod = statVal(act.check) + bl - pen;
        out.desc = STAT_LABEL[act.check] + " check vs " + target; out.odds = { mod, need: Math.max(2, target - mod), chance: chance(mod, target) };
      } else if (act.fight) {
        const fo = act.fight, target = val(fo.target, c) || M.challenge, sold = fo.noSoldiers ? 0 : Math.min(h.soldiers, leadershipCap());
        const mod = combatMight(sold) + sold + (fo.sheriff || 0) + (fo.firstBonus || 0) + bl - pen - 0;
        out.desc = M.rounds ? "Combat in rounds vs " + target + " · each miss costs " + M.loss + (M.loss > 1 ? " soldiers" : " soldier") + " (then Health)" : "Combat check vs " + target + " (one roll)" + (fo.noSoldiers ? " · no soldiers" : "");
        out.odds = { mod, need: Math.max(2, target - mod), chance: chance(mod, target), perRound: M.rounds };
      }
      return out;
    });
    return v;
  }

  function encounterStart() {
    const info = attemptInfo(); if (!info.ok) return { ok: false, reason: info.reason };
    const h = S.hero, k = h.pos, t = S.tiles[k], M = D.MISSIONS[t.mission];
    h.ap -= R.missionAP; S.ownedCredit = 0; t.triedTurn = S.turn;
    S.enc = { tile: k, id: M.id, node: "start", f: {}, fight: null, fightRef: null, done: null, trail: [] };
    if (M.onStart) M.onStart(ctx(), d6);
    log("Attempted " + M.title + " (−" + R.missionAP + " AP).");
    // A card with a single fight as its only option goes straight to that fight.
    const nd = node();
    if (nd.opts.length === 1 && val(nd.opts[0].act, ctx()).fight) encounterChoose(0);
    save();
    return { ok: true };
  }

  function encounterChoose(i) {
    const e = S.enc; if (!e || e.done || e.fight) return { ok: false, reason: "Not now" };
    const nd = node(), o = nd.opts[i]; if (!o) return { ok: false, reason: "No such option" };
    const c = ctx(), why = o.req ? o.req(S, c) : null; if (why) return { ok: false, reason: why };
    const act = val(o.act, c), M = D.MISSIONS[e.id];
    if (act.check) {
      const target = val(act.target, c) || M.challenge, a = d6(), b = d6(), pen = fatiguePenalty(), bl = takeBlessing();
      const total = a + b + statVal(act.check) + bl - pen;
      let pass = total >= target, note = "";
      if (!pass && act.recruit && heroDef(S.hero).cls === "Diplomat" && total === target - 1) { pass = true; note = " (Diplomat: a miss by 1 counts on a recruit check)"; }
      e.trail.push({ kind: "check", label: o.label, stat: STAT_LABEL[act.check], dice: [a, b], mod: statVal(act.check), bonus: bl, penalty: pen, total, target, pass, note });
      S.lastRoll = e.trail[e.trail.length - 1];
      log(M.title + ": " + o.label + " — " + STAT_LABEL[act.check] + " " + total + " vs " + target + (pass ? " — success." : " — failed.") + note);
      goNext(pass ? act.pass : act.fail);
    } else if (act.fight) {
      startFight(act, e.node, i);
    } else {
      e.trail.push({ kind: "pick", label: o.label });
      goNext(act.go);
    }
    save();
    return { ok: true };
  }

  function goNext(next) {
    const e = S.enc, c = ctx();
    next = val(next, c);
    if (typeof next === "string") next = { to: next };
    if (next.set) Object.assign(e.f, next.set);
    if (next.to) {
      if (next.cost && next.cost.length) { const ls = []; applyCost(next.cost, ls, null); e.trail.push({ kind: "cost", losses: ls }); if (checkDeath()) { finish({ end: "fail", cost: [] }, true); return; } }
      e.node = next.to;
      return;
    }
    finish(next);
  }

  function startFight(act, nodeName, i) {
    const e = S.enc, M = D.MISSIONS[e.id], c = ctx(), fo = act.fight, h = S.hero;
    e.fightRef = { node: nodeName, i };
    e.fight = { target: val(fo.target, c) || M.challenge, loss: fo.loss || M.loss, single: !M.rounds, noSoldiers: !!fo.noSoldiers, firstBonus: fo.firstBonus || 0, sheriff: fo.sheriff || 0,
      armorLeft: armorBlocks(), round: 0, rolls: [], status: "ready", startLosses: [] };
    h.fatigue = Math.min(h.fatigueMax, h.fatigue + 1); // every fight adds 1 Fatigue (once per fight, not per round)
    e.trail.push({ kind: "fight", label: M.nodes[nodeName].opts[i].label, fatigue: 1 });
    if (fo.startDown) { fightLoss(fo.startDown, e.fight.startLosses, false); if (checkDeath()) { e.fight.status = "lost"; finishFight(false); } }
  }

  // Lose n: armor (this fight's budget) first, then the sheriff's soldiers, then your soldiers, then Health. hpOnly skips soldiers.
  function fightLoss(n, out, hpOnly) {
    const h = S.hero, f = S.enc && S.enc.fight; const c = { armor: 0, sheriff: 0, soldier: 0, health: 0, vet: 0 };
    for (let k = 0; k < n; k++) {
      if (f && f.armorLeft > 0) { f.armorLeft--; c.armor++; }
      else if (!hpOnly && f && f.sheriff > 0) { f.sheriff--; c.sheriff++; }
      else if (!hpOnly && h.soldiers > 0) { if (f && twist("veteran") && !f.vet) { f.vet = true; c.vet++; } else { h.soldiers--; c.soldier++; } } // Torvald: the first soldier loss in each fight is ignored
      else { h.health = Math.max(0, h.health - 1); c.health++; }
    }
    if (c.armor) out.push("Armor blocked " + c.armor + " loss" + (c.armor > 1 ? "es" : ""));
    if (c.vet) out.push("Veteran: the first soldier loss is ignored");
    if (c.sheriff) out.push("−" + c.sheriff + " sheriff’s soldier" + (c.sheriff > 1 ? "s" : ""));
    if (c.soldier) out.push("−" + c.soldier + " soldier" + (c.soldier > 1 ? "s" : ""));
    if (c.health) out.push("−" + c.health + " Health");
    return c;
  }
  function takeBlessing() { const h = S.hero; if (h.blessing) { h.blessing = 0; return 1; } return 0; }
  function checkDeath() {
    const h = S.hero;
    if (h.health > 0) return false;
    return heroDown(heroDef(h).name + " fell" + (S.enc ? " during " + D.MISSIONS[S.enc.id].title : S.battle ? (S.battle.kind === "king" ? " fighting the king" : " attacking the king’s ring") : "") + ".");
  }

  function fightRoll() {
    const e = S.enc, f = e && e.fight; if (!f || !(f.status === "ready" || f.status === "missed") || S.over) return { ok: false, reason: "No fight to roll" };
    const h = S.hero, M = D.MISSIONS[e.id];
    f.round += 1;
    const a = d6(), b = d6(), pen = fatiguePenalty(), sold = fightSoldiers(f), bonus = (f.round === 1 ? f.firstBonus : 0) + takeBlessing();
    const total = a + b + combatMight(sold) + sold + f.sheriff + bonus - pen;
    const hit = total >= f.target;
    const r = { round: f.round, dice: [a, b], might: combatMight(sold), soldiers: sold, sheriff: f.sheriff, bonus, penalty: pen, total, target: f.target, hit, losses: [] };
    f.rolls.push(r); S.lastRoll = r;
    if (hit) { f.status = "won"; log(M.title + ": round " + f.round + " — " + total + " vs " + f.target + ", victory!"); finishFight(true); }
    else if (f.single) { f.status = "lost"; log(M.title + ": rolled " + total + " vs " + f.target + " — failed."); finishFight(false); }
    else {
      fightLoss(f.loss, r.losses, false);
      log(M.title + ": round " + f.round + " — " + total + " vs " + f.target + ", missed: " + r.losses.join(", ") + ".");
      if (checkDeath()) { f.status = "lost"; finishFight(false); } else f.status = "missed";
    }
    save();
    return Object.assign({ ok: true }, r);
  }

  function retreatTile() {
    const h = S.hero, own = neighbors(h.pos).filter(k => S.tiles[k].owner === "player");
    if (h.from && own.includes(h.from)) return h.from;
    return own.sort()[0] || null;
  }
  function fightRetreat() {
    const e = S.enc, f = e && e.fight; if (!f || f.status !== "missed" || f.single) return { ok: false, reason: "You can retreat only between rounds" };
    f.status = "retreated";
    const to = retreatTile(), h = S.hero;
    log(D.MISSIONS[e.id].title + ": retreated after round " + f.round + (to ? " to the " + D.TERRAIN[S.tiles[to].t].name : " (no tile of yours next to it: you hold your ground here)") + ".");
    finishFight(false, to);
    if (to) { h.from = h.pos; h.pos = to; }
    save();
    return { ok: true, to };
  }
  function finishFight(won, retreatedTo) {
    const e = S.enc, act = optAct(e.fightRef.node, e.fightRef.i);
    finish(val(won ? act.win : act.lose, ctx()), false, retreatedTo);
  }

  // End the encounter: success claims the tile and pays rewards; failure / leave pays costs.
  function finish(out, already, retreatedTo) {
    const e = S.enc, h = S.hero, M = D.MISSIONS[e.id], t = S.tiles[e.tile], T = D.TERRAIN[t.t];
    const res = { end: out.end, gains: [], losses: [], retreatedTo: retreatedTo || null };
    if (e.fight) { e.fight.startLosses.forEach(x => res.losses.push(x)); e.fight.rolls.forEach(r => r.losses.forEach(x => res.losses.push("Round " + r.round + ": " + x))); res.losses.unshift("+1 Fatigue (fight)"); }
    if (!S.over && out.cost) applyCost(out.cost, res.losses, e.fight);
    if (out.end === "win" && !S.over) {
      const wasReward = t.owner === "player" && t.reward;
      t.owner = "player"; t.reward = false; h.xp += M.xp; res.gains.push("+" + M.xp + " XP");
      const rs = T.resource;
      if (rs.length === 1) res.gains.push(gainResource(rs[0]));
      else if (rs.length === 2) S.choices.push({ title: "Choose this tile’s resource", terrain: true, opts: rs.map(r => ({ key: r, label: D.RES_LABEL[r], give: [{ res: r }] })) });
      applyGive(out.give || [], res.gains);
      log(M.title + ": success! " + (wasReward ? "Reward collected on your " + T.name + "." : "Claimed the " + T.name + "."));
      res.rewardOnly = wasReward;
    } else if (out.end === "fail") log(M.title + ": failed. " + (t.owner === "player" ? "The tile stays yours (reward-only mission)." : "The tile stays unclaimed."));
    else if (out.end === "leave") log(M.title + ": walked away. The mission stays on this tile.");
    checkDeath();
    e.done = res; e.fight = e.fight ? Object.assign({}, e.fight) : null;
    S.lastResult = res;
  }

  function applyCost(list, out, fight) {
    const h = S.hero;
    list.forEach(c => {
      if (c.fatigue) { h.fatigue = Math.min(h.fatigueMax, h.fatigue + c.fatigue); out.push("+" + c.fatigue + " Fatigue"); }
      if (c.health) { h.health = Math.max(0, h.health - c.health); out.push("−" + c.health + " Health"); }
      if (c.waterLoss) { h.water = Math.max(0, h.water - c.waterLoss); out.push("−" + c.waterLoss + " Water"); }
      if (c.pay) { h.gold -= c.pay; out.push("−" + c.pay + " Gold"); }
      if (c.loss) fightLoss(c.loss, out, !!c.hp);
    });
  }
  function joinSoldiers(n, out) {
    const h = S.hero, room = Math.max(0, leadershipCap() - h.soldiers), j = Math.min(n, room), st = n - j;
    h.soldiers += j;
    if (st > 0) { const t = S.tiles[S.enc ? S.enc.tile : h.pos]; addStationed(t, st); }
    out.push("+" + n + " soldier" + (n > 1 ? "s" : "") + (st ? " (" + j + " join you, " + st + " stationed here — Leadership cap)" : " join you"));
  }
  function gainGear(g, out) {
    const h = S.hero, cur = h.gear[g.slot], name = g.slot === "weapon" ? "+" + g.n + " Might weapon" : g.slot === "armor" ? "armor (blocks " + g.n + ")" : "+" + g.n + " " + (g.kind === "wits" ? "Wits" : "Leadership") + " trinket";
    if (!cur || g.n > cur.n) {
      h.gear[g.slot] = g.slot === "trinket" ? { kind: g.kind, n: g.n } : { n: g.n };
      h.weaponMight = h.gear.weapon ? h.gear.weapon.n : 0;
      out.push("Equipped a " + name + (cur ? " (the old one is worth 1 Gold: +1 Gold)" : ""));
      if (cur) h.gold += 1;
    } else { h.gold += 1; out.push("A " + name + ", no better than yours: kept as loot (+1 Gold)"); }
  }
  function applyGive(list, out) {
    const h = S.hero;
    list.forEach(g => {
      if (g.gold) { h.gold += g.gold; out.push("+" + g.gold + " Gold"); }
      if (g.food) { for (let k = 0; k < g.food; k++) { if (h.food < h.foodMax) { h.food += 1; out.push("+1 Food (gauge)"); } else { h.stock.food += 1; out.push("+1 Food (stockpile, gauge full)"); } } }
      if (g.water) { if (g.water === "full") { h.water = h.waterMax; out.push("Water refilled to full"); } else { h.water = Math.min(h.waterMax, h.water + g.water); out.push("+" + g.water + " Water"); } }
      if (g.loot) { h.gold += g.loot; out.push("Loot (worth 1 Gold): +1 Gold"); }
      if (g.soldiers) joinSoldiers(g.soldiers, out);
      if (g.gear) gainGear(g.gear, out);
      if (g.res) out.push(gainResource(g.res));
      if (g.blessing) { h.blessing = 1; out.push("Blessing: +1 on your next check or combat roll"); }
      if (g.recruit) { S.recruits.push({ name: g.recruit, with: g.with || 0, turn: S.turn, joined: true }); const nh = joinHero(g.recruit, g.with || 0, S.enc ? S.enc.tile : h.pos); out.push(g.recruit + " joins you as a second hero" + (nh && nh.soldiers ? " with " + plural(nh.soldiers, "soldier") : "") + " (3 AP a turn, from next turn)"); }
      if (g.choose) S.choices.push({ title: g.choose.title, opts: g.choose.opts });
    });
  }

  function gainResource(r) {
    const h = S.hero;
    if (r === "soldier") { h.soldiers += 1; return "+1 soldier"; }
    if (r === "gold") { h.gold += 1; return "+1 Gold"; }
    h.stock[r] = (h.stock[r] || 0) + 1;
    return "+1 " + D.RES_LABEL[r] + " (stockpile, from the tile)";
  }

  // Pending reward choices (terrain resource of a Mountain/Desert, "a little gold or food", trinket kind, artifact slot...).
  function chooseReward(key) {
    const c = S.choices[0]; if (!c) return null;
    const o = c.opts.find(x => x.key === key); if (!o) return null;
    const out = []; applyGive(o.give, out);
    S.choices.shift();
    if (S.enc && S.enc.done) S.enc.done.gains.push.apply(S.enc.done.gains, out);
    log("Chose " + o.label + ".");
    save();
    return out.join(", ");
  }
  const chooseResource = chooseReward;
  function encounterClose() {
    if (!S.enc || !S.enc.done) return { ok: false, reason: "The mission is not finished" };
    if (S.choices.length) return { ok: false, reason: "Choose your reward first" };
    S.enc = null; const gone = removeFallen(); save(); return { ok: true, gone };
  }

  // ---------- Milestone 4: XP ----------
  const XP_OPTS = ["might", "wits", "endurance", "leadership", "pathfinder"];
  function xpInfo(what) {
    const h = S.hero;
    if (S.over) return { ok: false, reason: "Game over" };
    if (reportOpen() || busy()) return { ok: false, reason: "Finish what you are doing first" };
    if (!XP_OPTS.includes(what)) return { ok: false, reason: "Unknown" };
    if (what === "pathfinder" && h.perks.pathfinder) return { ok: false, reason: "Already unlocked" };
    if (h.xp < R.xpCost) return { ok: false, reason: "Needs " + R.xpCost + " XP" };
    return { ok: true };
  }
  function spendXP(what) {
    const i = xpInfo(what); if (!i.ok) return i;
    const h = S.hero; h.xp -= R.xpCost;
    if (what === "pathfinder") { h.perks.pathfinder = true; log("Unlocked Pathfinder: rough terrain costs no extra AP (−" + R.xpCost + " XP)."); }
    else {
      h.stats[what] += 1;
      if (what === "endurance") {
        h.waterMax += 1; h.foodMax += 1; h.fatigueMax += 1; h.water += 1; h.food += 1;
        h.apMax = h.recruit ? R.recruitAP : h.stats.endurance >= 4 ? R.apEndurance4 : R.apBase; // a recruited hero keeps 3 AP
      }
      log("Raised " + STAT_LABEL[what] + " to " + h.stats[what] + " (−" + R.xpCost + " XP).");
    }
    save(); return { ok: true };
  }

  // ---------- Milestone 2: the turn loop ----------
  const cap = (a, max) => Math.min(a, max);
  function plural(n, w) { return n + " " + w + (n === 1 ? "" : "s"); }
  function ringTiles() { return Object.keys(S.tiles).sort().filter(k => S.tiles[k].ring === 1 && S.tiles[k].owner === "king"); }
  function structureBonus(t) { return t.s || t.p ? R.structureDefense : 0; } // +2 for a tile with any structure (once, even with two)
  // Watchtower: +2 to its tile and the tiles next to it (one watchtower bonus at most); player Fortress: +4 on its own tile.
  function towerBonus(k) { const near = [k].concat(neighbors(k)); return near.some(n => S.tiles[n].owner === "player" && S.tiles[n].s === "watchtower") ? R.build.watchtower.def : 0; }
  function fortBonus(t) { return t.s === "fortress" ? R.build.fortress.def : 0; }
  function terrainDefense(t) { return D.TERRAIN[t.t].defBonus || 0; }
  function isOccupied(k) { const t = S.tiles[k]; return t.soldiers > 0 || !!heroAt(k); }
  function kingAttackers(k) { return neighbors(k).filter(n => S.tiles[n].ring === 1 && S.tiles[n].owner === "king"); }

  // What the king's ring will do to tile k at the end of the turn
  function defenseInfo(k) {
    const t = S.tiles[k], parts = { terrain: terrainDefense(t), structure: structureBonus(t), tower: towerBonus(k), fortress: fortBonus(t) };
    const bonus = parts.terrain + parts.structure + parts.tower + parts.fortress, occupied = isOccupied(k);
    return { occupied, bonus, parts, attackers: kingAttackers(k).length, fixed: R.emptyDefense + bonus };
  }

  function kingAttack() {
    const out = [], h = S.hero;
    if (S.kingDown) return out; // leaderless: the ring troops no longer attack
    ringTiles().forEach(rk => {
      const from = S.tiles[rk];
      neighbors(rk).sort().forEach(k => {
        const t = S.tiles[k];
        if (t.owner !== "player") return;               // lost to an earlier attack this turn, or not yours
        const T = D.TERRAIN[t.t], di = defenseInfo(k);
        const kd = d6(), kingTotal = kd + R.kingAttackBonus;
        const a = { from: D.TERRAIN[from.t].name, tile: T.name, key: k, king: { die: kd, bonus: R.kingAttackBonus, total: kingTotal }, bonus: di.bonus, occupied: di.occupied };
        let defTotal;
        if (di.occupied) {
          const hx = heroAt(k), x = d6(), y = d6(), pen = hx && withHero(hx, () => fatiguePenalty()) ? 1 : 0;
          defTotal = x + y + di.bonus - pen; a.dice = [x, y]; a.penalty = pen;
        } else defTotal = di.fixed;
        a.defense = defTotal;
        a.kingWins = kingTotal > defTotal;               // ties go to the defender
        if (!a.kingWins) { a.result = "held"; log("King’s " + a.from + " attacked your " + T.name + ": " + kingTotal + " vs " + defTotal + " — held."); }
        else if (!di.occupied) { if (t.ring === 1) { t.owner = "king"; t.troops = 1; } else t.owner = null; t.unexplored = false; a.result = "lost"; log("King’s " + a.from + " took your undefended " + T.name + " (" + kingTotal + " vs " + defTotal + ")."); }
        else if (t.soldiers > 0) { t.soldiers -= 1; a.result = "soldier"; log("King’s " + a.from + " beat your guard on the " + T.name + ": −1 soldier (" + kingTotal + " vs " + defTotal + ")."); }
        else if (heroAt(k) && withHero(heroAt(k), () => armorBlocks()) > 0) { a.result = "armor"; log("King’s " + a.from + " beat you on the " + T.name + ", but your armor blocked the loss (" + kingTotal + " vs " + defTotal + ")."); }
        else if (heroAt(k) && heroAt(k).soldiers > 0) { heroAt(k).soldiers -= 1; a.result = "soldier"; log("King’s " + a.from + " beat you on the " + T.name + ": −1 soldier (" + kingTotal + " vs " + defTotal + ")."); }
        else if (R.heroAloneLosesHealth && heroAt(k)) {
          const hx = heroAt(k); hx.health = Math.max(0, hx.health - 1); a.result = "health"; log("King’s " + a.from + " beat you on the " + T.name + ": −1 Health (" + kingTotal + " vs " + defTotal + ").");
          if (hx.health <= 0) withHero(hx, () => heroDown("Cut down by the king’s troops on the " + T.name + "."));
        } else { a.result = "held"; }
        out.push(a);
      });
    });
    return out;
  }

  function upkeepPreview() {
    const h = S.hero, foodAfter = Math.max(0, h.food - R.foodDropPerTurn);
    const loss = (foodAfter === 0 ? R.hungerDamage : 0) + (h.water === 0 ? (R.hungerStacks || foodAfter !== 0 ? R.hungerDamage : 0) : 0);
    return { foodAfter, healthLoss: loss };
  }

  function upkeep(rep) {
    const h = S.hero, up = { production: [], choices: [], gold: 0, foodFrom: h.food, foodTo: 0, hunger: [], refill: false };
    Object.keys(S.tiles).sort().forEach(k => {
      const t = S.tiles[k]; if (t.owner !== "player") return;
      const T = D.TERRAIN[t.t], res = T.resource;
      if (res.length === 0) return;
      if (res[0] === "soldier") {
        if (h.soldiers < leadershipCap()) { h.soldiers += 1; up.production.push(T.name + ": +1 soldier (joins you)"); }
        else { addStationed(t, 1); up.production.push(T.name + ": +1 soldier (stationed there — you are at your Leadership cap)"); }
      } else if (res.length === 1) {
        gainResource(res[0]); let n = 1; if (t.p && prodFits(t.p, t.t)) { gainResource(res[0]); n = 2; }
        up.production.push(T.name + ": +" + n + " " + D.RES_LABEL[res[0]] + (n === 2 ? " (" + D.BUILD[t.p].name.toLowerCase() + " +1)" : ""));
      }
      else { const pick = S.pref[k] && res.includes(S.pref[k]) ? S.pref[k] : res[0]; S.pendingUpkeep.push({ tile: k, name: T.name, options: res.slice(), pick }); }
    });
    if (S.tiles[D.HOME].owner === "player") { h.gold += R.homeGold; up.gold = R.homeGold; }
    // every hero you control eats: Food −1, and Food or Water at 0 costs Health (recruits too)
    up.party = [];
    allHeroes().slice().sort((a, b) => a.hid - b.hid).forEach(x => withHero(x, () => {
      const hh = S.hero, me = hh === h, pre = me ? "" : heroDef(hh).name + ": ", from = hh.food;
      hh.food = Math.max(0, hh.food - R.foodDropPerTurn);
      if (me) up.foodTo = hh.food; else up.party.push({ name: heroDef(hh).name, foodFrom: from, foodTo: hh.food });
      if (hh.food === 0) { hh.health = Math.max(0, hh.health - R.hungerDamage); up.hunger.push(pre + "Food is at 0: −" + R.hungerDamage + " Health"); }
      if (hh.water === 0 && (R.hungerStacks || hh.food !== 0)) { hh.health = Math.max(0, hh.health - R.hungerDamage); up.hunger.push(pre + "Water is at 0: −" + R.hungerDamage + " Health"); }
      if (hh.health <= 0) heroDown(hh.food === 0 && hh.water === 0 ? "Died of hunger and thirst." : hh.food === 0 ? "Died of hunger." : "Died of thirst.");
    }));
    if (!S.kingDown && S.turn > 1 && (S.turn - 1) % R.refillEveryTurns === 0) {
      ringTiles().forEach(k => { S.tiles[k].troops = R.ringTroops; }); up.refill = true;
    }
    const gone = removeFallen(); if (gone.length) up.gone = gone;
    return up;
  }

  function endTurn() {
    if (S.over || busy() || reportOpen()) return null;
    const ended = S.turn;
    const attacks = kingAttack();
    const fell = removeFallen();
    const report = { turn: ended + 1, ended, attacks, upkeep: null, open: true, fell };
    if (!S.over) {
      S.turn += 1; allHeroes().forEach(x => { x.ap = x.apMax; x.oc = 0; }); S.ownedCredit = 0; S.lastRoll = null;
      log("Turn " + S.turn + " begins.");
      report.upkeep = upkeep();
      Object.values(S.tiles).forEach(t => { t.uap = t.soldiers > 0 ? R.unitAP : 0; t.ucr = 0; }); // every detached unit: 2 AP this turn
    }
    S.turnReport = report;
    save();
    return report;
  }

  function setPick(k, res) { const p = S.pendingUpkeep.find(x => x.tile === k); if (p && p.options.includes(res)) { p.pick = res; save(); } }
  // Player confirms the report: apply their choices for two-resource tiles, then play begins.
  function beginTurn() {
    if (!reportOpen()) return;
    if (!S.over) {
      S.pendingUpkeep.forEach(p => {
        S.pref[p.tile] = p.pick; const t = S.tiles[p.tile]; gainResource(p.pick); let n = 1;
        if (t.p && prodFits(t.p, t.t)) { gainResource(p.pick); n = 2; }
        S.turnReport.upkeep.production.push(p.name + ": +" + n + " " + D.RES_LABEL[p.pick] + (n === 2 ? " (" + D.BUILD[t.p].name.toLowerCase() + " +1)" : ""));
      });
    }
    S.pendingUpkeep = [];
    S.turnReport.open = false;
    save();
  }

  // Rest: 1 AP at your home town, a town or a campsite. Free rest: Water and Food to full, −2 Fatigue.
  const STRUCT_NAME = { home: "home town", town: "town", camp: "campsite", fortress: "fortress" };
  const REST_AT = ["home", "town", "camp", "fortress"];
  function here() { return S.tiles[S.hero.pos]; }
  function structHere() { const t = here(); return t.owner === "player" && t.s ? t.s : null; }
  function restInfo() {
    const h = S.hero, s = structHere();
    if (S.over) return { ok: false, reason: "Game over" };
    if (reportOpen()) return { ok: false, reason: "Finish the turn report first" };
    if (busy()) return { ok: false, reason: "Finish the mission first" };
    if (!s || !REST_AT.includes(s)) return { ok: false, reason: "You can only rest at your home town, a town, a campsite or your fortress" };
    if (h.ap < R.restAP) return { ok: false, reason: "Resting needs " + R.restAP + " AP" };
    return { ok: true, kind: s };
  }
  function rest() {
    const i = restInfo(); if (!i.ok) return { ok: false, reason: i.reason };
    const h = S.hero, before = { water: h.water, food: h.food, fatigue: h.fatigue };
    h.ap -= R.restAP; S.ownedCredit = 0;
    h.water = h.waterMax; h.food = h.foodMax; h.fatigue = Math.max(0, h.fatigue - R.restFatigue);
    if (i.kind === "fortress" && h.health < h.healthMax) { log("Your fortress fully heals you: Health " + h.health + "→" + h.healthMax + "."); h.health = h.healthMax; }
    log("Rested at the " + STRUCT_NAME[i.kind] + ": Water " + before.water + "→" + h.water + ", Food " + before.food + "→" + h.food + ", Fatigue " + before.fatigue + "→" + h.fatigue + ".");
    save();
    return { ok: true, before };
  }

  // ---------- Milestone 3: the shop ----------
  // Towns (home town included) sell everything; campsites sell only water and food.
  function shopKind() {
    if (S.over || reportOpen() || busy()) return null;
    const s = structHere();
    return s === "camp" ? "camp" : s === "home" || s === "town" ? "town" : s === "fortress" ? "fort" : null;
  }
  const NO = reason => ({ ok: false, reason });
  function gearPrice(slot, item) { const H = heroDef(S.hero); return Math.max(0, item.price - ((H.discount && H.discount[slot]) || 0)); }
  function hiredHere() { const t = here(); return t.hired && t.hired.turn === S.turn ? t.hired.n : 0; }
  function afford(price) { return S.hero.gold >= price ? null : "Not enough gold (needs " + price + ")"; }

  function buySupply(what) {
    const h = S.hero, kind = shopKind(), P = R.shop;
    if (!kind) return NO("Not in a shop");
    if (what === "water") {
      if (h.water >= h.waterMax) return NO("Water is already full");
      const e = afford(P.water); if (e) return NO(e);
      h.gold -= P.water; h.water = h.waterMax; log("Bought a Water refill: Water is full (−" + P.water + " gold).");
    } else if (what === "food") {
      if (h.food >= h.foodMax) return NO("Food is already full");
      const e = afford(P.food); if (e) return NO(e);
      h.gold -= P.food; h.food += 1; log("Bought a Food ration: +1 Food (−" + P.food + " gold).");
    } else if (what === "herbs") {
      if (kind !== "town") return NO("Campsites sell only water and food");
      if (h.health >= h.healthMax) return NO("Health is already full");
      const e = afford(P.herbs); if (e) return NO(e);
      h.gold -= P.herbs; h.health = Math.min(h.healthMax, h.health + R.herbHeal); log("Bought healing herbs: +" + R.herbHeal + " Health (−" + P.herbs + " gold).");
    } else return NO("Unknown item");
    save(); return { ok: true };
  }

  function inn() {
    const h = S.hero, P = R.shop;
    if (shopKind() !== "town") return NO("The inn is in towns only");
    if (h.ap < R.restAP) return NO("The inn uses your " + R.restAP + " AP rest");
    const e = afford(P.inn); if (e) return NO(e);
    const before = { water: h.water, food: h.food, fatigue: h.fatigue };
    h.gold -= P.inn; h.ap -= R.restAP; S.ownedCredit = 0;
    h.water = h.waterMax; h.food = h.foodMax; h.fatigue = 0;
    log("A night at the inn (−" + P.inn + " gold): Water " + before.water + "→" + h.water + ", Food " + before.food + "→" + h.food + ", Fatigue " + before.fatigue + "→0.");
    save(); return { ok: true, before };
  }

  function hireInfo() {
    const h = S.hero, P = R.shop;
    const sk = shopKind(), lim = sk === "fort" ? R.build.fortress.hire : P.hirePerTownPerTurn;
    if (sk !== "town" && sk !== "fort") return NO("Soldiers are hired in towns and at your fortress");
    if (hiredHere() >= lim) return NO((sk === "fort" ? "Your fortress" : "This town") + " has hired out " + lim + " soldiers this turn");
    if (h.soldiers >= leadershipCap()) return NO("Your party is at its Leadership cap (" + leadershipCap() + ")");
    const e = afford(soldierPrice()); if (e) return NO(e);
    return { ok: true };
  }
  function hire() {
    const i = hireInfo(); if (!i.ok) return i;
    const h = S.hero, t = here();
    const price = soldierPrice(); h.gold -= price; h.soldiers += 1;
    t.hired = { turn: S.turn, n: hiredHere() + 1 };
    log("Hired a soldier (−" + price + " gold" + (price < R.shop.soldier ? ", Militia Captain" : "") + "). " + t.hired.n + " of " + (t.s === "fortress" ? R.build.fortress.hire : R.shop.hirePerTownPerTurn) + " hired here this turn.");
    save(); return { ok: true };
  }

  function gearOffer(slot, idx) {
    const h = S.hero, item = D.GEAR[slot][idx], cur = h.gear[slot], price = gearPrice(slot, item);
    let reason = null;
    if (cur && (slot !== "trinket" || cur.kind === item.kind)) { if (cur.n === item.n) reason = "Equipped"; else if (cur.n > item.n) reason = "You have better"; }
    if (!reason && shopKind() !== "town") reason = "Towns only";
    if (!reason && h.gold < price) reason = "Need " + price + " gold";
    return { slot, idx, item, price, cur, ok: !reason, reason };
  }
  // disposal: "sell" (old item sells for 1 gold) or "discard"; ignored when the slot is empty
  function buyGear(slot, idx, disposal) {
    if (!D.GEAR[slot] || !D.GEAR[slot][idx]) return NO("Unknown item");
    const o = gearOffer(slot, idx); if (!o.ok) return NO(o.reason);
    const h = S.hero; let note = "";
    if (o.cur) {
      if (disposal === "sell") { h.gold += R.shop.sellOldGear; note = " Sold the old one for " + R.shop.sellOldGear + " gold."; }
      else note = " Discarded the old one.";
    }
    h.gold -= o.price;
    h.gear[slot] = slot === "trinket" ? { kind: o.item.kind, n: o.item.n } : { n: o.item.n };
    h.weaponMight = h.gear.weapon ? h.gear.weapon.n : 0;
    log("Bought " + SLOT_NAME(slot, o.item) + " (−" + o.price + " gold)." + note);
    save(); return { ok: true };
  }
  function SLOT_NAME(slot, item) { return D.SLOT_LABEL[slot].toLowerCase() + " (" + item.label + ")"; }

  // Market (towns only): sell any stockpiled resource for 1 gold (gems 3); buy any resource for 2 gold.
  const BUYABLE = ["lumber", "water", "stone", "ore", "food", "herbs"]; // gems are not sold (see design-notes: buy 2 / sell 3 would be a free-gold loop)
  function marketSell(r) {
    const h = S.hero;
    if (shopKind() !== "town") return NO("The market is in towns only");
    if (!(h.stock[r] > 0)) return NO("You have none");
    const gold = r === "gems" ? R.shop.marketGemSell : R.shop.marketSell;
    h.stock[r] -= 1; h.gold += gold; log("Sold 1 " + D.RES_LABEL[r] + " at the market: +" + gold + " gold.");
    save(); return { ok: true, gold };
  }
  function marketBuy(r) {
    const h = S.hero;
    if (shopKind() !== "town") return NO("The market is in towns only");
    if (!BUYABLE.includes(r)) return NO("Not for sale");
    const price = marketPrice(), e = afford(price); if (e) return NO(e);
    h.gold -= price; h.stock[r] = (h.stock[r] || 0) + 1; log("Bought 1 " + D.RES_LABEL[r] + " at the market (−" + price + " gold" + (price < R.shop.marketBuy ? ", Haggler" : "") + ").");
    save(); return { ok: true };
  }

  // Use stockpiled supplies (free). 1 Food = +1 Food, 1 Water = +1 Water, 1 Herbs = +2 Health.
  function useInfo(r) {
    const h = S.hero;
    if (S.over || reportOpen()) return { ok: false };
    if (r === "food") return { ok: h.stock.food > 0 && h.food < h.foodMax };
    if (r === "water") return { ok: h.stock.water > 0 && h.water < h.waterMax };
    if (r === "herbs") return { ok: h.stock.herbs > 0 && h.health < h.healthMax };
    return { ok: false };
  }
  function use(r) {
    if (!useInfo(r).ok) return false;
    const h = S.hero;
    if (r === "food") { h.stock.food -= 1; h.food += 1; log("Ate 1 Food from the stockpile: +1 Food."); }
    if (r === "water") { h.stock.water -= 1; h.water += 1; log("Drank 1 Water from the stockpile: +1 Water."); }
    if (r === "herbs") { h.stock.herbs -= 1; h.health = Math.min(h.healthMax, h.health + R.herbHeal); log("Used 1 Herbs: +" + R.herbHeal + " Health."); }
    save(); return true;
  }



  // ---------- Milestone 6: the ring, the king, winning ----------
  function heroDown(cause) {
    const h = S.hero;
    if (h.items && h.items.includes("phoenix")) { // Phoenix Feather (rare item, Milestone 8): restore to full instead of dying
      h.items.splice(h.items.indexOf("phoenix"), 1); h.health = h.healthMax;
      log("The Phoenix Feather burns away: " + heroDef(h).name + " is restored to full Health.");
      S.phoenixUsed = S.turn; return false;
    }
    if (h.recruit) { // a recruited hero at 0 Health leaves the game; you are not eliminated
      if (!h.fallen) { h.fallen = true; h.health = 0; log(heroDef(h).name + " has fallen and leaves the game. You play on."); }
      return true;
    }
    if (S.over) return true;
    S.over = "dead"; S.deathCause = cause; S.deathPortrait = heroDef(h).portrait; S.deathName = heroDef(h).name; log(heroDef(h).name + " has fallen. Solo game lost.");
    return true;
  }
  function checkWin() {
    if (!S || S.over || !S.kingDown) return;
    if (ownedSelectable() >= R.winTiles) { S.over = "won"; S.winTurn = S.turn; log("Victory! The king is overthrown and you hold " + ownedSelectable() + " of 36 tiles."); }
  }
  function kingRingHeld() { return ringTiles().length; }
  function ringAll() { return Object.values(S.tiles).filter(t => t.ring === 1).every(t => t.owner === "player"); }
  function tookRingThisTurn() { return (S.ringTaken[S.turn] || 0) > 0; }
  function waterNoBridge(k) { const t = S.tiles[k]; return D.TERRAIN[t.t].water && !hasBridge(t); }
  // What the hero rolls against: ring tile 14 + its terrain bonus; the king 20 + 2 per ring tile he still holds.
  function attackInfo(k) {
    const h = S.hero, t = S.tiles[k];
    if (!t) return NO("No such tile");
    if (S.over) return NO("Game over");
    if (reportOpen()) return NO("Finish the turn report first");
    if (busy()) return NO("Finish what you are doing first");
    const king = t.t === "fortress";
    if (king && (S.kingDown || t.owner === "player")) return NO("The king has already fallen");
    if (!king && !(t.ring === 1 && t.owner === "king")) return NO("Not a king’s ring tile");
    if (!isAdjacent(h.pos, k)) return NO(king ? "Attack the king from a ring tile you hold" : "Not next to you");
    if (S.tiles[h.pos].owner !== "player") return NO("Attack from a tile you hold");
    const parts = {};
    let target;
    if (king) {
      if (S.tiles[h.pos].ring !== 1) return NO("Attack the king from a ring tile you hold");
      if (!ringAll() && !tookRingThisTurn()) return NO("Hold all 6 ring tiles, or take a ring tile this turn (punch-through)");
      if (h.soldiers < R.kingMinSoldiers) return NO("Needs at least " + R.kingMinSoldiers + " soldiers with you");
      parts.base = R.kingTarget; parts.ring = R.kingPerRing * kingRingHeld(); target = parts.base + parts.ring;
    } else {
      parts.base = R.ringTarget; parts.terrain = terrainDefense(t); target = parts.base + parts.terrain;
      if (D.TERRAIN[t.t].water) { const w = waterPass(k, true); if (!w.ok) return NO(w.reason.replace("Needs a boat", "Attacking across water needs a boat")); }
    }
    if (exhausted()) return NO("Too tired — rest first");
    if (h.ap < R.missionAP) return NO("Needs " + R.missionAP + " AP");
    const boat = waterNoBridge(h.pos) || (!king && waterNoBridge(k)) ? R.boatAttackPenalty : 0; // −1 crossing a river by boat
    const sold = Math.min(h.soldiers, leadershipCap()), court = kingFightBonus();
    const mod = combatMight(sold) + sold + (h.blessing ? 1 : 0) + court - fatiguePenalty() - boat;
    return { ok: true, king, target, parts, boat, court, mod, need: Math.max(2, target - mod), chance: chance(mod, target), troops: king ? 0 : t.troops, loss: R.hardLoss };
  }
  function attackStart(k) {
    const i = attackInfo(k); if (!i.ok) return i;
    const h = S.hero, t = S.tiles[k];
    h.ap -= R.missionAP; S.ownedCredit = 0;
    h.fatigue = Math.min(h.fatigueMax, h.fatigue + 1); // +1 Fatigue per fight
    S.battle = { kind: i.king ? "king" : "ring", tile: k, from: h.pos, target: i.target, parts: i.parts, boat: i.boat, loss: R.hardLoss, armorLeft: armorBlocks(),
      round: 0, rolls: [], status: "ready", troopsStart: i.troops, done: null };
    log((i.king ? "Attacked the king’s fortress" : "Attacked the king’s " + D.TERRAIN[t.t].name) + " (−" + R.missionAP + " AP, +1 Fatigue): need " + i.target + ".");
    save(); return { ok: true };
  }
  function battleView() {
    const b = S.battle; if (!b) return null;
    const h = S.hero, sold = Math.min(h.soldiers, leadershipCap()), pen = fatiguePenalty(), bl = h.blessing ? 1 : 0;
    const court = kingFightBonus(), mod = combatMight(sold) + sold + bl + court - pen - b.boat;
    return Object.assign({}, b, { troops: b.kind === "ring" ? S.tiles[b.tile].troops : 0, mod, soldiersNow: sold, need: Math.max(2, b.target - mod), chance: chance(mod, b.target),
      canRoll: b.status === "ready" || b.status === "pressing", canRetreat: b.status === "pressing", modParts: { might: combatMight(sold), court, soldiers: sold, bonus: bl, penalty: pen, boat: b.boat } });
  }
  function battleLoss(n, out) {
    const h = S.hero, b = S.battle, c = { armor: 0, soldier: 0, health: 0, vet: 0 };
    for (let k = 0; k < n; k++) { if (b.armorLeft > 0) { b.armorLeft--; c.armor++; } else if (h.soldiers > 0) { if (twist("veteran") && !b.vet) { b.vet = true; c.vet++; } else { h.soldiers--; c.soldier++; } } else { h.health = Math.max(0, h.health - 1); c.health++; } }
    if (c.armor) out.push("Armor blocked " + c.armor + " loss" + (c.armor > 1 ? "es" : ""));
    if (c.vet) out.push("Veteran: the first soldier loss is ignored");
    if (c.soldier) out.push("−" + c.soldier + " soldier" + (c.soldier > 1 ? "s" : ""));
    if (c.health) out.push("−" + c.health + " Health");
  }
  function battleRoll() {
    const b = S.battle; if (!b || !(b.status === "ready" || b.status === "pressing") || S.over) return NO("No battle to roll");
    const h = S.hero, t = S.tiles[b.tile];
    b.round += 1;
    const a = d6(), c = d6(), pen = fatiguePenalty(), sold = Math.min(h.soldiers, leadershipCap()), bonus = takeBlessing();
    const court = kingFightBonus(), total = a + c + combatMight(sold) + sold + bonus + court - pen - b.boat, hit = total >= b.target;
    const r = { round: b.round, dice: [a, c], might: combatMight(sold), court, soldiers: sold, bonus, penalty: pen, boat: b.boat, total, target: b.target, hit, losses: [], troopsLeft: null };
    b.rolls.push(r); S.lastRoll = r;
    if (hit) {
      if (b.kind === "king") { kingFalls(); }
      else {
        t.troops = Math.max(0, t.troops - 1); r.troopsLeft = t.troops;
        log("Ring fight, round " + b.round + ": " + total + " vs " + b.target + " — hit! " + t.troops + " troop" + (t.troops === 1 ? "" : "s") + " left.");
        if (t.troops === 0) ringFalls(); else b.status = "pressing";
      }
    } else {
      battleLoss(b.loss, r.losses);
      log((b.kind === "king" ? "King fight" : "Ring fight") + ", round " + b.round + ": " + total + " vs " + b.target + " — miss: " + r.losses.join(", ") + ".");
      if (checkDeath()) { b.status = "lost"; endBattle("lost"); } else b.status = "pressing";
    }
    save(); return Object.assign({ ok: true }, r);
  }
  function captureRing(k) {
    const t = S.tiles[k]; t.owner = "player"; t.troops = 0; t.mission = null; t.reward = false;
    S.ringTaken[S.turn] = (S.ringTaken[S.turn] || 0) + 1;
  }
  function ringFalls() {
    const b = S.battle, h = S.hero, t = S.tiles[b.tile], T = D.TERRAIN[t.t], gains = [];
    captureRing(b.tile);
    h.xp += R.hardXP; gains.push("+" + R.hardXP + " XP");
    const rs = T.resource;
    if (rs.length === 1) gains.push(gainResource(rs[0]));
    else if (rs.length === 2) S.choices.push({ title: "Choose this tile’s resource", terrain: true, opts: rs.map(r => ({ key: r, label: D.RES_LABEL[r], give: [{ res: r }] })) });
    // the hero and his army advance into the tile they took (free), unless it is water he can't enter
    if (!T.water || waterPass(b.tile, true).ok) { h.from = h.pos; h.pos = b.tile; gains.push("You advance into the " + T.name); } else gains.push("You hold the bank: the tile is yours, but water stops you entering");
    log("You took the king’s " + T.name + "! " + (ringAll() ? "You hold all 6 ring tiles." : "Punch-through: you may attack the fortress this turn."));
    endBattle("won", gains);
  }
  function kingFalls() {
    const b = S.battle, h = S.hero, f = S.tiles[b.tile], gains = [];
    S.kingDown = S.turn; f.owner = "player";
    // the ring troops still standing stay where they are, leaderless (no attacks, no refills)
    h.xp += R.hardXP; gains.push("+" + R.hardXP + " XP");
    h.from = h.pos; h.pos = b.tile; gains.push("The fortress is yours (an extra tile; it does not count toward the 19)");
    log("The king is overthrown! You hold " + ownedSelectable() + " of 36 tiles" + (ownedSelectable() >= R.winTiles ? "." : " — hold " + R.winTiles + " to win."));
    endBattle("won", gains);
  }
  function endBattle(end, gains) {
    const b = S.battle; b.status = end === "won" ? "won" : end; b.done = { end, gains: gains || [], losses: [] };
    b.rolls.forEach(r => r.losses.forEach(x => b.done.losses.push("Round " + r.round + ": " + x)));
    b.done.losses.unshift("+1 Fatigue (fight)");
  }
  function battleRetreat() {
    const b = S.battle; if (!b || b.status !== "pressing") return NO("You can retreat only between rounds");
    log((b.kind === "king" ? "Fell back from the fortress" : "Broke off the attack on the " + D.TERRAIN[S.tiles[b.tile].t].name) + " after round " + b.round + ".");
    endBattle("retreated"); save(); return { ok: true };
  }
  function battleClose() { if (!S.battle || !S.battle.done) return NO("The fight is not over"); S.battle = null; const gone = removeFallen(); save(); return { ok: true, gone }; }
  // A detached unit attacking a ring tile: 2 AP (its whole turn), one roll of 1d6 + soldiers vs 14 + terrain. Hit: −1 troop (0 = taken). Miss: −2 soldiers.
  function ringUnitAttackInfo(from, to, n) {
    const a = S.tiles[from], t = S.tiles[to];
    if (!(t.ring === 1)) return NO("King’s troops");
    if (D.TERRAIN[t.t].water) return NO("Soldiers cross water only on a bridge you hold");
    if (a.uap < R.missionAP) return { ok: false, ap: R.missionAP, reason: "An attack takes the unit’s full " + R.missionAP + " AP" };
    return { ok: true, ap: R.missionAP, ringAttack: true, n: n || a.soldiers, target: R.ringTarget + terrainDefense(t), owned: false };
  }
  function ringUnitAttack(from, to, i) {
    const a = S.tiles[from], t = S.tiles[to], T = D.TERRAIN[t.t]; let n = i.n;
    const die = d6(), total = die + n, win = total >= i.target;
    const g = { die, n, total, target: i.target, win, tile: "king’s " + T.name, key: to, from, ring: true };
    a.soldiers -= n; if (a.soldiers === 0) { a.uap = 0; a.ucr = 0; }
    const back = k => { if (a.soldiers > 0) a.uap = 0; else { a.uap = 0; a.ucr = 0; } a.soldiers += k; };
    if (win) {
      t.troops = Math.max(0, t.troops - 1); g.troopsLeft = t.troops;
      if (t.troops === 0) { captureRing(to); t.soldiers = n; t.uap = 0; t.ucr = 0; g.taken = true; }
      else back(n);
      log(plural(n, "soldier") + " attacked the king’s " + T.name + " (1d6 " + die + " + " + n + " = " + total + " vs " + i.target + "): hit, " + (g.taken ? "the tile is yours!" : t.troops + " troops left."));
    } else {
      const lost = Math.min(n, R.hardLoss); n -= lost; g.lost = lost; if (n > 0) back(n);
      log(plural(i.n, "soldier") + " attacked the king’s " + T.name + " (1d6 " + die + " + " + i.n + " = " + total + " vs " + i.target + "): miss, −" + lost + ".");
    }
    S.lastGarrison = g; save();
    return { ok: true, to: g.taken ? to : from, garrison: g };
  }

  // ---------- Milestone 5: detached soldier units, garrison fights, buildings ----------
  // Soldiers stationed on a tile form that tile's detached unit. t.uap = the unit's AP left this turn (2 a turn), t.ucr = its free owned-tile move.
  function addStationed(t, n) { if (!(t.soldiers > 0)) { t.uap = 0; t.ucr = 0; } t.soldiers += n; }
  function hasBoat() { return Object.values(S.tiles).some(t => t.owner === "player" && t.s === "boat"); }
  function hasBridge(t) { return t.s === "bridge" && t.owner === "player"; }
  // Can the hero's party enter water tile k? A bridge you hold: anyone. Otherwise a boat, which carries only the hero (no soldiers).
  function waterPass(k, hero) {
    const t = S.tiles[k];
    if (hasBridge(t)) return { ok: true, bridge: true };
    if (!hero) return { ok: false, reason: "Soldiers cross water only on a bridge you hold" };
    if (!hasBoat()) return { ok: false, reason: "Needs a boat (build one next to the water)" };
    if (S.hero.soldiers > 0) return { ok: false, reason: "The boat carries only the hero: leave your soldiers on a tile first" };
    return { ok: true, boat: true };
  }
  function cityTile(t) { return t.s === "home" || t.s === "town"; }
  function unitMoveInfo(from, to, n) {
    const a = S.tiles[from], t = S.tiles[to];
    if (S.over) return NO("Game over");
    if (reportOpen()) return NO("Finish the turn report first");
    if (busy()) return NO("Finish the mission first");
    if (!a || a.owner !== "player" || !(a.soldiers > 0)) return NO("No unit of yours there");
    n = n || a.soldiers; if (n < 1 || n > a.soldiers) return NO("Not that many soldiers");
    if (!isAdjacent(from, to)) return NO("Not next to the unit");
    const T = D.TERRAIN[t.t];
    if (t.t === "fortress" && t.owner !== "player") return NO("Only your hero can attack the king");
    if (t.owner === "king") return ringUnitAttackInfo(from, to, n);
    if (T.water) { const w = waterPass(to, false); if (!w.ok) return w; }
    const owned = t.owner === "player";
    if (!owned) {
      if (t.t === "ruins") return NO("Soldiers alone cannot claim Ruins");
      if (cityTile(t)) return NO("Soldiers alone cannot take a city");
      if (S.hero.pos === to) return NO("Your hero is there: his mission comes first");
    }
    const base = owned ? (a.ucr > 0 ? 0 : 1) : R.unownedMoveAP;
    const ap = base + (T.rough ? R.roughExtraAP : 0);
    if (a.uap < ap) return { ok: false, ap, reason: a.uap === 0 ? "This unit has no AP left this turn" : "Needs " + ap + " AP (unit has " + a.uap + ")" };
    return { ok: true, ap, base, owned, garrison: !owned, n, target: garrisonTarget(t) };
  }
  function garrisonTarget(t) { return R.garrisonTarget + structureBonus(t); } // Easy garrison: 7 (+2 if a structure stands there)
  function unitMove(from, to, n) {
    const i = unitMoveInfo(from, to, n); if (!i.ok) return i;
    if (i.ringAttack) return ringUnitAttack(from, to, i);
    const a = S.tiles[from], t = S.tiles[to], T = D.TERRAIN[t.t];
    n = i.n;
    const ap = a.uap - i.ap, ucr = i.owned ? (i.base === 1 ? R.ownedMovesPerAP - 1 : 0) : 0;
    a.soldiers -= n; if (a.soldiers === 0) { a.uap = 0; a.ucr = 0; }
    const arrive = (tile, apLeft, cr) => { if (tile.soldiers > 0) { tile.uap = Math.min(tile.uap, apLeft); tile.ucr = Math.min(tile.ucr, cr); } else { tile.uap = apLeft; tile.ucr = cr; } tile.soldiers += n; };
    if (!i.garrison) {
      arrive(t, ap, ucr);
      log(plural(n, "soldier") + " moved to the " + T.name + " (" + (i.ap === 0 ? "free owned-tile move" : "−" + i.ap + " unit AP") + ").");
      save(); return { ok: true, to };
    }
    // Garrison fight: 1d6 + soldier count vs 7. Win: claim (unexplored). Lose: −1 soldier, back to where they came from.
    const die = d6(), total = die + n, win = total >= i.target;
    const g = { die, n, total, target: i.target, win, tile: T.name, key: to, from };
    if (win) {
      t.owner = "player";
      if (t.mission) { t.reward = true; g.reward = D.MISSIONS[t.mission].title; } else t.unexplored = true;
      arrive(t, ap, 0);
      log(plural(n, "soldier") + " beat the " + T.name + " garrison (1d6 " + die + " + " + n + " = " + total + " vs " + i.target + "): tile claimed" + (t.unexplored ? ", unexplored." : ", its drawn mission is now reward-only."));
    } else {
      n -= 1; g.lost = 1;
      if (n > 0) arrive(a, ap, 0);
      log(plural(i.n, "soldier") + " lost to the " + T.name + " garrison (1d6 " + die + " + " + i.n + " = " + total + " vs " + i.target + "): −1 soldier, back to the " + D.TERRAIN[a.t].name + ".");
    }
    S.lastGarrison = g;
    save(); return Object.assign({ ok: true, to: win ? to : from, garrison: g });
  }
  // The hero leaves soldiers on his tile (they become a detached unit; they marched with him, so they move from next turn) or takes them along.
  function detachInfo(n) {
    const h = S.hero, t = here();
    if (S.over || reportOpen() || busy()) return NO("Not now");
    if (t.owner !== "player") return NO("Leave soldiers only on a tile you own");
    if (!(h.soldiers >= (n || 1))) return NO("No soldiers with you");
    return { ok: true };
  }
  function detach(n) {
    n = n || S.hero.soldiers; const i = detachInfo(n); if (!i.ok) return i;
    const t = here(); S.hero.soldiers -= n;
    if (t.soldiers > 0) t.uap = 0; else { t.uap = 0; t.ucr = 0; }
    t.soldiers += n;
    log("Left " + plural(n, "soldier") + " on the " + D.TERRAIN[t.t].name + " (they can move as a unit next turn).");
    save(); return { ok: true };
  }
  function pickUpInfo() {
    const h = S.hero, t = here();
    if (S.over || reportOpen() || busy()) return NO("Not now");
    if (t.owner !== "player" || !(t.soldiers > 0)) return NO("No soldiers of yours here");
    if (h.soldiers >= leadershipCap()) return NO("Your party is at its Leadership cap (" + leadershipCap() + ")");
    return { ok: true, max: Math.min(t.soldiers, leadershipCap() - h.soldiers) };
  }
  function pickUp(n) {
    const i = pickUpInfo(); if (!i.ok) return i;
    n = Math.min(n || i.max, i.max); const t = here();
    t.soldiers -= n; S.hero.soldiers += n; if (t.soldiers === 0) { t.uap = 0; t.ucr = 0; }
    log("Took " + plural(n, "soldier") + " into your party.");
    save(); return { ok: true, n };
  }
  // Buildings: 1 AP + resources, on the tile the hero stands on, which you must own.
  const BUILD_ORDER = ["house", "boat", "bridge", "watchtower", "mine", "lumber", "fortress"];
  function prodFits(p, terrain) { return D.BUILD[p].terrain ? D.BUILD[p].terrain === terrain : true; }
  function buildInfo(type) {
    const h = S.hero, t = here(), B = D.BUILD[type], T = D.TERRAIN[t.t];
    if (!B) return NO("Unknown building");
    if (S.over) return NO("Game over");
    if (reportOpen()) return NO("Finish the turn report first");
    if (busy()) return NO("Finish the mission first");
    if (t.owner !== "player") return NO("Build only on a tile you own");
    if (B.water && !T.water) return NO("Built on a water tile");
    if (!B.water && T.water) return NO("Not on water");
    if (B.terrain && t.t !== B.terrain) return NO("Only on " + D.TERRAIN[B.terrain].name);
    if (B.shore && !neighbors(h.pos).some(n => D.TERRAIN[S.tiles[n].t].water)) return NO("Needs a water tile next to it");
    if (B.slot === "p" && t.p) return NO("This tile already has a " + D.BUILD[t.p].name.toLowerCase());
    if (B.slot === "s" && t.s) return NO("This tile already has a " + (D.BUILD[t.s] ? D.BUILD[t.s].name : D.STRUCT[t.s].name).toLowerCase());
    const miss = Object.keys(B.cost).filter(r => (h.stock[r] || 0) < B.cost[r]);
    if (miss.length) return NO("Needs " + Object.keys(B.cost).map(r => B.cost[r] + " " + D.RES_LABEL[r].toLowerCase()).join(" + "));
    if (h.ap < R.buildAP) return NO("Needs " + R.buildAP + " AP");
    return { ok: true };
  }
  function build(type) {
    const i = buildInfo(type); if (!i.ok) return i;
    const h = S.hero, t = here(), B = D.BUILD[type];
    Object.keys(B.cost).forEach(r => { h.stock[r] -= B.cost[r]; });
    h.ap -= R.buildAP; S.ownedCredit = 0;
    if (B.slot === "p") t.p = type; else t.s = type;
    log("Built a " + B.name.toLowerCase() + " on the " + D.TERRAIN[t.t].name + " (−" + R.buildAP + " AP, −" + Object.keys(B.cost).map(r => B.cost[r] + " " + D.RES_LABEL[r]).join(", ") + ").");
    save(); return { ok: true };
  }
  function unitsList() { return Object.keys(S.tiles).filter(k => S.tiles[k].owner === "player" && S.tiles[k].soldiers > 0).map(k => ({ key: k, n: S.tiles[k].soldiers, ap: S.tiles[k].uap })); }

  function ownedCount() { return Object.values(S.tiles).filter(t => t.owner === "player").length; }
  function ownedSelectable() { return Object.values(S.tiles).filter(t => t.owner === "player" && t.t !== "fortress").length; }

  return {
    newGame, load, save, hasSave, clearSave, get state() { return S; }, hero, neighbors, isAdjacent,
    heroDef, party, switchInfo, switchHero, peekInfo, peek, soldierPrice, marketPrice, customHeroes, saveCustomHero, deleteCustomHero, customReason, bonusReason, customStats, savedSummary,
    moveInfo, move, attemptInfo, attackInfo, attackStart, battleView, battleRoll, battleRetreat, battleClose, ownedSelectable, kingRingHeld, ringAll, unitMoveInfo, unitMove, detachInfo, detach, pickUpInfo, pickUp, buildInfo, build, BUILD_ORDER, unitsList, hasBoat, garrisonTarget, houses, encounterStart, encounterView, encounterChoose, fightRoll, fightRetreat, encounterClose, chooseReward, chooseResource, busy, xpInfo, spendXP, XP_OPTS, chance, statVal, endTurn, beginTurn, setPick, restInfo, rest, shopKind, buySupply, inn, hireInfo, hire, gearOffer, buyGear, marketSell, marketBuy, hiredHere, witsTotal, playerColor, structHere, BUYABLE, useInfo, use, defenseInfo, upkeepPreview, reportOpen, combatMight, leadershipCap, fatiguePenalty, exhausted, ownedCount,
    _forceDice(arr) { forced.push.apply(forced, arr); },
    _fixMission(id) { fixedMission = id || null; try { if (id) localStorage.setItem("hexconquest.test.fixMission", id); else localStorage.removeItem("hexconquest.test.fixMission"); } catch (e) { /* no storage */ } },
    _clearDice() { forced.length = 0; }
  };
})();
