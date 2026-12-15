/* Hex Conquest — Milestone 1 UI */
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
  function facePts(cx, cy, k) { k = k || 0.94; return FACE.map(([x, y]) => (cx + x * TW * k).toFixed(1) + "," + (cy + y * TW * k).toFixed(1)).join(" "); }

  let selected = null;
  let toastTimer = null;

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

  // ---- Intro (Milestone 1 has one pre-made hero) ----
  function intro() {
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
  $("btn-begin").onclick = () => { G.newGame("brynn"); selected = null; enterGame(); };
  $("btn-intro-back").onclick = title;

  // ---- Game screen ----
  function enterGame() { show("game"); buildBoard(); render(); if (G.state.over) overlay("modal-over", true); }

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
      el.innerHTML = '<img alt="" src="' + D.TERRAIN[t.t].img + '">' +
        '<svg width="' + TW + '" height="' + IMG_H + '"><polygon class="glow-wall"/><polygon class="glow"/></svg>';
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
      const glow = el.querySelector(".glow"), wall = el.querySelector(".glow-wall");
      const color = t.owner === "player" ? R.playerColor : t.owner === "king" ? R.kingColor : null;
      if (color) {
        glow.setAttribute("points", facePts(cx, cy, 0.9)); wall.setAttribute("points", facePts(cx, cy - 12, 0.9));
        glow.style.stroke = color; wall.style.stroke = color;
        glow.style.filter = wall.style.filter = "drop-shadow(0 0 6px " + color + ")";
        glow.style.display = wall.style.display = "";
      } else { glow.style.display = wall.style.display = "none"; }
    });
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
      if (k === selected) cls += " selected";
      p.setAttribute("class", cls);
      if (t.home) { const f = document.createElement("div"); f.className = "town-flag"; f.textContent = "Home Town"; f.style.left = c.x + "px"; f.style.top = (c.y + 78) + "px"; board.appendChild(f); }
      if (t.mission && t.owner !== "player" && k !== h.pos) { const m = document.createElement("div"); m.className = "mission-mark"; m.textContent = "!"; m.style.left = c.x + "px"; m.style.top = (c.y - 10) + "px"; board.appendChild(m); }
    });
    // hero token
    const hc = centre(S.tiles[h.pos]), tok = $("hero-token");
    tok.style.left = hc.x + "px"; tok.style.top = hc.y + "px";

    // sidebar
    $("side-portrait").src = H.portrait; $("side-name").textContent = H.name; $("side-class").textContent = H.cls; $("side-turn").textContent = S.turn;
    $("ap-pips").innerHTML = pips(h.ap, h.apMax);
    $("gauges").innerHTML = gauge("water", "Water", h.water, h.waterMax, h.water <= 1) + gauge("food", "Food", h.food, h.foodMax, h.food <= 1) +
      gauge("fatigue", "Fatigue", h.fatigue, h.fatigueMax, h.fatigue >= R.fatiguePenaltyAt) + gauge("health", "Health", h.health, h.healthMax, h.health <= 2);
    $("stats-line").innerHTML = "Might <b>" + h.stats.might + "</b> (+" + h.weaponMight + " weapon) · Wits <b>" + h.stats.wits + "</b> · Endurance <b>" + h.stats.endurance +
      "</b> · Leadership <b>" + h.stats.leadership + "</b><br>XP <b>" + h.xp + "</b> · Gold <b>" + h.gold + "</b> · Soldiers <b>" + h.soldiers + "</b> · Tiles owned <b>" + G.ownedCount() + "</b>" +
      (G.fatiguePenalty() ? ' · <span class="bad">−1 on rolls (tired)</span>' : "");
    const stock = Object.keys(h.stock).filter(r => h.stock[r] > 0).map(r => '<span class="chip">' + D.RES_LABEL[r] + " " + h.stock[r] + "</span>");
    $("stock").innerHTML = stock.length ? stock.join("") : '<span class="muted small">Stockpile: empty</span>';
    renderTilePanel();
    $("btn-end").disabled = !!S.over;
    $("log").innerHTML = S.log.slice(0, 4).map(l => "<li>" + escapeHtml(l.msg) + "</li>").join("");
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
    let owner = t.owner === "player" ? '<span style="color:' + R.playerColor + '">Yours</span>' : t.owner === "king" ? '<span style="color:' + R.kingColor + '">King’s troops</span>' : "Unclaimed";
    if (t.t === "fortress") owner = '<span style="color:' + R.kingColor + '">The king</span>';
    const traits = [];
    if (T.rough) traits.push("rough (+1 AP, +1 Fatigue)");
    if (T.extraWater) traits.push("+1 Water to enter");
    if (T.water) traits.push("needs a boat");
    if (T.sickness) traits.push("Endurance check vs 7 or +1 Fatigue");
    let html = "<h3>" + (here ? "You are on: " : "Looking at: ") + T.name + (t.home ? " · Home Town" : "") + "</h3>" +
      "<div>" + owner + " · Produces: " + T.resLabel + "</div>" + (traits.length ? '<div class="muted">' + traits.join(" · ") + "</div>" : "");
    if (here && t.mission && t.owner !== "player") {
      const ai = G.attemptInfo();
      html += "<div>Mission: <b>" + D.MISSIONS[t.mission].title + "</b>" + (ai.ok ? "" : ' — <span class="bad">' + ai.reason + "</span>") + "</div>" +
        '<button id="btn-open-mission" class="primary">' + (ai.ok ? "Attempt mission (2 AP)" : "View mission") + "</button>";
    }
    $("tile-panel").innerHTML = html;
    const b = $("btn-open-mission"); if (b) b.onclick = openMission;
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
  $("btn-continue-m").onclick = () => { overlay("modal-mission", false); render(); if (G.state.over) overlay("modal-over", true); };

  // ---- Turn and menus ----
  $("btn-end").onclick = () => {
    const S = G.state;
    if (S.pendingChoice) { openMission(); return; }
    const go = () => { G.endTurn(); selected = null; render(); toast("Turn " + G.state.turn + ": AP refilled to " + G.state.hero.apMax); };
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
