/* Hex Conquest — Milestone 1 rules engine. Whole numbers only. */
window.HCGame = (function () {
  const D = window.HCData, R = D.RULES;
  const SAVE_KEY = "hexconquest.save.v1";
  const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, -1], [-1, 1]];
  let S = null;
  const forced = []; // test hook: queued die results

  function d6() { return forced.length ? forced.shift() : 1 + Math.floor(Math.random() * 6); }
  function key(q, r) { return q + "," + r; }
  function neighbors(k) { const [q, r] = k.split(",").map(Number); return DIRS.map(([dq, dr]) => key(q + dq, r + dr)).filter(n => S.tiles[n]); }
  function isAdjacent(a, b) { return neighbors(a).includes(b); }

  function newGame(heroId) {
    const H = D.HEROES[heroId || "brynn"];
    const board = D.buildBoard();
    const tiles = {};
    Object.keys(board).forEach(k => {
      const b = board[k];
      tiles[k] = { q: b.q, r: b.r, ring: b.ring, t: b.t, owner: b.ring === 1 ? "king" : null, home: k === D.HOME, mission: null, triedTurn: null };
    });
    tiles[D.HOME].owner = "player";
    const st = H.stats, end = st.endurance;
    const max = R.gaugeBase + end;
    S = {
      v: 1, turn: 1, over: null, ownedCredit: 0, pendingChoice: null, lastRoll: null,
      hero: {
        id: H.id, pos: D.HOME, stats: Object.assign({}, st), weaponMight: H.weaponMight || 0,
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
  function load() { try { const raw = localStorage.getItem(SAVE_KEY); if (!raw) return null; const s = JSON.parse(raw); if (!s || s.v !== 1) return null; S = s; return S; } catch (e) { return null; } }
  function hasSave() { try { const s = JSON.parse(localStorage.getItem(SAVE_KEY) || "null"); return !!(s && s.v === 1 && !s.over); } catch (e) { return false; } }
  function clearSave() { try { localStorage.removeItem(SAVE_KEY); } catch (e) {} }

  const hero = () => S.hero;
  function leadershipCap() { return 3 + S.hero.stats.leadership; }
  function fatiguePenalty() { return S.hero.fatigue >= R.fatiguePenaltyAt ? 1 : 0; }
  function exhausted() { return S.hero.fatigue >= S.hero.fatigueMax; }
  function combatMight() { return S.hero.stats.might + S.hero.weaponMight; }

  // What would it cost to move the hero into tile k? Returns {ok, ap, water, reason}
  function moveInfo(k) {
    const h = S.hero, t = S.tiles[k], T = D.TERRAIN[t.t];
    if (S.over) return { ok: false, reason: "Game over" };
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
    if (!t.mission || t.owner === "player") return { ok: false, reason: "No mission here" };
    if (t.triedTurn === S.turn) return { ok: false, reason: "Already tried this turn — try again next turn" };
    if (exhausted()) return { ok: false, reason: "Too tired — rest first (Milestone 2)" };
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
      if (h.soldiers > 0) { h.soldiers -= M.onFailure.loss; result.losses.push("−1 soldier"); }
      else { h.health = Math.max(0, h.health - M.onFailure.loss); result.losses.push("−1 Health"); }
      h.fatigue = Math.min(h.fatigueMax, h.fatigue + M.onFailure.fatigue); result.losses.push("+1 Fatigue (card)");
      log(M.title + ": rolled " + total + " vs " + M.challenge + " — failed. The tile stays unclaimed.");
      if (h.health <= 0) { S.over = "dead"; log(D.HEROES[h.id].name + " has fallen. Solo game lost."); }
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

  function endTurn() {
    if (S.over) return;
    if (S.pendingChoice) return;
    S.turn += 1;
    S.hero.ap = S.hero.apMax;
    S.ownedCredit = 0;
    log("Turn " + S.turn + " begins. (Upkeep, resting and the king’s attack arrive in Milestone 2.)");
    save();
  }

  function ownedCount() { return Object.values(S.tiles).filter(t => t.owner === "player").length; }

  return {
    newGame, load, save, hasSave, clearSave, get state() { return S; }, hero, neighbors, isAdjacent,
    moveInfo, move, attemptInfo, attempt, chooseResource, endTurn, combatMight, leadershipCap, fatiguePenalty, exhausted, ownedCount,
    _forceDice(arr) { forced.push.apply(forced, arr); }
  };
})();
