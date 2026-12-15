/* Hex Conquest — Milestones 1–3 UI */
(function () {
  const D = window.HCData, G = window.HCGame, R = D.RULES;
  const $ = id => document.getElementById(id);

  // ---- Stage scaling: fixed 1920x1080 design, scaled to any screen (TV cast friendly) ----
  function fit() {
    const s = Math.min(window.innerWidth / 1920, window.innerHeight / 1080);
    $("stage").style.transform = "scale(" + s + ")";
  }
  window.addEventListener("resize", fit); fit();

  // ---- Board geometry (tile art is 420x520, token base 420 wide, bottom-aligned) ----
  const TW = 204;                    // on-screen token width
  const SC = TW / 420, IMG_H = 520 * SC;
  const COL = TW * 0.745;            // horizontal step between hex columns
  const ROW = TW * 0.535;            // vertical step (top face height, foreshortened)
  const ANCHOR = 146 * SC;           // side vertex (face centre line) above the image bottom
  const BX = 650, BY = 590;          // board centre inside the 1300x1080 board area
  // Perspective top-face outline, measured on the token art (relative to face centre, in token widths)
  const FACE = [[-0.226, -0.287], [0.232, -0.287], [0.5, 0.0], [0.258, 0.24], [-0.252, 0.24], [-0.5, 0.0]];

  function centre(t) { return { x: BX + t.q * COL, y: BY + (t.r + t.q / 2) * ROW }; }
  // Outer outline of the tile token's stone base (image pixels of the 420x520 art), used for the ownership light around the base.
  const BASE = [[113, 247], [309, 247], [419, 366], [312, 519], [110, 519], [0, 366]];
  function basePts(cx, cy, k) {
    k = k || 1;
    const bcx = 210 * SC, bcy = 383 * SC, top = cy - (IMG_H - ANCHOR);
    return BASE.map(([x, y]) => (cx - TW / 2 + bcx + (x * SC - bcx) * k).toFixed(1) + "," + (top + bcy + (y * SC - bcy) * k).toFixed(1)).join(" ");
  }
  function facePts(cx, cy, k) { k = k || 0.94; return FACE.map(([x, y]) => (cx + x * TW * k).toFixed(1) + "," + (cy + y * TW * k).toFixed(1)).join(" "); }

  let selected = null;
  let toastTimer = null;
  let chosenColor = "red";
  let pieceOrder = {};
  const pc = () => (G.state ? G.playerColor() : D.COLORS.red);

  // ---- Home-town flag: the art ships a grey "shade" layer of the flag (alpha = flag shape); we tint it with the player's colour ----
  const flagCache = {};
  const flagImg = new Image(); let flagLoaded = false;
  flagImg.onload = () => { flagLoaded = true; if (G.state && $("board").children.length) render(); };
  flagImg.src = window.HC_FLAG.src;
  function tintFlag(hex) {
    if (flagCache[hex]) return flagCache[hex];
    if (!flagLoaded) return "";
    const cv = document.createElement("canvas"); cv.width = flagImg.naturalWidth; cv.height = flagImg.naturalHeight;
    const cx = cv.getContext("2d"); cx.drawImage(flagImg, 0, 0);
    const im = cx.getImageData(0, 0, cv.width, cv.height), px = im.data;
    const r = parseInt(hex.slice(1, 3), 16), g = parseInt(hex.slice(3, 5), 16), b = parseInt(hex.slice(5, 7), 16);
    for (let i = 0; i < px.length; i += 4) { const s = px[i] / 255; px[i] = Math.round(r * s); px[i + 1] = Math.round(g * s); px[i + 2] = Math.round(b * s); }
    cx.putImageData(im, 0, 0);
    return (flagCache[hex] = cv.toDataURL("image/png"));
  }
  // The building piece for a structure, as markup. The home town gets the tinted flag layer on top.
  function structMarkup(s, hex) {
    const S_ = D.STRUCT[s];
    return '<img class="base" alt="" src="' + S_.art + '">' + (s === "home" ? '<img class="flag" alt="" src="' + tintFlag(hex) + '">' : "");
  }

  function show(screen) {
    document.querySelectorAll(".screen").forEach(s => s.classList.remove("active"));
    $("screen-" + screen).classList.add("active");
  }
  function overlay(id, on) { $(id).classList.toggle("hidden", !on); }
  function toast(msg) {
    const t = $("toast"); t.textContent = msg; t.classList.remove("hidden");
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.add("hidden"), 2600);
  }

  // ---- Title ----
  function title() {
    $("btn-continue").classList.toggle("hidden", !G.hasSave());
    show("title");
  }
  $("btn-new").onclick = () => {
    if (G.hasSave()) confirmBox("Start a new game?", "This replaces the game saved on this device.", intro);
    else intro();
  };
  $("btn-continue").onclick = () => { if (G.load()) enterGame(); else title(); };
  $("btn-help").onclick = () => overlay("modal-help", true);
  $("btn-help-close").onclick = () => overlay("modal-help", false);

  function confirmBox(t, text, yes) {
    $("confirm-title").textContent = t; $("confirm-text").textContent = text;
    $("btn-confirm-yes").onclick = () => { overlay("modal-confirm", false); yes(); };
    $("btn-confirm-no").onclick = () => overlay("modal-confirm", false);
    overlay("modal-confirm", true);
  }

  // ---- Intro (one pre-made hero so far) ----
  function drawSwatches() {
    $("color-pick").innerHTML = Object.keys(D.COLORS).map(k => '<button class="swatch' + (k === chosenColor ? " sel" : "") + '" id="pick-' + k + '" data-color="' + k + '" style="background:' + D.COLORS[k].hex + '" title="' + D.COLORS[k].name + '"></button>').join("");
    document.querySelectorAll("#color-pick .swatch").forEach(b => b.onclick = () => { chosenColor = b.dataset.color; drawSwatches(); });
    $("color-name").textContent = D.COLORS[chosenColor].name;
  }
  function intro() {
    drawSwatches();
    const H = D.HEROES.brynn;
    $("intro-portrait").src = H.portrait;
    $("intro-name").textContent = H.name;
    $("intro-class").textContent = H.cls + " · " + H.blurb;
    const st = H.stats;
    $("intro-stats").innerHTML = [["Might", st.might + (H.weaponMight ? "+" + H.weaponMight : "")], ["Wits", st.wits], ["Endurance", st.endurance], ["Leadership", st.leadership]]
      .map(([n, v]) => '<div class="stat"><b>' + v + "</b><span>" + n + "</span></div>").join("");
    $("intro-ability").textContent = H.classAbility;
    $("intro-twist").textContent = H.twist;
    show("intro");
  }
  $("btn-begin").onclick = () => { G.newGame("brynn", chosenColor); selected = null; enterGame(); };
  $("btn-intro-back").onclick = title;

  // ---- Game screen ----
  function showOver() { $("over-cause").textContent = G.state.deathCause || ""; overlay("modal-over", true); }
  function enterGame() { show("game"); buildBoard(); render(); if (G.reportOpen()) showReport(); else if (G.state.over) showOver(); }

  function buildBoard() {
    const S = G.state, board = $("board");
    board.innerHTML = "";
    const keys = Object.keys(S.tiles).sort((a, b) => centre(S.tiles[a]).y - centre(S.tiles[b]).y);
    keys.forEach((k, i) => {
      const t = S.tiles[k], c = centre(t);
      const el = document.createElement("div");
      el.className = "tile"; el.id = "tile-" + k; el.dataset.key = k;
      el.style.left = (c.x - TW / 2) + "px"; el.style.top = (c.y + ANCHOR - IMG_H) + "px";
      el.style.width = TW + "px"; el.style.height = IMG_H + "px"; el.style.zIndex = 10 + i;
      el.innerHTML = '<svg class="under" width="' + TW + '" height="' + IMG_H + '"><polygon class="base-halo"/><polygon class="base-glow"/><polygon class="reach-ring"/></svg>' +
        '<img alt="" src="' + D.TERRAIN[t.t].img + '">';
      board.appendChild(el);
    });
    const hit = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    hit.id = "hitlayer"; hit.setAttribute("width", 1300); hit.setAttribute("height", 1080);
    keys.forEach(k => {
      const t = S.tiles[k], c = centre(t);
      const p = document.createElementNS("http://www.w3.org/2000/svg", "polygon");
      p.setAttribute("points", facePts(c.x, c.y, 0.98)); p.setAttribute("class", "hit"); p.dataset.key = k; p.id = "hit-" + k;
      p.addEventListener("click", () => onTile(k));
      hit.appendChild(p);
    });
    board.appendChild(hit);
    const layer = document.createElement("div"); layer.id = "pieces"; board.appendChild(layer);
    pieceOrder = {}; keys.forEach((k, i) => { pieceOrder[k] = i; });
    const tok = document.createElement("div"); tok.id = "hero-token";
    tok.innerHTML = '<img alt="" src="' + D.HEROES[S.hero.id].portrait + '">';
    board.appendChild(tok);
  }

  function onTile(k) {
    const S = G.state;
    if (S.over) return;
    const info = G.moveInfo(k);
    if (G.isAdjacent(S.hero.pos, k)) {
      if (!info.ok) { toast(info.reason); selected = k; render(); return; }
      const res = G.move(k);
      selected = null;
      render();
      if (res.event && res.event.kind === "swamp") toast("Swamp check: " + res.event.total + " vs 7 — " + (res.event.pass ? "no sickness" : "+1 Fatigue"));
      if (res.mission) setTimeout(() => openMission(), 420);
    } else {
      selected = (selected === k || k === S.hero.pos) ? null : k;
      render();
    }
  }

  function render() {
    const S = G.state, h = S.hero, H = D.HEROES[h.id];
    // tiles: ownership glow
    Object.keys(S.tiles).forEach(k => {
      const t = S.tiles[k], el = $("tile-" + k);
      const cx = TW / 2, cy = IMG_H - ANCHOR;
      const glow = el.querySelector(".base-glow"), haloEl = el.querySelector(".base-halo"), ring = el.querySelector(".reach-ring");
      const pts = basePts(cx, cy, 1.07);
      glow.setAttribute("points", pts); haloEl.setAttribute("points", pts); ring.setAttribute("points", pts);
      const color = t.owner === "player" ? pc().glow : t.owner === "king" ? R.kingColor : null;
      const halo = t.owner === "player" ? pc().halo : R.kingColor;
      if (color) {
        glow.style.stroke = color; haloEl.style.stroke = halo;
        glow.style.display = haloEl.style.display = "inline";
      } else { glow.style.display = haloEl.style.display = "none"; }
    });
    $("stage").style.setProperty("--pc", pc().hex);
    // building pieces on the tiles (they sit on top of the tile like the Kindred Codes nest)
    Object.keys(S.tiles).forEach(k => placePieces(k));
    // hit layer + badges
    document.querySelectorAll(".badge,.town-flag,.mission-mark").forEach(e => e.remove());
    const board = $("board");
    Object.keys(S.tiles).forEach(k => {
      const t = S.tiles[k], p = $("hit-" + k), c = centre(t);
      let cls = "hit";
      if (G.isAdjacent(h.pos, k) && !S.over) {
        const info = G.moveInfo(k);
        const b = document.createElement("div");
        b.className = "badge" + (info.ok ? "" : " no");
        b.style.left = c.x + "px"; b.style.top = (c.y + 6) + "px";
        if (info.ok) { cls += " reach"; b.textContent = info.ap === 0 ? "free" : info.ap + " AP"; }
        else b.textContent = shortReason(info.reason);
        board.appendChild(b);
      }
      if (t.owner === "player") {
        const di = G.defenseInfo(k);
        if (di.attackers > 0) { const e = document.createElement("div"); e.className = "threat"; e.textContent = "⚔ " + di.attackers + (di.occupied ? "" : " · open"); e.style.left = (c.x + 56) + "px"; e.style.top = (c.y + 38) + "px"; board.appendChild(e); }
      } else if (t.owner === "king" && t.ring === 1) {
        const e = document.createElement("div"); e.className = "troops"; e.textContent = t.troops + " troops"; e.style.left = c.x + "px"; e.style.top = (c.y + 44) + "px"; board.appendChild(e);
      }
      if (k === selected) cls += " selected";
      p.setAttribute("class", cls);
      setReach(k, cls.indexOf(" reach") >= 0);
      if (t.s) { const f = document.createElement("div"); f.className = "town-flag"; f.textContent = D.STRUCT[t.s].short; f.style.left = c.x + "px"; f.style.top = (c.y + 88) + "px"; f.style.borderColor = pc().halo; board.appendChild(f); }
      if (t.mission && t.owner !== "player" && k !== h.pos) { const m = document.createElement("div"); m.className = "mission-mark"; m.textContent = "!"; m.style.left = c.x + "px"; m.style.top = (c.y - 10) + "px"; board.appendChild(m); }
    });
    // hero token
    const hc = centre(S.tiles[h.pos]), tok = $("hero-token"), onS = !!S.tiles[h.pos].s;
    tok.style.left = (hc.x + (onS ? 66 : 0)) + "px"; tok.style.top = (hc.y + (onS ? 44 : 0)) + "px";

    // sidebar
    $("side-portrait").src = H.portrait; $("side-name").textContent = H.name; $("side-class").textContent = H.cls; $("side-turn").textContent = S.turn;
    $("ap-pips").innerHTML = pips(h.ap, h.apMax);
    $("gauges").innerHTML = gauge("water", "Water", h.water, h.waterMax, h.water <= 1) + gauge("food", "Food", h.food, h.foodMax, h.food <= 1) +
      gauge("fatigue", "Fatigue", h.fatigue, h.fatigueMax, h.fatigue >= R.fatiguePenaltyAt) + gauge("health", "Health", h.health, h.healthMax, h.health <= 2);
    const tb = h.gear.trinket, lead = G.leadershipCap() - 3;
    $("stats-line").innerHTML = "Might <b>" + h.stats.might + "</b> (+" + h.weaponMight + " weapon) · Wits <b>" + G.witsTotal() + "</b>" + (tb && tb.kind === "wits" ? " (+" + tb.n + ")" : "") + " · Endurance <b>" + h.stats.endurance +
      "</b> · Leadership <b>" + lead + "</b>" + (tb && tb.kind === "leadership" ? " (+" + tb.n + ")" : "") + "<br>Armor <b>" + (h.gear.armor ? "blocks " + h.gear.armor.n : "none") + "</b> · Trinket <b>" + (tb ? "+" + tb.n + " " + (tb.kind === "wits" ? "Wits" : "Leadership") : "none") + "</b><br>XP <b>" + h.xp + "</b> · Gold <b>" + h.gold + "</b> · Soldiers <b>" + h.soldiers + "</b> · Tiles owned <b>" + G.ownedCount() + "</b>" +
      (G.fatiguePenalty() ? ' · <span class="bad">−1 on rolls (tired)</span>' : "");
    const stock = Object.keys(h.stock).filter(r => h.stock[r] > 0).map(r => {
      const use = ({ food: "eat +1 Food", water: "drink +1 Water", herbs: "use: +" + R.herbHeal + " Health" })[r];
      if (use && G.useInfo(r).ok) return '<button class="chip use" data-use="' + r + '">' + D.RES_LABEL[r] + " " + h.stock[r] + " · " + use + "</button>";
      return '<span class="chip">' + D.RES_LABEL[r] + " " + h.stock[r] + "</span>";
    });
    $("stock").innerHTML = stock.length ? stock.join("") : '<span class="muted small">Stockpile: empty</span>';
    document.querySelectorAll("#stock .use").forEach(b => b.onclick = () => { G.use(b.dataset.use); render(); });
    const pv = G.upkeepPreview();
    $("preview").className = "preview" + (pv.healthLoss ? " warn" : "");
    $("preview").textContent = pv.healthLoss ? "⚠ Next upkeep: Food " + h.food + "→" + pv.foodAfter + ", you lose " + pv.healthLoss + " Health" : "Next upkeep: Food " + h.food + "→" + pv.foodAfter + ", +" + R.homeGold + " gold";
    renderTilePanel();
    $("btn-end").disabled = !!S.over;
    $("log").innerHTML = S.log.slice(0, 3).map(l => "<li>" + escapeHtml(l.msg) + "</li>").join("");
  }

  // Add, update or remove the structure piece and the stationed-soldiers piece on a tile.
  // Pieces live in their own layer above the tile highlights (so they stay crisp) and below the badges and the hero.
  function placePieces(k) {
    const t = G.state.tiles[k], c = centre(t), layer = $("pieces"), z = 901 + (pieceOrder[k] || 0);
    let sp = $("piece-" + k), sig = t.s ? t.s + "|" + pc().hex + "|" + (flagLoaded ? 1 : 0) : "";
    if (!t.s) { if (sp) sp.remove(); }
    else if (!sp || sp.dataset.sig !== sig) {
      if (sp) sp.remove();
      const S_ = D.STRUCT[t.s], w = S_.show, h = w * S_.h / S_.w;
      sp = document.createElement("div"); sp.className = "bld struct " + t.s; sp.id = "piece-" + k; sp.dataset.sig = sig;
      sp.style.width = w + "px"; sp.style.height = h + "px"; sp.style.left = (c.x - w / 2) + "px"; sp.style.top = (c.y + 42 - h) + "px"; sp.style.zIndex = z;
      sp.innerHTML = structMarkup(t.s, pc().hex);
      layer.appendChild(sp);
    }
    let sd = $("soldiers-" + k);
    if (!(t.soldiers > 0)) { if (sd) sd.remove(); return; }
    const P = D.PIECES.soldiers, w = P.show, h = w * P.h / P.w;
    if (!sd) { sd = document.createElement("div"); sd.className = "bld sold"; sd.id = "soldiers-" + k; layer.appendChild(sd); }
    sd.style.zIndex = z + 0;
    sd.style.width = w + "px"; sd.style.height = h + "px";
    sd.style.left = (c.x - w / 2 + (t.s ? -50 : 0)) + "px"; sd.style.top = (c.y + (t.s ? 48 : 40) - h) + "px";
    sd.innerHTML = '<img alt="" src="' + P.art + '"><span class="count">' + t.soldiers + "</span>";
  }

  // Show the dashed "can move" ring (or the white "looking at" ring) behind the tile art, around the tile's base.
  function setReach(k, reach) {
    const el = $("tile-" + k), ring = el.querySelector(".reach-ring"), sel = k === selected;
    ring.style.display = (reach || sel) ? "inline" : "none";
    ring.style.stroke = reach ? "#9ff0b0" : "#ffffff";
    ring.style.strokeDasharray = reach ? "" : "none";
    ring.style.filter = "drop-shadow(0 0 5px " + (reach ? "#9ff0b0" : "#ffffff") + ")";
  }
  function shortReason(r) {
    if (/boat/.test(r)) return "Boat needed";
    if (/King/.test(r)) return "King’s land";
    if (/Water/.test(r)) return "No Water";
    if (/tired/.test(r)) return "Too tired";
    if (/AP/.test(r)) return r.replace("Needs ", "") + " needed";
    return r;
  }

  function renderTilePanel() {
    const S = G.state, h = S.hero, k = selected || h.pos, t = S.tiles[k], T = D.TERRAIN[t.t];
    const here = k === h.pos;
    let owner = t.owner === "player" ? '<span style="color:' + pc().halo + '">Yours</span>' : t.owner === "king" ? '<span style="color:' + R.kingColor + '">King’s troops</span>' : "Unclaimed";
    if (t.t === "fortress") owner = '<span style="color:' + R.kingColor + '">The king</span>';
    const traits = [];
    if (T.rough) traits.push("rough (+1 AP, +1 Fatigue)");
    if (T.extraWater) traits.push("+1 Water to enter");
    if (T.water) traits.push("needs a boat");
    if (T.sickness) traits.push("Endurance check vs 7 or +1 Fatigue");
    let html = "<h3>" + (here ? "You are on: " : "Looking at: ") + T.name + (t.s ? " · " + D.STRUCT[t.s].name : "") + "</h3>" +
      "<div>" + owner + " · Produces: " + T.resLabel + "</div>" + (traits.length ? '<div class="muted">' + traits.join(" · ") + "</div>" : "");
    if (here && t.mission && t.owner !== "player") {
      const ai = G.attemptInfo();
      html += "<div>Mission: <b>" + D.MISSIONS[t.mission].title + "</b>" + (ai.ok ? "" : ' — <span class="bad">' + ai.reason + "</span>") + "</div>" +
        '<button id="btn-open-mission" class="primary">' + (ai.ok ? "Attempt mission (2 AP)" : "View mission") + "</button>";
    }
    if (t.owner === "king" && t.ring === 1) html += '<div class="bad">Ring troops: ' + t.troops + ". Each turn it attacks your tiles next to it.</div>";
    if (t.owner === "player") {
      const di = G.defenseInfo(k);
      if (di.attackers > 0) html += '<div class="bad">⚔ ' + di.attackers + " king’s ring tile" + (di.attackers > 1 ? "s attack" : " attacks") + " this each turn. " +
        (di.occupied ? "Guarded: defends 2d6" + (di.bonus ? " +" + di.bonus : "") + "." : "Empty: defends a flat " + di.fixed + " — it will probably fall.") + "</div>";
    }
    if (t.s && t.owner === "player") html += '<div class="muted">' + (t.s === "camp" ? "Rest here. The campsite shop sells only water and food." : "Rest, shop and hire here. No mission.") + "</div>";
    if (here && t.s && t.owner === "player") {
      const ri = G.restInfo();
      html += '<div class="btn-pair"><button id="btn-shop" class="primary">' + (t.s === "camp" ? "Camp shop" : "Open the shop") + "</button>" +
        '<button id="btn-rest"' + (ri.ok ? "" : " disabled") + ">Rest (1 AP)</button></div>" +
        '<div class="muted small" style="font-size:20px">Rest: Water and Food to full, −2 Fatigue.' + (t.s !== "camp" ? " The inn clears all Fatigue (2 gold)." : "") + "</div>";
    }
    $("tile-panel").innerHTML = html;
    const b = $("btn-open-mission"); if (b) b.onclick = openMission;
    const rb = $("btn-rest"); if (rb) rb.onclick = () => { const r = G.rest(); if (r.ok) toast("Rested: Water and Food full, Fatigue " + G.state.hero.fatigue); render(); };
    const sb = $("btn-shop"); if (sb) sb.onclick = openShop;
  }

  function pips(n, max) { let s = ""; for (let i = 0; i < max; i++) s += '<div class="pip' + (i < n ? " on" : "") + '"></div>'; return s; }
  function gauge(cls, label, n, max, warn) { return '<div class="gauge ' + cls + (warn ? " warn" : "") + '"><span class="label">' + label + '</span><div class="pips">' + pips(n, max) + '</div><span class="num">' + n + "/" + max + "</span></div>"; }
  function escapeHtml(s) { return String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])); }

  // ---- Mission modal ----
  function openMission() {
    const S = G.state, t = S.tiles[S.hero.pos];
    if (!t.mission) return;
    const M = D.MISSIONS[t.mission];
    $("m-tier").textContent = M.tier + " · " + M.challenge; $("m-type").textContent = M.type;
    $("m-art").src = M.art; $("m-title").textContent = M.title;
    $("m-text").textContent = M.text; $("m-res").textContent = M.resolution; $("m-succ").textContent = M.success; $("m-fail").textContent = M.failure;
    const might = G.combatMight(), sold = Math.min(S.hero.soldiers, G.leadershipCap()), pen = G.fatiguePenalty();
    const bonus = might + sold - pen;
    const need = Math.max(2, M.challenge - bonus);
    const ways = [0,0,0,0,0,0,0,0,0,0,0,0,0]; for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) ways[a + b]++;
    let hits = 0; for (let s = need; s <= 12; s++) hits += ways[s];
    $("m-odds").textContent = "You roll 2d6 + " + bonus + " (Might " + might + (sold ? ", soldiers " + sold : "") + (pen ? ", tired −1" : "") + "). You need " + need + "+ on the dice: " + hits + " in 36 chance.";
    const ai = G.attemptInfo();
    $("btn-fight").disabled = !ai.ok;
    $("m-block").textContent = ai.ok ? "" : ai.reason; $("m-block").classList.toggle("hidden", ai.ok);
    $("m-pre").classList.remove("hidden"); $("m-post").classList.add("hidden");
    overlay("modal-mission", true);
  }
  $("btn-later").onclick = () => { overlay("modal-mission", false); render(); };
  $("btn-fight").onclick = () => {
    const r = G.attempt();
    if (!r.ok) { toast(r.reason); return; }
    $("m-pre").classList.add("hidden"); $("m-post").classList.remove("hidden");
    const d1 = $("die1"), d2 = $("die2");
    d1.textContent = r.dice[0]; d2.textContent = r.dice[1];
    [d1, d2].forEach(d => { d.classList.remove("rolling"); void d.offsetWidth; d.classList.add("rolling"); });
    $("m-math").textContent = "+ Might " + r.might + (r.soldiers ? " + soldiers " + r.soldiers : "") + (r.penalty ? " − 1 tired" : "") + " = " + r.total + "  vs " + r.target;
    const ban = $("m-banner"); ban.textContent = r.success ? "Success! The tile is yours." : "Failed. The goat escapes.";
    ban.className = "banner " + (r.success ? "win" : "lose");
    $("m-gains").innerHTML = r.gains.map(g => '<li class="ok">' + g + "</li>").concat(r.losses.map(g => '<li class="bad">' + g + "</li>")).join("");
    if (r.choice) {
      $("m-choice").classList.remove("hidden"); $("btn-continue-m").disabled = true;
      $("m-choice-btns").innerHTML = "";
      r.choice.forEach(opt => {
        const b = document.createElement("button"); b.className = "big"; b.textContent = D.RES_LABEL[opt]; b.id = "btn-choose-" + opt;
        b.onclick = () => { const g = G.chooseResource(opt); $("m-choice").classList.add("hidden"); $("btn-continue-m").disabled = false; const li = document.createElement("li"); li.className = "ok"; li.textContent = g; $("m-gains").appendChild(li); };
        $("m-choice-btns").appendChild(b);
      });
    } else { $("m-choice").classList.add("hidden"); $("btn-continue-m").disabled = false; }
    render();
  };
  $("btn-continue-m").onclick = () => { overlay("modal-mission", false); render(); if (G.state.over) showOver(); };

  // ---- Turn report: king's attack, then upkeep ----
  function showReport() {
    const S = G.state, rep = S.turnReport; if (!rep) return;
    $("rep-title").textContent = rep.upkeep ? "Turn " + rep.ended + " ends — Turn " + rep.turn + " begins" : "Turn " + rep.ended + " ends";
    $("rep-attacks").innerHTML = rep.attacks.length ? rep.attacks.map(a => {
      const cls = a.result === "held" || a.result === "armor" ? "held" : "hit";
      const def = a.occupied ? "2d6" + (a.bonus ? "+" + a.bonus : "") + (a.penalty ? "−1" : "") + ": " + a.dice[0] + "+" + a.dice[1] + (a.bonus ? "+" + a.bonus : "") + (a.penalty ? "−1" : "") + " = " + a.defense : "empty tile: flat " + a.defense;
      const out = { held: "Held.", lost: "Tile lost!", soldier: "−1 soldier.", health: "−1 Health.", armor: "Your armor blocked the loss." }[a.result];
      return '<div class="rep-row ' + cls + '"><b>' + a.from + " → your " + a.tile + "</b>: " + out + '<div class="math">King 1d6+3: ' + a.king.die + "+3 = " + a.king.total + " vs " + def + (a.king.total === a.defense ? " (a tie: the defender wins)" : "") + "</div></div>";
    }).join("") : '<div class="muted">None of your tiles touch the king’s ring, so nothing attacked.</div>';
    const up = rep.upkeep;
    if (!up) { $("rep-upkeep").innerHTML = '<div class="muted">No upkeep — the game is over.</div>'; }
    else {
      let h = "";
      up.production.forEach(p => h += '<div class="rep-row">' + escapeHtml(p) + "</div>");
      S.pendingUpkeep.forEach(p => {
        h += '<div class="pickrow"><span>' + p.name + ":</span>" + p.options.map(o => '<button data-tile="' + p.tile + '" data-opt="' + o + '" class="' + (p.pick === o ? "sel" : "") + '">' + D.RES_LABEL[o] + "</button>").join("") + "</div>";
      });
      if (up.gold) h += '<div class="rep-row">Home town: +' + up.gold + " Gold</div>";
      h += '<div class="rep-row">Food ' + up.foodFrom + " → " + up.foodTo + "</div>";
      up.hunger.forEach(x => h += '<div class="rep-row hit">' + x + "</div>");
      if (up.refill) h += '<div class="rep-row muted">The king’s ring is back to full strength (' + R.ringTroops + " troops each).</div>";
      if (!up.production.length && !S.pendingUpkeep.length) h = '<div class="rep-row muted">No tiles produced anything.</div>' + h;
      $("rep-upkeep").innerHTML = h;
      document.querySelectorAll("#rep-upkeep button[data-tile]").forEach(b => b.onclick = () => { G.setPick(b.dataset.tile, b.dataset.opt); showReport(); });
    }
    $("btn-begin-turn").textContent = S.over ? "Continue" : "Begin turn " + rep.turn;
    overlay("modal-report", true);
  }
  $("btn-begin-turn").onclick = () => {
    G.beginTurn(); overlay("modal-report", false); selected = null; render();
    if (G.state.over) showOver(); else toast("Turn " + G.state.turn + ": AP refilled to " + G.state.hero.apMax);
  };

  // ---- Milestone 3: the shop ----
  let shopMsg = "";
  function openShop() { if (!G.shopKind()) return; shopMsg = ""; renderShop(); overlay("modal-shop", true); }
  function closeShop() { overlay("modal-shop", false); overlay("modal-sell", false); render(); }
  function shopBtn(act, arg, title, sub, price, why) {
    return '<button class="shop-row" data-act="' + act + '" data-arg="' + arg + '"' + (why ? " disabled" : "") + '><span class="sr-main">' + title + (sub ? "<small>" + sub + "</small>" : "") +
      (why ? '<small class="why">' + why + "</small>" : "") + '</span><span class="sr-price">' + price + "</span></button>";
  }
  function renderShop() {
    const S = G.state, h = S.hero, t = S.tiles[h.pos], kind = G.shopKind(), P = R.shop;
    if (!kind) { overlay("modal-shop", false); return; }
    $("shop-title").textContent = kind === "camp" ? "Campsite shop" : t.s === "home" ? "Town shop — Home Town" : "Town shop";
    $("shop-sub").textContent = kind === "camp" ? "A campsite sells only water and food." : "Shopping and hiring are free (0 AP). Prices are in whole gold.";
    $("shop-gold").textContent = h.gold + " gold";
    $("shop-art").innerHTML = '<div class="shop-art-in ' + t.s + '">' + structMarkup(t.s, pc().hex) + "</div>";
    const g = x => x + " g";
    // supplies
    let c1 = "<h3>Supplies</h3>" +
      shopBtn("water", "", "Water refill", "back to full (" + h.water + "/" + h.waterMax + ")", g(P.water), h.water >= h.waterMax ? "Water is full" : h.gold < P.water ? "Need " + P.water + " gold" : "") +
      shopBtn("food", "", "Food ration", "+1 Food (" + h.food + "/" + h.foodMax + ")", g(P.food), h.food >= h.foodMax ? "Food is full" : h.gold < P.food ? "Need " + P.food + " gold" : "");
    if (kind === "town") {
      const ri = h.ap >= R.restAP;
      c1 += shopBtn("herbs", "", "Healing herbs", "+" + R.herbHeal + " Health (" + h.health + "/" + h.healthMax + ")", g(P.herbs), h.health >= h.healthMax ? "Health is full" : h.gold < P.herbs ? "Need " + P.herbs + " gold" : "") +
        shopBtn("inn", "", "A night at the inn", "uses your 1 AP rest · Water and Food full · all Fatigue cleared", g(P.inn), !ri ? "Needs 1 AP" : h.gold < P.inn ? "Need " + P.inn + " gold" : "");
      const hi = G.hireInfo();
      c1 += "<h3>Soldiers</h3>" + shopBtn("hire", "", "Hire a soldier", "party " + h.soldiers + "/" + G.leadershipCap() + " · hired here this turn " + G.hiredHere() + "/" + P.hirePerTownPerTurn, g(P.soldier), hi.ok ? "" : hi.reason);
    }
    // gear + market (towns only)
    let c2 = "", c3 = "";
    if (kind === "town") {
      c2 = "<h3>Gear</h3>";
      ["weapon", "armor", "trinket"].forEach(slot => {
        const cur = h.gear[slot];
        const curTxt = cur ? (slot === "weapon" ? "+" + cur.n + " Might" : slot === "armor" ? "blocks " + cur.n : "+" + cur.n + " " + (cur.kind === "wits" ? "Wits" : "Leadership")) : "empty";
        c2 += '<div class="slot-head">' + D.SLOT_LABEL[slot] + ' <span class="muted">· equipped: ' + curTxt + "</span></div>";
        c2 += '<div class="gear-grid">';
        D.GEAR[slot].forEach((item, idx) => { const o = G.gearOffer(slot, idx); c2 += shopBtn("gear", slot + ":" + idx, item.label, "", g(o.price), o.ok ? "" : o.reason); });
        c2 += "</div>";
      });
      c2 += '<div class="muted small">Replacing gear: sell the old piece for 1 gold, or discard it.</div>';
      c3 = "<h3>Market</h3><div class=\"slot-head\">Sell your stockpile</div>";
      const have = Object.keys(h.stock).filter(r => h.stock[r] > 0);
      c3 += have.length ? have.map(r => shopBtn("sell", r, D.RES_LABEL[r] + " × " + h.stock[r], "sell 1", "+" + (r === "gems" ? P.marketGemSell : P.marketSell) + " g", "")).join("") : '<div class="muted">Nothing in your stockpile.</div>';
      c3 += '<div class="slot-head">Buy a resource (' + P.marketBuy + " gold each)</div><div class=\"buy-grid\">" +
        G.BUYABLE.map(r => '<button class="shop-chip" data-act="buy" data-arg="' + r + '"' + (h.gold < P.marketBuy ? " disabled" : "") + ">" + D.RES_LABEL[r] + "</button>").join("") + "</div>";
    } else {
      c2 = '<div class="camp-note"><h3>Rest here</h3><p>Resting at a campsite (1 AP) refills Water and Food and removes 2 Fatigue. Towns also have the inn, soldiers, gear and the market.</p></div>';
    }
    $("shop-cols").className = "shop-cols " + kind;
    $("shop-cols").innerHTML = '<div class="shop-col">' + c1 + '</div><div class="shop-col">' + c2 + "</div>" + (c3 ? '<div class="shop-col">' + c3 + "</div>" : "");
    $("shop-msg").textContent = shopMsg;
    document.querySelectorAll("#shop-cols [data-act]").forEach(b => b.onclick = () => shopAct(b.dataset.act, b.dataset.arg));
  }
  function shopAct(act, arg) {
    let r = { ok: false, reason: "?" };
    if (act === "water" || act === "food" || act === "herbs") r = G.buySupply(act);
    else if (act === "inn") r = G.inn();
    else if (act === "hire") r = G.hire();
    else if (act === "sell") r = G.marketSell(arg);
    else if (act === "buy") r = G.marketBuy(arg);
    else if (act === "gear") {
      const [slot, idx] = arg.split(":"), o = G.gearOffer(slot, +idx);
      if (!o.ok) r = { ok: false, reason: o.reason };
      else if (o.cur) { askSell(slot, +idx, o); return; }
      else r = G.buyGear(slot, +idx, "discard");
    }
    shopMsg = r.ok ? G.state.log[0].msg : (r.reason || "");
    renderShop(); render();
  }
  function askSell(slot, idx, o) {
    $("sell-text").textContent = "Replace your " + D.SLOT_LABEL[slot].toLowerCase() + " with " + o.item.label + " for " + o.price + " gold? You may sell the old one at the market for " + R.shop.sellOldGear + " gold, or discard it.";
    $("btn-sell-old").onclick = () => finishGear(slot, idx, "sell");
    $("btn-discard-old").onclick = () => finishGear(slot, idx, "discard");
    $("btn-sell-cancel").onclick = () => overlay("modal-sell", false);
    overlay("modal-sell", true);
  }
  function finishGear(slot, idx, how) {
    overlay("modal-sell", false);
    const r = G.buyGear(slot, idx, how);
    shopMsg = r.ok ? G.state.log[0].msg : (r.reason || "");
    renderShop(); render();
  }
  $("btn-shop-close").onclick = closeShop;

  // ---- Turn and menus ----
  $("btn-end").onclick = () => {
    const S = G.state;
    if (S.pendingChoice) { openMission(); return; }
    const go = () => { G.endTurn(); selected = null; render(); showReport(); };
    if (S.hero.ap > 0) confirmBox("End your turn?", "You still have " + S.hero.ap + " AP left.", go); else go();
  };
  $("btn-menu").onclick = () => overlay("modal-menu", true);
  $("btn-menu-resume").onclick = () => overlay("modal-menu", false);
  $("btn-menu-help").onclick = () => { overlay("modal-menu", false); overlay("modal-help", true); };
  $("btn-menu-title").onclick = () => { overlay("modal-menu", false); title(); };
  $("btn-menu-restart").onclick = () => { overlay("modal-menu", false); confirmBox("Start over?", "This erases the current game on this device.", () => { G.clearSave(); intro(); }); };
  $("btn-over-new").onclick = () => { overlay("modal-over", false); G.clearSave(); intro(); };

  title();
})();
