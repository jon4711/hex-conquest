/* Hex Conquest — Milestone 1–3 rules engine. Whole numbers only. */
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

  function newGame(heroId, colorKey) {
    const H = D.HEROES[heroId || "brynn"];
    const board = D.buildBoard();
    const tiles = {};
    Object.keys(board).forEach(k => {
      const b = board[k];
      tiles[k] = { q: b.q, r: b.r, ring: b.ring, t: b.t, owner: b.ring === 1 ? "king" : null, home: k === D.HOME, s: null, mission: null, triedTurn: null, soldiers: 0, troops: b.ring === 1 ? R.ringTroops : 0, hired: { turn: 0, n: 0 } };
    });
    tiles[D.HOME].owner = "player"; tiles[D.HOME].s = "home";
    Object.keys(D.STRUCTURES).forEach(k => { if (tiles[k]) { tiles[k].s = D.STRUCTURES[k]; tiles[k].owner = "player"; tiles[k].mission = null; } });
    const st = H.stats, end = st.endurance;
    const max = R.gaugeBase + end;
    S = {
      v: 3, color: D.COLORS[colorKey] ? colorKey : "red", turn: 1, over: null, deathCause: null, ownedCredit: 0, pendingChoice: null, lastRoll: null, turnReport: null, pendingUpkeep: [], pref: {},
      hero: {
        id: H.id, pos: D.HOME, stats: Object.assign({}, st), weaponMight: H.weaponMight || 0,
        gear: { weapon: H.weaponMight ? { n: H.weaponMight } : null, armor: null, trinket: null },
        water: max, waterMax: max, food: max, foodMax: max, fatigue: 0, fatigueMax: max,
        health: R.gaugeBase, healthMax: R.gaugeBase,
        apMax: end >= 4 ? R.apEndurance4 : R.apBase, ap: end >= 4 ? R.apEndurance4 : R.apBase,
        xp: 0, gold: R.startGold, soldiers: 0,
        stock: { lumber: 0, water: 0, stone: 0, ore: 0, food: 0, gems: 0, herbs: 0 }
      },
      tiles, log: []
    };
    log("Turn 1. " + H.name + " sets out from her home town.");
    save();
    return S;
  }

  function log(msg) { S.log.unshift({ turn: S.turn, msg }); if (S.log.length > 40) S.log.length = 40; }
  function save() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch (e) { /* storage full or blocked */ } }
  function migrate(s) {
    if (!s || (s.v !== 1 && s.v !== 2 && s.v !== 3) || !s.tiles || !s.hero) return null;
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
    return s;
  }
  function load() { try { const raw = localStorage.getItem(SAVE_KEY); if (!raw) return null; const s = migrate(JSON.parse(raw)); if (!s) return null; S = s; return S; } catch (e) { return null; } }
  function hasSave() { try { const s = migrate(JSON.parse(localStorage.getItem(SAVE_KEY) || "null")); return !!(s && !s.over); } catch (e) { return false; } }
  function clearSave() { try { localStorage.removeItem(SAVE_KEY); } catch (e) {} }

  const hero = () => S.hero;
  function trinketBonus(kind) { const t = S.hero.gear && S.hero.gear.trinket; return t && t.kind === kind ? t.n : 0; }
  function armorBlocks() { const a = S.hero.gear && S.hero.gear.armor; return a ? a.n : 0; }
  function leadershipCap() { return 3 + S.hero.stats.leadership + trinketBonus("leadership"); }
  function witsTotal() { return S.hero.stats.wits + trinketBonus("wits"); }
  function playerColor() { return D.COLORS[S.color] || D.COLORS.red; }
  function fatiguePenalty() { return S.hero.fatigue >= R.fatiguePenaltyAt ? 1 : 0; }
  function exhausted() { return S.hero.fatigue >= S.hero.fatigueMax; }
  function combatMight() { return S.hero.stats.might + S.hero.weaponMight; }

  // What would it cost to move the hero into tile k? Returns {ok, ap, water, reason}
  function reportOpen() { return !!(S.turnReport && S.turnReport.open); }
  function moveInfo(k) {
    const h = S.hero, t = S.tiles[k], T = D.TERRAIN[t.t];
    if (S.over) return { ok: false, reason: "Game over" };
    if (reportOpen()) return { ok: false, reason: "Finish the turn report first" };
    if (!isAdjacent(h.pos, k)) return { ok: false, reason: "Not next to you" };
    if (t.t === "fortress") return { ok: false, reason: "The King’s Fortress (Milestone 6)" };
    if (t.owner === "king") return { ok: false, reason: "King’s troops hold it (Milestone 6)" };
    if (T.water) return { ok: false, reason: "Needs a boat to cross" };
    if (exhausted()) return { ok: false, reason: "Too tired to move" };
    const owned = t.owner === "player";
    if (!owned && h.water <= 0) return { ok: false, reason: "No Water: can’t enter unowned land" };
    const base = owned ? (S.ownedCredit > 0 ? 0 : 1) : R.unownedMoveAP;
    const ap = base + (T.rough ? R.roughExtraAP : 0);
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
    h.pos = k;
    const notes = [];
    if (info.ap === 0) notes.push("free (second owned-tile move on the same AP)");
    else notes.push("−" + info.ap + " AP, −" + info.water + " Water");
    if (T.rough && h.stats.endurance < R.roughFatigueEnduranceImmune) { h.fatigue = Math.min(h.fatigueMax, h.fatigue + 1); notes.push("+1 Fatigue (rough)"); }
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
    if (t.owner !== "player") {
      if (!t.mission) { t.mission = drawMission(); log("Drew a mission: " + D.MISSIONS[t.mission].title + "."); }
      mission = t.mission;
    }
    save();
    return { ok: true, event, mission };
  }

  // Milestone 1 has a one-card deck: every unowned tile draws The Hungry Goat.
  function drawMission() { return "E1"; }

  function attemptInfo() {
    const h = S.hero, t = S.tiles[h.pos];
    if (S.over) return { ok: false, reason: "Game over" };
    if (reportOpen()) return { ok: false, reason: "Finish the turn report first" };
    if (!t.mission || t.owner === "player") return { ok: false, reason: "No mission here" };
    if (t.triedTurn === S.turn) return { ok: false, reason: "Already tried this turn — try again next turn" };
    if (exhausted()) return { ok: false, reason: "Too tired — rest at your home town first" };
    if (h.ap < R.missionAP) return { ok: false, reason: "Needs " + R.missionAP + " AP" };
    return { ok: true };
  }

  function attempt() {
    const info = attemptInfo();
    if (!info.ok) return { ok: false, reason: info.reason };
    const h = S.hero, t = S.tiles[h.pos], M = D.MISSIONS[t.mission], T = D.TERRAIN[t.t];
    h.ap -= R.missionAP;
    S.ownedCredit = 0;
    t.triedTurn = S.turn;
    const a = d6(), b = d6();
    const might = combatMight(), sold = Math.min(h.soldiers, leadershipCap()), pen = fatiguePenalty();
    const total = a + b + might + sold - pen;
    const success = total >= M.challenge;
    h.fatigue = Math.min(h.fatigueMax, h.fatigue + 1); // every fight adds 1 Fatigue
    const result = { dice: [a, b], might, soldiers: sold, penalty: pen, total, target: M.challenge, success, gains: [], losses: ["+1 Fatigue (fight)"] };
    if (success) {
      t.owner = "player";
      h.xp += M.xp; result.gains.push("+" + M.xp + " XP");
      const res = T.resource;
      if (res.length === 1) result.gains.push(gainResource(res[0]));
      else if (res.length === 2) { S.pendingChoice = { tile: h.pos, options: res.slice() }; result.choice = res.slice(); }
      if (M.onSuccess.food) {
        if (h.food < h.foodMax) { h.food += M.onSuccess.food; result.gains.push("+1 Food (gauge)"); }
        else { h.stock.food += M.onSuccess.food; result.gains.push("+1 Food (stockpile, gauge full)"); }
      }
      log(M.title + ": rolled " + total + " vs " + M.challenge + " — success! Claimed the " + T.name + ".");
    } else {
      const blocked = Math.min(armorBlocks(), M.onFailure.loss), lossN = M.onFailure.loss - blocked;
      if (blocked) result.losses.push("Armor blocked " + blocked + " loss" + (blocked > 1 ? "es" : ""));
      if (lossN > 0) {
        if (h.soldiers > 0) { h.soldiers -= lossN; result.losses.push("−" + lossN + " soldier"); }
        else { h.health = Math.max(0, h.health - lossN); result.losses.push("−" + lossN + " Health"); }
      }
      h.fatigue = Math.min(h.fatigueMax, h.fatigue + M.onFailure.fatigue); result.losses.push("+1 Fatigue (card)");
      log(M.title + ": rolled " + total + " vs " + M.challenge + " — failed. The tile stays unclaimed.");
      if (h.health <= 0) { S.over = "dead"; S.deathCause = "Brynn fell fighting for " + T.name + "."; log(D.HEROES[h.id].name + " has fallen. Solo game lost."); }
    }
    S.lastRoll = result;
    save();
    return Object.assign({ ok: true }, result);
  }

  function gainResource(r) {
    const h = S.hero;
    if (r === "soldier") { h.soldiers += 1; return "+1 soldier"; }
    if (r === "gold") { h.gold += 1; return "+1 Gold"; }
    h.stock[r] = (h.stock[r] || 0) + 1;
    return "+1 " + D.RES_LABEL[r] + " (stockpile, from the tile)";
  }

  function chooseResource(r) {
    if (!S.pendingChoice || !S.pendingChoice.options.includes(r)) return null;
    const g = gainResource(r);
    S.pendingChoice = null;
    log("Took " + g.replace("+1 ", "1 ").replace(" (stockpile, from the tile)", "") + " from the new tile.");
    save();
    return g;
  }

  // ---------- Milestone 2: the turn loop ----------
  const cap = (a, max) => Math.min(a, max);
  function plural(n, w) { return n + " " + w + (n === 1 ? "" : "s"); }
  function ringTiles() { return Object.keys(S.tiles).sort().filter(k => S.tiles[k].ring === 1 && S.tiles[k].owner === "king"); }
  function structureBonus(t) { return t.s ? R.structureDefense : 0; } // +2 for any structure (Milestone 3); Watchtower and Fortress add more in Milestone 5
  function terrainDefense(t) { return D.TERRAIN[t.t].defBonus || 0; }
  function isOccupied(k) { const t = S.tiles[k]; return t.soldiers > 0 || S.hero.pos === k; }
  function kingAttackers(k) { return neighbors(k).filter(n => S.tiles[n].ring === 1 && S.tiles[n].owner === "king"); }

  // What the king's ring will do to tile k at the end of the turn
  function defenseInfo(k) {
    const t = S.tiles[k], bonus = terrainDefense(t) + structureBonus(t), occupied = isOccupied(k);
    return { occupied, bonus, attackers: kingAttackers(k).length, fixed: R.emptyDefense + bonus };
  }

  function kingAttack() {
    const out = [], h = S.hero;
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
          const x = d6(), y = d6(), pen = (h.pos === k && fatiguePenalty()) ? 1 : 0;
          defTotal = x + y + di.bonus - pen; a.dice = [x, y]; a.penalty = pen;
        } else defTotal = di.fixed;
        a.defense = defTotal;
        a.kingWins = kingTotal > defTotal;               // ties go to the defender
        if (!a.kingWins) { a.result = "held"; log("King’s " + a.from + " attacked your " + T.name + ": " + kingTotal + " vs " + defTotal + " — held."); }
        else if (!di.occupied) { t.owner = null; a.result = "lost"; log("King’s " + a.from + " took your undefended " + T.name + " (" + kingTotal + " vs " + defTotal + ")."); }
        else if (t.soldiers > 0) { t.soldiers -= 1; a.result = "soldier"; log("King’s " + a.from + " beat your guard on the " + T.name + ": −1 soldier (" + kingTotal + " vs " + defTotal + ")."); }
        else if (h.pos === k && armorBlocks() > 0) { a.result = "armor"; log("King’s " + a.from + " beat you on the " + T.name + ", but your armor blocked the loss (" + kingTotal + " vs " + defTotal + ")."); }
        else if (h.pos === k && h.soldiers > 0) { h.soldiers -= 1; a.result = "soldier"; log("King’s " + a.from + " beat you on the " + T.name + ": −1 soldier (" + kingTotal + " vs " + defTotal + ")."); }
        else if (R.heroAloneLosesHealth) {
          h.health = Math.max(0, h.health - 1); a.result = "health"; log("King’s " + a.from + " beat you on the " + T.name + ": −1 Health (" + kingTotal + " vs " + defTotal + ").");
          if (h.health <= 0) { S.over = "dead"; S.deathCause = "Cut down by the king’s troops on the " + T.name + "."; log("Brynn has fallen. Solo game lost."); }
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
        else { t.soldiers += 1; up.production.push(T.name + ": +1 soldier (stationed there — you are at your Leadership cap)"); }
      } else if (res.length === 1) { up.production.push(T.name + ": " + gainResource(res[0]).replace(" (stockpile, from the tile)", "")); }
      else { const pick = S.pref[k] && res.includes(S.pref[k]) ? S.pref[k] : res[0]; S.pendingUpkeep.push({ tile: k, name: T.name, options: res.slice(), pick }); }
    });
    if (S.tiles[D.HOME].owner === "player") { h.gold += R.homeGold; up.gold = R.homeGold; }
    h.food = Math.max(0, h.food - R.foodDropPerTurn); up.foodTo = h.food;
    if (h.food === 0) { h.health = Math.max(0, h.health - R.hungerDamage); up.hunger.push("Food is at 0: −" + R.hungerDamage + " Health"); }
    if (h.water === 0 && (R.hungerStacks || h.food !== 0)) { h.health = Math.max(0, h.health - R.hungerDamage); up.hunger.push("Water is at 0: −" + R.hungerDamage + " Health"); }
    if (S.turn > 1 && (S.turn - 1) % R.refillEveryTurns === 0) {
      ringTiles().forEach(k => { S.tiles[k].troops = R.ringTroops; }); up.refill = true;
    }
    if (h.health <= 0) { S.over = "dead"; S.deathCause = h.food === 0 && h.water === 0 ? "Died of hunger and thirst." : h.food === 0 ? "Died of hunger." : "Died of thirst."; log("Brynn has died. Solo game lost."); }
    return up;
  }

  function endTurn() {
    if (S.over || S.pendingChoice || reportOpen()) return null;
    const ended = S.turn;
    const attacks = kingAttack();
    const report = { turn: ended + 1, ended, attacks, upkeep: null, open: true };
    if (!S.over) {
      S.turn += 1; S.hero.ap = S.hero.apMax; S.ownedCredit = 0; S.lastRoll = null;
      log("Turn " + S.turn + " begins.");
      report.upkeep = upkeep();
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
      S.pendingUpkeep.forEach(p => { S.pref[p.tile] = p.pick; const g2 = gainResource(p.pick).replace(" (stockpile, from the tile)", ""); S.turnReport.upkeep.production.push(p.name + ": " + g2); });
    }
    S.pendingUpkeep = [];
    S.turnReport.open = false;
    save();
  }

  // Rest: 1 AP at your home town, a town or a campsite. Free rest: Water and Food to full, −2 Fatigue.
  const STRUCT_NAME = { home: "home town", town: "town", camp: "campsite" };
  function here() { return S.tiles[S.hero.pos]; }
  function structHere() { const t = here(); return t.owner === "player" && t.s ? t.s : null; }
  function restInfo() {
    const h = S.hero, s = structHere();
    if (S.over) return { ok: false, reason: "Game over" };
    if (reportOpen()) return { ok: false, reason: "Finish the turn report first" };
    if (!s) return { ok: false, reason: "You can only rest at your home town, a town or a campsite" };
    if (h.ap < R.restAP) return { ok: false, reason: "Resting needs " + R.restAP + " AP" };
    return { ok: true, kind: s };
  }
  function rest() {
    const i = restInfo(); if (!i.ok) return { ok: false, reason: i.reason };
    const h = S.hero, before = { water: h.water, food: h.food, fatigue: h.fatigue };
    h.ap -= R.restAP; S.ownedCredit = 0;
    h.water = h.waterMax; h.food = h.foodMax; h.fatigue = Math.max(0, h.fatigue - R.restFatigue);
    log("Rested at the " + STRUCT_NAME[i.kind] + ": Water " + before.water + "→" + h.water + ", Food " + before.food + "→" + h.food + ", Fatigue " + before.fatigue + "→" + h.fatigue + ".");
    save();
    return { ok: true, before };
  }

  // ---------- Milestone 3: the shop ----------
  // Towns (home town included) sell everything; campsites sell only water and food.
  function shopKind() {
    if (S.over || reportOpen()) return null;
    const s = structHere();
    return s === "camp" ? "camp" : s ? "town" : null;
  }
  const NO = reason => ({ ok: false, reason });
  function gearPrice(slot, item) { const H = D.HEROES[S.hero.id]; return Math.max(0, item.price - ((H.discount && H.discount[slot]) || 0)); }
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
    if (shopKind() !== "town") return NO("Soldiers are hired in towns only");
    if (hiredHere() >= P.hirePerTownPerTurn) return NO("This town has hired out " + P.hirePerTownPerTurn + " soldiers this turn");
    if (h.soldiers >= leadershipCap()) return NO("Your party is at its Leadership cap (" + leadershipCap() + ")");
    const e = afford(P.soldier); if (e) return NO(e);
    return { ok: true };
  }
  function hire() {
    const i = hireInfo(); if (!i.ok) return i;
    const h = S.hero, t = here();
    h.gold -= R.shop.soldier; h.soldiers += 1;
    t.hired = { turn: S.turn, n: hiredHere() + 1 };
    log("Hired a soldier (−" + R.shop.soldier + " gold). " + t.hired.n + " of " + R.shop.hirePerTownPerTurn + " hired here this turn.");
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
    const e = afford(R.shop.marketBuy); if (e) return NO(e);
    h.gold -= R.shop.marketBuy; h.stock[r] = (h.stock[r] || 0) + 1; log("Bought 1 " + D.RES_LABEL[r] + " at the market (−" + R.shop.marketBuy + " gold).");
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

  function ownedCount() { return Object.values(S.tiles).filter(t => t.owner === "player").length; }

  return {
    newGame, load, save, hasSave, clearSave, get state() { return S; }, hero, neighbors, isAdjacent,
    moveInfo, move, attemptInfo, attempt, chooseResource, endTurn, beginTurn, setPick, restInfo, rest, shopKind, buySupply, inn, hireInfo, hire, gearOffer, buyGear, marketSell, marketBuy, hiredHere, witsTotal, playerColor, structHere, BUYABLE, useInfo, use, defenseInfo, upkeepPreview, reportOpen, combatMight, leadershipCap, fatiguePenalty, exhausted, ownedCount,
    _forceDice(arr) { forced.push.apply(forced, arr); }
  };
})();
