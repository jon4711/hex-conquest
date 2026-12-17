/* Hex Conquest — Milestones 1–8 UI */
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
  let unit = null; // Milestone 5: { from, n } while the player is moving a detached soldier unit
  let toastTimer = null;
  let chosenColor = "red";
  let pieceOrder = {};
  const pc = () => (G.state ? G.playerColor() : D.COLORS.red);
  // Milestone 8: every owner's colour (the king's gold, a player's colour, grey for buildings nobody holds)
  const ownerCol = o => !o ? null : o === "king" ? { hex: R.kingColor, glow: R.kingColor, halo: R.kingColor } : (D.COLORS[G.colorOf(o)] || null);
  const NOBODY = "#8d8d8d";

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
    const sv = G.savedSummary();
    $("btn-continue").classList.toggle("hidden", !sv);
    $("continue-note").classList.toggle("hidden", !sv);
    if (sv) $("continue-note").textContent = "Saved game: " + sv.name + " · turn " + sv.turn + " · " + sv.owned + " tiles" + (sv.allies ? " · +" + sv.allies + " hero" + (sv.allies > 1 ? "es" : "") : "");
    show("title");
  }
  $("btn-new").onclick = () => {
    roster = [];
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

  // ---- Setup (Milestone 7): pick a pre-made hero, a saved custom hero, or make your own; pick a colour ----
  function drawSwatches() {
    $("color-pick").innerHTML = Object.keys(D.COLORS).map(k => '<button class="swatch' + (k === chosenColor ? " sel" : "") + '" id="pick-' + k + '" data-color="' + k + '" style="background:' + D.COLORS[k].hex + '" title="' + D.COLORS[k].name + '"></button>').join("");
    document.querySelectorAll("#color-pick .swatch").forEach(b => b.onclick = () => { chosenColor = b.dataset.color; drawSwatches(); });
    $("color-name").textContent = D.COLORS[chosenColor].name;
  }
  let chosenHero = { kind: "pre", id: "brynn" };
  const escAttr = s => String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
  function chosenCustom() { return chosenHero.kind === "custom" ? G.customHeroes().find(x => x.cid === chosenHero.cid) || null : null; }
  function portraitSrc(p) { const pr = D.PORTRAITS.find(x => x.key === p); return pr ? pr.src : p; }
  function statCells(st, wm, bonus) {
    return [["might", "Might"], ["wits", "Wits"], ["endurance", "Endurance"], ["leadership", "Leadership"]]
      .map(([k, n]) => '<div class="stat"><b>' + st[k] + (k === "might" && wm ? "+" + wm : "") + "</b><span>" + n + (bonus && bonus[k] ? " ★" : "") + "</span></div>").join("");
  }
  function intro() {
    if (chosenHero.kind === "custom" && !chosenCustom()) chosenHero = { kind: "pre", id: "brynn" };
    drawSwatches();
    $("hero-grid").innerHTML = D.PREMADE.map(id => { const H = D.HEROES[id];
      return '<button class="hcard' + (chosenHero.kind === "pre" && chosenHero.id === id ? " sel" : "") + '" id="hero-' + id + '" data-id="' + id + '"><img alt="" src="' + H.portrait + '"><span class="hc-name">' + H.name + '</span><span class="hc-cls">' + H.cls + "</span></button>"; }).join("");
    const cs = G.customHeroes();
    $("custom-grid").innerHTML = cs.map(c => '<button class="hcard' + (chosenHero.kind === "custom" && chosenHero.cid === c.cid ? " sel" : "") + '" id="hero-' + c.cid + '" data-cid="' + c.cid + '"><img alt="" src="' + escAttr(portraitSrc(c.portrait)) + '"><span class="hc-name">' + escapeHtml(c.name) + '</span><span class="hc-cls">' + c.cls + "</span></button>").join("") +
      '<button class="hcard make" id="btn-make-hero"><b>+</b><span class="hc-name">Make your own</span><span class="hc-cls">class, name, portrait</span></button>';
    document.querySelectorAll("#hero-grid .hcard").forEach(b => b.onclick = () => { chosenHero = { kind: "pre", id: b.dataset.id }; intro(); });
    document.querySelectorAll("#custom-grid .hcard[data-cid]").forEach(b => b.onclick = () => { chosenHero = { kind: "custom", cid: b.dataset.cid }; intro(); });
    $("btn-make-hero").onclick = () => openCreator();
    const c = chosenCustom();
    if (c) {
      const C = D.CLASSES[c.cls];
      $("intro-eyebrow").textContent = "Your saved hero";
      $("intro-portrait").src = portraitSrc(c.portrait);
      $("intro-name").textContent = c.name;
      $("intro-class").textContent = c.cls + " · made your own (★ = bonus point)";
      $("intro-stats").innerHTML = statCells(G.customStats(c.cls, c.bonus), C.weapon || 0, c.bonus);
      $("intro-ability").textContent = C.ability;
      $("intro-twist").textContent = "No personal twist: a hero you make gets the class ability only. XP, gear, perks and gold start fresh each game.";
    } else {
      const H = D.HEROES[chosenHero.id];
      $("intro-eyebrow").textContent = "Your hero";
      $("intro-portrait").src = H.portrait;
      $("intro-name").textContent = H.name;
      $("intro-class").textContent = H.cls + " · " + H.blurb;
      $("intro-stats").innerHTML = statCells(H.stats, H.weaponMight);
      $("intro-ability").textContent = H.classAbility;
      $("intro-twist").textContent = H.twist;
    }
    $("btn-del-hero").classList.toggle("hidden", !c);
    introM8();
    show("intro");
  }
  $("btn-begin").onclick = () => { const c = chosenCustom(); G.newGame(c || chosenHero.id, chosenColor); selected = null; unit = null; enterGame(); };
  $("btn-intro-back").onclick = title;
  $("btn-del-hero").onclick = () => { const c = chosenCustom(); if (!c) return; confirmBox("Delete " + c.name + "?", "This removes the saved hero from this device. Games in progress are not affected.", () => { G.deleteCustomHero(c.cid); chosenHero = { kind: "pre", id: "brynn" }; intro(); }); };

  // ---- Make your own hero ----
  let cr = null; // { name, cls, portrait, bonus, upload: { img, zoom, ox, oy } }
  function openCreator() {
    cr = { name: "", cls: "Warrior", portrait: D.PORTRAITS[0].key, bonus: {}, upload: null, uploaded: null };
    $("cr-name").value = ""; $("cr-why").textContent = "";
    renderCreator(); show("create"); setTimeout(() => $("cr-name").focus(), 50);
  }
  function renderCreator() {
    $("cr-classes").innerHTML = Object.keys(D.CLASSES).map(k => { const C = D.CLASSES[k];
      return '<button id="cr-cls-' + k + '" data-cls="' + k + '"' + (cr.cls === k ? ' class="sel"' : "") + "><b>" + k + "</b><small>" + ({ might: "Might", wits: "Wits", endurance: "Endurance", leadership: "Leadership" })[C.stat] + " 2 · " + C.ability.replace(/^\w+: /, "") + "</small></button>"; }).join("");
    document.querySelectorAll("#cr-classes button").forEach(b => b.onclick = () => { cr.cls = b.dataset.cls; renderCreator(); });
    $("cr-portraits").innerHTML = D.PORTRAITS.map(p => '<button class="pthumb' + (cr.portrait === p.key ? " sel" : "") + '" id="cr-p-' + p.key + '" data-p="' + p.key + '"><img alt="" src="' + p.src + '"></button>').join("") +
      (cr.uploaded ? '<button class="pthumb' + (cr.portrait === cr.uploaded ? " sel" : "") + '" id="cr-p-upload" data-up="1"><img alt="" src="' + cr.uploaded + '"></button>' : "") +
      '<button class="pthumb upload" id="btn-cr-upload"><b>⇪</b>Upload</button>';
    document.querySelectorAll("#cr-portraits .pthumb[data-p]").forEach(b => b.onclick = () => { cr.portrait = b.dataset.p; cr.upload = null; renderCreator(); });
    const upb = $("cr-p-upload"); if (upb) upb.onclick = () => { cr.portrait = cr.uploaded; cr.upload = null; renderCreator(); };
    $("btn-cr-upload").onclick = () => { $("cr-file").value = ""; $("cr-file").click(); };
    const st = G.customStats(cr.cls, cr.bonus), C = D.CLASSES[cr.cls];
    $("cr-bonus").innerHTML = [["might", "Might"], ["wits", "Wits"], ["endurance", "Endurance"], ["leadership", "Leadership"]].map(([k, n]) =>
      '<button class="stat' + (cr.bonus[k] ? " sel" : "") + '" id="cr-b-' + k + '" data-k="' + k + '"><b>' + st[k] + (k === "might" && C.weapon ? "+" + C.weapon : "") + "</b><span>" + n + "</span><em>" + (cr.bonus[k] ? "+1 bonus" : "&nbsp;") + "</em></button>").join("");
    document.querySelectorAll("#cr-bonus .stat").forEach(b => b.onclick = () => {
      const k = b.dataset.k;
      if (cr.bonus[k]) delete cr.bonus[k];
      else if (Object.keys(cr.bonus).length < R.customBonusPoints) cr.bonus[k] = 1;
      else { toast("You have " + R.customBonusPoints + " bonus points: take one back first"); return; }
      renderCreator();
    });
    $("cr-ability").textContent = C.ability + " No personal twist.";
    const cropping = !!cr.upload;
    $("cr-crop").classList.toggle("hidden", !cropping); $("cr-canvas").classList.toggle("hidden", !cropping); $("cr-portrait").classList.toggle("hidden", cropping);
    if (cropping) drawCrop(); else $("cr-portrait").src = portraitSrc(cr.portrait);
    const why = G.customReason(spec());
    $("cr-why").textContent = cropping ? "Press “Use this picture” to keep the crop." : why || "";
    $("btn-cr-save").disabled = !!why || cropping;
  }
  function spec() { return { name: $("cr-name").value, cls: cr.cls, portrait: cr.portrait, bonus: cr.bonus }; }
  $("cr-name").oninput = () => { if (cr) { const why = G.customReason(spec()); $("cr-why").textContent = cr.upload ? "Press “Use this picture” to keep the crop." : why || ""; $("btn-cr-save").disabled = !!why || !!cr.upload; } };
  // Upload: load the picture, then pan / zoom it inside a 3:4 frame, and keep a 360x480 JPEG on the device.
  $("cr-file").onchange = () => {
    const f = $("cr-file").files && $("cr-file").files[0]; if (!f) return;
    const rd = new FileReader();
    rd.onload = () => { const img = new Image(); img.onload = () => { cr.upload = { img, zoom: 1, ox: null, oy: null }; $("cr-zoom").value = 100; renderCreator(); }; img.onerror = () => toast("That file is not a picture"); img.src = rd.result; };
    rd.readAsDataURL(f);
  };
  function cropGeom() {
    const u = cr.upload, W = 360, H = 480, im = u.img, base = Math.max(W / im.naturalWidth, H / im.naturalHeight), s = base * u.zoom;
    const w = im.naturalWidth * s, h = im.naturalHeight * s;
    if (u.ox === null) { u.ox = (W - w) / 2; u.oy = (H - h) / 2; } // start centred
    u.ox = Math.min(0, Math.max(W - w, u.ox)); u.oy = Math.min(0, Math.max(H - h, u.oy));
    return { s, w, h };
  }
  function drawCrop() {
    const u = cr.upload, cv = $("cr-canvas"), cx = cv.getContext("2d"), gm = cropGeom();
    cx.fillStyle = "#111"; cx.fillRect(0, 0, 360, 480); cx.drawImage(u.img, u.ox, u.oy, gm.w, gm.h);
  }
  $("cr-zoom").oninput = () => { if (!cr || !cr.upload) return; const u = cr.upload, old = cropGeom(), z = $("cr-zoom").value / 100;
    const cxp = (180 - u.ox) / old.s, cyp = (240 - u.oy) / old.s; u.zoom = z; const gm = cropGeom(); u.ox = 180 - cxp * gm.s; u.oy = 240 - cyp * gm.s; drawCrop(); };
  (function () {
    let drag = null; const cv = $("cr-canvas");
    cv.addEventListener("pointerdown", e => { if (!cr || !cr.upload) return; const r = cv.getBoundingClientRect(); drag = { x: e.clientX, y: e.clientY, k: 360 / r.width, ox: cr.upload.ox, oy: cr.upload.oy }; cv.setPointerCapture(e.pointerId); });
    cv.addEventListener("pointermove", e => { if (!drag) return; cr.upload.ox = drag.ox + (e.clientX - drag.x) * drag.k; cr.upload.oy = drag.oy + (e.clientY - drag.y) * drag.k; drawCrop(); });
    cv.addEventListener("pointerup", () => { drag = null; });
  })();
  $("btn-cr-crop").onclick = () => {
    if (!cr || !cr.upload) return; drawCrop();
    cr.uploaded = $("cr-canvas").toDataURL("image/jpeg", 0.85); cr.portrait = cr.uploaded; cr.upload = null; renderCreator();
  };
  $("btn-cr-save").onclick = () => {
    const r = G.saveCustomHero(spec()); if (!r.ok) { $("cr-why").textContent = r.reason; return; }
    chosenHero = { kind: "custom", cid: r.hero.cid }; toast(r.hero.name + " is saved on this device"); intro();
  };
  $("btn-cr-back").onclick = () => intro();

  // ---- Game screen ----
  function showOver() {
    const S = G.state, won = S.over === "won";
    $("over-panel").className = "panel narrow over " + (won ? "won" : "lost");
    $("over-title").textContent = won ? "Victory! The king is overthrown" : "Your hero has fallen";
    $("over-cause").textContent = won ? "You overthrew the king and hold " + G.ownedSelectable() + " of the 36 tiles (the fortress too). Turn " + S.turn + "." : (S.deathCause || "");
    $("over-note").textContent = won ? "Default win: overthrow the king and control at least " + R.winTiles + " of the 36 tiles." : "In solo play, the game ends when your starting hero reaches 0 Health.";
    $("over-art").src = won ? "assets/tiles/fortress.webp" : (S.deathPortrait || G.heroDef(S.hero).portrait);
    const HOW = { king: "crowned: the fortress held until the start of the next turn", all: "every one of the 36 tiles is held", default: "the king is overthrown and " + G.ownedSelectable() + " of the 36 tiles are held" };
    if (won && G.isMP()) {
      const w = G.playersView().find(p => p.pid === S.winner) || G.playersView()[S.cur];
      $("over-title").textContent = w.label + " wins!"; $("over-title").style.color = D.COLORS[w.color].hex;
      $("over-cause").textContent = w.name + ": " + HOW[S.winHow || "default"] + ".";
      $("over-note").textContent = "Win mode: " + D.MODES[S.mode || "default"].name + " — " + D.MODES[S.mode || "default"].text + G.playersView().filter(p => p.eliminated).map(p => " " + p.label + " was eliminated.").join("");
      if (w.portrait) $("over-art").src = w.portrait;
    } else if (won && S.winHow && S.winHow !== "default") {
      $("over-title").textContent = S.winHow === "king" ? "Victory! You are crowned" : "Victory! Every tile is yours"; $("over-title").style.color = "";
      $("over-cause").textContent = "You won on turn " + S.turn + ": " + HOW[S.winHow] + ".";
      $("over-note").textContent = "Win mode: " + D.MODES[S.winHow].name + " — " + D.MODES[S.winHow].text;
    } else if (!won && G.isMP()) {
      $("over-title").textContent = "Every hero has fallen"; $("over-title").style.color = "";
      $("over-note").textContent = "In multiplayer, a player whose starting hero dies is eliminated. With nobody left, the king keeps his crown.";
    } else $("over-title").style.color = "";
    overlay("modal-over", true);
  }
  function enterGame() { show("game"); buildBoard(); render(); if (G.reportOpen()) showReport(); else if (G.state.over) showOver(); else if (G.state.battle) openBattle(); else if (G.busy()) openMission(); }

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
    if (S.setup) setupSlots(hit);
    board.appendChild(hit);
    const layer = document.createElement("div"); layer.id = "pieces"; board.appendChild(layer);
    pieceOrder = {}; keys.forEach((k, i) => { pieceOrder[k] = i; });
    const tok = document.createElement("div"); tok.id = "hero-token";
    tok.innerHTML = '<img alt="" src="' + escAttr(G.heroDef(S.hero).portrait) + '">';
    board.appendChild(tok);
  }

  function onTile(k) {
    const S = G.state;
    if (S.setup) { setupTap(k); return; }
    if (S.over) { showOver(); return; }
    if (unit) {
      if (k === unit.from) { unit = null; render(); return; }
      if (G.isAdjacent(unit.from, k)) {
        const info = G.unitMoveInfo(unit.from, k, unit.n);
        if (!info.ok) { toast(info.reason); return; }
        const from = unit.from, r = G.unitMove(from, k, unit.n), nt = S.tiles[r.to];
        unit = nt.soldiers > 0 && nt.uap > 0 ? { from: r.to, n: nt.soldiers } : null;
        selected = r.to; render();
        if (r.garrison) showGarrison(r.garrison); else toast(G.state.log[0].msg);
        return;
      }
      unit = null;
    }
    const info = G.moveInfo(k);
    if (G.isAdjacent(S.hero.pos, k)) {
      if (!info.ok) { toast(info.reason); selected = k; render(); return; }
      const res = G.move(k);
      selected = null;
      render();
      if (res.event && res.event.kind === "swamp") toast("Swamp check: " + res.event.total + " vs 7 — " + (res.event.pass ? "no sickness" : "+1 Fatigue"));
      if (res.mission) { flipNext = true; setTimeout(() => openMission(), 420); }
      else afterTownRoll(res.rareRoll);
    } else {
      selected = (selected === k || k === S.hero.pos) ? null : k;
      render();
    }
  }

  function switchTo(hid) {
    const r = G.switchHero(hid); if (!r.ok) { toast(r.reason); return; }
    unit = null; selected = null; render(); toast("Now playing " + G.heroDef(G.state.hero).name);
  }
  function renderParty() {
    const S = G.state, p = G.party(), row = $("party-row");
    const tracker = G.heroDef(S.hero).twistKey === "tracker";
    row.classList.toggle("hidden", p.length < 2 && !tracker);
    let html = p.length > 1 ? p.map(x => '<button id="btn-hero-' + x.hid + '" class="' + (x.active ? "on" : "") + '" data-hid="' + x.hid + '"><img alt="" src="' + escAttr(x.portrait) + '"><span>' + escapeHtml(x.name.split(" ")[0]) + "<small>AP " + x.ap + "/" + x.apMax + " · ♥ " + x.health + "</small></span></button>").join("") : "";
    if (tracker) {
      const pi = G.peekInfo(), seen = S.hero.peekTurn === S.turn && S.hero.peeked;
      html += '<button id="btn-peek" ' + (pi.ok ? "" : "disabled") + ' title="Tracker: once per turn, look at the top mission card"><span>' + (seen ? "Next card: <b>" + D.MISSIONS[S.hero.peeked].title + "</b>" : "Track: look at the next mission card") + "<small>Tracker · once per turn</small></span></button>";
    }
    row.innerHTML = html;
    row.querySelectorAll("button[data-hid]").forEach(b => b.onclick = () => { if (b.classList.contains("on")) return; switchTo(+b.dataset.hid); });
    const pk = $("btn-peek"); if (pk) pk.onclick = () => { const r = G.peek(); if (!r.ok) { toast(r.reason); return; } toast("Tracker: the next mission card is " + r.title + " (" + r.tier + ")"); render(); };
  }
  function render() {
    // a win or loss reached outside a modal (a unit's claim, a move) still opens the game-over screen
    queueMicrotask(() => { const S = G.state; if (S && S.over && $("screen-game").classList.contains("active") && !document.querySelector(".overlay:not(.hidden)")) showOver(); });
    if (G.state && G.state.setup) { renderSetup(); return; }
    $("setup-panel").classList.add("hidden"); $("hero-token").style.display = "";
    queueMicrotask(() => { if (G.state && G.mustPass() && !document.querySelector(".overlay:not(.hidden)")) { G.endTurn(); selected = null; unit = null; render(); showReport(); } });
    const S = G.state, h = S.hero, H = G.heroDef(h);
    // tiles: ownership glow
    Object.keys(S.tiles).forEach(k => {
      const t = S.tiles[k], el = $("tile-" + k);
      const cx = TW / 2, cy = IMG_H - ANCHOR;
      const glow = el.querySelector(".base-glow"), haloEl = el.querySelector(".base-halo"), ring = el.querySelector(".reach-ring");
      const pts = basePts(cx, cy, 1.07);
      glow.setAttribute("points", pts); haloEl.setAttribute("points", pts); ring.setAttribute("points", pts);
      const oc = ownerCol(t.owner), color = oc ? oc.glow : null, halo = oc ? oc.halo : null;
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
      if (G.isAdjacent(unit ? unit.from : h.pos, k) && !S.over) {
        const info = unit ? G.unitMoveInfo(unit.from, k, unit.n) : G.moveInfo(k);
        const b = document.createElement("div");
        b.className = "badge" + (info.ok ? "" : " no") + (unit ? " unit" : "");
        b.style.left = c.x + "px"; b.style.top = (c.y + 6) + "px";
        const atk = !unit && (t.owner === "king" || (t.t === "fortress" && t.owner !== G.ME()) || (t.owner && t.owner !== G.ME()) || (!t.owner && G.isCity(t))) ? G.attackInfo(k) : null;
        if (atk && atk.ok) { b.className = "badge attack"; b.textContent = "⚔ Attack"; }
        else if (info.ok) { cls += " reach"; b.textContent = (unit && (info.garrison || info.ringAttack || info.rivalAttack) ? "⚔ " : "") + (info.ap === 0 ? "free" : info.ap + " AP"); }
        else b.textContent = atk && !atk.ok && t.owner !== "king" && t.t !== "fortress" ? shortReason(atk.reason) : t.t === "fortress" ? (S.kingDown ? shortReason(info.reason) : "The king") : shortReason(info.reason);
        board.appendChild(b);
      }
      if (t.owner === G.ME()) {
        const di = G.defenseInfo(k);
        if (di.attackers > 0) { const e = document.createElement("div"); e.className = "threat"; e.textContent = "⚔ " + di.attackers + (di.occupied ? "" : " · open"); e.style.left = (c.x + 56) + "px"; e.style.top = (c.y + 38) + "px"; board.appendChild(e); }
      } else if (t.owner === "king" && t.ring === 1) {
        const e = document.createElement("div"); e.className = "troops"; e.textContent = t.troops + (t.troops === 1 ? " troop" : " troops"); e.style.left = c.x + "px"; e.style.top = (c.y + 8) + "px"; board.appendChild(e);
      }
      if (k === selected) cls += " selected";
      p.setAttribute("class", cls);
      setReach(k, cls.indexOf(" reach") >= 0);
      if (t.s) { const f = document.createElement("div"); f.className = "town-flag"; f.textContent = D.STRUCT[t.s].short; f.style.left = c.x + "px"; f.style.top = (c.y + 88) + "px"; f.style.borderColor = (ownerCol(t.owner) || { halo: NOBODY }).halo; board.appendChild(f); }
      if (t.mission && (t.owner !== G.ME() || t.reward) && k !== h.pos) { const m = document.createElement("div"); m.className = "mission-mark"; m.textContent = "!"; m.style.left = c.x + "px"; m.style.top = (c.y - 10) + "px"; board.appendChild(m); }
    });
    // hero token
    const hc = centre(S.tiles[h.pos]), tok = $("hero-token"), onS = !!S.tiles[h.pos].s;
    tok.style.left = (hc.x + (onS ? 66 : 0)) + "px"; tok.style.top = (hc.y + (onS ? 44 : 0)) + "px";
    let pb = $("party-badge"); if (!pb) { pb = document.createElement("div"); pb.id = "party-badge"; $("board").appendChild(pb); }
    pb.style.display = h.soldiers > 0 ? "block" : "none"; pb.textContent = "⚔ " + h.soldiers;
    pb.style.left = (hc.x + (onS ? 66 : 0) + 40) + "px"; pb.style.top = (hc.y + (onS ? 44 : 0) + 34) + "px";
    // Milestone 7: the other heroes you control (tap one to play it)
    const others = (S.allies || []);
    document.querySelectorAll(".ally-token").forEach(e => { if (!others.some(a => "ally-" + a.hid === e.id)) e.remove(); });
    others.forEach((a, i) => {
      let at = $("ally-" + a.hid);
      if (!at) { at = document.createElement("div"); at.className = "ally-token"; at.id = "ally-" + a.hid; at.innerHTML = '<img alt="">'; $("board").appendChild(at); }
      const AH = G.heroDef(a), img = at.querySelector("img"); if (img.getAttribute("src") !== AH.portrait) img.setAttribute("src", AH.portrait);
      at.title = AH.name + " — tap to play";
      const ac = centre(S.tiles[a.pos]), same = a.pos === h.pos, sh = (same ? -64 : -30) - i * 18;
      at.style.left = (ac.x + sh - 38) + "px"; at.style.top = (ac.y - 70 + i * 10) + "px";
      at.onclick = () => switchTo(a.hid);
    });

    // sidebar
    $("side-portrait").src = H.portrait; $("side-name").textContent = H.name; $("side-class").textContent = H.cls + (h.recruit ? " · joined hero (3 AP)" : H.custom ? " · your own hero" : ""); $("side-turn").textContent = G.isMP() ? S.players[S.cur].turns + " · " + G.playerLabel(S.cur) + "’s turn" : S.turn;
    const ti = tok.querySelector("img"); if (ti && ti.getAttribute("src") !== H.portrait) ti.setAttribute("src", H.portrait);
    renderParty();
    $("ap-pips").innerHTML = pips(h.ap, h.apMax);
    $("ap-label").innerHTML = ico("action-point") + "Action points";
    $("gauges").innerHTML = gauge("water", "Water", h.water, h.waterMax, h.water <= 1) + gauge("food", "Food", h.food, h.foodMax, h.food <= 1) +
      gauge("fatigue", "Fatigue", h.fatigue, h.fatigueMax, h.fatigue >= R.fatiguePenaltyAt) + gauge("health", "Health", h.health, h.healthMax, h.health <= 2);
    const tb = h.gear.trinket, lead = G.leadershipCap() - 3;
    $("stats-line").innerHTML = "Might <b>" + h.stats.might + "</b> (+" + h.weaponMight + " weapon) · Wits <b>" + G.witsTotal() + "</b>" + (tb && tb.kind === "wits" ? " (+" + tb.n + ")" : "") + " · Endurance <b>" + h.stats.endurance +
      "</b> · Leadership <b>" + lead + "</b>" + (tb && tb.kind === "leadership" ? " (+" + tb.n + ")" : "") + "<br>Armor <b>" + (h.gear.armor ? "blocks " + h.gear.armor.n : "none") + "</b> · Trinket <b>" + (tb ? (tb.rare ? tb.name : "+" + tb.n + " " + (tb.kind === "wits" ? "Wits" : "Leadership")) : "none") + "</b><br>XP <b>" + h.xp + "</b>" + (h.perks && h.perks.pathfinder ? " · Pathfinder" : "") + " · Gold " + ico("gold") + "<b>" + h.gold + "</b> · Soldiers <b>" + h.soldiers + "</b> · Tiles owned <b>" + G.ownedCount() + "</b>" + (S.kingDown ? ' · <span class="ok">King overthrown — hold ' + R.winTiles + "</span>" : "") +
      (G.fatiguePenalty() ? ' · <span class="bad">−1 on rolls (tired)</span>' : "") +
      (h.xp >= R.xpCost && !S.over ? ' <button id="btn-xp" class="chip use xp-btn">Spend XP</button>' : ' <button id="btn-xp" class="chip xp-btn ghosty">XP</button>');
    $("btn-xp").onclick = () => { if (G.busy()) { openMission(); return; } openXP(); };
    const stock = Object.keys(h.stock).filter(r => h.stock[r] > 0).map(r => {
      const use = ({ food: "eat +1 Food", water: "drink +1 Water", herbs: "use: +" + R.herbHeal + " Health" })[r];
      if (use && G.useInfo(r).ok) return '<button class="chip use" data-use="' + r + '">' + resIco(r) + D.RES_LABEL[r] + " " + h.stock[r] + " · " + use + "</button>";
      return '<span class="chip">' + resIco(r) + D.RES_LABEL[r] + " " + h.stock[r] + "</span>";
    });
    $("stock").innerHTML = stock.length ? stock.join("") : '<span class="muted small">Stockpile: empty</span>';
    document.querySelectorAll("#stock .use").forEach(b => b.onclick = () => { G.use(b.dataset.use); render(); });
    const pv = G.upkeepPreview();
    $("preview").className = "preview" + (pv.healthLoss ? " warn" : "");
    $("preview").textContent = pv.healthLoss ? "⚠ Next upkeep: Food " + h.food + "→" + pv.foodAfter + ", you lose " + pv.healthLoss + " Health" : "Next upkeep: Food " + h.food + "→" + pv.foodAfter + ", +" + R.homeGold + " gold";
    renderTilePanel();
    renderM8Side(); renderRivals();
    $("btn-end").disabled = !!S.over;
    $("log").innerHTML = S.log.slice(0, 3).map(l => "<li>" + escapeHtml(l.msg) + "</li>").join("");
  }

  // Add, update or remove the structure piece and the stationed-soldiers piece on a tile.
  // Pieces live in their own layer above the tile highlights (so they stay crisp) and below the badges and the hero.
  function placePieces(k) {
    const t = G.state.tiles[k], c = centre(t), layer = $("pieces"), z = 901 + (pieceOrder[k] || 0);
    const hasS = !!t.s, hasP = !!t.p;
    // the tile's structure (town, camp, house, boat, bridge, watchtower, fortress)
    const sc = t.owner && t.owner !== "king" && ownerCol(t.owner) ? ownerCol(t.owner).hex : NOBODY;
    let sp = $("piece-" + k), sig = hasS ? t.s + "|" + sc + "|" + (flagLoaded ? 1 : 0) + "|" + hasP : "";
    if (!hasS) { if (sp) sp.remove(); }
    else if (!sp || sp.dataset.sig !== sig) {
      if (sp) sp.remove();
      const S_ = D.STRUCT[t.s], w = S_.show * (hasP ? 0.86 : 1), h = w * S_.h / S_.w;
      sp = document.createElement("div"); sp.className = "bld struct " + t.s; sp.id = "piece-" + k; sp.dataset.sig = sig;
      sp.style.width = w + "px"; sp.style.height = h + "px"; sp.style.left = (c.x - w / 2 + (hasP ? -34 : 0)) + "px"; sp.style.top = (c.y + 42 - h) + "px"; sp.style.zIndex = z;
      sp.innerHTML = structMarkup(t.s, sc);
      layer.appendChild(sp);
    }
    // the production building (mine, lumber camp)
    let pp = $("prod-" + k);
    if (!hasP) { if (pp) pp.remove(); }
    else if (!pp || pp.dataset.sig !== t.p + hasS) {
      if (pp) pp.remove();
      const S_ = D.STRUCT[t.p], w = S_.show * (hasS ? 0.82 : 1), h = w * S_.h / S_.w;
      pp = document.createElement("div"); pp.className = "bld prod " + t.p; pp.id = "prod-" + k; pp.dataset.sig = t.p + hasS;
      pp.style.width = w + "px"; pp.style.height = h + "px"; pp.style.left = (c.x - w / 2 + (hasS ? 50 : 0)) + "px"; pp.style.top = (c.y + (hasS ? 52 : 42) - h) + "px"; pp.style.zIndex = z;
      pp.innerHTML = '<img class="base" alt="" src="' + S_.art + '">';
      layer.appendChild(pp);
    }
    // the unexplored marker (claimed by soldiers alone; the hero has not been there yet)
    let ux = $("unexp-" + k);
    if (!t.unexplored) { if (ux) ux.remove(); }
    else {
      // M6 polish: the marker sits beside the soldiers piece (and its count) instead of under it
      const P = D.PIECES.unexplored, crowd = hasS || hasP, unitHere = t.soldiers > 0, w = P.show * (crowd || unitHere ? 0.7 : 1), h = w * P.h / P.w;
      if (!ux) { ux = document.createElement("div"); ux.className = "bld unexp"; ux.id = "unexp-" + k; ux.innerHTML = '<img alt="" src="' + P.art + '">'; layer.appendChild(ux); }
      ux.style.width = w + "px"; ux.style.height = h + "px"; ux.style.left = (c.x - w / 2 + (crowd ? 62 : unitHere ? 58 : 0)) + "px"; ux.style.top = (c.y + (crowd ? 4 : 40) - h) + "px"; ux.style.zIndex = z + 3;
    }
    // the soldiers piece: this tile's detached unit
    let sd = $("soldiers-" + k);
    if (!(t.soldiers > 0)) { if (sd) sd.remove(); return; }
    const P = D.PIECES.soldiers, w = P.show, h = w * P.h / P.w;
    if (!sd) { sd = document.createElement("div"); sd.className = "bld sold"; sd.id = "soldiers-" + k; layer.appendChild(sd); }
    sd.style.zIndex = z + 2;
    sd.style.width = w + "px"; sd.style.height = h + "px";
    sd.style.left = (c.x - w / 2 + (hasS || hasP ? -50 : t.unexplored ? -40 : 0)) + "px"; sd.style.top = (c.y + (hasS || hasP ? 48 : 40) - h) + "px";
    sd.classList.toggle("spent", t.owner === G.ME() && !(t.uap > 0));
    const soc = ownerCol(t.owner); sd.style.setProperty("--uc", soc && t.owner !== G.ME() ? soc.hex : "transparent"); sd.classList.toggle("rival", !!t.owner && t.owner !== G.ME());
    sd.classList.toggle("moving", !!unit && unit.from === k);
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
    if (/at least 5 soldiers/.test(r)) return "City: 5 soldiers";
    if (/rival’s tile/.test(r)) return "Rival";
    if (/A city/.test(r)) return "City";
    if (/Defended/.test(r)) return "Defended";
    if (/Soldiers alone cannot take a city/.test(r)) return "City";
    if (/boat/.test(r)) return "Boat needed";
    if (/King/.test(r)) return "King’s land";
    if (/Water/.test(r)) return "No Water";
    if (/tired/.test(r)) return "Too tired";
    if (/AP/.test(r)) return r.replace("Needs ", "") + " needed";
    return r;
  }

  function bName(x) { return D.BUILD[x] ? D.BUILD[x].name : D.STRUCT[x].name; }
  function renderTilePanel() {
    const S = G.state, h = S.hero;
    if (unit) { renderUnitPanel(); return; }
    const k = selected || h.pos, t = S.tiles[k], T = D.TERRAIN[t.t];
    const here = k === h.pos, mine = t.owner === G.ME(), rival = !!t.owner && t.owner !== "king" && !mine;
    let owner = mine ? '<span style="color:' + pc().halo + '">Yours</span>' : t.owner === "king" ? '<span style="color:' + R.kingColor + '">King’s troops</span>' : rival ? '<span style="color:' + ownerCol(t.owner).halo + '">' + G.labelOf(t.owner) + " (rival)</span>" : "Unclaimed";
    if (t.t === "fortress" && !t.owner) owner = '<span style="color:' + R.kingColor + '">The king</span>';
    if (t.t === "fortress" && t.owner === "king") owner = '<span style="color:' + R.kingColor + '">The king</span>';
    const traits = [];
    if (T.rough) traits.push("rough (+1 AP, +1 Fatigue)");
    if (T.extraWater) traits.push("+1 Water to enter");
    if (T.water) traits.push(t.s === "bridge" ? "bridge: soldiers can cross" : "needs a boat (hero alone) or a bridge");
    if (T.sickness) traits.push("Endurance check vs 7 or +1 Fatigue");
    const blds = [t.s, t.p].filter(Boolean).map(bName).join(" + ");
    let html = "<h3>" + (here ? "You are on: " : "Looking at: ") + T.name + (blds ? " · " + blds : "") + "</h3>" +
      "<div>" + owner + " · Produces: " + T.resLabel + (t.p && mine ? " (+1 from the " + bName(t.p).toLowerCase() + ")" : "") + "</div>" + (traits.length ? '<div class="muted">' + traits.join(" · ") + "</div>" : "");
    if (t.unexplored) html += '<div class="note-unexp">Unexplored: taken by soldiers. Your hero’s first visit draws its mission, for the reward only.</div>';
    if (here && t.mission && (!mine || t.reward)) {
      const ai = G.attemptInfo();
      html += "<div>Mission: <b>" + D.MISSIONS[t.mission].title + "</b>" + (t.reward && mine ? " (reward only)" : "") + (ai.ok ? "" : ' — <span class="bad">' + ai.reason + "</span>") + "</div>" +
        '<button id="btn-open-mission" class="primary">' + (G.busy() ? "Back to the mission" : ai.ok ? "Attempt mission (2 AP)" : "View mission") + "</button>" +
        (G.redrawInfo().ok ? '<button id="btn-redraw" class="sm">Redraw (Sage’s Lens)</button>' : "");
    }
    if (t.owner === "king" && t.ring === 1) html += '<div class="bad">Ring troops: ' + t.troops + "." + " Each turn it attacks your tiles next to it." + "</div>";
    if (t.t === "fortress" && !S.kingDown && t.owner !== G.ME()) html += '<div class="bad">The king: challenge ' + R.kingTarget + ". Attack from a ring tile you hold, with " + R.kingMinSoldiers + "+ soldiers, once you hold all 6 ring tiles." + ((S.reclaim || []).includes(G.ME()) ? " The king is taking his ring back: at the end of each of your turns he attacks one of your ring tiles." : "") + "</div>";
    if (!here && (rival || (!t.owner && (t.s === "home" || t.s === "town")))) { // Milestone 8: a rival's tile or an unowned city
      const ai = G.attackInfo(k);
      if (ai.ok) {
        const d = ai.def;
        html += "<div>" + (ai.mode === "city" ? "City fight: need <b>" + ai.target + "</b> each round, " + R.cityLoss + " losses per miss" + (d.any ? "; defenders: " + defTxt(d) : "; no defenders — one hit takes it") :
          ai.mode === "empty" ? "Empty tile: one roll, need <b>" + ai.target + "</b> (7 + defense " + G.defBonus(k) + ")" : "Defended: " + defTxt(d) + " — opposed rolls, " + R.pvpLoss + " loss per lost round") +
          " · " + Math.round(ai.pct * 100) + "% a round</div>";
      } else html += '<div class="muted">' + ai.reason + "</div>";
      html += '<button id="btn-attack" class="primary"' + (ai.ok ? "" : " disabled") + ">" + (G.isCity(t) ? "Attack the city (2 AP)" : "Attack (2 AP)") + "</button>";
    }
    if (!here && (t.owner === "king" || (t.t === "fortress" && !S.kingDown && t.owner !== G.ME()))) {
      const ai = G.attackInfo(k);
      html += (ai.ok ? "<div>" + (ai.king ? "Fight the king" : "Ring fight") + ": need <b>" + ai.target + "</b>" + (ai.king ? "" : " · " + ai.troops + " hit" + (ai.troops === 1 ? "" : "s") + " to take it") + " · " + ai.chance + "/36 a round" + (ai.boat ? " · −1 by boat" : "") + (ai.court ? " · +" + ai.court + " Court Secrets" : "") + "</div>" : '<div class="bad">' + ai.reason + "</div>") +
        '<button id="btn-attack" class="primary"' + (ai.ok ? "" : " disabled") + ">" + (t.t === "fortress" ? "Attack the king (2 AP)" : "Attack (2 AP)") + "</button>";
    }
    if (mine) {
      const di = G.defenseInfo(k), pp = di.parts, bits = [];
      if (pp.terrain) bits.push("terrain +" + pp.terrain); if (pp.structure) bits.push("building +" + pp.structure); if (pp.tower) bits.push("watchtower +" + pp.tower); if (pp.fortress) bits.push("fortress +" + pp.fortress);
      if (di.attackers > 0) html += '<div class="bad">⚔ ' + di.attackers + " king’s ring tile" + (di.attackers > 1 ? "s attack" : " attacks") + " this each turn. " +
        (di.occupied ? "Guarded: defends 2d6" + (di.bonus ? " +" + di.bonus : "") + "." : "Empty: defends a flat " + di.fixed + (di.fixed <= 7 ? " — it will probably fall." : ".")) + "</div>";
      else if (bits.length && (t.s || t.p || pp.tower)) html += '<div class="muted">Defense ' + bits.join(", ") + ".</div>";
    }
    const REST = ["home", "town", "camp", "fortress"];
    if (here && mine && REST.includes(t.s)) {
      const ri = G.restInfo(), shopLabel = t.s === "camp" ? "Camp shop" : t.s === "fortress" ? "Hire soldiers" : "Open the shop";
      html += '<div class="btn-pair"><button id="btn-shop" class="primary">' + shopLabel + "</button>" +
        '<button id="btn-rest"' + (ri.ok ? "" : " disabled") + ">Rest (1 AP)</button></div>";
    } else if (mine && REST.includes(t.s)) html += '<div class="muted">' + (t.s === "camp" ? "Rest here. The campsite shop sells only water and food." : t.s === "fortress" ? "Rest here to fully heal; hire 2 soldiers a turn." : "Rest, shop and hire here.") + "</div>";
    // soldiers: the hero's party and this tile's detached unit
    if (mine && (here || t.soldiers > 0)) {
      const cap = G.leadershipCap();
      html += '<div class="sold-row">' + (here ? "Party <b>" + h.soldiers + "/" + cap + "</b> · " : "") + "Unit here <b>" + (t.soldiers || 0) + "</b>" + (t.soldiers > 0 ? " · unit AP <b>" + t.uap + "/" + R.unitAP + "</b>" : "") + "</div><div class=\"btn-row\">";
      if (here) {
        const di = G.detachInfo(1), pi = G.pickUpInfo();
        html += '<button id="btn-leave-1" class="sm"' + (di.ok ? "" : " disabled") + ">Leave 1</button>" + '<button id="btn-leave-all" class="sm"' + (di.ok ? "" : " disabled") + ">Leave all</button>" +
          '<button id="btn-take" class="sm"' + (pi.ok ? "" : " disabled") + ">Take" + (pi.ok ? " " + pi.max : "") + "</button>";
      }
      if (t.soldiers > 0) html += '<button id="btn-unit" class="sm primary"' + (t.uap > 0 && !G.busy() && !G.reportOpen() ? "" : " disabled") + ">Move unit</button>";
      html += "</div>";
    }
    if (here && mine) html += '<button id="btn-build" class="sm wide">Build… (1 AP + resources)</button>';
    $("tile-panel").innerHTML = html;
    const bm = $("btn-open-mission"); if (bm) bm.onclick = openMission;
    const rd = $("btn-redraw"); if (rd) rd.onclick = () => { const r = G.redraw(); if (!r.ok) { toast(r.reason); return; } render(); flipNext = true; openMission(); };
    const ba = $("btn-attack"); if (ba) ba.onclick = () => { const r = G.attackStart(k); if (!r.ok) { toast(r.reason); return; } selected = null; render(); openBattle(); };
    const rb = $("btn-rest"); if (rb) rb.onclick = () => { const r = G.rest(); if (r.ok) toast("Rested: Water and Food full, Fatigue " + G.state.hero.fatigue); render(); };
    const sb = $("btn-shop"); if (sb) sb.onclick = openShop;
    const l1 = $("btn-leave-1"); if (l1) l1.onclick = () => { const r = G.detach(1); if (!r.ok) toast(r.reason); render(); };
    const la = $("btn-leave-all"); if (la) la.onclick = () => { const r = G.detach(); if (!r.ok) toast(r.reason); render(); };
    const tk = $("btn-take"); if (tk) tk.onclick = () => { const r = G.pickUp(); if (!r.ok) toast(r.reason); render(); };
    const bu = $("btn-unit"); if (bu) bu.onclick = () => { unit = { from: k, n: t.soldiers }; selected = k; render(); };
    const bb = $("btn-build"); if (bb) bb.onclick = openBuild;
  }
  function defTxt(d) {
    if (!d || !d.any) return "nobody";
    const bits = []; if (d.hero) bits.push(d.name + " (2d6 + " + d.mod + ")"); else bits.push("units only (1d6 + " + d.mod + ")");
    if (d.ts) bits.push(d.ts + " soldier" + (d.ts > 1 ? "s" : "") + " on the tile"); if (d.party) bits.push(d.party + " with the hero");
    return bits.join(", ");
  }
  function renderUnitPanel() {
    const S = G.state, t = S.tiles[unit.from], T = D.TERRAIN[t.t];
    if (!(t.soldiers > 0)) { unit = null; renderTilePanel(); return; }
    unit.n = Math.max(1, Math.min(unit.n, t.soldiers));
    $("tile-panel").innerHTML = "<h3>Soldier unit · " + T.name + "</h3>" +
      "<div>" + t.soldiers + " soldier" + (t.soldiers > 1 ? "s" : "") + " here · unit AP <b>" + t.uap + "/" + R.unitAP + "</b></div>" +
      '<div class="btn-row unit-n"><button id="btn-unit-less" class="sm"' + (unit.n > 1 ? "" : " disabled") + '>−</button><span>Move <b id="unit-n">' + unit.n + "</b> of " + t.soldiers + '</span><button id="btn-unit-more" class="sm"' + (unit.n < t.soldiers ? "" : " disabled") + '>+</button><button id="btn-unit-done" class="sm primary">Done</button></div>' +
      '<div class="muted small-note">Tap a tile next to the unit. Unclaimed land: garrison fight, 1d6 + soldiers vs ' + R.garrisonTarget + ".</div>";
    $("tile-panel").scrollTop = 0;
    $("btn-unit-less").onclick = () => { unit.n--; render(); };
    $("btn-unit-more").onclick = () => { unit.n++; render(); };
    $("btn-unit-done").onclick = () => { unit = null; selected = null; render(); };
  }

  // ---- Milestone 5: building ----
  function costHtml(c) { return Object.keys(c).map(r => ico(RES_ICON[r]) + c[r] + " " + D.RES_LABEL[r].toLowerCase()).join(" + "); }
  function openBuild() { renderBuild(); overlay("modal-build", true); }
  function renderBuild() {
    const S = G.state, t = S.tiles[S.hero.pos];
    $("build-sub").innerHTML = "On your " + D.TERRAIN[t.t].name + ". Each building costs 1 AP plus resources from your stockpile. A tile holds one production building (mine or lumber camp) and one other structure.";
    $("build-opts").innerHTML = G.BUILD_ORDER.map(x => {
      const B = D.BUILD[x], i = G.buildInfo(x);
      return '<button class="build-opt" id="build-' + x + '"' + (i.ok ? "" : " disabled") + '><img class="bo-art" alt="" src="' + D.STRUCT[x].art + '"><span class="bo-main"><span class="bo-name">' + B.name + '</span><span class="bo-eff">' + B.effect + "</span>" +
        (i.ok ? "" : '<span class="why">' + i.reason + "</span>") + '</span><span class="bo-cost">' + costHtml(B.cost) + "</span></button>";
    }).join("");
    G.BUILD_ORDER.forEach(x => $("build-" + x).onclick = () => { const r = G.build(x); if (!r.ok) { toast(r.reason); return; } overlay("modal-build", false); render(); toast(G.state.log[0].msg); });
  }
  $("btn-build-close").onclick = () => overlay("modal-build", false);

  // ---- Milestone 5: garrison fight result ----
  function showGarrison(g) {
    $("gar-title").textContent = "Garrison fight — " + g.tile;
    $("gar-die").textContent = g.die; const d = $("gar-die"); d.classList.remove("rolling"); void d.offsetWidth; d.classList.add("rolling");
    $("gar-math").textContent = "1d6 (" + g.die + ") + " + g.n + " soldier" + (g.n > 1 ? "s" : "") + " = " + g.total + "  vs " + g.target;
    const ban = $("gar-banner"); ban.className = "banner " + (g.win ? "win" : "lose");
    ban.textContent = g.ring ? (g.win ? (g.taken ? "Hit! The last troop falls: the tile is yours." : "Hit! " + g.troopsLeft + " troop" + (g.troopsLeft === 1 ? "" : "s") + " left.") : "Miss. −" + g.lost + " soldier" + (g.lost > 1 ? "s" : "") + ", the unit falls back.") : g.win ? "Won! The " + g.tile + " is yours." : "Lost. −1 soldier, and the unit falls back.";
    if (g.ring) { $("gar-title").textContent = "Soldiers attack the " + g.tile; $("gar-note").textContent = "A unit attack takes the unit’s full 2 AP: one roll of 1d6 + soldiers vs 14 (+ terrain)."; overlay("modal-garrison", true); return; }
    $("gar-note").textContent = g.win ? (g.reward ? "Its mission card (" + g.reward + ") stays here for your hero, for the reward only." : "It gets an unexplored marker: your hero’s first visit draws its mission, for the reward only.") : (g.n - 1 > 0 ? "The survivors return to the tile they came from." : "No soldiers survived.");
    overlay("modal-garrison", true);
  }
  $("btn-garrison-ok").onclick = () => { overlay("modal-garrison", false); render(); };

  function pips(n, max) { let s = ""; for (let i = 0; i < max; i++) s += '<div class="pip' + (i < n ? " on" : "") + '"></div>'; return s; }
  function gauge(cls, label, n, max, warn) { return '<div class="gauge ' + cls + (warn ? " warn" : "") + '"><span class="label">' + ico("gauge-" + cls) + label + '</span><div class="pips">' + pips(n, max) + '</div><span class="num">' + n + "/" + max + "</span></div>"; }
  const RES_ICON = { lumber: "lumber", stone: "stone", ore: "ore", food: "food", water: "water", herbs: "herbs", gems: "gems", gold: "gold" };
  function ico(name, cls) { return '<img class="ico' + (cls ? " " + cls : "") + '" src="assets/icons/' + name + '.webp" alt="">'; }
  function resIco(r) { return RES_ICON[r] ? ico(RES_ICON[r]) : ""; }
  function escapeHtml(s) { return String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])); }

  // ---- Mission modal (Milestone 4: framed card + full rules panel + encounter flow) ----
  let flipNext = false;
  const TIER_FRAME = { Easy: "assets/cards/frame-easy.webp", Moderate: "assets/cards/frame-moderate.webp", Hard: "assets/cards/frame-hard.webp" };
  function rulesHtml(M) {
    const lines = M.body.map(l => {
      let s = escapeHtml(l);
      s = s.replace(/^(Resolution:|Options:|Setup:|Success:|Failure[^:]*:|Step \d+ —[^.:]*[.:]|Option [A-Z][^:]*:|If [^:]{1,40}:|\d\.\s[^.:]{1,60}[.:])/, "<b>$1</b>");
      return "<p>" + s + "</p>";
    }).join("");
    return '<p class="mp-flavor">' + escapeHtml(M.flavor || "") + "</p>" + lines;
  }
  function oddsTxt(o) {
    if (!o) return "";
    if (o.chance >= 36) return "auto-success (" + (o.mod >= 0 ? "+" : "") + o.mod + ")";
    if (o.chance <= 0) return "2d6 " + (o.mod >= 0 ? "+" : "−") + Math.abs(o.mod) + " · cannot reach it";
    return "2d6 " + (o.mod >= 0 ? "+" : "−") + Math.abs(o.mod) + " · need " + o.need + "+ on the dice · " + o.chance + "/36";
  }
  function setDice(d, animate) {
    const d1 = $("die1"), d2 = $("die2"); if (!d1) return;
    d1.textContent = d ? d[0] : "?"; d2.textContent = d ? d[1] : "?";
    if (animate) [d1, d2].forEach(x => { x.classList.remove("rolling"); void x.offsetWidth; x.classList.add("rolling"); });
  }
  function trailHtml(trail) {
    const rows = trail.filter(s => s.kind === "check" || s.kind === "cost").map(s => {
      if (s.kind === "cost") return '<li class="bad">' + s.losses.join(", ") + "</li>";
      return '<li class="' + (s.pass ? "ok" : "bad") + '">' + escapeHtml(s.label) + " — " + s.stat + ": " + s.dice[0] + "+" + s.dice[1] + " + " + s.mod + (s.bonus ? " + 1 blessing" : "") + (s.penalty ? " − 1 tired" : "") + " = " + s.total + " vs " + s.target + (s.pass ? " ✓" : " ✗") + escapeHtml(s.note || "") + "</li>";
    });
    return rows.length ? '<ul class="trail">' + rows.join("") + "</ul>" : "";
  }
  function partyHtml(f) {
    const h = G.state.hero;
    return '<div class="f-party">' + ico("gauge-health") + "Health <b>" + h.health + "/" + h.healthMax + "</b> · Soldiers <b>" + (f.noSoldiers ? "sit this out" : h.soldiers) + "</b>" +
      (f.sheriff ? " · Sheriff’s men <b>" + f.sheriff + "</b>" : "") + (h.gear.armor ? " · Armor blocks left <b>" + f.armorLeft + "</b>" : "") + "</div>";
  }
  function openMission() {
    const S = G.state, e = S.enc, k = e ? e.tile : S.hero.pos, t = S.tiles[k];
    if (!e && S.choices.length) { renderChoicesOnly(); return; }
    if (!t || !t.mission) return;
    const M = D.MISSIONS[t.mission];
    $("m-card").style.display = "";
    $("m-frame").src = TIER_FRAME[M.tier]; $("m-art").src = M.art;
    $("m-title").textContent = M.title; $("m-badge").textContent = M.tier + " · " + M.challenge; $("m-short").textContent = M.short;
    $("m-card").className = "mcard " + M.tier.toLowerCase();
    $("m-tier").textContent = M.tier; $("m-tier").className = "chip-tier " + M.tier.toLowerCase();
    $("m-type").textContent = M.type; $("m-ch").textContent = "Challenge " + M.challenge + " · " + M.xp + " XP";
    $("m-name").textContent = M.id + " · " + M.title;
    $("m-text").innerHTML = rulesHtml(M); $("m-text").scrollTop = 0;
    const back = $("m-back");
    back.classList.add("hidden"); back.classList.remove("flip");
    if (flipNext) { flipNext = false; back.classList.remove("hidden"); void back.offsetWidth; back.classList.add("flip"); setTimeout(() => back.classList.add("hidden"), 900); }
    overlay("modal-mission", true);
    renderMission(false);
  }
  function hideBtns() { ["btn-fight", "btn-roll", "btn-retreat", "btn-continue-m", "btn-later"].forEach(id => $(id).classList.add("hidden")); $("m-block").classList.add("hidden"); }
  function renderMission(animate) {
    const S = G.state, v = G.encounterView(), act = $("m-act");
    hideBtns();
    if (!v) {
      // Preview before the attempt: the card's choices with the odds.
      const ai = G.attemptInfo(), t = S.tiles[S.hero.pos], M = D.MISSIONS[t.mission];
      const st = M.nodes.start, c = { f: {}, t, fight: null, M };
      const opts = st.opts.map(o => { const x = typeof o.act === "function" ? null : o.act; return "<li>" + escapeHtml(o.label) + (x && x.check ? ' <span class="muted">· ' + ({ might: "Might", wits: "Wits", endurance: "Endurance", leadership: "Leadership" })[x.check] + " check</span>" : x && x.fight ? ' <span class="muted">· combat' + (M.rounds ? " in rounds" : ", one roll") + "</span>" : "") + "</li>"; }).join("");
      act.innerHTML = '<div class="m-prompt">Attempting costs <b>' + R.missionAP + " AP</b> and is your attempt for this turn. Your choices:</div><ul class=\"pre-opts\">" + opts + "</ul>";
      $("btn-fight").classList.remove("hidden"); $("btn-fight").disabled = !ai.ok; $("btn-fight").textContent = "Attempt mission (" + R.missionAP + " AP)";
      $("btn-later").classList.remove("hidden");
      if (!ai.ok) { $("m-block").textContent = ai.reason; $("m-block").classList.remove("hidden"); }
      return;
    }
    if (v.done) { renderResult(v, animate); return; }
    if (v.fight) {
      const f = v.fight, last = f.rolls[f.rolls.length - 1];
      // Easy fights are one roll: roll it straight away.
      if (f.single && f.status === "ready") { G.fightRoll(); render(); renderMission(true); return; }
      const p = f.modParts;
      const math = last ? last.dice[0] + " + " + last.dice[1] + " + Might " + last.might + (last.soldiers ? " + soldiers " + last.soldiers : "") + (last.sheriff ? " + sheriff " + last.sheriff : "") + (last.bonus ? " + " + last.bonus : "") + (last.penalty ? " − 1 tired" : "") + " = " + last.total + " vs " + last.target : "Ready to roll";
      act.innerHTML = trailHtml(v.trail) +
        '<div class="fight"><div class="f-head">⚔ ' + (f.single ? "One roll" : "Round " + (f.round + 1)) + " · need " + f.target + " · each miss costs " + f.loss + (f.loss > 1 ? " soldiers" : " soldier") + " (then Health)</div>" +
        '<div class="dice-row"><div class="die" id="die1"></div><div class="die" id="die2"></div><div id="m-math" class="math">' + math + "</div></div>" +
        (f.startLosses.length ? '<div class="bad small">Ambush before the fight: ' + f.startLosses.join(", ") + "</div>" : "") +
        '<ol class="f-rounds">' + f.rolls.map(r => '<li class="' + (r.hit ? "ok" : "bad") + '">Round ' + r.round + ": " + r.total + " vs " + r.target + (r.hit ? " — hit!" : " — miss: " + r.losses.join(", ")) + "</li>").join("") + "</ol>" +
        partyHtml(f) +
        '<div class="f-odds">Next roll: 2d6 + Might ' + p.might + (p.soldiers ? " + soldiers " + p.soldiers : "") + (p.sheriff ? " + sheriff " + p.sheriff : "") + (p.bonus ? " + " + p.bonus : "") + (p.penalty ? " − 1 tired" : "") + " · need " + f.need + "+ on the dice · <b>" + f.chance + "/36</b></div></div>";
      setDice(last ? last.dice : null, animate);
      const rb = $("btn-roll"); rb.classList.remove("hidden"); rb.disabled = !f.canRoll;
      rb.textContent = f.round === 0 ? "Roll round 1" : "Press on — roll round " + (f.round + 1);
      if (f.canRetreat) { const r = $("btn-retreat"); r.classList.remove("hidden"); r.textContent = f.retreatTo ? "Retreat to the " + D.TERRAIN[S.tiles[f.retreatTo].t].name : "Retreat (hold this tile)"; }
      return;
    }
    // Story step: prompt and options.
    act.innerHTML = trailHtml(v.trail) + (v.prompt ? '<div class="m-prompt">' + escapeHtml(v.prompt) + "</div>" : "") +
      '<div class="m-opts">' + v.opts.map(o => '<button class="m-opt" id="m-opt-' + o.i + '" data-i="' + o.i + '"' + (o.reason ? " disabled" : "") + '><span class="mo-label">' + escapeHtml(o.label) + "</span>" +
        (o.desc ? '<span class="mo-desc">' + o.desc + (o.odds ? " · " + oddsTxt(o.odds) : "") + "</span>" : "") + (o.reason ? '<span class="why">' + escapeHtml(o.reason) + "</span>" : "") + "</button>").join("") + "</div>";
    const lr = v.trail.length ? v.trail[v.trail.length - 1] : null;
    document.querySelectorAll("#m-act .m-opt").forEach(btn => btn.onclick = () => { const r = G.encounterChoose(+btn.dataset.i); if (!r.ok) toast(r.reason); render(); renderMission(true); });
    if (animate && lr && lr.kind === "check") toast(lr.label + ": " + lr.total + " vs " + lr.target + (lr.pass ? " — success" : " — failed"));
  }
  function renderResult(v, animate) {
    const S = G.state, res = v.done, M = v.M;
    const last = S.lastRoll;
    const ban = res.end === "win" ? ["win", "Success! The tile is yours."] : res.end === "leave" ? ["lose", "You walked away. The mission stays on this tile."] :
      res.retreatedTo ? ["lose", "You retreated to the " + D.TERRAIN[S.tiles[res.retreatedTo].t].name + ". The tile stays unclaimed."] : ["lose", S.over ? "You have fallen." : "Failed. The tile stays unclaimed."];
    const fr = v.fight && v.fight.rolls.length ? v.fight.rolls[v.fight.rolls.length - 1] : null;
    const showRoll = fr || (v.trail.length && v.trail[v.trail.length - 1].kind === "check" ? v.trail[v.trail.length - 1] : null);
    let html = trailHtml(v.fight ? v.trail : v.trail.slice(0, -1));
    if (showRoll) html += '<div class="dice-row"><div class="die" id="die1"></div><div class="die" id="die2"></div><div id="m-math" class="math">' +
      (fr ? (v.fight.single ? "" : "Round " + fr.round + ": ") + fr.dice[0] + " + " + fr.dice[1] + " + Might " + fr.might + (fr.soldiers ? " + soldiers " + fr.soldiers : "") + (fr.sheriff ? " + sheriff " + fr.sheriff : "") + (fr.bonus ? " + " + fr.bonus : "") + (fr.penalty ? " − 1 tired" : "") + " = " + fr.total + " vs " + fr.target
        : showRoll.label + " — " + showRoll.stat + ": " + showRoll.dice[0] + " + " + showRoll.dice[1] + " + " + showRoll.mod + (showRoll.bonus ? " + 1" : "") + (showRoll.penalty ? " − 1 tired" : "") + " = " + showRoll.total + " vs " + showRoll.target) + "</div></div>";
    if (v.fight && !v.fight.single && v.fight.rolls.length > 1) html += '<ol class="f-rounds">' + v.fight.rolls.map(r => '<li class="' + (r.hit ? "ok" : "bad") + '">Round ' + r.round + ": " + r.total + " vs " + r.target + (r.hit ? " — hit!" : " — miss: " + r.losses.join(", ")) + "</li>").join("") + "</ol>";
    html += '<div id="m-banner" class="banner ' + ban[0] + '">' + ban[1] + "</div>";
    html += '<ul id="m-gains" class="gains">' + res.gains.map(g => '<li class="ok">' + escapeHtml(g) + "</li>").concat(res.losses.map(g => '<li class="bad">' + escapeHtml(g) + "</li>")).join("") + "</ul>";
    html += choiceHtml();
    $("m-act").innerHTML = html;
    if (showRoll) setDice(showRoll.dice, animate);
    wireChoices(() => renderMission(false));
    const cb = $("btn-continue-m"); cb.classList.remove("hidden"); cb.disabled = S.choices.length > 0;
  }
  function choiceHtml() {
    const c = G.state.choices[0]; if (!c) return "";
    return '<div id="m-choice">' + (c.rare ? miniRare(c.rare) : "") + "<p>" + escapeHtml(c.title) + ":</p><div id=\"m-choice-btns\" class=\"row\">" + c.opts.map(o => '<button class="big" id="btn-choose-' + o.key + '" data-key="' + o.key + '">' + (RES_ICON[o.key] ? ico(RES_ICON[o.key]) : "") + escapeHtml(o.label) + "</button>").join("") + "</div></div>";
  }
  function wireChoices(after) { document.querySelectorAll("#m-choice-btns button").forEach(btn => btn.onclick = () => { G.chooseReward(btn.dataset.key); render(); after(); }); }
  function renderChoicesOnly() {
    // A reward choice left over from an older save with no open mission.
    $("m-card").style.display = "none"; $("m-name").textContent = "Choose your reward"; $("m-text").innerHTML = ""; ["m-tier", "m-type", "m-ch"].forEach(id => $(id).textContent = "");
    $("m-act").innerHTML = choiceHtml(); hideBtns(); wireChoices(() => { if (!G.state.choices.length) { overlay("modal-mission", false); render(); } else renderChoicesOnly(); });
    overlay("modal-mission", true);
  }
  $("btn-later").onclick = () => { overlay("modal-mission", false); render(); };
  $("btn-fight").onclick = () => {
    const r = G.encounterStart();
    if (!r.ok) { toast(r.reason); return; }
    render(); renderMission(true);
  };
  $("btn-roll").onclick = () => { const r = G.fightRoll(); if (!r.ok) { toast(r.reason); return; } render(); renderMission(true); };
  $("btn-retreat").onclick = () => { const r = G.fightRetreat(); if (!r.ok) { toast(r.reason); return; } selected = null; render(); renderMission(false); };
  $("btn-continue-m").onclick = () => {
    const r = G.encounterClose();
    if (!r.ok && G.state.enc) { toast(r.reason); return; }
    overlay("modal-mission", false); render(); if (G.state.over) showOver();
  };

  // ---- XP screen ----
  const XP_INFO = {
    might: ["Might", "+1 to every combat roll"], wits: ["Wits", "+1 to Wits checks"], endurance: ["Endurance", "+1 max Water, Food and Fatigue · at 3: no Fatigue for rough terrain · at 4: 5 AP a turn (from next turn)"],
    leadership: ["Leadership", "lead 1 more soldier, +1 to Leadership checks"], pathfinder: ["Pathfinder", "ignore the extra AP for rough terrain (Forest, Hills, Mountain, Swamp)"]
  };
  let xpMsg = "";
  function openXP() { xpMsg = ""; renderXP(); overlay("modal-xp", true); }
  function renderXP() {
    const h = G.state.hero;
    $("xp-have").textContent = h.xp; $("xp-cost").textContent = R.xpCost;
    $("xp-opts").innerHTML = G.XP_OPTS.map(k => {
      const i = G.xpInfo(k), cur = k === "pathfinder" ? (h.perks.pathfinder ? "unlocked" : "locked") : "now " + h.stats[k];
      return '<button class="xp-opt" id="xp-' + k + '"' + (i.ok ? "" : " disabled") + '><span class="xo-name">' + XP_INFO[k][0] + ' <span class="muted">· ' + cur + '</span></span><span class="xo-desc">' + XP_INFO[k][1] + "</span>" + (i.ok ? "" : '<span class="why">' + i.reason + "</span>") + '<span class="xo-cost">' + R.xpCost + " XP</span></button>";
    }).join("");
    $("xp-msg").textContent = xpMsg;
    G.XP_OPTS.forEach(k => $("xp-" + k).onclick = () => { const r = G.spendXP(k); xpMsg = r.ok ? r.msg || G.state.log[0].msg : r.reason; renderXP(); render(); });
  }
  $("btn-xp-close").onclick = () => { overlay("modal-xp", false); render(); };

  // ---- Milestone 6: ring fights and the king ----
  function openBattle() { renderBattle(false); overlay("modal-battle", true); }
  function renderBattle(animate) {
    const S = G.state, v = G.battleView(); if (!v) { overlay("modal-battle", false); return; }
    if (v.kind === "pvp" || v.kind === "city") { renderPvp(v, animate); return; }
    $("bt-defchoice").classList.add("hidden");
    const t = S.tiles[v.tile], T = D.TERRAIN[t.t], king = v.kind === "king";
    $("bt-art").src = T.img;
    $("bt-title").textContent = king ? "The king’s fortress" : "Ring fight — the king’s " + T.name;
    const pp = v.parts;
    $("bt-sub").textContent = king ? "Challenge " + v.target + " (you hold all 6 ring tiles). One hit overthrows him. If you retreat, the king starts taking his ring back; if your hero falls here, he takes all six ring tiles back."
      : "Challenge " + pp.base + (pp.terrain ? " + " + pp.terrain + " terrain" : "") + " = " + v.target + ". Each hit removes 1 troop; take the last and the tile is yours.";
    $("bt-troops").innerHTML = king ? "" : "Troops " + '<span class="tpips">' + Array.from({ length: Math.max(v.troopsStart, v.troops) }, (_, i) => '<i class="' + (i < v.troops ? "on" : "") + '"></i>').join("") + "</span> <b>" + v.troops + "</b> left";
    const last = v.rolls[v.rolls.length - 1];
    $("bt-die1").textContent = last ? last.dice[0] : "?"; $("bt-die2").textContent = last ? last.dice[1] : "?";
    if (animate) ["bt-die1", "bt-die2"].forEach(id => { const d = $(id); d.classList.remove("rolling"); void d.offsetWidth; d.classList.add("rolling"); });
    $("bt-math").textContent = last ? last.dice[0] + " + " + last.dice[1] + " + Might " + last.might + (last.soldiers ? " + soldiers " + last.soldiers : "") + (last.bonus ? " + 1" : "") + (last.court ? " + " + last.court + " court secrets" : "") + (last.penalty ? " − 1 tired" : "") + (last.boat ? " − 1 boat" : "") + " = " + last.total + " vs " + last.target : "Ready to roll";
    $("bt-rounds").innerHTML = v.rolls.map(r => '<li class="' + (r.hit ? "ok" : "bad") + '">Round ' + r.round + ": " + r.total + " vs " + r.target + (r.hit ? (king ? " — the king falls!" : " — hit! " + r.troopsLeft + " troop" + (r.troopsLeft === 1 ? "" : "s") + " left") : " — miss: " + r.losses.join(", ")) + "</li>").join("");
    const h = S.hero, p = v.modParts;
    $("bt-party").innerHTML = ico("gauge-health") + "Health <b>" + h.health + "/" + h.healthMax + "</b> · Soldiers <b>" + h.soldiers + "</b>" + (h.gear.armor ? " · Armor blocks left <b>" + v.armorLeft + "</b>" : "") + " · each miss costs " + v.loss + " (soldiers first)";
    const done = v.done;
    $("bt-odds").innerHTML = done ? "" : "Next roll: 2d6 + Might " + p.might + (p.soldiers ? " + soldiers " + p.soldiers : "") + (p.bonus ? " + 1 blessing" : "") + (p.court ? " + " + p.court + " Court Secrets" : "") + (p.penalty ? " − 1 tired" : "") + (p.boat ? " − 1 crossing by boat" : "") + " · need " + v.need + "+ on the dice · <b>" + v.chance + "/36</b>";
    const ban = $("bt-banner");
    if (done) {
      ban.className = "banner " + (done.end === "won" ? "win" : "lose");
      ban.textContent = done.end === "won" ? (king ? "The king is overthrown!" : "The tile is yours!") : done.end === "retreated" ? (king ? "You fell back from the fortress. The king starts taking his ring back." : "You broke off the attack.") : king && done.end === "lost" ? "Your hero fell fighting the king: the king takes back all six ring tiles." : S.over ? "You have fallen." : "Defeated.";
      $("bt-gains").innerHTML = done.gains.map(g => '<li class="ok">' + escapeHtml(g) + "</li>").concat(done.losses.map(g => '<li class="bad">' + escapeHtml(g) + "</li>")).join("");
    } else { ban.className = "banner hidden"; $("bt-gains").innerHTML = ""; }
    $("btn-battle-roll").classList.toggle("hidden", !!done); $("btn-battle-roll").disabled = !v.canRoll;
    $("btn-battle-roll").textContent = v.round === 0 ? "Roll round 1" : "Press on — roll round " + (v.round + 1);
    $("btn-battle-retreat").classList.toggle("hidden", !!done || !v.canRetreat);
    $("btn-battle-close").classList.toggle("hidden", !done);
  }
  $("btn-battle-roll").onclick = () => { const r = G.battleRoll(); if (!r.ok) { toast(r.reason); return; } render(); renderBattle(true); };
  $("btn-battle-retreat").onclick = () => { const r = G.battleRetreat(); if (!r.ok) { toast(r.reason); return; } render(); renderBattle(false); };
  $("btn-battle-close").onclick = () => {
    G.battleClose(); overlay("modal-battle", false); selected = null; render();
    if (G.state.over) showOver(); else if (G.state.choices.length) openMission();
  };

  // ---- Turn report: king's attack, then upkeep ----
  function showReport() {
    const S = G.state, rep = S.turnReport; if (!rep) return;
    $("rep-title").textContent = rep.mp ? (rep.start ? rep.to + " goes first" : rep.from + "’s turn ends" + (S.over ? "" : " — pass to " + rep.to)) : rep.upkeep ? "Turn " + rep.ended + " ends — Turn " + rep.turn + " begins" : "Turn " + rep.ended + " ends";
    $("rep-title").style.color = rep.mp && rep.toColor && D.COLORS[rep.toColor] ? D.COLORS[rep.toColor].hex : "";
    const yours = rep.mp ? rep.from + "’s " : "your ";
    $("rep-attacks").innerHTML = rep.attacks.length ? rep.attacks.map(a => {
      const cls = a.result === "held" || a.result === "armor" ? "held" : "hit";
      const def = a.occupied ? "2d6" + (a.bonus ? "+" + a.bonus : "") + (a.penalty ? "−1" : "") + ": " + a.dice[0] + "+" + a.dice[1] + (a.bonus ? "+" + a.bonus : "") + (a.penalty ? "−1" : "") + " = " + a.defense : "empty tile: flat " + a.defense;
      const out = { held: "Held.", lost: "Tile lost!", soldier: "−1 soldier.", health: "−1 Health.", armor: "Your armor blocked the loss." }[a.result];
      return '<div class="rep-row ' + cls + '"><b>' + a.from + " → " + yours + a.tile + "</b>: " + out + '<div class="math">King 1d6+3: ' + a.king.die + "+3 = " + a.king.total + " vs " + def + (a.king.total === a.defense ? " (a tie: the defender wins)" : "") + "</div></div>";
    }).join("") : '<div class="muted">' + (rep.start ? "The game begins." : "None of " + yours + "tiles touch the king’s ring, so nothing attacked.") + "</div>";
    if (rep.reclaim) { const rc = rep.reclaim; $("rep-attacks").innerHTML += '<div class="rep-row ' + (rc.kingWins ? "hit" : "held") + '"><b>The king tries to reclaim the ' + rc.tile + ' ring tile</b>: ' + (rc.kingWins ? "taken back — 1 troop there until the next refill." : "Held.") + '<div class="math">King 2d6+7: ' + rc.king.dice[0] + "+" + rc.king.dice[1] + "+7 = " + rc.king.total + " vs " + (rc.occupied ? "2d6" + (rc.bonus ? "+" + rc.bonus : "") + (rc.penalty ? "−1" : "") + ": " + rc.dice[0] + "+" + rc.dice[1] + (rc.bonus ? "+" + rc.bonus : "") + (rc.penalty ? "−1" : "") + " = " : "empty tile: flat ") + rc.defense + (rc.king.total === rc.defense ? " (a tie: the defender wins)" : "") + "</div></div>"; }
    const up = rep.upkeep;
    if (!up) { $("rep-upkeep").innerHTML = rep.first && !S.over ? '<div class="muted">' + (rep.mp ? rep.to + "’s" : "Your") + " first turn: no upkeep yet.</div>" + (rep.refill ? '<div class="rep-row muted">The king’s ring is back to full strength (' + R.ringTroops + " troops each).</div>" : "") : '<div class="muted">No upkeep — the game is over.</div>'; }
    else {
      let h = "";
      up.production.forEach(p => { const m = Object.keys(RES_ICON).find(r => p.toLowerCase().includes((D.RES_LABEL[r] || r).toLowerCase())); h += '<div class="rep-row">' + (m ? resIco(m) : "") + escapeHtml(p) + "</div>"; });
      S.pendingUpkeep.forEach(p => {
        h += '<div class="pickrow"><span>' + p.name + ":</span>" + p.options.map(o => '<button data-tile="' + p.tile + '" data-opt="' + o + '" class="' + (p.pick === o ? "sel" : "") + '">' + resIco(o) + D.RES_LABEL[o] + "</button>").join("") + "</div>";
      });
      if (up.gold) h += '<div class="rep-row">' + ico("gold") + 'Home town: +' + up.gold + " Gold</div>";
      h += '<div class="rep-row">' + ico("gauge-food") + 'Food ' + up.foodFrom + " → " + up.foodTo + "</div>";
      (up.party || []).forEach(x => h += '<div class="rep-row">' + ico("gauge-food") + escapeHtml(x.name) + ": Food " + x.foodFrom + " → " + x.foodTo + "</div>");
      up.hunger.forEach(x => h += '<div class="rep-row hit">' + escapeHtml(x) + "</div>");
      (up.gone || []).concat(rep.fell || []).forEach(n => h += '<div class="rep-row hit">' + escapeHtml(n) + " has fallen and leaves the game.</div>");
      if (up.refill) h += '<div class="rep-row muted">The king’s ring is back to full strength (' + R.ringTroops + " troops each).</div>";
      if (up.late) h += '<div class="rep-row muted">Setup towns and campsites start producing at your second upkeep (' + up.late + ' waiting).</div>';
      if (!up.production.length && !S.pendingUpkeep.length) h = '<div class="rep-row muted">No tiles produced anything.</div>' + h;
      $("rep-upkeep").innerHTML = h;
      document.querySelectorAll("#rep-upkeep button[data-tile]").forEach(b => b.onclick = () => { G.setPick(b.dataset.tile, b.dataset.opt); showReport(); });
    }
    $("btn-begin-turn").textContent = S.over ? "Continue" : rep.mp ? "I’m " + rep.to + " — begin my turn" : "Begin turn " + rep.turn;
    overlay("modal-report", true);
  }
  $("btn-begin-turn").onclick = () => {
    G.beginTurn(); overlay("modal-report", false); selected = null; render();
    if (G.state.over) showOver(); else if (G.mustPass()) { G.endTurn(); render(); showReport(); } else toast((G.isMP() ? G.playerLabel(G.state.cur) + "’s turn" : "Turn " + G.state.turn) + ": AP refilled to " + G.state.hero.apMax);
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
    const S = G.state, h = S.hero, t = S.tiles[h.pos], kind = G.shopKind(), P = Object.assign({}, R.shop, { soldier: G.soldierPrice(), marketBuy: G.marketPrice() });
    if (!kind) { overlay("modal-shop", false); return; }
    $("shop-title").textContent = kind === "camp" ? "Campsite shop" : kind === "fort" ? "Your fortress" : t.s === "home" ? "Town shop — Home Town" : "Town shop";
    $("shop-sub").textContent = kind === "camp" ? "A campsite sells only water and food." : kind === "fort" ? "Hire up to " + R.build.fortress.hire + " soldiers a turn here, 0 AP. Resting here fully heals you." : "Shopping and hiring are free (0 AP). Prices are in whole gold.";
    $("shop-gold").innerHTML = ico("gold") + h.gold + " gold";
    $("shop-art").innerHTML = '<div class="shop-art-in ' + t.s + '">' + structMarkup(t.s, pc().hex) + "</div>";
    const g = x => ico("gold", "sm") + x + " g";
    if (kind === "fort") {
      const hi = G.hireInfo();
      $("shop-cols").className = "shop-cols camp";
      $("shop-cols").innerHTML = '<div class="shop-col"><h3>Soldiers</h3>' + shopBtn("hire", "", "Hire a soldier", "party " + h.soldiers + "/" + G.leadershipCap() + " · hired here this turn " + G.hiredHere() + "/" + R.build.fortress.hire, g(P.soldier), hi.ok ? "" : hi.reason) +
        '</div><div class="shop-col"><div class="camp-note"><h3>Fortress</h3><p>+4 defense on this tile (on top of the +2 for a building). Rest here (1 AP) to refill Water and Food, remove 2 Fatigue and heal to full Health.</p></div></div>';
      $("shop-msg").textContent = shopMsg;
      document.querySelectorAll("#shop-cols [data-act]").forEach(b => b.onclick = () => shopAct(b.dataset.act, b.dataset.arg));
      shopM8();
      return;
    }
    // supplies
    let c1 = "<h3>Supplies</h3>" +
      shopBtn("water", "", ico("water") + "Water refill", "back to full (" + h.water + "/" + h.waterMax + ")", g(P.water), h.water >= h.waterMax ? "Water is full" : h.gold < P.water ? "Need " + P.water + " gold" : "") +
      shopBtn("food", "", ico("food") + "Food ration", "+1 Food (" + h.food + "/" + h.foodMax + ")", g(P.food), h.food >= h.foodMax ? "Food is full" : h.gold < P.food ? "Need " + P.food + " gold" : "");
    if (kind === "town") {
      const ri = h.ap >= R.restAP;
      c1 += shopBtn("herbs", "", ico("herbs") + "Healing herbs", "+" + R.herbHeal + " Health (" + h.health + "/" + h.healthMax + ")", g(P.herbs), h.health >= h.healthMax ? "Health is full" : h.gold < P.herbs ? "Need " + P.herbs + " gold" : "") +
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
      c3 += have.length ? have.map(r => shopBtn("sell", r, resIco(r) + D.RES_LABEL[r] + " × " + h.stock[r], "sell 1", ico("gold", "sm") + "+" + (r === "gems" ? P.marketGemSell : P.marketSell) + " g", "")).join("") : '<div class="muted">Nothing in your stockpile.</div>';
      c3 += '<div class="slot-head">Buy a resource (' + P.marketBuy + " gold each)</div><div class=\"buy-grid\">" +
        G.BUYABLE.map(r => '<button class="shop-chip" data-act="buy" data-arg="' + r + '"' + (h.gold < P.marketBuy ? " disabled" : "") + ">" + resIco(r) + D.RES_LABEL[r] + "</button>").join("") + "</div>";
    } else {
      c2 = '<div class="camp-note"><h3>Rest here</h3><p>Resting at a campsite (1 AP) refills Water and Food and removes 2 Fatigue. Towns also have the inn, soldiers, gear and the market.</p></div>';
    }
    $("shop-cols").className = "shop-cols " + kind;
    $("shop-cols").innerHTML = '<div class="shop-col">' + c1 + '</div><div class="shop-col">' + c2 + "</div>" + (c3 ? '<div class="shop-col">' + c3 + "</div>" : "");
    $("shop-msg").textContent = shopMsg;
    document.querySelectorAll("#shop-cols [data-act]").forEach(b => b.onclick = () => shopAct(b.dataset.act, b.dataset.arg));
    shopM8();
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
    if (G.busy()) { openMission(); return; }
    const go = () => { G.endTurn(); selected = null; render(); showReport(); };
    const left = G.party().filter(x => x.ap > 0);
    if (left.length) confirmBox("End your turn?", left.length > 1 || !left[0].active ? left.map(x => x.name + ": " + x.ap + " AP").join(" · ") + " left." : "You still have " + S.hero.ap + " AP left.", go); else go();
  };
  $("btn-menu").onclick = () => { const S = G.state; $("btn-menu-trade").classList.toggle("hidden", !(S && G.isMP() && !S.setup && !S.over && G.diploInfo(S.players.findIndex((x, i) => i !== S.cur && !x.eliminated)).ok)); overlay("modal-menu", true); };
  $("btn-menu-trade").onclick = () => { overlay("modal-menu", false); openTrade(); };
  $("btn-menu-resume").onclick = () => overlay("modal-menu", false);
  $("btn-menu-help").onclick = () => { overlay("modal-menu", false); overlay("modal-help", true); };
  $("btn-menu-title").onclick = () => { overlay("modal-menu", false); title(); };
  $("btn-menu-restart").onclick = () => { overlay("modal-menu", false); confirmBox("Start over?", "This erases the current game on this device.", () => { G.clearSave(); intro(); }); };
  $("btn-over-new").onclick = () => { overlay("modal-over", false); G.clearSave(); intro(); };
  $("btn-over-title").onclick = () => { overlay("modal-over", false); G.clearSave(); title(); };

  // ==================== Milestone 8: setup options, the draft, pass-and-play, rivals, trade, rare items ====================
  const urlQuick = /[?&]board=quick/.test(location.search);
  let gopt = { n: 1, draft: !urlQuick, mode: "default" }, roster = [];
  const takenHeroes = () => roster.map(r => typeof r.spec === "string" ? r.spec : r.spec.cid);
  const takenColors = () => roster.map(r => r.color);
  function introM8() {
    const n = gopt.n, seated = roster.length;
    if (takenColors().includes(chosenColor)) { chosenColor = Object.keys(D.COLORS).find(k => !takenColors().includes(k)); drawSwatches(); }
    document.querySelectorAll("#color-pick .swatch").forEach(b => { if (takenColors().includes(b.dataset.color)) { b.disabled = true; b.classList.add("taken"); } });
    document.querySelectorAll(".hcard[data-id],.hcard[data-cid]").forEach(b => { if (takenHeroes().includes(b.dataset.id || b.dataset.cid)) { b.disabled = true; b.classList.add("taken"); } });
    $("pick-eyebrow").textContent = n > 1 ? "Player " + (seated + 1) + " of " + n + ": choose your hero" : "Choose your hero";
    $("intro-eyebrow").textContent = n > 1 ? "Player " + (seated + 1) + "’s hero" : $("intro-eyebrow").textContent;
    $("btn-begin").textContent = n > 1 && seated < n - 1 ? "Next: Player " + (seated + 2) + " →" : n > 1 ? "Begin — lay the board" : gopt.draft ? "Begin — lay the board" : "Begin";
    $("btn-intro-back").textContent = seated ? "← Player " + seated : "Back";
    let html = '<p class="eyebrow">Players</p><div class="opt-row">' + [1, 2, 3, 4, 5, 6].map(i => '<button class="opt' + (i === n ? " sel" : "") + '" id="pl-' + i + '"' + (seated ? " disabled" : "") + ">" + i + "</button>").join("") + "</div>";
    html += '<p class="eyebrow">Board</p><div class="opt-col"><button class="opt' + (gopt.draft || n > 1 ? " sel" : "") + '" id="brd-draft">Draft the tiles</button><button class="opt' + (!gopt.draft && n === 1 ? " sel" : "") + '" id="brd-quick"' + (n > 1 ? " disabled" : "") + ">Ready-made board (solo)</button></div>";
    html += '<p class="eyebrow">How to win</p><div class="opt-col">' + Object.keys(D.MODES).map(m => '<button class="opt' + (m === gopt.mode ? " sel" : "") + '" id="mode-' + m + '">' + D.MODES[m].name + "</button>").join("") + "</div>";
    html += '<p class="small muted opt-note">' + D.MODES[gopt.mode].text + "</p>";
    if (seated) html += '<p class="small opt-note">Seated: ' + roster.map(r => '<b style="color:' + D.COLORS[r.color].hex + '">' + D.COLORS[r.color].name + "</b> " + escapeHtml(r.name)).join(" · ") + "</p>";
    $("game-opts").innerHTML = html;
    for (let i = 1; i <= 6; i++) $("pl-" + i).onclick = () => { gopt.n = i; if (i > 1) gopt.draft = true; intro(); };
    $("brd-draft").onclick = () => { gopt.draft = true; intro(); };
    $("brd-quick").onclick = () => { if (gopt.n === 1) { gopt.draft = false; intro(); } };
    Object.keys(D.MODES).forEach(m => { $("mode-" + m).onclick = () => { gopt.mode = m; intro(); }; });
  }
  $("btn-begin").onclick = () => {
    const c = chosenCustom(), spec = c || chosenHero.id, name = c ? c.name : D.HEROES[chosenHero.id].name;
    if (takenHeroes().includes(c ? c.cid : chosenHero.id)) { $("intro-twist").textContent = "That hero is already taken — pick another."; return; }
    if (gopt.n > 1 && roster.length < gopt.n - 1) {
      roster.push({ spec, color: chosenColor, name });
      const freeHero = D.PREMADE.find(id => !takenHeroes().includes(id)); chosenHero = { kind: "pre", id: freeHero };
      intro(); return;
    }
    const players = roster.concat([{ spec, color: chosenColor, name }]); roster = [];
    G.newGame(spec, chosenColor, { players: gopt.n > 1 ? players : null, draft: gopt.draft || gopt.n > 1, mode: gopt.mode });
    selected = null; unit = null; coverSeat = null; handSel = 0; enterGame();
  };
  $("btn-intro-back").onclick = () => { if (roster.length) { const r = roster.pop(); chosenColor = r.color; chosenHero = typeof r.spec === "string" ? { kind: "pre", id: r.spec } : { kind: "custom", cid: r.spec.cid }; intro(); } else title(); };

  // ----- the draft on the board -----
  let handSel = 0, coverSeat = null;
  function setupSlots(hit) {
    const v = G.setupView(); if (!v || v.phase !== "tiles") return;
    v.slots.forEach(k => {
      const c = centre(G.slotCoords(k));
      const p = document.createElementNS("http://www.w3.org/2000/svg", "polygon");
      p.setAttribute("points", facePts(c.x, c.y, 0.9)); p.setAttribute("class", "slot" + (G.slotCoords(k).ring === 1 ? " ring" : "")); p.id = "slot-" + k;
      p.addEventListener("click", () => setupTap(k));
      hit.appendChild(p);
    });
  }
  function renderSetup() {
    const S = G.state, v = G.setupView(); if (!v) return;
    buildBoard();
    $("hero-token").style.display = "none";
    document.querySelectorAll(".ally-token,.rival-token,.badge,.town-flag,.mission-mark,.troops,.threat,#party-badge").forEach(e => e.remove());
    Object.keys(S.tiles).forEach(k => {
      const t = S.tiles[k], el = $("tile-" + k), cx = TW / 2, cy = IMG_H - ANCHOR, pts = basePts(cx, cy, 1.07);
      const glow = el.querySelector(".base-glow"), haloEl = el.querySelector(".base-halo"), ring = el.querySelector(".reach-ring");
      glow.setAttribute("points", pts); haloEl.setAttribute("points", pts); ring.setAttribute("points", pts);
      const oc = ownerCol(t.owner);
      if (oc) { glow.style.stroke = oc.glow; haloEl.style.stroke = oc.halo; glow.style.display = haloEl.style.display = "inline"; } else glow.style.display = haloEl.style.display = "none";
      placePieces(k);
      const p = $("hit-" + k); p.setAttribute("class", "hit" + (v.phase === "structs" && v.slots.includes(k) ? " reach slot-ok" : ""));
      setReach(k, v.phase === "structs" && v.slots.includes(k));
    });
    const col = D.COLORS[v.color], sp = $("setup-panel");
    sp.classList.remove("hidden"); sp.style.setProperty("--pc", col.hex);
    let html = '<p class="eyebrow">Setup · ' + D.MODES[S.mode || "default"].name + "</p><h2>" + (v.phase === "tiles" ? "Lay the board" : "Towns and campsites") + "</h2>";
    html += '<div class="sp-who"><span class="dot" style="background:' + col.hex + '"></span><b>' + v.label + "</b>" + (v.mp ? (v.phase === "tiles" ? " — your hand" : " — your placement") : "") + "</div>";
    if (v.phase === "tiles") {
      if (handSel >= v.hand.length) handSel = 0;
      const hidden = v.mp && coverSeat !== v.seat;
      html += '<div class="hand' + (hidden ? " hidden-hand" : "") + '">' + v.hand.map((t, i) => '<button class="htile' + (i === handSel ? " sel" : "") + '" id="hand-' + i + '" data-i="' + i + '"><img alt="" src="' + D.TERRAIN[t].img + '"><span>' + D.TERRAIN[t].name + "</span></button>").join("") + "</div>";
      html += '<p>Placed <b>' + v.placed + "</b> of 36" + (v.mp ? " · " + v.pile + " left to deal" : " · hand " + v.hand6 + " of 6") + "</p>";
      html += '<p class="small muted">Tap a tile in your hand, then a dashed space touching the board. The six spaces around the fortress (gold) are the king’s ring: tiles there start with ' + R.ringTroops + " troops. " +
        (v.hasHome ? "Your home town is placed." : "<b>Your first tile off the ring (not Ruins or River) becomes your home town.</b>") + (v.mp ? " After each tile, the hands pass on." : " Place all 6 before you draw the next 6.") + "</p>";
    } else {
      const name = { home: "your home town", town: "a town", camp: "a campsite" }[v.kind];
      html += "<p>Place <b>" + name + "</b> on a glowing tile.</p><p class=\"small muted\">Unowned tiles only — not the fortress, a ring tile or Ruins. " + (v.mp ? "Each player places 2 towns and 3 campsites, in turn." : "You place 2 towns and 3 campsites.") + " They start as yours and have no mission. " + v.left + " placement" + (v.left > 1 ? "s" : "") + " left.</p>";
    }
    html += '<ol class="sp-log">' + S.log.slice(0, 5).map(l => "<li>" + escapeHtml(l.msg) + "</li>").join("") + "</ol>";
    html += '<div class="row">' + (v.phase === "structs" && v.kind !== "home" ? '<button id="btn-skip-place" class="big">Skip this placement</button>' : "") + '<button id="btn-setup-menu" class="big ghost">Menu</button></div>';
    sp.innerHTML = html;
    sp.querySelectorAll(".htile").forEach(b => b.onclick = () => { handSel = +b.dataset.i; renderSetup(); });
    $("btn-setup-menu").onclick = () => overlay("modal-menu", true); wireSkip();
    if (v.phase === "tiles" && v.mp && coverSeat !== v.seat && $("modal-cover").classList.contains("hidden")) showCover(v);
  }
  function showCover(v) {
    $("cover-flag").style.background = D.COLORS[v.color].hex;
    $("cover-title").textContent = "Pass to " + v.label;
    $("cover-text").textContent = "Your tiles are hidden. Hand the device to the " + v.label + " player, then tap below to see the hand.";
    $("btn-cover-ok").textContent = "I’m " + v.label + " — show my hand";
    $("btn-cover-ok").onclick = () => { coverSeat = v.seat; overlay("modal-cover", false); renderSetup(); };
    overlay("modal-cover", true);
  }
  function setupTap(k) {
    const v = G.setupView(); if (!v) return;
    if (v.phase === "tiles") {
      if (v.mp && coverSeat !== v.seat) { showCover(v); return; }
      const r = G.placeTile(Math.min(handSel, v.hand.length - 1), k); if (!r.ok) { toast(r.reason); return; }
      handSel = 0; if (r.home) toast((v.mp ? v.label + "’s" : "Your") + " home town is on the board.");
    } else { const r = G.placeStruct(k); if (!r.ok) { toast(r.reason); return; } }
    if (!G.state.setup) { $("setup-panel").classList.add("hidden"); buildBoard(); render(); if (G.reportOpen()) showReport(); else toast("The board is ready. Turn 1!"); return; }
    render();
  }

  // ----- the sidebar: players, rare items in hand -----
  function renderM8Side() {
    const S = G.state, mp = G.isMP(), pr = $("players-row");
    pr.classList.toggle("hidden", !mp);
    if (mp) pr.innerHTML = G.playersView().map(p => '<div class="pchip' + (p.cur ? " cur" : "") + (p.eliminated ? " out" : "") + '" id="pchip-' + p.i + '" style="--c:' + D.COLORS[p.color].hex + '" title="' + escAttr(p.name) + '"><span class="dot"></span><b>' + p.label + "</b> " + (p.eliminated ? "out" : p.tiles + " tiles") + "</div>").join("");
    const h = S.hero, items = G.itemsView(), rareGear = ["weapon", "armor", "trinket"].map(s => h.gear[s]).filter(x => x && x.rare);
    const spares = G.sparesView ? G.sparesView() : [];
    const ir = $("items-row"), show = items.length || rareGear.length || h.horn || spares.length;
    ir.classList.toggle("hidden", !show);
    if (!show) { ir.innerHTML = ""; return; }
    ir.innerHTML = '<span class="muted small">Rare:</span> ' + rareGear.map(g => '<span class="chip rare" data-rare="' + g.rare + '">' + escapeHtml(g.name) + "</span>").join("") +
      items.map(x => x.use ? '<button class="chip use rare" id="btn-item-' + x.id + '" data-item="' + x.id + '">' + escapeHtml(x.name) + " · use</button>" : '<span class="chip rare" data-rare="' + x.id + '" title="' + escAttr(x.short) + '">' + escapeHtml(x.name) + "</span>").join("") +
      (h.horn ? '<span class="chip ok">War Horn sounded: no Leadership cap next fight</span>' : "") +
      spares.map(x => '<button class="chip use spare" id="btn-spare-' + x.j + '" data-spare="' + x.j + '" title="Spare gear from a trade: tap to equip it">Spare: ' + escapeHtml(x.name) + " · equip</button>").join("");
    ir.querySelectorAll("[data-spare]").forEach(b => b.onclick = () => { const r = G.equipSpare(+b.dataset.spare); if (!r.ok) toast(r.reason); render(); });
    ir.querySelectorAll("[data-rare]").forEach(b => b.onclick = () => openRare(b.dataset.rare, "view"));
    const sc = $("btn-item-scroll"); if (sc) sc.onclick = () => openScroll();
    const hn = $("btn-item-horn"); if (hn) hn.onclick = () => { const r = G.useHorn(); toast(r.ok ? "War Horn sounded: your next fight ignores the Leadership cap." : r.reason); render(); };
  }
  function renderRivals() {
    const S = G.state, rv = G.rivals();
    document.querySelectorAll(".rival-token").forEach(e => { if (!rv.some(x => "rival-" + x.pid + "-" + x.hid === e.id)) e.remove(); });
    rv.forEach((x, i) => {
      let el = $("rival-" + x.pid + "-" + x.hid);
      if (!el) { el = document.createElement("div"); el.className = "rival-token"; el.id = "rival-" + x.pid + "-" + x.hid; el.innerHTML = '<img alt=""><span class="rt-sold"></span>'; $("board").appendChild(el); }
      const img = el.querySelector("img"); if (img.getAttribute("src") !== x.portrait) img.setAttribute("src", x.portrait);
      const c = centre(S.tiles[x.pos]), same = rv.filter(y => y.pos === x.pos).indexOf(x);
      el.style.left = (c.x + 34 + same * 20) + "px"; el.style.top = (c.y - 64 - same * 10) + "px";
      el.style.borderColor = D.COLORS[x.color].hex; el.title = x.label + ": " + x.name + " · ♥ " + x.health + " · " + x.soldiers + " soldiers";
      el.querySelector(".rt-sold").textContent = x.soldiers ? "⚔ " + x.soldiers : ""; el.querySelector(".rt-sold").style.display = x.soldiers ? "block" : "none";
      el.onclick = () => onTile(x.pos);
    });
  }
  function openScroll() {
    const S = G.state, opts = G.scrollTargets();
    if (!opts.length) { toast("You own no other town to return to."); return; }
    $("pick-title").textContent = "Scroll of Return: where to?";
    $("pick-list").innerHTML = opts.map(k => '<button class="big" id="pick-' + k + '" data-k="' + k + '">' + (S.tiles[k].s === "home" ? "Home town" : "Town") + " · " + D.TERRAIN[S.tiles[k].t].name + "</button>").join("");
    $("pick-list").querySelectorAll("button").forEach(b => b.onclick = () => { overlay("modal-pick", false); const r = G.useScroll(b.dataset.k); if (!r.ok) { toast(r.reason); return; } selected = null; render(); toast(G.state.log[0].msg); afterTownRoll(r.rareRoll); });
    $("btn-pick-cancel").onclick = () => overlay("modal-pick", false);
    overlay("modal-pick", true);
  }
  function afterTownRoll(rr) { if (rr && rr.offer) setTimeout(() => openRare(rr.offer, "shop", true), 300); }

  // ----- the rare item card (approved frame + back) -----
  function openRare(id, mode, flip) {
    const it = D.RARE[id], S = G.state; if (!it) return;
    $("r-art").src = it.art; $("r-title").textContent = it.name; $("r-type").textContent = it.type; $("r-short").textContent = it.short;
    $("r-name").textContent = it.name; $("r-text").textContent = it.text; $("r-eyebrow").textContent = mode === "shop" ? "Rare item for sale · " + R.rarePrice + " gold" : "Rare item";
    const back = $("r-back"); back.classList.add("hidden"); back.classList.remove("flip");
    if (flip) { back.classList.remove("hidden"); void back.offsetWidth; back.classList.add("flip"); setTimeout(() => back.classList.add("hidden"), 900); }
    let act = "", note = "";
    if (mode === "shop") {
      const bi = G.buyRareInfo();
      note = "If you don’t buy it, it goes back into the rare deck when you leave. You have " + S.hero.gold + " gold." + (bi.replaces ? " It replaces your " + D.SLOT_LABEL[it.slot].toLowerCase() + "." : "");
      if (bi.ok && bi.replaces) act = '<button id="btn-rare-buy" class="big primary">Buy — sell the old one (+1)</button><button id="btn-rare-buy-d" class="big">Buy — discard the old one</button>';
      else act = '<button id="btn-rare-buy" class="big primary"' + (bi.ok ? "" : " disabled") + ">" + (bi.ok ? "Buy for " + R.rarePrice + " gold" : bi.reason) + "</button>";
    }
    $("r-note").textContent = note;
    $("r-act").innerHTML = act + '<button id="btn-rare-close" class="big ghost">' + (mode === "shop" ? "Not now" : "Close") + "</button>";
    const buy = how => { const r = G.buyRare(how); if (!r.ok) { toast(r.reason); return; } overlay("modal-rare", false); render(); if (!$("modal-shop").classList.contains("hidden")) renderShop(); toast(G.state.log[0].msg); };
    const b1 = $("btn-rare-buy"); if (b1) b1.onclick = () => buy("sell");
    const b2 = $("btn-rare-buy-d"); if (b2) b2.onclick = () => buy("discard");
    $("btn-rare-close").onclick = () => overlay("modal-rare", false);
    overlay("modal-rare", true);
  }
  function miniRare(id) { const it = D.RARE[id]; return '<div class="mini-rcard"><img class="r-art" alt="" src="' + it.art + '"><img class="r-frame" alt="" src="assets/cards/frame-rare.webp"><div class="r-title">' + it.name + "</div></div>"; }
  function shopM8() {
    let box = $("shop-m8");
    if (!box) { box = document.createElement("div"); box.id = "shop-m8"; box.className = "shop-m8"; $("shop-msg").parentNode.insertBefore(box, $("shop-msg")); }
    const S = G.state, o = G.rareOfferHere(), t = S.tiles[S.hero.pos], town = t.owner === G.ME() && (t.s === "home" || t.s === "town");
    let html = "";
    if (o) html += '<div class="rare-offer">' + miniRare(o.id) + '<div><b>A rare item is for sale this visit</b><br>' + D.RARE[o.id].name + " · " + R.rarePrice + ' gold<br><button id="btn-rare-view" class="primary">Look at it</button></div></div>';
    box.innerHTML = html; box.classList.toggle("hidden", !html);
    const rv = $("btn-rare-view"); if (rv) rv.onclick = () => openRare(o.id, "shop");
  }

  // ----- trade (from the menu) -----
  let trade = null; // { i, give: {...}, get: {...}, asking }
  const TRADE_KEYS = ["gold", "lumber", "stone", "ore", "gems", "herbs", "food", "water"];
  const trLabel = k => k === "gold" ? "Gold" : D.RES_LABEL[k];
  const emptyOffer = () => ({ soldiers: {}, gear: [], spares: [], items: [], tiles: [] });
  function openTrade() { trade = null; renderTrade(""); overlay("modal-trade", true); }
  function renderTrade(msg) {
    const S = G.state;
    let html = '<div class="tr-players">' + G.playersView().filter(p => !p.cur).map(p => {
      const d = G.diploInfo(p.i);
      return '<div class="tr-p" style="--c:' + D.COLORS[p.color].hex + '"><span class="dot"></span><b>' + p.label + "</b> " + escapeHtml(p.name) + (p.eliminated ? " · out" : "") +
        '<div class="tr-acts">' + (d.ok ? '<button id="btn-tr-with-' + p.i + '" data-i="' + p.i + '" class="sm primary">Trade</button>' : '<span class="muted small">' + d.reason + "</span>") + "</div></div>";
    }).join("") + "</div>";
    if (trade) {
      const mine = G.tradeables(S.cur), theirs = G.tradeables(trade.i);
      const multi = hs => new Set(hs.map(x => x.hero)).size > 1;
      const col = (side, av) => {
        const o = trade[side];
        let h = '<h3>' + (side === "give" ? "You give" : G.playerLabel(trade.i) + " gives") + "</h3>";
        h += TRADE_KEYS.map(k => { const have = av.res[k] || 0, n = o[k] || 0;
          return '<div class="tr-row"><span>' + trLabel(k) + ' <small class="muted">(' + have + ')</small></span><button class="sm" data-side="' + side + '" data-k="' + k + '" data-d="-1">−</button><b id="tr-' + side + "-" + k + '">' + n + '</b><button class="sm" id="tr-' + side + "-" + k + '-plus" data-side="' + side + '" data-k="' + k + '" data-d="1"' + (n >= have ? " disabled" : "") + ">+</button></div>"; }).join("");
        const sol = av.soldiers.filter(x => x.n > 0);
        if (sol.length) h += '<h4>Soldiers with the hero</h4>' + sol.map(x => { const n = o.soldiers[x.hid] || 0;
          return '<div class="tr-row"><span>' + escapeHtml(x.name) + ' <small class="muted">(' + x.n + ')</small></span><button class="sm" data-side="' + side + '" data-sol="' + x.hid + '" data-d="-1">−</button><b id="tr-' + side + "-sol-" + x.hid + '">' + n + '</b><button class="sm" id="tr-' + side + "-sol-" + x.hid + '-plus" data-side="' + side + '" data-sol="' + x.hid + '" data-d="1"' + (n >= x.n ? " disabled" : "") + ">+</button></div>"; }).join("");
        const chk = (f, id, label) => '<label class="tr-chk"><input type="checkbox" id="tr-' + side + "-" + f + "-" + id.replace(/[^a-z0-9]/gi, "_") + '" data-side="' + side + '" data-f="' + f + '" data-id="' + escAttr(id) + '"' + (o[f].includes(id) ? " checked" : "") + "> " + escapeHtml(label) + "</label>";
        if (av.gear.length || av.spares.length) h += '<h4>Gear</h4>' + av.gear.map(g => chk("gear", g.id, g.name + (multi(av.gear) ? " · " + g.hero : "") + " (equipped)")).join("") + av.spares.map(g => chk("spares", g.id, g.name + " (spare)")).join("");
        if (av.items.length) h += '<h4>Rare items</h4>' + av.items.map(x => chk("items", x.id, x.name)).join("");
        if (av.tiles.length) h += '<h4>Tiles</h4>' + av.tiles.map(t => chk("tiles", t.k, t.name)).join("");
        return "<div>" + h + "</div>";
      };
      html += '<p class="muted small tr-note">Tick gear, rare items and tiles, or set amounts. Gear arrives unequipped as spare gear; the receiver equips it from the sidebar. Home towns can’t be traded. Soldiers stationed on a traded tile go with it.</p>';
      html += '<div class="tr-form">' + col("give", mine) + col("get", theirs) + "</div>";
      html += trade.asking ? '<div class="tr-ask"><b>' + G.playerLabel(trade.i) + ", do you agree to this trade?</b> <button id=\"btn-tr-agree\" class=\"big primary\">" + G.playerLabel(trade.i) + ' agrees</button><button id="btn-tr-decline" class="big ghost">Decline</button></div>'
        : '<div class="row"><button id="btn-tr-propose" class="big primary">Propose to ' + G.playerLabel(trade.i) + "</button></div>";
    }
    $("tr-body").innerHTML = html; $("tr-msg").textContent = msg || "";
    $("tr-body").querySelectorAll("[id^=btn-tr-with-]").forEach(b => b.onclick = () => { trade = { i: +b.dataset.i, give: emptyOffer(), get: emptyOffer(), asking: false }; renderTrade(""); });
    $("tr-body").querySelectorAll("[data-k]").forEach(b => b.onclick = () => { const sd = b.dataset.side, k = b.dataset.k; trade[sd][k] = Math.max(0, (trade[sd][k] || 0) + +b.dataset.d); trade.asking = false; renderTrade(""); });
    $("tr-body").querySelectorAll("[data-sol]").forEach(b => b.onclick = () => { const sd = b.dataset.side, k = b.dataset.sol; trade[sd].soldiers[k] = Math.max(0, (trade[sd].soldiers[k] || 0) + +b.dataset.d); trade.asking = false; renderTrade(""); });
    $("tr-body").querySelectorAll("input[data-f]").forEach(c => c.onchange = () => { const o = trade[c.dataset.side][c.dataset.f], id = c.dataset.id, j = o.indexOf(id); if (c.checked && j < 0) o.push(id); if (!c.checked && j >= 0) o.splice(j, 1); trade.asking = false; renderTrade(""); });
    const pp = $("btn-tr-propose"); if (pp) pp.onclick = () => { trade.asking = true; renderTrade(""); };
    const ag = $("btn-tr-agree"); if (ag) ag.onclick = () => { const r = G.trade(trade.i, trade.give, trade.get); if (r.ok) trade = null; renderTrade(r.ok ? G.state.log[0].msg : r.reason); render(); if (!$("modal-shop").classList.contains("hidden")) renderShop(); };
    const dc = $("btn-tr-decline"); if (dc) dc.onclick = () => { trade.asking = false; renderTrade("Declined."); };
  }
  $("btn-trade-close").onclick = () => { overlay("modal-trade", false); render(); };
  // skip placement button (review 23)
  function wireSkip() { const b = $("btn-skip-place"); if (b) b.onclick = () => { const r = G.skipStruct(); if (!r.ok) { toast(r.reason); return; } if (!G.state.setup) { $("setup-panel").classList.add("hidden"); buildBoard(); render(); if (G.reportOpen()) showReport(); return; } render(); }; }

  // ----- a fight against a rival (or an unowned city) -----
  function renderPvp(v, animate) {
    const S = G.state, t = S.tiles[v.tile], T = D.TERRAIN[t.t], d = v.def, city = v.kind === "city";
    $("bt-art").src = T.img;
    $("bt-title").textContent = (city ? "City fight — " : "Attack — ") + (v.owner ? G.labelOf(v.owner) + "’s " : "the unowned ") + (t.s === "home" || t.s === "town" ? "town on the " : "") + T.name;
    $("bt-sub").textContent = city ? "Challenge " + R.cityTarget + " each round. Each hit costs the defenders 1; each miss costs you " + R.cityLoss + ". Take it when nobody is left to defend it."
      : v.mode === "empty" ? "An empty tile: one roll against " + v.target + " (7 + defense " + (v.target - R.pvpEmptyTarget) + "). Win and it is yours; a miss costs you 1."
      : "Both sides roll; the higher total wins the round (ties: the defender" + (G.heroDef(S.hero).cls === "Warrior" ? ", but you are a Warrior — ties are yours" : "") + "). The loser of a round loses 1.";
    $("bt-troops").innerHTML = d.any ? '<div class="defbox" style="border-color:' + ((ownerCol(v.owner) || {}).hex || NOBODY) + '">Defending: ' + escapeHtml(defTxt(d)) + (d.hero && v.defArmor ? " · their armor blocks " + v.defArmor + " more" : "") + "</div>" : '<div class="defbox">No defenders</div>';
    const last = v.rolls[v.rolls.length - 1];
    $("bt-die1").textContent = last ? last.dice[0] : "?"; $("bt-die2").textContent = last ? last.dice[1] : "?";
    if (animate) ["bt-die1", "bt-die2"].forEach(id => { const e = $(id); e.classList.remove("rolling"); void e.offsetWidth; e.classList.add("rolling"); });
    $("bt-math").textContent = last ? last.dice[0] + " + " + last.dice[1] + " + Might " + last.might + (last.soldiers ? " + soldiers " + last.soldiers : "") + (last.bonus ? " + 1" : "") + (last.penalty ? " − 1 tired" : "") + (last.boat ? " − 1 boat" : "") + " = " + last.total + " vs " + (last.ddice ? "defender " + last.ddice.join(" + ") + " + " + last.dmod + " = " : "") + last.target + (last.tie ? " (a tie)" : "") : "Ready to roll";
    $("bt-rounds").innerHTML = v.rolls.map(r => '<li class="' + (r.hit ? "ok" : "bad") + '">Round ' + r.round + ": " + r.total + " vs " + r.target + (r.hit ? " — you win the round" + (r.dlosses.length ? ": " + r.dlosses.join(", ") : "") : " — you lose the round: " + r.losses.join(", ")) + "</li>").join("");
    const h = S.hero, p = v.modParts;
    $("bt-party").innerHTML = ico("gauge-health") + "Health <b>" + h.health + "/" + h.healthMax + "</b> · Soldiers <b>" + h.soldiers + "</b>" + (h.gear.armor ? " · Armor blocks left <b>" + v.armorLeft + "</b>" : "") + " · each lost round costs " + v.loss + " (soldiers first)";
    const done = v.done;
    $("bt-odds").innerHTML = done || v.defChoice ? "" : "Next roll: 2d6 + Might " + p.might + (p.soldiers ? " + soldiers " + p.soldiers : "") + (p.bonus ? " + 1 blessing" : "") + (p.penalty ? " − 1 tired" : "") + (p.boat ? " − 1 by boat" : "") + (v.opposed ? " vs " + (d.dice === 2 ? "2d6" : "1d6") + " + " + d.mod : " · need " + v.need + "+ on the dice") + " · <b>" + Math.round(v.pct * 100) + "%</b>";
    const ban = $("bt-banner");
    if (done) {
      ban.className = "banner " + (done.end === "won" ? "win" : "lose");
      ban.textContent = done.end === "won" ? "The tile is yours!" : done.end === "retreated" ? "You broke off the attack." : S.over || S.players[S.cur].eliminated ? "You have fallen." : "Beaten back.";
      $("bt-gains").innerHTML = done.gains.map(g => '<li class="ok">' + escapeHtml(g) + "</li>").concat(done.losses.map(g => '<li class="bad">' + escapeHtml(g) + "</li>")).join("");
    } else { ban.className = "banner hidden"; $("bt-gains").innerHTML = ""; }
    $("btn-battle-roll").classList.toggle("hidden", !!done || v.defChoice); $("btn-battle-roll").disabled = !v.canRoll;
    $("btn-battle-roll").textContent = v.round === 0 ? (v.mode === "empty" ? "Roll" : "Roll round 1") : "Press on — roll round " + (v.round + 1);
    $("btn-battle-retreat").classList.toggle("hidden", !!done || !v.canRetreat);
    $("btn-battle-close").classList.toggle("hidden", !done);
    const dcx = $("bt-defchoice"); dcx.classList.toggle("hidden", !v.defChoice);
    if (v.defChoice) {
      const opts = G.defRetreatTiles();
      $("bt-def-text").innerHTML = "<b>" + G.playerLabel(d.di) + "</b>: " + escapeHtml(d.name) + " lost the round. Hold the tile, or retreat" + (opts.length ? " to a tile of yours next door" : " (nowhere to go)") + "?";
      $("btn-def-retreat").disabled = !opts.length;
    }
  }
  $("btn-def-hold").onclick = () => { const r = G.defenderChoice("hold"); if (!r.ok) toast(r.reason); render(); renderBattle(false); };
  $("btn-def-retreat").onclick = () => { const r = G.defenderChoice("retreat"); if (!r.ok) toast(r.reason); render(); renderBattle(false); };

  title();
})();
