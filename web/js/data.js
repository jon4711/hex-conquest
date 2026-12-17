/* Hex Conquest — Milestone 1–8 data. Rules values live here so they can be tuned without touching game code. */
window.HCData = (function () {
  const TERRAIN = {
    forest:   { name: "Forest",           img: "assets/tiles/forest.webp",   rough: true,  defBonus: 1, resource: ["lumber"],        resLabel: "Lumber" },
    plains:   { name: "Plains / Farmland", img: "assets/tiles/plains.webp",  rough: false, resource: ["food"],          resLabel: "Food" },
    mountain: { name: "Mountain",         img: "assets/tiles/mountain.webp", rough: true,  defBonus: 1, resource: ["stone", "ore"],  resLabel: "Stone or ore" },
    river:    { name: "Lake / River",     img: "assets/tiles/river.webp",    rough: false, resource: ["water"],         resLabel: "Water", water: true },
    hills:    { name: "Hills",            img: "assets/tiles/hills.webp",    rough: true,  defBonus: 1, resource: ["soldier"],       resLabel: "1 soldier" },
    desert:   { name: "Desert / Badlands", img: "assets/tiles/desert.webp",  rough: false, resource: ["gold", "gems"],  resLabel: "Gold or gems", extraWater: 1 },
    swamp:    { name: "Swamp",            img: "assets/tiles/swamp.webp",    rough: true,  resource: ["herbs"],         resLabel: "Herbs", sickness: true },
    ruins:    { name: "Ruins",            img: "assets/tiles/ruins.webp",    rough: false, resource: [],                resLabel: "Hero or artifact (from its mission)" },
    fortress: { name: "The King's Fortress", img: "assets/tiles/fortress.webp", rough: false, resource: [],             resLabel: "—" }
  };

  const RES_LABEL = { lumber: "Lumber", water: "Water", stone: "Stone", ore: "Ore", food: "Food", gold: "Gold", gems: "Gems", herbs: "Herbs" };

  // Board: 37 hexes, axial coords (q, r), radius 3, flat-top. Center = fortress.
  // Pre-laid for Milestone 1 (the tile draft comes in Milestone 8). Fixed seed so every game uses the same board.
  const HOME = "0,3";
  const FIXED = { "0,0": "fortress", "0,3": "plains", "0,2": "forest", "1,2": "plains", "-1,3": "desert" };
  const COUNTS = { forest: 6, plains: 6, mountain: 5, river: 5, hills: 4, desert: 4, swamp: 3, ruins: 3 };

  function mulberry32(a) { return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  function buildBoard() {
    const coords = [];
    for (let q = -3; q <= 3; q++) for (let r = -3; r <= 3; r++) { const s = -q - r; if (Math.max(Math.abs(q), Math.abs(r), Math.abs(s)) <= 3) coords.push([q, r]); }
    const pool = [];
    const counts = Object.assign({}, COUNTS);
    Object.keys(FIXED).forEach(k => { const t = FIXED[k]; if (counts[t] !== undefined) counts[t]--; });
    Object.keys(counts).forEach(t => { for (let i = 0; i < counts[t]; i++) pool.push(t); });
    const rnd = mulberry32(2026);
    for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); const x = pool[i]; pool[i] = pool[j]; pool[j] = x; }
    const board = {};
    coords.forEach(([q, r]) => {
      const key = q + "," + r;
      const ring = Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r));
      board[key] = { q, r, ring, t: FIXED[key] || pool.pop() };
    });
    return board;
  }

  // Classes (rulebook "Classes"): class stat starts at 2, the others at 1. Every hero of a class gets its ability.
  const CLASSES = {
    Warrior:   { stat: "might",      weapon: 1,   ability: "Warrior: starts with the +1 Might weapon. Wins combat ties." },
    Ranger:    { stat: "endurance",               ability: "Ranger: no extra +1 AP for entering Forest or Hills (Fatigue still applies)." },
    Diplomat:  { stat: "wits",                    ability: "Diplomat: on a check made to recruit a hero, a miss by 1 still counts as a success." },
    Commander: { stat: "leadership", soldiers: 3, ability: "Commander: starts with 3 soldiers." }
  };
  const base = cls => { const s = { might: 1, wits: 1, endurance: 1, leadership: 1 }; s[CLASSES[cls].stat] = 2; return s; };
  const hero = (id, name, cls, pron, blurb, file, twistKey, twist, extra) => Object.assign({
    id, name, cls, pron, blurb, portrait: "assets/heroes/" + file + ".webp", stats: base(cls), weaponMight: CLASSES[cls].weapon || 0,
    classAbility: CLASSES[cls].ability, twistKey, twist }, extra || {});
  // The eight pre-made heroes (rulebook "Pre-made heroes"), one male and one female per class, each with a personal twist.
  const HEROES = {
    garrick: hero("garrick", "Garrick Stoneforge", "Warrior", "his", "A scarred ex-gladiator.", "garrick-stoneforge", "pitfighter", "Pit Fighter: +1 Might in any fight with no soldiers with him."),
    brynn:   hero("brynn", "Brynn Ashmantle", "Warrior", "her", "A blacksmith’s daughter.", "brynn-ashmantle", "smith", "Smith: weapons and armor cost 1 gold less in the town shop.",
                  { discount: { weapon: 1, armor: 1 } }),
    rowan:   hero("rowan", "Rowan Hale", "Ranger", "his", "A borderlands tracker.", "rowan-hale", "tracker", "Tracker: once per turn, look at the top mission card before entering a tile."),
    lira:    hero("lira", "Lira Thornwood", "Ranger", "her", "A huntress raised by forest folk.", "lira-thornwood", "forager", "Forager: +1 Food the first time she enters a Forest tile each turn."),
    cassian: hero("cassian", "Cassian Vey", "Diplomat", "his", "A merchant prince.", "cassian-vey", "haggler", "Haggler: buys market resources for 1 gold instead of 2.", { marketBuy: 1 }),
    elowen:  hero("elowen", "Elowen March", "Diplomat", "her", "A former royal envoy.", "elowen-march", "court", "Court Secrets: +2 on fights against the king’s ring or fortress.", { kingFightBonus: 2 }),
    torvald: hero("torvald", "Torvald Reyne", "Commander", "his", "An exiled general.", "torvald-reyne", "veteran", "Veteran: ignores the first soldier loss in each fight."),
    kestra:  hero("kestra", "Kestra Vane", "Commander", "her", "A rebel captain.", "kestra-vane", "militia", "Militia Captain: hires soldiers for 2 gold instead of 3.", { soldierPrice: 2 }),
    // Recruited heroes (Hard missions H2, H3, H5; names are placeholders in the rulebook). Class ability only, no personal twist.
    rhea: hero("rhea", "Rhea Flint", "Commander", "her", "The captain of the besieged holdfast.", "../portraits/custom-warrior-f", null, null, { recruit: true }),
    kael: hero("kael", "Kael Ashen", "Warrior", "his", "A famed wandering champion.", "../portraits/custom-warrior-m", null, null, { recruit: true }),
    dara: hero("dara", "Dara Voss", "Ranger", "her", "A lieutenant who left the king’s service.", "../portraits/custom-ranger-f", null, null, { recruit: true })
  };
  // The 12-card rare item deck (rulebook Appendix B). 15 gold each when a town offers one.
  const rare = (id, name, file, slot, type, text, short, gear) => ({ id, name, art: "assets/cards/rare-" + file + ".webp", slot, type, text, short, gear: gear || null });
  const RARE = {
    stormcaller: rare("stormcaller", "Stormcaller Blade", "stormcaller-blade", "weapon", "Weapon", "+3 Might.", "+3 Might", { n: 3 }),
    crownbreaker: rare("crownbreaker", "Crown-Breaker Hammer", "crown-breaker-hammer", "weapon", "Weapon", "+2 Might, and +2 more when attacking the king’s ring or fortress.", "+2 Might; +2 more vs the king’s ring or fortress", { n: 2, kingBonus: 2 }),
    wardens: rare("wardens", "Warden’s Plate", "wardens-plate", "armor", "Armor", "Blocks 3 losses per fight.", "Blocks 3 losses per fight", { n: 3 }),
    cloak: rare("cloak", "Ranger’s Cloak", "rangers-cloak", "armor", "Armor", "Blocks 1 loss per fight; rough terrain costs no extra AP and adds no Fatigue.", "Blocks 1 loss; rough terrain: no extra AP, no Fatigue", { n: 1, rough: true }),
    banner: rare("banner", "Banner of the Lost Legion", "banner-of-the-lost-legion", "trinket", "Trinket", "+2 Leadership; soldiers roll +1 when the hero isn’t with them.", "+2 Leadership; units roll +1 without the hero", { kind: "leadership", n: 2, banner: true }),
    waterskin: rare("waterskin", "Endless Waterskin", "endless-waterskin", "trinket", "Trinket", "Moving never uses water.", "Moving never uses Water", { kind: null, n: 0, waterskin: true }),
    lens: rare("lens", "Sage’s Lens", "sages-lens", "trinket", "Trinket", "+2 Wits; once per turn you may redraw a mission card.", "+2 Wits; redraw a mission once a turn", { kind: "wits", n: 2, lens: true }),
    satchel: rare("satchel", "Bottomless Satchel", "bottomless-satchel", "trinket", "Trinket", "Food drops only every other turn.", "Food drops only every other turn", { kind: null, n: 0, satchel: true }),
    ferryman: rare("ferryman", "Ferryman’s Coin", "ferrymans-coin", "use", "One use", "The hero’s party crosses one water tile with no boat.", "Cross one water tile with no boat"),
    scroll: rare("scroll", "Scroll of Return", "scroll-of-return", "use", "One use", "Teleport the hero to any town you own.", "Teleport to a town you own"),
    horn: rare("horn", "War Horn", "war-horn", "use", "One use", "Ignore the Leadership cap on soldiers for one fight.", "No Leadership cap for one fight"),
    phoenix: rare("phoenix", "Phoenix Feather", "phoenix-feather", "use", "One use", "When the hero would drop to 0 Health, restore to full instead.", "At 0 Health: back to full")
  };
  // Win modes (rulebook "Winning & Alternate Modes").
  const MODES = {
    default: { name: "Overthrow the king", text: "Overthrow the king and hold at least 19 of the 36 tiles." },
    king: { name: "Become king", text: "Overthrow the king, then still hold the fortress at the start of your next turn." },
    all: { name: "Control all tiles", text: "Hold all 36 tiles." }
  };

  const PREMADE = ["garrick", "brynn", "rowan", "lira", "cassian", "elowen", "torvald", "kestra"];
  const RECRUIT_IDS = { "Rhea Flint": "rhea", "Kael Ashen": "kael", "Dara Voss": "dara" };
  // The six approved make-your-own portraits (art/ui/portraits).
  const PORTRAITS = ["custom-warrior-f", "custom-warrior-m", "custom-ranger-f", "custom-mage-f", "custom-mage-m", "custom-healer-m"].map(k => ({ key: k, src: "assets/portraits/" + k + ".webp" }));

  const MISSIONS = {
    E1: {
      id: "E1", title: "The Hungry Goat", tier: "Easy", type: "Combat", challenge: 7, xp: 1,
      art: "assets/cards/the-hungry-goat.webp",
      text: "A wild goat has been eating the villagers’ gardens at night. Kill the goat.",
      resolution: "Combat check vs 7 (single roll): 2d6 + Might, +1 per soldier.",
      success: "Claim the tile (terrain resource) and 1 XP. The locals also give you a little food (+1).",
      failure: "Lose a soldier first, or 1 Health if you have none. Gain 1 Fatigue. The tile stays unclaimed.",
      onSuccess: { food: 1 }, onFailure: { loss: 1, fatigue: 1 }
    }
  };

  const RULES = {
    gaugeBase: 6, startGold: 3, apBase: 4, apEndurance4: 5,
    unownedMoveAP: 1, ownedMovesPerAP: 2, roughExtraAP: 1, missionAP: 2,
    roughFatigueEnduranceImmune: 3, fatiguePenaltyAt: 4, swampCheck: 7,
    playerColor: "#e0383e", kingColor: "#f2c14e",
    // Milestone 2
    homeGold: 1, foodDropPerTurn: 1, hungerDamage: 1, hungerStacks: true,   // Food 0 and Water 0 each cost 1 Health per upkeep
    restFatigue: 2, restAP: 1,
    kingAttackBonus: 3, kingReclaimBonus: 7, emptyDefense: 4, ringTroops: 4, refillEveryTurns: 2, // king rolls 1d6+3; empty tile defends 4; ring refills every 2 turns
    heroAloneLosesHealth: true, herbHeal: 2,
    // Milestone 3: the town shop (all prices in whole gold, straight from the rulebook)
    structureDefense: 2,                                   // any tile with a structure is +2 harder to take
    xpCost: 3,                                             // Milestone 4: 3 XP raises a stat by 1 or unlocks Pathfinder
    // Milestone 5: detached units, garrison fights, buildings (straight from the rulebook)
    unitAP: 2, garrisonTarget: 7, buildAP: 1, houseLeadership: 1,
    // Milestone 6: the ring and the king
    ringTarget: 14, kingTarget: 20, kingPerRing: 2, kingMinSoldiers: 5, hardLoss: 2, hardXP: 3, boatAttackPenalty: 1, winTiles: 19,
    recruitAP: 3, customBonusPoints: 2,
    rarePrice: 15, rareOn: 6, pvpEmptyTarget: 7, pvpLoss: 1, cityTarget: 16, cityLoss: 2, cityMinSoldiers: 5, handSize: 6, maxPlayers: 6, // M8
    pvpXP: { empty: 1, defended: 2, city: 3 }, // M7: a hero who joins you has 3 AP a turn; make-your-own heroes get 2 bonus points (no more than 1 per stat)
    build: { watchtower: { def: 2 }, fortress: { def: 4, hire: 2 } },
    shop: { water: 1, food: 1, herbs: 2, inn: 2, soldier: 3, hirePerTownPerTurn: 2, sellOldGear: 1, marketSell: 1, marketGemSell: 3, marketBuy: 2 }
  };

  // Player colours (rulebook: red, white, blue, black, green, purple). hex = flag/border colour, glow = border stroke, halo = border glow.
  const COLORS = {
    red:    { name: "Red",    hex: "#e0383e", glow: "#e0383e", halo: "#e0383e", ink: "#ffffff" },
    white:  { name: "White",  hex: "#f2f2f2", glow: "#f2f2f2", halo: "#f2f2f2", ink: "#1c1c22" },
    blue:   { name: "Blue",   hex: "#3b78e7", glow: "#3b78e7", halo: "#3b78e7", ink: "#ffffff" },
    black:  { name: "Black",  hex: "#2a2a33", glow: "#15151a", halo: "#a9aec6", ink: "#ffffff" },
    green:  { name: "Green",  hex: "#2fa84f", glow: "#2fa84f", halo: "#2fa84f", ink: "#ffffff" },
    purple: { name: "Purple", hex: "#8a4fd0", glow: "#8a4fd0", halo: "#8a4fd0", ink: "#ffffff" }
  };

  // Gear: two tiers per slot (5 gold, 10 gold). Trinkets are +Wits or +Leadership.
  const GEAR = {
    weapon:  [{ n: 1, price: 5, label: "+1 Might" }, { n: 2, price: 10, label: "+2 Might" }],
    armor:   [{ n: 1, price: 5, label: "Blocks 1 loss" }, { n: 2, price: 10, label: "Blocks 2 losses" }],
    trinket: [{ kind: "wits", n: 1, price: 5, label: "+1 Wits" }, { kind: "leadership", n: 1, price: 5, label: "+1 Leadership" },
              { kind: "wits", n: 2, price: 10, label: "+2 Wits" }, { kind: "leadership", n: 2, price: 10, label: "+2 Leadership" }]
  };
  const SLOT_LABEL = { weapon: "Weapon", armor: "Armor", trinket: "Trinket" };

  // Structures (Milestone 3). The home town plus 2 more towns and 3 campsites start as yours with no mission.
  // Pre-laid for now (the player placing them is Milestone 8): unowned, not ring 1, not Ruins, not water, spread around the board.
  const STRUCTURES = { "-2,3": "town", "-3,1": "town", "-1,3": "camp", "3,0": "camp", "2,-3": "camp" };
  const STRUCT = {
    home: { name: "Home Town", short: "Home Town", art: "assets/buildings/home-town.webp", w: 359, h: 338, show: 156 },
    town: { name: "Town",      short: "Town",      art: "assets/buildings/town.webp",      w: 358, h: 232, show: 128 },
    camp: { name: "Campsite",  short: "Camp",      art: "assets/buildings/campsite.webp",  w: 355, h: 284, show: 122 }
  };
  // Milestone 5: the buildings a player builds. slot "s" = the tile's one structure, "p" = its one production building.
  const BUILD = {
    house:      { name: "House",       cost: { lumber: 2 },           slot: "s", effect: "+1 Leadership cap (soldiers in your party)" },
    boat:       { name: "Boat",        cost: { lumber: 2 },           slot: "s", shore: true, effect: "Your hero (alone) can cross water" },
    bridge:     { name: "Bridge",      cost: { lumber: 2, stone: 1 }, slot: "s", water: true, effect: "Soldiers and your hero's army cross this water" },
    watchtower: { name: "Watchtower",  cost: { lumber: 2, stone: 2 }, slot: "s", effect: "+2 defense here and on the tiles next to it" },
    mine:       { name: "Mine",        cost: { lumber: 2, stone: 1 }, slot: "p", terrain: "mountain", effect: "+1 stone or ore each upkeep" },
    lumber:     { name: "Lumber camp", cost: { lumber: 2, stone: 1 }, slot: "p", terrain: "forest", effect: "+1 lumber each upkeep" },
    fortress:   { name: "Fortress",    cost: { stone: 4, ore: 2 },    slot: "s", effect: "+4 defense here; resting fully heals; hire 2 soldiers a turn" }
  };
  Object.assign(STRUCT, {
    house:      { name: "House",       short: "House",      art: "assets/buildings/house.webp",       w: 312, h: 358, show: 92 },
    boat:       { name: "Boat",        short: "Boat",       art: "assets/buildings/boat.webp",        w: 352, h: 305, show: 104 },
    bridge:     { name: "Bridge",      short: "Bridge",     art: "assets/buildings/bridge.webp",      w: 358, h: 286, show: 132 },
    watchtower: { name: "Watchtower",  short: "Tower",      art: "assets/buildings/watchtower.webp",  w: 160, h: 358, show: 56 },
    fortress:   { name: "Fortress",    short: "Fortress",   art: "assets/buildings/fortress.webp",    w: 356, h: 353, show: 136 },
    mine:       { name: "Mine",        short: "Mine",       art: "assets/buildings/mine.webp",        w: 359, h: 355, show: 92 },
    lumber:     { name: "Lumber camp", short: "Lumber",     art: "assets/buildings/lumber-camp.webp", w: 359, h: 295, show: 98 }
  });
  // Other building pieces (used from Milestone 5 on, plus the soldiers piece for stationed soldiers).
  const PIECES = {
    soldiers:   { art: "assets/buildings/soldiers.webp",   w: 358, h: 245, show: 86 },
    unexplored: { art: "assets/buildings/unexplored.webp", w: 357, h: 327, show: 100 }
  };

  return { TERRAIN, RES_LABEL, HOME, buildBoard, COUNTS, RARE, MODES, HEROES, CLASSES, PREMADE, RECRUIT_IDS, PORTRAITS, MISSIONS, RULES, COLORS, GEAR, SLOT_LABEL, STRUCTURES, STRUCT, PIECES, BUILD };
})();
