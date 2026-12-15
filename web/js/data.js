/* Hex Conquest — Milestone 1–6 data. Rules values live here so they can be tuned without touching game code. */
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

  const HEROES = {
    brynn: {
      id: "brynn", name: "Brynn Ashmantle", cls: "Warrior", blurb: "A blacksmith’s daughter.",
      portrait: "assets/heroes/brynn-ashmantle.webp",
      stats: { might: 2, wits: 1, endurance: 1, leadership: 1 },
      weaponMight: 1, // Warriors start with the +1 Might weapon (5-gold tier)
      discount: { weapon: 1, armor: 1 }, // Smith twist: weapons and armor cost 1 gold less
      classAbility: "Warrior: starts with the +1 Might weapon. Wins combat ties.",
      twist: "Smith: weapons and armor cost 1 gold less in the town shop."
    }
  };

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
    kingAttackBonus: 3, emptyDefense: 4, ringTroops: 4, refillEveryTurns: 2, // king rolls 1d6+3; empty tile defends 4; ring refills every 2 turns
    heroAloneLosesHealth: true, herbHeal: 2,
    // Milestone 3: the town shop (all prices in whole gold, straight from the rulebook)
    structureDefense: 2,                                   // any tile with a structure is +2 harder to take
    xpCost: 3,                                             // Milestone 4: 3 XP raises a stat by 1 or unlocks Pathfinder
    // Milestone 5: detached units, garrison fights, buildings (straight from the rulebook)
    unitAP: 2, garrisonTarget: 7, buildAP: 1, houseLeadership: 1,
    // Milestone 6: the ring and the king
    ringTarget: 14, kingTarget: 20, kingPerRing: 2, kingMinSoldiers: 5, hardLoss: 2, hardXP: 3, boatAttackPenalty: 1, winTiles: 19,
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

  return { TERRAIN, RES_LABEL, HOME, buildBoard, HEROES, MISSIONS, RULES, COLORS, GEAR, SLOT_LABEL, STRUCTURES, STRUCT, PIECES, BUILD };
})();
