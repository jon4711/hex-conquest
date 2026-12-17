# Hex conquest game (working title TBD) — design notes (append-only)

## 2026-12-03 — Jon's original pitch
- "D&D meets Catan and Risk." Single or multiplayer.
- Board: 37 hexes in a large hexagon (rings 1+6+12+18). Center hex = tyrant king's fortress.
- Phase 1 (setup): players take turns placing hex tiles anywhere; each player's FIRST tile is their start/home town. Tactical: block rivals (e.g., rough terrain in front of them) or grab good resources.
- Each tile = a resource + a challenge.
- Water: vital for movement (move 1 tile at a time; run out of water -> stranded and can die), but water tiles can't be crossed without a boat.
- After all tiles are laid: each player places 2 more towns + 3 campsites. Towns and camps let you rest and refill stats (water, hunger, fatigue); towns also let you buy things.
- Phase 2 (play): each tile has a story/mission to overcome to claim it (simple to complex, e.g., kill the garden-eating mountain goat; lead 10 soldiers from the sheriff against bandits).
- Claimed tiles give resources: lumber (houses, boats), water (mobility), stone (your own fortress), soldiers. Sometimes a hero joins you.
- Win (default): overthrow the king AND control the majority of tiles. Alt modes: game ends when someone becomes king, or when someone controls all tiles.
- Related bookmark: AI dungeon master idea (TV cast co-op). Not pixel art for D&D-style projects.

## 2026-12-03 — Jon's answers (round 1)
1. Tiles are DRAFTED by hand (forces players into a strategy).
2. Missions: both. Simple ones (goat) = combat dice roll. Complex ones = a series of choices (e.g., whether a hero joins you).
3. PvP: yes, direct conflict. Also temporary alliances, trading, and bargaining between players.
4. King: fixed boss. Troops occupy the 6 tiles surrounding the center; they are replaced every other turn. To neutralize, take all 6 essentially at once, OR punch through 1-2 of them with a focused force to reach the king.
5. Player = hero with stats; amassed soldiers act as separate units under the player's orders (hero on one side of the map, a unit taking tiles elsewhere).
6. Format: digital first, castable to TV (likely "castle" = castable). Physical version someday.

## 2026-12-03 — Jon's answers (round 2)
1. Drafting: pass hands, ALTERNATING between players, until all 36 selectable tiles are laid (only the center king's fortress is fixed). The king's 6-ring tiles are chosen/placed by players like any other; they're just occupied by the king's troops.
2. Action points + survival costs: approved. Moving through tiles you control costs about half the resources.
3. Hero vs units: only the hero does complex story missions; units are a force multiplier — the hero can't take a city alone.

## 2026-12-03 — Jon's answers (round 3)
- Holding tiles: approved (unguarded claimed tiles are easier for rivals to take).
- Building: approved (lumber -> boats/houses, stone -> fortress). More terrain-specific resources still to be designed.
- Multiplayer: couch co-op is fine; build SINGLE-PLAYER first (vs AI rivals), since Jon may not have players initially.

## 2026-12-03 — Jon's answers (round 4)
- Solo mode needs NO AI rival: the board itself is the opponent (every tile has its own unique challenge). Solo = you vs the board and the king.
- Terrains approved: Forest (lumber), Mountain (stone + ore), Lake/River (water; boat to cross), Plains/Farmland (food), Hills (soldiers/recruits), Desert/Badlands (gold/gems; drains water), Swamp (herbs/medicine; sickness), Ruins (hero/artifact chance; hardest story missions).

## 2026-12-03 — Solo setup rule
- Solo draft: draw 6 tiles at a time; all 6 must be placed before drawing the next 6 (36 tiles = 6 hands). Solo pressure mechanic (turn limit vs. growing king) still open.

## 2026-12-03 — Solo pressure rule
- At the end of each turn, the king's ring troops attack any player-owned tiles adjacent to the ring. Goal: force the player to build a large army before approaching; the final showdown must be deliberate and strategic.

## 2026-12-04 — Hero system (approved, keep SIMPLE)
- Design principle: keep everything as simplified as possible; lots of systems already.
- Survival gauges: Water (movement; 0 = stranded, lose health), Food (drains per turn; low = weaker rolls), Fatigue (rises with moving/fighting; max = must rest/lose actions), Health (fights/hazards; herbs heal; 0 = run over or respawn at home at a cost — TBD).
- Core stats: Might (combat + leading soldiers), Wits (story missions/choices), Endurance (bigger gauges, less terrain fatigue), Leadership (soldier cap + bonus).
- Growth: XP from tiles/missions -> raise stats or unlock perks (e.g., Pathfinder).
- Gear: weapon, armor, trinket slots (towns, ruins).
- Classes lean strategy: Warrior (Might), Ranger (Endurance), Diplomat (Wits), Commander (Leadership).
- Hero selection: pre-made heroes to choose from + a make-your-own hero option.

## 2026-12-04 — Pre-made heroes
- Approved for now (placeholders; Jon may rename): Bram Ironhide (Warrior, better start weapon, wins combat ties), Sela Thornwalk (Ranger, cheaper forest/hill movement), Corwin Vale (Diplomat, heroes more likely to join), Marta Greystone (Commander, starts with 3 soldiers).
- Plan: one male + one female hero per class = 8 pre-made heroes. Make-your-own = class + name + portrait + a few bonus stat points.

## 2026-12-04 — Combat (approved as placeholder; tune in playtesting)
- Hero rolls 2d6 + Might; +1 per soldier (up to Leadership cap). Unit without hero: 1d6 + soldier count.
- Challenge numbers: Easy 7, Medium 10, Hard 14, City/fortress 16+ (min 5 soldiers). King ~20; +2 per ring tile held.
- Win: claim tile, resources, XP, loot. Defending: stationed soldiers roll; empty tiles fall. Ring tiles hard (14+), refresh every other turn, attack adjacent player tiles each end of turn.
- Light terrain mods: defenders +1 in forest/hills/mountains; attackers -1 crossing river by boat.
- Jon's rule: losses come out of SOLDIERS before hero HEALTH (army wears down mid-fight; enables tactical retreat). Hero takes health damage only once no soldiers are left (or when fighting alone).
- Rounds: medium+ fights resolve in rounds; each missed round costs soldiers; between rounds the player may press on or retreat to an adjacent controlled tile. Easy fights stay a single roll.

## 2026-12-04 — Art style
- Reuse Kindred Codes hex tiles wherever possible. Other art in a similar illustrated style (not pixel art).
- Kindred Codes tile coverage (concept-art/tiles): Mountain=mountain; Lake/River=pond (no river yet); Plains=plains/meadow; Desert/Badlands=desert, badlands; Swamp=marsh. MISSING: Forest, Hills, Ruins, king's fortress (center). Extra KC tiles available: beach, canyon, hot-springs, lava-fields, storm-coast, volcano, wildfire-prairie.

## 2026-12-04 — Buildings & structures (proposed list + Jon's changes)
- Proposed: Campsite (3 free at setup; rest only), Town (home + 2 at setup; rest + shop/hire), House (lumber; soldier cap/recruits), Boat (lumber), Watchtower (lumber+stone; +2 defense to tile and neighbors), Fortress (lots of stone+ore; big defense, full heal, recruits), Mine/Lumber camp (doubles a tile's output).
- Jon: BOAT carries only the hero's party across water, NOT attached soldiers.
- Jon: add BRIDGE — built on a water tile; allows unimpeded movement across water for soldiers/armies.
- Open: can enemies destroy buildings, or do they change owner when a tile falls?
- Jon: captured buildings SWITCH to the new owner (not destroyed). Any tile with any structure is harder to take than a plain tile (suggested: +2 defense per structure tile; watchtower/fortress stack their own bonuses).
- Bridge suggestion: costs lumber + stone; whoever holds the water tile can use it.
- Approved: structure tiles get flat +2 defense; watchtower/fortress bonuses stack on top. Buildings list approved with Jon's boat/bridge changes.

## 2026-12-04 — Action points (approved)
- Hero: 4 AP/turn. Detached soldier units: 2 AP/turn each.
- Move into uncontrolled tile: 1 AP. Owned tiles: 1 AP buys up to 2 owned-tile moves; moving only 1 still costs a full AP (whole numbers only — Jon).
- Rough terrain (forest, hills, mountain, swamp): +1 AP to enter.
- Mission/attack: 2 AP. Build: 1 AP + resources. Rest in town/camp: 1 AP (refills water, food, fatigue). Shopping/hiring: free in town.
- Survival drain: 1 water per AP spent moving; food -1 at end of each turn; fatigue +1 per fight and per rough tile entered.
- Stat bonus idea: high Endurance grants +1 AP at a threshold; Ranger perk cheapens rough terrain.

## 2026-12-04 — Ownership visuals & player colors
- Digital: an owned tile's hex BORDER turns the owner's color (physical version would use a flag).
- Before setup, each player picks a color. Up to 6 players: red, white, blue, black, green, purple.
- Open: color for the king's troops/ring (should differ from all 6 — e.g., gold).
- Border style: soft glow rising as a short, low wall of light along each owned tile's edges (Jon corrected: "light wall", not an animated light walk). King color still open (gold suggested).
- King's troops/ring color: GOLD (approved).

## 2026-12-04 — Missions
- 36 pre-written missions, one per selectable tile: 18 easy, 12 moderate, 6 hard.
- Assigned by card draw (deck of mission cards). Open: draw timing (when tile is placed vs first entered) and whether missions are terrain-specific.
- Approved: mission card drawn when the player FIRST ENTERS a tile (surprise). Single shuffled deck; missions written to fit any terrain.
- 2026-12-04: Jon approved the 36-card mission draft (/workspace/hex-conquest/missions-draft.md) as-is.

## Town Shop (approved 2026-12-04)
Shopping is free (0 AP). All prices are whole gold.
- Supplies: Water refill to full 1g; Food ration (+1 Food) 1g; Healing herbs (+2 Health) 2g; Inn night 2g (clears all Fatigue, uses the 1 AP rest).
- Soldiers: 3g each, max 2 hired per town per turn.
- Gear (2 tiers): Weapon +1 Might 5g / +2 Might 10g. Armor blocks 1 loss per fight 5g / 2 losses 10g. Trinket +1 Wits or Leadership 5g / +2 10g.
- Market: sell any resource for 1g (gems 3g); buy any resource for 2g.
- Campsites sell only water and food.

## Rare Items (approved 2026-12-04)
- When the hero enters a town, roll 1d6; on a 6 the town offers one rare item that visit, drawn from the 12-card rare deck, price 15g.
- Rare items can also be mission rewards (Ruins tiles, hard missions).
- Card list: see rare-items-draft.md.
- Rare deck approved as drafted (2026-12-04).

## Turn Sequence (approved 2026-12-04)
Multiplayer: each player takes a full turn in order; the king acts at the end of every player's turn.
1. Upkeep: each owned tile produces 1 of its resource (+1 with Mine/Lumber camp); home town also produces 1 gold; hero Food -1; every other round the king refills his ring troops.
2. Actions (any order, can alternate): hero up to 4 AP, each detached unit up to 2 AP. Hero entering an unowned tile draws a mission; completing it claims the tile. Attacks, building, resting at normal AP costs. Shopping, trading, alliances free in towns.
3. King's attack: each ring tile the king holds attacks each adjacent owned tile. Ring rolls 1d6+3 vs tile defense (2d6 if hero or soldiers present, plus terrain/structure bonuses). King wins: lose 1 soldier there, or the tile if empty.
4. End of turn: pass to next player.
- Starvation/thirst: hero loses 1 Health per turn while Food or Water is at 0; can't enter an unowned tile with 0 Water.
- Fatigue: at 4+ Fatigue the hero takes -1 on all rolls until resting.

## Soldiers Taking Tiles Without the Hero (approved 2026-12-04)
- Unaccompanied soldiers entering an unowned tile draw no mission; they fight an Easy garrison (1d6 + soldier count vs 7). Win: claim the tile. Lose: take losses and fall back.
- The tile gets an "unexplored" marker. The hero's first visit draws its mission for the reward only; failing it doesn't lose the tile.
- Ruins and cities can't be claimed by soldiers alone.

## 2026-12-04 — Open questions resolved (approved)
Jon reviewed the 36 Open Questions in the rulebook draft and approved the following.

- Accept the suggested defaults for every open question except #5 (hero Health at 0). Those defaults are now official rules.
- **#5 (changed):** If your starting hero dies (Health reaches 0), the game ends. Solo: game over (loss). Multiplayer: that player is eliminated; their tiles become unowned; buildings on those tiles stay but are unowned; remaining players continue. Only the player's starting hero counts. A recruited second hero who dies is simply removed. Phoenix Feather still restores the hero to full Health instead of dying.
- **New rule — saved custom heroes:** Each player can save a custom hero on their device. A saved hero keeps name, class, portrait, and bonus point picks. At the start of each new game they begin at the normal starting stats like every other hero, plus their saved bonus picks. XP, gear, perks, and gold reset every game.

Official values now in the rulebook (the accepted defaults, plus the death rule and saved-hero rule above) include: starting 3 gold and no other stockpile; gauges base max 6 (Water/Food/Fatigue +1 per Endurance); class stat 2, others 1; Leadership cap 3 + Leadership; 2 custom bonus points (no more than 1 per stat); Easy/Moderate/Hard XP 1/2/3, 3 XP to raise a stat or unlock a perk, Pathfinder perk; Fatigue max 6 (at 6, no move/mission/attack until rest); no low-Food roll penalty; free rest refills Water/Food and removes 2 Fatigue, inn (2g) clears all Fatigue; terrain counts 6 Forest, 6 Plains/Farmland, 5 Mountain, 5 Lake/River, 4 Hills, 4 Desert/Badlands, 3 Swamp, 3 Ruins; Mountain and Desert owner chooses 1 resource; Hills produce 1 soldier; Desert +1 Water to enter; Swamp Endurance vs 7 or +1 Fatigue; multiplayer draft deals 6, place 1 and pass, tiles must touch the board, random start player; extra 2 towns + 3 campsites go on unowned non-fortress, non-ring, non-Ruins tiles and start owned with no mission; no solo turn limit; building costs House 2 lumber, Boat 2 lumber, Bridge 2 lumber + 1 stone, Watchtower 2 lumber + 2 stone, Mine/Lumber camp 2 lumber + 1 stone, Fortress 4 stone + 2 ore; House +1 Leadership cap; Fortress +4 defense (stacking to +6), full heal on rest, +2 hires/turn; build only on owned tiles, Lumber camp on Forest, Mine on Mountain, at most one production building and one other structure; empty tiles defend ring attacks with a fixed 4 plus bonuses; king refills after every 2 full rounds, 4 troops per full ring tile, taken ring tiles stay yours; fight the king by holding all 6 ring tiles or punching through 1–2 and attacking the same turn, only from an owned adjacent tile, challenge 20+2 per remaining ring tile, min 5 soldiers; a city is a tile with a Town; PvP costs 2 AP (empty tile vs 7 plus bonuses; occupied is opposed rolls, Moderate losses); trade and alliances in towns, break takes effect at the start of the breaker's next turn; alternate "become king" win if you still hold the fortress at the start of your next turn after overthrowing him; majority is 19 of 36 selectable tiles; failed soldier garrison costs 1 soldier and a retreat; "a little" = 1, moderate gold / camp gold = 3; unsold rare items shuffle back, bought items leave the deck, one-use items leave after use; one gear item per slot, old gear sold for 1g or discarded; joined heroes have 3 AP and usual starting gauges; Endurance raises Water/Food/Fatigue max, at 3+ no rough Fatigue, at 4+ the hero has 5 AP; Bram starts with the +1 Might weapon; Sela ignores extra AP on Forest/Hills; play the four written pre-made heroes plus make-your-own until the other four exist; at 0 Water the hero may still move on owned tiles and still loses 1 Health per turn.

## Pre-made Heroes (approved 2026-12-04; replaces Bram/Sela/Corwin/Marta placeholders)
Class abilities unchanged (Warrior: starts with +1 Might weapon, wins combat ties; Ranger: no extra AP on Forest/Hills; Diplomat: recruit check missed by 1 still succeeds; Commander: starts with 3 soldiers). Each hero adds one personal twist:
- Warrior: Garrick Stoneforge (M), scarred ex-gladiator. Pit Fighter: +1 Might in any fight with no soldiers with him.
- Warrior: Brynn Ashmantle (F), blacksmith's daughter. Smith: weapons and armor cost 1 gold less.
- Ranger: Rowan Hale (M), borderlands tracker. Tracker: once per turn, look at the top mission card before entering a tile.
- Ranger: Lira Thornwood (F), huntress raised by forest folk. Forager: +1 Food the first time she enters a Forest tile each turn.
- Diplomat: Cassian Vey (M), merchant prince. Haggler: buys market resources for 1 gold instead of 2.
- Diplomat: Elowen March (F), former royal envoy. Court Secrets: +2 on fights against the king's ring or fortress.
- Commander: Torvald Reyne (M), exiled general. Veteran: ignores the first soldier loss in each fight.
- Commander: Kestra Vane (F), rebel captain. Militia Captain: hires soldiers for 2 gold instead of 3.
Make-your-own heroes get the class ability only (no personal twist).

## 2026-12-05 — Card art
Card illustrations for the approved rare-item deck and the 36-card mission deck (rulebook Appendix A / missions-draft.md). 3:4 portraits, no text in the art. Item cards are still-life hero objects on a consistent warm studio ground; mission cards are painterly story scenes. Recruits Rhea Flint (H2), Kael Ashen (H3), and Dara Voss (H5) appear on their mission cards.

Rare items (12), in `/workspace/hex-conquest/art/cards/rare-items/`:
stormcaller-blade.png, crown-breaker-hammer.png, wardens-plate.png, rangers-cloak.png, banner-of-the-lost-legion.png, endless-waterskin.png, sages-lens.png, bottomless-satchel.png, ferrymans-coin.png, scroll-of-return.png, war-horn.png, phoenix-feather.png.

Missions (36), in `/workspace/hex-conquest/art/cards/missions/`:
the-hungry-goat.png, the-lone-wolf.png, the-toll.png, the-stolen-cache.png, the-collapsed-path.png, the-raging-boar.png, the-lost-child.png, the-open-grave.png, the-stranded-travelers.png, the-nest.png, the-tainted-water.png, the-swarm.png, the-boastful-duelist.png, the-missing-livestock.png, the-beggars-warning.png, the-walking-effigy.png, the-panicked-beast.png, the-sick-hound.png, the-bandit-camp.png, the-disputed-claim.png, the-wounded-predator.png, the-sick-traveler.png, the-hulking-brute.png, the-hidden-shrine.png, the-deserters.png, the-hungry-pack.png, the-rival-company.png, the-cursed-heirloom.png, the-trolls-demand.png, the-restless-company.png, the-bandit-lords.png, the-besieged-holdfast.png, the-wandering-champion.png, the-ancient-guardian.png, the-officers-bargain.png, the-cursed-host.png.

Contact sheets (labeled grids matching the existing heroes/tiles sheets):
`/workspace/hex-conquest/art/rare-items-sheet.png`
`/workspace/hex-conquest/art/missions-sheet.png`
- 2026-12-05: Build plan approved (build-plan.md). Castable web app; defaults except: remaining 4 terrains use Kindred Codes plains/mountain/desert/marsh tiles (/workspace/monster-game/concept-art/tiles); custom heroes can pick a preset portrait or upload their own.

## 2026-12-15 — Milestone 1 built (the first playable turn)
- Built as a plain static web app in /workspace/hex-conquest/web (HTML/JS/CSS, no backend, not deployed). 1920x1080 stage scaled to fit any screen for Chrome tab-cast / AirPlay. Mouse and touch. No sound. Auto-saves to localStorage after every action.
- Art: forest, hills, river, ruins and fortress tokens cut from their square backgrounds; plains, mountain, desert and swamp use the Kindred Codes plains, mountain, desert and marsh tokens (already cut out). All exported as WebP (about 20–40 KB each). Tokens nest on a flat-top hex grid drawn back-to-front.
- Scope: pre-laid fixed board (fortress center, king holds ring 1 in gold, home town on the front edge), Brynn Ashmantle as the one pre-made hero, AP + Water movement, and The Hungry Goat drawn on every unowned tile entered. Winning it claims the tile (red light-wall border), gives the terrain resource, 1 XP and +1 Food.
- Rulings made for M1 (change any of these):
  1. Challenge numbers are meet-or-beat (7 or more succeeds), matching the "16+" / "14+" wording.
  2. Fatigue max = 6 + Endurance (Endurance says it enlarges the Fatigue gauge). Lockout happens at that max; −1 on rolls at 4+.
  3. The Hungry Goat's failure Fatigue is on top of the normal +1 Fatigue for fighting (rulebook: "Extra failure costs are listed on the card"), so a failed goat fight costs 2 Fatigue and 1 Health.
  4. A failed mission can be retried on a later turn only, not the same turn. The hero stays on the tile and may leave.
  5. Owned-tile movement: the first owned move of a pair costs 1 AP + 1 Water; the very next owned move is free. Any other action resets it. Rough terrain still adds +1 AP (and Water) on owned tiles.
  6. "A little food" from a mission goes to the Food gauge; if the gauge is full it goes to the stockpile. Terrain resources always go to the stockpile; Hills give +1 soldier, Desert gold goes to Gold.
  7. Entering the king's ring tiles, the fortress, and Lake/River tiles is blocked in M1 (ring/fortress are Milestone 6; no boats yet). Ruins can be entered and draw the goat like any tile in M1, with no terrain resource.
  8. End Turn only refills AP. Upkeep (Food drop, production), resting, Health loss at 0 Water/Food, and the king's attack are Milestone 2.
  9. Swamp entry runs the Endurance check vs 7 (2d6 + Endurance).
- Pulled forward lightly: a Continue button on the title screen for the auto-save (the plan's section 3 says games auto-save; full resume and custom heroes stay in Milestone 7).

## 2026-12-15 — Milestone 2 built (a full solo turn loop)
- Added to /workspace/hex-conquest/web: End Turn now runs the king's attack, then upkeep, and shows both on a turn report (the player confirms it to begin the next turn). Rest at the home town (1 AP). Hunger/thirst damage. Threat markers (sword badge) on owned tiles next to the ring, and a troop count on ring tiles. Not deployed.
- Save format is now v2 (same localStorage key). M1 saves are migrated on load; unknown versions are ignored and the game starts fresh.
- Rulings made for M2 (change any of these):
  1. Order inside one turn change: End Turn -> king's attack -> turn counter +1, AP refill, upkeep. Turn 1 has no upkeep (the game starts with full gauges), so the first Food drop and home gold come after the first End Turn.
  2. Upkeep order: tile production, home-town gold, Food drop, then Health loss. The Food check happens after the drop, so going from Food 1 to 0 hurts the same upkeep.
  3. Food at 0 and Water at 0 each cost 1 Health per upkeep and they stack (2 Health if both). The rulebook's gauge entries say each separately; the movement summary says "Food or Water". Flag in data.js: hungerStacks.
  4. The home town is a plains tile, so it produces 1 Food as well as its 1 gold.
  5. Two-resource tiles (Mountain: stone or ore, Desert: gold or gems) ask each upkeep; the last pick is remembered as the default. Terrain resources go to the stockpile, Desert gold goes to Gold, Hills give 1 soldier.
  6. A Hills soldier joins the hero if he is under his Leadership cap (3 + Leadership), otherwise he is stationed on that Hills tile.
  7. King's attack: each ring tile the king holds attacks each adjacent tile you own, one roll each. Attack = 1d6+3. Defense = 2d6 + terrain bonus (+1 Forest, Hills, Mountain) if the hero or any soldiers are on the tile; otherwise a flat 4 + terrain bonus. TIES GO TO THE DEFENDER (matches the PvP combat rule). So an empty tile with no bonus falls on 2 or better (5 in 6).
  8. If the king wins: an empty tile is lost; a tile with stationed soldiers loses 1 of them; a tile where the hero stands loses 1 soldier from his army; a hero standing alone loses 1 Health (extends "soldiers before Health"; flag in data.js: heroAloneLosesHealth). If Health hits 0 the solo game is lost.
  9. The hero's Fatigue penalty (-1 at 4 or more) applies to his 2d6 when he is the defender.
  10. Resting needs 1 AP and the home town (towns/camps arrive in Milestone 3). Resting at full Fatigue is allowed; it is the only way to get Fatigue down. Fatigue does not recover by itself. Consequence: at full Fatigue away from home the hero cannot move at all until Milestone 3 camps/towns exist.
  11. Stockpile use (added so produced goods are not dead weight until the Milestone 3 shop): 1 Food = +1 Food, 1 Water = +1 Water, 1 Herbs = +2 Health (the shop's healing herb value), all free. Nothing else heals Health yet.
  12. The ring's troop count (4 per tile) is tracked and refilled to 4 at the start of every second turn, as written. It has no effect yet because ring tiles cannot be attacked until Milestone 6.
- Not built (later): towns/camps/shop/inn (M3), the mission deck and fights in rounds (M4), buildings and soldier units (M5), attacking the ring and king, winning (M6).


## 2026-12-15 — Milestone 3 built (towns, camps and the shop) — rule calls for Jon to review at the end
No rules or numbers were changed. Every price, tier and limit below comes straight from the rulebook. Where the rulebook was silent the simplest whole-number option was taken. Review these at the end:
  1. **Where the extra towns and campsites go (pre-laid for now; the player placing them is Milestone 8).** Towns on (-2,3) Plains and (-3,1) Mountain; campsites on (-1,3) Desert, (3,0) Mountain and (2,-3) Plains. All are ring 3, not Ruins, not water, not the fortress. They start as yours with no mission, as written.
  2. **They produce from the first upkeep**, like any owned tile (the rulebook says they "start as yours"). Result: each upkeep now gives +3 Food (3 Plains tiles incl. home), +2 Stone/Ore picks (2 Mountains), and a Gold/Gems pick (Desert camp), on top of the home town's 1 gold. This is a real boost over M1/M2 play and is the most likely thing to want tuning after playtesting.
  3. **Structures are +2 defense** (home town, town, campsite), as the Structures rule says. The M2 stub for this (+0) is now live. Watchtower and Fortress add theirs in Milestone 5. An empty forest with a camp on it now defends a flat 4+1+2 = 7.
  4. **A structure on a tile the king takes stays standing** (the tile just becomes unowned). It is yours again if you re-claim the tile. The rulebook only says captured buildings switch to the new owner, and the king does not own tiles.
  5. **Rest now works at the home town, any town, and any campsite** (1 AP, same as before: Water and Food full, -2 Fatigue). This replaces the M2 "home town only" stand-in; it is the rule as written. Resting is allowed at full Fatigue, so Fatigue 6 away from a camp or town is no longer a dead end.
  6. **Shop access:** the hero must be standing on one of his own structure tiles. Towns (home included) get the whole shop; campsites get only Water refill and Food ration. Shopping is 0 AP. Not available while the turn report is open.
  7. **Supplies:** Water refill (to full) 1 g, only if Water is not full. Food ration (+1) 1 g, only if Food is not full (one ration per click, buy as many as you want). Healing herbs (+2 Health) 2 g, only if Health is not full.
  8. **Inn:** 2 g, uses the 1 AP rest, Water and Food to full, ALL Fatigue cleared. Needs 1 AP and 2 g. Towns only.
  9. **Hiring:** 3 g each, up to 2 per town per turn (counted per town tile, reset each turn). Hired soldiers join the hero and the party cannot go above his Leadership cap (3 + Leadership, plus any Leadership trinket). The rulebook does not say what happens at the cap, so hiring is simply blocked there. The Fortress's 2 extra hires are Milestone 5.
  10. **Gear:** two tiers per slot at 5 g and 10 g. Brynn's Smith twist: weapons and armor cost 1 g less (4 / 9). Trinkets are 5 / 10 and are either Wits or Leadership; the buyer picks which. One item per slot. Brynn still starts with the +1 weapon equipped (so that button reads "Equipped"). **You cannot buy a weaker or identical item than the one you wear** (a rulebook-silent simplification so nobody wastes gold); a trinket of the other kind is fine. When replacing, the game asks: sell the old one for 1 g or discard it, as written.
  11. **Armor** blocks up to its number of losses per fight (1 or 2). Applied to the one place a hero currently loses a soldier or Health in a fight: a failed mission, and also each king's-ring hit on the hero's tile (each king attack roll counts as one fight). Stationed soldiers on a tile are not protected by it. Milestone 4 will revisit this when real combat rounds exist.
  12. **Wits** from a trinket is stored and shown but does nothing yet (no rule uses Wits until later missions/classes). **Leadership** from a trinket raises the soldier cap immediately.
  13. **Market (towns only):** sell any stockpiled resource for 1 g and Gems for 3 g; buy a resource for 2 g. **Gems are not for sale**, because buy 2 / sell 3 would be an infinite gold loop. Bought resources go to the stockpile. Cassian's 1 g Haggler twist is a Milestone 7 hero thing.
  14. **Rare items** (the 1d6 roll on entering a town, 15 g) are Milestone 8, per the build plan, so they are not in the shop yet.
  15. **Player colour:** picked on the hero intro screen (red, white, blue, black, green, purple; red is the default). It colours the home-town flag, the owned-tile border glow, the hero token ring and the label borders. Black uses a near-black flag (#2a2a33) so its folds still show, and a light halo on the border so it can be seen on the dark board. White and black were checked too.
  16. **Home-town flag art (Jon's note):** the flag is split out of the approved home-town art into a grey shade layer and tinted in code, so any colour works. The flag was also enlarged to 1.8x from the pole so its colour reads from the couch; nothing else in the art changed. A stray pink fringe and the pink tint in the chimney smoke were cleaned up in the same pass.
  17. **Where building art shows now:** the home town, towns and campsites on their tiles, and the soldiers piece (with a count) on any tile with stationed soldiers. House, boat, bridge, watchtower, fortress, mine, lumber camp and the unexplored marker are prepped and ready in web/assets/buildings/ and go on the map in Milestone 5. The King's castle needs no piece.
  18. **Saves:** the save is now version 3 (adds colour, structures, gear). M1 and M2 saves are upgraded on load (colour red, the five structures added and made yours, gear built from the old weapon).
- Not built (later): the mission deck and fights in rounds (M4), buildings and soldier units (M5), attacking the ring and king, winning (M6), more heroes and custom saves (M7), the setup draft, placing towns and camps by hand, rare items, multiplayer (M8).

## 2026-12-15 — Milestone 4 built (the mission deck and combat) — rule calls for Jon to review at the end
No rules or numbers were changed. Card text is copied word for word from Appendix A (web/tools/extract_missions.py builds web/js/missiontext.js). How each card plays is in web/js/missions.js. Where a card or the rulebook was silent or loose, this is what the app does:
  1. **Card vs side panel.** The framed card shows only the title, the badge ("Easy · 7") and a short rules line (written by me, max ~66 characters, e.g. "Combat vs 10, rounds. Win: tile, XP, camp gold (3)."). The full, verbatim card text is in the panel beside the card, with the choices, odds and dice under it.
  2. **Deck.** All 36 cards (18 Easy, 12 Moderate, 6 Hard, as Appendix A lists them) are shuffled at the start of each game. A drawn card stays on its tile until claimed. If the deck ever runs out, the cards not on the board are reshuffled.
  3. **Fatigue from fights:** +1 once per fight, not per round. Story checks (Wits, Endurance, Leadership) are not fights and add no fight Fatigue. A card's own Failure Fatigue comes on top.
  4. **Rounds (Moderate and Hard fights):** one 2d6 roll per round. A hit wins. A miss costs 1 (Moderate) or 2 (Hard) losses, then the player chooses Press on or Retreat. The fight ends on a win, a retreat or the hero's death. Easy fights are one roll.
  5. **Losses spill over:** with 1 soldier left, a Hard miss costs the soldier and then 1 Health in the same round.
  6. **Armor** blocks up to its number of losses per fight, counted across all rounds (so armor 1 blocks the first loss of the whole fight, not one per round). It also covers ambush losses at the start of a fight and the E13 duel's Health loss.
  7. **Retreat** is only between rounds (after a miss). The hero moves free to the tile he came from if it is yours, otherwise to another of your tiles next to it. If none touch it, he holds his ground on the mission tile. The tile stays unclaimed and the card's Failure costs apply.
  8. **A failed, abandoned or walked-away mission** uses that tile's attempt for the turn (retry next turn, per the rules). Walking away costs the 2 AP but nothing else unless the card says so.
  9. **Which stat a check uses:** Might checks and combat include the weapon. Wits and Leadership checks include a matching trinket. Soldiers add +1 each to combat only, up to the Leadership cap.
  10. **Warrior "wins ties"** has no effect: every check is meet-or-beat, so a tie already wins.
  11. **Diplomat** "a miss by 1 counts" applies only to checks a card calls a recruit check (H2, H3, H5).
  12. **Reward amounts:** "a little gold" = 1; "gold", "the camp's gold", "the pay chest", "a stash" = 3 (M10 family pay, H1 bandits, M1, M6 "gold or loot" all use 3); "a little gold or food/supplies" = the player picks 1 Gold, 1 Food or 1 Water; E3 collector = 1 Gold; M2 "each family gives a little gold" = 2 Gold in total; E11 "some Water" = Water refilled to full.
  13. **Loot** (a hide, trophy, relic, stash piece) = 1 Gold, since loot has no other use yet.
  14. **Gear loot:** the duelist's spare weapon = a +1 weapon; a small trinket, heirloom or parting gift = a +1 trinket (player picks Wits or Leadership); H4's artifact = a tier-2 item, player picks the slot (+2 weapon, armor 2, or +2 trinket). It is equipped if the slot is empty or it is better; the old or unused item is worth 1 Gold.
  15. **Food rewards** go to the Food gauge first, then to the stockpile when the gauge is full.
  16. **Soldiers that join** above the Leadership cap stay on the mission tile as stationed soldiers.
  17. **H1 sheriff's soldiers** fight with you and are lost first. Survivors join you on a win (cap rule above) and go home if you retreat or lose.
  18. **Recruited heroes** (H2 Rhea Flint, H3 Kael Ashen, H5 Dara Voss) are recorded in the save and named in the result. They become playable with the second-hero work in Milestone 7. Declining Rhea at H2 gives her 3 soldiers and 1 Gold instead.
  19. **"Claim the tile and XP only"** still gives the tile's terrain resource (claiming always does).
  20. **H5** rolls 1d6 when the card is first attempted (1–4 genuine, 5–6 trap) and keeps that result on the tile, so a retry is the same situation. H2's optional retry penalty and M6's "retry vs 12" are not used: each attempt starts the card fresh.
  21. **Blessing** (+1) is used on the very next check or combat roll, wherever it is.
  22. **XP:** Easy 1, Moderate 2, Hard 3 on a win. 3 XP buys +1 to a stat or Pathfinder (no extra AP for rough terrain: Forest, Hills, Mountain, Swamp; Fatigue still applies). XP can be spent at any time outside a mission or the turn report. Raising Endurance adds +1 to the Water, Food and Fatigue maximums (and +1 current Water and Food) at once; the 5 AP at Endurance 4 starts next turn.
  23. **Mission in progress:** while a card is open you cannot move, rest, shop or end the turn. Reloading the page reopens the card at the same step or round. Wits from a trinket (M3 note 12) now counts on Wits checks.
  24. **Icons** from art/ui/icons/ are used in the gauges, AP row, gold, stockpile chips, shop and turn report. The rare-item frame, rare back and custom-hero portraits are committed but not used until Milestones 7–8.
  25. **Saves:** the save is now version 4 (adds the deck, reward choices, open mission, recruits, perks). M3 saves are upgraded on load: the deck is rebuilt without the cards already on the board, and a pending tile-resource choice carries over.
- Not built (later): buildings and soldier units (M5), attacking the ring and king, winning (M6), more heroes and custom saves (M7), the setup draft, placing towns and camps by hand, rare items, multiplayer (M8).

## 2026-12-15 — Milestone 5 built (soldiers and buildings) — rule calls for Jon to review at the end
No rules or numbers were changed (2 AP units, garrison 1d6 + soldiers vs 7, every building cost and effect are as written). Where the rulebook was silent, this is what the app does:
  1. **What a "unit" is.** All your soldiers stationed on one tile form that tile's detached unit. It has 2 AP a turn and pays the hero's move costs: 1 AP into unclaimed land, 1 AP for up to 2 moves over your own tiles, +1 AP for rough terrain. Units do not use Water, Food or Fatigue (those gauges are the hero's), and Pathfinder or Ranger perks don't apply to them.
  2. **Splitting and merging.** You can move part of a unit (choose how many). The part that moves takes the unit's remaining AP with it. When two groups end up on the same tile they become one unit with the **lower** AP of the two, so you can't refresh AP by merging.
  3. **Leaving and taking soldiers.** The hero can leave soldiers on any tile he owns, or take them into his party (up to his Leadership cap). Both are free (0 AP). Soldiers he leaves can't move until next turn, because they marched with him this turn. This stops the hero carrying soldiers 4 AP and then dropping them for 2 more.
  4. **Garrison fights** happen as part of the move into unclaimed land: no extra 2 AP "attack" cost, since a unit only has 2 AP. It is one roll, 1d6 + the soldiers moving, against 7. There is no terrain bonus (the Easy garrison is a fixed 7, like an Easy card), but +2 if a building stands there, per the Structures rule. A loss costs 1 soldier and the rest go back to the tile they came from; the AP is spent either way.
  5. **Unexplored.** A tile won by a garrison gets the unexplored marker. The hero's first visit removes it and draws the mission for the reward only. A win gives the full success rewards (tier XP, the tile's resource, the card's rewards). A failure costs what the card says, but the tile stays yours, and he can try again next turn. If the hero had already drawn a card there before the soldiers took it, there is no marker: that card simply becomes reward-only. If the king takes an unexplored tile, the marker goes and the tile is just unclaimed again.
  6. **What soldiers alone cannot do:** claim Ruins, take a city (any tile with a home town or town on it that isn't yours), enter water without a bridge you hold, or enter the king's ring or fortress (that is Milestone 6). They also can't walk into an unclaimed tile where the hero is mid-mission.
  7. **Who builds, and where.** The hero builds, 1 AP plus the resources from his stockpile, on the tile he is standing on, which must be yours. One production building (mine or lumber camp) plus one other structure per tile. The home town, towns and campsites count as that other structure. Mines go only on a Mountain and lumber camps only on a Forest; a bridge goes only on a water tile; nothing else goes on water.
  8. **Boat.** It must be built on a land tile next to water, and it takes the tile's structure slot. While you hold a tile with a boat, the hero can enter water tiles, which draw their missions like any land, so lakes can now be claimed. The boat carries only the hero: he must leave his soldiers on a tile first. If the boat's tile is lost, the boat stays there but you can't use it until you take the tile back.
  9. **Bridge.** It is built on a water tile you hold (so the hero gets there by boat first). Your soldiers, and the hero with his army, can then move onto that water tile. "Crossing" means entering it like any other tile.
  10. **+2 for a structure** counts any building, including a house, boat, bridge, mine or lumber camp. A tile with two buildings still gets +2, not +4.
  11. **Watchtower:** +2 to its own tile and every tile next to it, on top of those tiles' own +2 if they have a building. Two watchtowers don't stack on the same tile (+2 at most), and the watchtower's tile must be yours. Example: a watchtower on a forest = +1 terrain +2 building +2 tower = +5, so the empty tile defends a flat 9.
  12. **Fortress:** +4 on its own tile only (+6 with the +2 for a building). Resting there (1 AP) does the normal rest and also heals Health to full. You can hire 2 soldiers a turn there at 3 gold each (the fortress's shop is hiring only); it can't sit on a town (one structure per tile), so "2 extra" means 2 at the fortress.
  13. **House:** +1 to your Leadership cap for each house you hold.
  14. **Mine and lumber camp:** at upkeep the tile makes 1 more of what it produced, so a Forest makes 2 lumber and a Mountain makes 2 of the stone or ore you pick. A lumber camp only works on Forest and a mine only on Mountain, which the build rules already ensure.
  15. **"Attackers get −1 when crossing a river by boat"** isn't used yet. No fight in this milestone is an attack from a boat (lake missions use their card's number). It will matter for attacks on defended tiles in Milestones 6 and 8.
  16. **Where building art shows:** each building piece sits on its tile. With a structure and a production building on one tile, the structure moves left and the production piece moves right. The soldiers piece shows every unit with its count, greyed when it has no AP left and glowing while you move it. The unexplored marker shows until the hero visits. The hero's party size is a ⚔ badge beside his token.
  17. **Saves:** the save is now version 5 (it adds the production slot, the unexplored and reward flags, and unit AP). Milestone 4 saves upgrade on load, and soldiers already stationed get their 2 AP.
- Not built (later): attacking the ring and king, ring occupation, winning (M6); more heroes and custom saves (M7); the setup draft, placing towns and camps by hand, rare items, city fights, multiplayer (M8).

## 2026-12-15 — Milestone 6 built (the king and winning) — rule calls for Jon to review at the end

What M6 adds: ring fights (hero and detached units), taking ring tiles, the punch-through and all-six routes, the fortress fight against the king, the default win (king overthrown + 19 of 36 tiles), the solo loss at 0 Health, a Phoenix Feather hook, and a game-over screen (New Game / Back to Title). Save version 6 (v5 saves upgrade: kingDown, ringTaken, battle, hero.items).

Judgment calls (no numbers were changed; these fill gaps in the rulebook):
1. **Ring troops work as hit points.** Attacking a ring tile is a Hard fight: 2d6 + Might + soldiers (up to the Leadership cap) + blessing − fatigue penalty vs 14 + terrain defense (Forest/Hills/Mountain +1). Each hit removes 1 troop; the last troop falling takes the tile. This is the biggest call: the rulebook's refills only make sense if troops can be worn down.
2. **Rounds, losses, retreat.** The fight goes in rounds. Each miss costs 2 (Hard), armor blocks first, then soldiers, then Health. Between any two rounds you may press on or retreat. One attack costs 2 AP and +1 Fatigue for the whole fight. Damaged troops stay damaged until the next refill (every 2 turns, back to 4).
3. **Where the hero attacks from.** He has to stand on a tile he holds next to the ring tile. Walking onto a king's ring tile or the fortress stays blocked, with a reason that points to the Attack button.
4. **Taking a ring tile.** +3 XP (Hard), plus the terrain's resource (Desert asks Gold or gems). The hero and his party advance into the tile for free, which keeps the punch-through possible inside 4 AP. They don't advance if it's water he can't enter.
5. **River ring tile (1,-1).** Attacking onto water needs a boat and the hero alone (the M5 boat rule), unless you hold a bridge there. The "−1 when crossing a river by boat" applies when he attacks from a water tile with no bridge, or onto a water tile.
6. **Detached units may attack ring tiles.** This uses the unit's full 2 AP and one roll: 1d6 + soldiers vs 14 + terrain (the M5 garrison formula). A hit removes 1 troop, and taking the last one moves the unit in with 0 AP. A miss costs 2 soldiers and the rest return with 0 AP. Units can't attack water ring tiles, and they can never attack the king.
7. **The king fight.** Only the hero can attack, from a ring tile he holds, with at least 5 soldiers in his party. It's allowed if he holds all 6 ring tiles or took a ring tile this turn (the punch-through). I enforced no cap on how many punch-throughs. Challenge 20 + 2 for each ring tile the king still holds (so a punch-through after one capture needs 30). One hit wins. Misses cost 2 each, and retreating is allowed. +3 XP, and the hero moves into the fortress.
8. **After the king falls.** The ring troops left are leaderless: no king attacks, no refills. They still hold their tiles and can still be attacked. The fortress becomes yours as an extra tile that doesn't count toward the 19.
9. **The win is checked on every save:** king overthrown + at least 19 of the 36 selectable tiles opens the victory screen, wherever it happens (mission, unit claim, battle).
10. **A ring tile lost to a king attack** (empty, beaten) goes back to the king with 1 troop. The next refill brings it to 4.
11. **Phoenix Feather hook.** If hero.items holds "phoenix", the first death (mission, battle, king attack, hunger) uses it up and restores full Health instead. Rare items arrive in M8, so the hook isn't reachable in normal play yet.
12. **Finished games** can't be continued from the title (as before). The game-over screen offers New Game and Back to Title, and Back to Title clears the finished save.
13. **Polish.** Ring "N troops" labels moved up (and "1 troop" is singular). On an unexplored tile with a soldier unit, the marker now sits to the right of the soldiers piece and its count instead of underneath it.

## 2026-12-15 — Milestone 7 built (heroes, custom saves, recruits, resume) — rule calls for Jon to review at the end

What M7 adds:
- **Hero select (setup screen).** All 8 pre-made heroes, with their portraits (prepped to web/assets/heroes), class abilities and personal twists, plus your saved heroes and a "Make your own" card. The colour pick and Begin are on the same screen. Brynn is picked by default.
- **Hero creator.** Pick a class, a name, a portrait and 2 bonus points. Portraits are the 6 approved presets (prepped to web/assets/portraits) or an uploaded picture. You pan and zoom an upload inside a 3:4 frame, and it's kept as a 360×480 JPEG.
- **Saved custom heroes** in browser storage (`hexconquest.heroes.v1`), with Delete.
- **Recruited heroes (Rhea, Kael, Dara) are playable second heroes.** Switch between heroes with the portraits at the top of the sidebar or by tapping their token on the board.
- **Title screen.** Continue shows a note about the saved game (hero, turn, tiles).
- **Save version 7.** v6 saves upgrade on load, and any recruits already earned become playable heroes.

Judgment calls (no numbers were changed):
1. **Twists, as written:**
   - **Garrick, Pit Fighter:** +1 Might in any fight (mission fights, ring and king fights) where no soldiers fight with him. It doesn't apply to Might checks that aren't fights.
   - **Rowan, Tracker:** a "Track" button, once per turn, shows the top card of the mission deck. The next tile he enters draws that same card.
   - **Lira, Forager:** +1 Food on her first Forest entry each turn. If the gauge is full, it goes to the stockpile.
   - **Cassian, Haggler:** the market sells to him for 1 gold.
   - **Elowen, Court Secrets:** +2 when she attacks a ring tile or the fortress. It doesn't apply when the ring attacks her tile at the end of a turn, because that isn't a fight she starts.
   - **Torvald, Veteran:** the first soldier loss in each mission, ring or king fight is ignored. Same limit as Elowen: it doesn't apply to the king's end-of-turn attacks.
   - **Kestra, Militia Captain:** soldiers cost her 2 gold.
   - **Brynn, Smith:** unchanged.
2. **Class abilities apply to every hero of the class,** including made-your-own heroes and recruits. Ranger: no +1 AP into Forest or Hills (Fatigue still applies; Mountain and Swamp still cost the extra AP). Warrior "wins ties" still has no effect, as noted in M4.
3. **Made-your-own hero:** exactly 2 bonus points, no more than 1 in the same stat, and a name of 1 to 24 letters. Commanders still start with 3 soldiers and Warriors with the +1 weapon. No twist. Saving is always to this device (the rulebook's saved custom hero). Every game starts the hero fresh: normal stats plus the saved bonus picks, with XP, gear, perks and gold reset. There's no Edit yet: make a new hero and delete the old one.
4. **Uploaded portraits** are cropped to 3:4 and stored as a small JPEG inside the saved hero (and the game save), so they work offline.
5. **Recruits' classes and portraits** (the rulebook leaves them open; all placeholders):
   - **Rhea Flint:** Commander (she was the holdfast's captain). Her garrison of 3 soldiers counts as her Commander's 3, so she has 3 soldiers, not 6.
   - **Kael Ashen:** Warrior (the wandering champion), with the +1 weapon.
   - **Dara Voss:** Ranger (the officer who ran the patrol).
   - **Portraits:** they borrow 3 of the 6 make-your-own portraits until they get art of their own.
6. **A joined hero** has 3 AP a turn (Endurance never raises it) and their own gauges at the usual starting values. They have no twist. They join on the mission tile with 0 AP that turn and act from the next turn. More than one can join (H2, H3 and H5 each give one).
7. **Shared and per-hero.** Gold and the stockpile are yours and go with whichever hero you're playing. Each hero has their own gauges, AP, soldiers, gear, XP, perks and blessing. A recruit doesn't bring 3 gold of their own. Production soldiers (Hills) join the hero you're playing.
8. **One hero at a time.** Switching is free between actions, not during a mission or fight. Missions, ring fights, the king fight, building, shopping and resting work the same for a joined hero (the rulebook gives the only-the-hero limits to the hero, and a joined hero is a hero).
9. **End of turn:**
   - Every hero eats (Food −1, and the hunger and thirst damage applies to each).
   - The king's ring treats a tile with any hero on it as occupied. The hero you're playing takes the loss first if two share a tile.
   - End Turn warns you if any hero still has AP.
10. **When a joined hero reaches 0 Health,** they leave the game (from a mission, fight, the king's attack or hunger), and you play on as your starting hero. Their party soldiers stay as a unit on the tile they stood on if you hold it, or on the tile they came from. Otherwise those soldiers scatter. Only the starting hero's death ends a solo game, even while you're playing a recruit. The game-over screen shows the starting hero.
11. **Title, setup and resume flow:**
   - Title: Continue (with a note about the saved game), New Game, How to Play.
   - New Game over a save asks first.
   - Setup: hero + colour → Begin, or Back. The creator saves, then returns to setup with your new hero picked.
   - A finished game can't be continued.

## 2026-12-15 — Milestone 8 built (the full game: setup draft, rare items, pass-and-play, rivals) — rule calls for Jon to review at the end

What M8 adds: the setup draft (solo and multiplayer) and the hand placement of 2 towns + 3 campsites; 1–6 players on one device with cover screens; player-versus-player and city fights; trade and alliances in towns; elimination; the two alternate win modes; the 12 rare items (town offers and mission rewards) on the approved rare-item frame and back. Save version 8 (v7 saves upgrade). No numbers in the rulebook were changed.

Judgment calls (where the rulebook was silent or loose):
1. **Home town in the draft.** "Your first tile is your home town" collides with "the six tiles around the fortress are the king's" and with the first tiles having to touch the fortress. Call: a player's home town is the first tile they place that is **not on the ring, not Ruins and not water**. Tiles placed next to the fortress join the king's ring (4 troops) like any other. If a player somehow never gets one, they place a home town by hand in the towns phase.
2. **Draft order (multiplayer).** 6 tiles dealt to each player, starting with the start player; one tile each in turn; after every trip round the table the hands pass one seat on; when all hands are empty, 6 more are dealt from the pile. Solo: draw 6, place all 6, draw the next 6. Every placement must touch a hex already on the board (radius 3).
3. **Towns and campsites.** After the 36 tiles: each player in turn order places 2 towns, then 3 campsites (round-robin), on unowned tiles that are not the fortress, not on the ring, not Ruins and with no building. With 5–6 players the board can run out of legal tiles; the leftover placements are skipped (logged).
4. **Start player** is random. Each player's first turn has no upkeep (they have produced nothing yet). In multiplayer the ring refill happens at the start of each new round (every 2nd round), which is the same "every 2 turns" as solo.
5. **The king attacks only the tiles of the player whose turn is ending**, matching "at the end of every player's turn ... each adjacent tile that player owns".
6. **Pass-and-play privacy.** Cover screens: before each draft placement (hidden hand) and at every turn change (the report screen names whose turn ends and who is next, and the button reads "I'm Blue — begin my turn"). Rowan's peek is private to the turn because it is shown only in the active player's sidebar. Other heroes show as tokens in their colour.
7. **Elimination.** A starting hero at 0 Health (fight, king, hunger) eliminates that player: their soldiers go, recruits leave, their tiles become unowned, **buildings stay standing** (same as a tile the king takes). If it is the current player, play passes on by itself. The rulebook has no "last one standing" win, so the last player left plays on towards a normal win. If everyone falls, the king wins (game over screen).
8. **Win modes** are picked at setup. Default: the player who overthrew the king and holds 19 of 36. Become king: after overthrowing him, you win if you still hold the fortress at the start of your next turn. All tiles: hold all 36 selectable tiles (the king need not fall). Solo plays the same modes.
9. **Attacking a rival** (2 AP, +1 Fatigue, from an adjacent tile you hold; allies can't). Empty non-city tile: one roll 2d6 + Might + soldiers vs 7 + terrain + building + watchtower + fortress; a miss costs 1 (a "Moderate" loss). Guarded tile: opposed rounds, attacker 2d6 + Might + soldiers; defending hero 2d6 + Might + soldiers (tile soldiers + party, to the Leadership cap) + the tile's defense − fatigue; soldiers alone defend 1d6 + soldiers + defense. Ties go to the defender unless the attacker is a Warrior. The loser of a round loses 1: for a defender armor, then the soldiers on the tile, then the hero's party, then Health. The tile and its buildings change owner when nobody is left to defend it. XP 1 (empty), 2 (guarded), 3 (city) plus the tile's resource.
10. **Defender's choice.** After a defending hero loses a round, their player may hold or retreat to one of their tiles next door (the rulebook says "the loser retreats"; making it a choice lets a hero cut their losses). The attacker's retreat between rounds works as in ring fights.
11. **Cities.** Any tile with a town (home town included, unowned or rival) or a player's fortress. 16+ each round, at least 5 soldiers with the hero, 2 losses per miss, 1 per hit on the defenders. An unowned town can't be walked onto: it must be taken this way. Units alone may attack only an **empty, non-city** rival tile: 2 AP, 1d6 + soldiers vs 7 + defense, a miss costs 1 soldier.
12. **Trade and alliances.** Both heroes must be standing in a town their own player owns. Trade any gold or resources at agreed amounts: the proposer sets both columns and the partner taps "agrees" (the device is passed). Alliances need the same two towns; either side can announce a break from anywhere, and it takes effect at the start of the breaker's next turn. Allies can't enter each other's tiles either.
13. **Rare items.** Deck of 12, 15 gold each. Entering one of your own towns rolls 1d6 (also after a Scroll of Return): on a 6 one rare item is for sale that visit; leaving, moving on or ending the turn shuffles it back. A bought item leaves the deck. A Hard mission win, or any mission win on Ruins, also rolls 1d6: on a 6 you may take the item or shuffle it back (my reading of "mission rewards"; the rulebook lists no exact odds there).
14. **Rare item effects, as read:** Stormcaller +3 Might weapon. Crown-Breaker +2 Might, +2 more vs the ring or fortress. Warden's Plate blocks 3. Ranger's Cloak blocks 1 and rough terrain costs no extra AP and no Fatigue. Banner: +2 Leadership, and soldiers not with the hero roll +1 when they attack or defend alone. Endless Waterskin: moving costs no Water. Sage's Lens: +2 Wits, redraw a tile's mission once per turn. Bottomless Satchel: Food drops every other upkeep. Ferryman's Coin: one water tile entered with no boat (the hero's soldiers may come). Scroll of Return: free teleport to another town you own. War Horn: no Leadership cap on soldiers for the next fight. Phoenix Feather: as in M6. Gear slots: weapon, armor or trinket items replace the old gear (sell for 1 or discard).
15. **Ready-made board.** The M1–M7 pre-laid board is kept as a solo option ("Ready-made board") and is what the older automated checks use (?board=quick). Draft is the default.
16. **Colours and heroes are unique per game.** The setup screen greys out a taken colour or hero.


---
# Jon's review (December 16, 2026) — save v9

1. **Ring and king.** Troop hits still take ring tiles, and a fallen ring tile belongs to the player who took it. Every 2 rounds the king refills the ring tiles he holds (damaged ones back to 4). **Punch-through is removed.** The king can be attacked only when one player holds all six ring tiles, from a ring tile that player holds, with 5+ soldiers, and the fight is a flat **20**.
2–3. Punch-through and the old "leftover / leaderless ring troops" wording are gone from the rules, the side panel and the code.
4a. **Losing the king fight** (the attacking hero falls, 0 Health) gives the king all six ring tiles back at 4 troops each.
4b. **Retreating from the king fight** starts a reclaim. At the end of each of that player's turns the king attacks one ring tile that player holds, picked at random, with a Hard battle. A win puts **exactly 1 troop** on the tile; tiles reclaimed earlier go back to 4 on the every-2-rounds refill (a tile reclaimed on a refill turn keeps its 1 until the next refill). It continues until the king holds all six again or is beaten. Beating the king ends any reclaim.
   - *Judgment:* "Hard battle" = the king rolls 2d6 + 7 (average 14) against the tile's normal defense (occupied: 2d6 + defense bonuses − fatigue; empty: flat 4 + bonuses). Ties go to the defender. Soldiers stationed on a reclaimed tile are removed, and any hero standing there falls back to a neighboring tile (their own if possible).
   - *Judgment:* the king's normal end-of-turn ring attacks still happen, so a reclaimed ring tile can also take a neighboring ring tile back the usual way.
15. **Slower start.** The extra towns and campsites placed at setup (marked in the save) produce nothing at a player's first upkeep and start at their **second upkeep**. Home town gold and tiles claimed in play produce as before.
21. **No formal alliances.** Alliance state, the "both heroes in their own towns" rule and break timing are removed; old saves drop their alliances on load. **Trade** is a Menu option on your turn (multiplayer only): trade gold and stockpiled resources with any other player, wherever either hero is, and the other player confirms on the pass-and-play screen. Alliances and betrayals happen in person.
   - *Judgment:* trade covers gold and stockpiled resources only, the same things that could be traded before; gear and rare items are not included.
23. **Skip a placement.** While placing towns and campsites, any player may skip a placement at any time, at any player count. The automatic skip when no legal tile is left stays.
   - *Judgment:* skipping applies to town and campsite placements only, not to laying board tiles (all 36 must go down) and not to a required home-town placement.
- Save format is **v9**. A v8 save upgrades: alliances removed, reclaim list added, owned setup towns and campsites marked so the delayed production applies. Older versions upgrade through the same steps.

## Expanded trade (Jon, Dec 16: “anything, including tiles and gear, should be tradable”)
- Menu → Trade (multiplayer only, the other player confirms) now covers any mix of gold, stockpiled resources, gear (equipped or spare, including rare gear), one-use rare items, soldiers from any of a player's heroes' parties, and owned tiles.
- *Judgment:* traded gear is unequipped on transfer and arrives as **spare gear** on the receiving player's starting hero; a spare is equipped by tapping it in the sidebar, and the piece it replaces becomes a spare. This adds a spares list per hero, so the save format is **v10**; v1–v9 saves upgrade (spares = []).
- *Judgment:* gold and resources are taken from the player's shared stockpile (the starting hero's), and traded soldiers and items arrive with the receiving player's starting hero.
- *Judgment:* a traded tile changes owner with its buildings and stationed soldiers (they now belong to the new owner). A hero standing on a tile they no longer own stays there under the normal rules. Home towns and the king's fortress can't be traded. Ring tiles can; the all-six check uses the current owner.
- *Judgment:* one-sided offers (a gift) are allowed; an offer with nothing on either side is refused.
- The reclaim test now accepts the king ending up with all six ring tiles through reclaims or normal end-of-turn ring attacks; each reclaim win must still leave exactly 1 troop. No game bug was found there.

