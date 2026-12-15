/* Hex Conquest — Milestone 1–2 data. Rules values live here so they can be tuned without touching game code. */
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
      classAbility: "Warrior: starts with the +1 Might weapon. Wins combat ties.",
      twist: "Smith: weapons and armor cost 1 gold less. (Shop arrives in Milestone 3.)"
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
    heroAloneLosesHealth: true, herbHeal: 2
  };

  return { TERRAIN, RES_LABEL, HOME, buildBoard, HEROES, MISSIONS, RULES };
})();
