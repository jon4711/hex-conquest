# Hex Conquest — Build Plan

**For review before any code is written.** 5 December 2026. Working title: Hex Conquest.

This is a plan for a digital-first web app you can cast to a TV. The rulebook is treated as final. The aim is to keep the design as simple as possible, get something playable on a TV early, and add the rest in small steps you can try after each one. No code will be written until you approve this plan, or tell us which parts to change.

---

## 1. Recommended approach

Build **a simple website**, not a store app and not a game that needs a login or a server. You open it in a browser on a laptop or tablet and play there. We host it for free on **Netlify**, the same service already used for [jhicks-field-log.netlify.app](https://jhicks-field-log.netlify.app). Each playable version can go up at a private link, so you can cast it to the TV and try it without installing anything.

The rules, the 36 missions, the 12 rare items, the eight pre-made heroes, and the terrain list will live in **data files** (plain lists the app reads). If a fight number or a shop price needs a tweak after playtesting, we change the file instead of rewriting the game.

### How casting to the TV works

There are three realistic options:

**A. Cast the browser tab, or the whole screen, from a laptop or tablet.** On a computer, Chrome can send **just the game tab** to a Chromecast or Google TV. That is the cleanest path: the TV shows only the game, not your other windows. From an iPhone, iPad, or Mac you can **AirPlay-mirror the whole screen** to an Apple TV. Mirroring works well, but it shows the entire device, including notifications, so a laptop tab-cast is a bit tidier.

**B. Play on a phone and mirror that phone to the TV.** This also works with Chromecast or AirPlay, but a phone screen is tight for a 37-hex board plus gauges, and mirroring will show notifications. Fine in a pinch, not the best everyday setup.

**C. A dedicated TV view, with phones as controllers.** The TV shows only the public board. Each player’s phone shows their private hand, their gauges, and any peek (for example, Rowan looking at the top mission card). This is the nicest setup for a full table, but it is much more work: a room code, two different layouts, and a live link between devices. It is not needed for solo play.

**Recommendation: start with option A.** Play on a laptop or tablet, and cast that screen to the TV. Design the board and text large enough to read from the couch. Solo play needs no hidden information, and that is the mode to build first (the board and the king are the opponent; there is no AI rival).

For local multiplayer, use **pass-and-play** on the same device, with a “pass to the next player” cover screen when something should stay private. The only information that really needs to stay hidden is a player’s **tile hand during setup**, and **Rowan’s once-per-turn peek** at the top of the mission deck. Once a mission is drawn and play begins, it can stay on the TV, the way a card on the table would. Gold, resources, and the board are public. We would not build phone controllers unless a full table later finds the draft awkward.

---

## 2. Screens

Each of these is one job. A short panel on the board is fine when a whole new page would slow the game down.

1. **Title.** Start a new game, resume a saved one, or open a short help page.
2. **Hero select / creator.** Pick a pre-made hero, make a custom one (class, name, portrait, two bonus points), or load a saved custom hero from this device.
3. **Setup.** Draft and place the 36 tiles, claim a home town, then place the extra 2 towns and 3 campsites.
4. **Board.** The main screen: the 37-hex map, whose turn it is, action points, and the hero’s Water, Food, Fatigue, and Health. This is what the TV shows most of the time.
5. **Town shop.** Buy supplies, hire soldiers, buy or replace gear, and use the market. Campsites show only water and food. A rare item appears here when the town rolls one.
6. **Mission / encounter.** Show the card art, the choices, and the stakes when a hero first enters a tile, or when they later play a mission on an unexplored tile for its reward.
7. **Combat.** Walk through the rolls, rounds, soldier losses, and the choice to press on or retreat. Also used for garrison fights, ring fights, city fights, and player-versus-player fights.
8. **Turn summary.** A short recap at the end of a turn: what you produced, the king’s ring attacks, and any Health lost to hunger or thirst, before play passes on.
9. **Game over.** Win or loss, and why (the king is overthrown and you hold a majority, a starting hero has died, you were eliminated, or an alternate mode has ended the game). Offer a new game or a return to the title.

A simple “pass to the next player” cover sits on top of setup or a peek, so the next person can pick the device up without seeing a hidden hand.

---

## 3. Data: rules, cards, and saves

**The rules and cards** live in data files that ship with the site: the 36 terrain tiles and what they produce, the 36 missions, the 12 rare items, the eight pre-made heroes (including class abilities and personal twists), shop prices, building costs, and the combat target numbers. The app reads those files. Art is stored alongside them.

**Saved custom heroes** are stored in the browser’s own storage on that device. A saved hero keeps name, class, portrait, and bonus point picks. At the start of every new game, that hero begins at the normal starting stats, plus those saved bonus picks. XP, gear, perks, and gold reset. A saved custom hero gets the class ability only, not a personal twist.

**An in-progress game** is also saved on that device, automatically after each action, so closing the tab or refreshing the page does not wipe the session. You can resume from the title screen.

**Across devices,** nothing syncs on its own. A hero you save on the living-room laptop will not appear on the tablet unless we add a later “download a save file / load a save file” button. That is a small add-on, not part of the first build. There is no account and no cloud save.

---

## 4. Build order

Each milestone should end with something you can open in a browser, cast to the TV, and actually play. Solo comes first. Multiplayer comes last. Combat numbers stay as written and can be tuned after you have played.

**Milestone 1 — The first playable turn.** A pre-laid board (the fortress in the center, the other hexes already placed), one pre-made hero, movement from hex to hex with action points and Water, and one Easy mission (The Hungry Goat) when you enter an unowned tile. Completing it claims the tile. This is the first TV playtest.

**Milestone 2 — A full solo turn loop.** Upkeep (tile production, home-town gold, Food drop), Fatigue and Health, rest at your home town, end of turn, and the king’s ring attacking adjacent tiles you own. You can play turn after turn against the board, even before the final fight with the king is in.

**Milestone 3 — Towns, camps, and the shop.** The extra towns and campsites, free shopping, supplies, the inn, hiring soldiers, both tiers of gear, and the market. Campsites sell only water and food.

**Milestone 4 — The full mission deck and combat.** All 36 missions with their art, choices, and rewards. Easy fights stay one roll. Moderate and Hard fights use rounds, soldier losses first, and retreat. XP can raise a stat or unlock Pathfinder.

**Milestone 5 — Soldiers and buildings.** Detached soldier units with 2 action points, garrison fights, unexplored markers, and the full building list (house, boat, bridge, watchtower, mine, lumber camp, and a player fortress). Ruins and cities still cannot be taken by soldiers alone.

**Milestone 6 — The king and winning.** Ring occupation and refills, taking ring tiles, the punch-through or holding all six, the fortress fight, and the default win (overthrow the king and control at least 19 of the 36 tiles). If the starting hero reaches 0 Health, solo play is a loss. The Phoenix Feather still saves them.

**Milestone 7 — Heroes, custom saves, and resume.** All eight pre-made heroes with their class abilities and personal twists. Make-your-own (class, name, portrait from the preset set or an uploaded picture, two bonus points). Saved custom heroes on the device. Recruited heroes from the missions that grant them. Resume a saved game from the title screen.

**Milestone 8 — Setup, rare items, and local multiplayer.** Solo and multiplayer tile draft, then placing the extra towns and camps. Rare items in towns and as mission rewards. Pass-and-play with cover screens. Player-versus-player combat, trade and alliances in towns, elimination when a starting hero dies, and the two alternate win modes. This is the full game.

After that comes playtesting and number tuning, not a new feature list. A dedicated TV-plus-phones mode, if you still want it, would be a later project of its own.

---

## 5. Art prep, and what is still missing

A lot of the art is already done and approved: five terrain tokens, the king’s fortress, eight hero portraits (plus the earlier Brynn portrait, kept for reference), 12 rare-item paintings, and 36 mission paintings. None of the card art has text on it, which is what we want.

**Hex cutouts.** Each tile is a raised hex token on a square background. The background just needs to be cut away (made transparent) so the tokens can sit on the board. Because they are chunky 3D tokens rather than flat map pieces, we will nest them on a hex grid and nudge the spacing so the 37-hex board still reads clearly from the couch. No redraw of the existing five terrains or the fortress.

**The other four terrains come from Kindred Codes (decided 2026-12-05).** Plains/Farmland uses the KC plains (or meadow) tile, Mountain the KC mountain, Desert/Badlands the KC desert (badlands as an alternate), and Swamp the KC marsh, all from /workspace/monster-game/concept-art/tiles/. They are the same raised-hex-token style as the new tiles; each only needs its square background cut away like the others. No new terrain art is needed.

**Card frames.** The paintings need a simple frame so the app can add the title, the Easy/Moderate/Hard label, and the rules text. We also need a card back for the mission deck and one for the rare-item deck.

**UI icons and markers**, drawn small and clear enough to read on a TV: lumber, water, stone, ore, food, gold, gems, herbs, action points, the four gauges, soldiers, an unexplored marker, and buildings (town, campsite, house, boat, bridge, watchtower, mine, lumber camp, player fortress). Owned tiles use the colored light-wall border already in the rules (red, white, blue, black, green, purple for players; gold for the king).

**Custom-hero portraits (decided 2026-12-05).** Make-your-own and saved heroes can either pick from a small set of extra portraits or upload their own image. An uploaded image is cropped to the 3:4 portrait frame and saved on the device with the hero.

Nothing else is required to start Milestone 1. The frames, icons, and extra portraits can be made alongside the early milestones.

---

## 6. Open decisions

Please change any of these you do not like. Suggested defaults are in italics.

1. **How should the game reach the TV?** *Cast a laptop or tablet from Chrome to a Chromecast or Google TV (a single tab, when you can), or AirPlay-mirror a Mac, iPhone, or iPad to an Apple TV. Use pass-and-play with a cover screen for hidden hands and Rowan’s peek. Do not build phone controllers yet.*
2. **Should saved heroes and in-progress games follow you to another device?** *No. They stay on the device you played on. A simple download/load file can be added later if you want to move a hero.*
3. **The four other terrains.** *DECIDED: use the Kindred Codes plains, mountain, desert, and marsh tiles.*
4. **Custom hero portraits.** *DECIDED: pick from a small set of extra portraits, or upload your own picture (cropped to fit, saved on the device).*
5. **Is a phone meant to be the main board, if no TV is handy?** *No. The board is designed for a TV, a laptop, or a tablet. A phone can pinch-zoom in a pinch, but it is not the layout we will design around.*
6. **Sound or music in the first version?** *None. The first version is silent, so you can playtest on the TV without extra work. Light dice or button sounds can come later if you want them.*
7. **Keep the working title Hex Conquest for now?** *Yes, until you pick a final name.*

---

Once you have gone through this, say what you want changed. No code gets written until you say the plan is good to go.


**Status 2026-12-05:** Jon approved the plan. Decisions 1, 2, 5, 6, 7 take the defaults; 3 and 4 changed as noted above.
