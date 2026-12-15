/* Hex Conquest — Milestone 4: the 36-card mission deck.
   Card text (title, tier, flavour, full rules) is generated verbatim from rulebook.md into missiontext.js.
   This file adds how each card PLAYS: its steps, options, checks, fights and rewards, as a small graph.
   Shorthand:
     W(gives)  success: claim the tile (terrain resource) + tier XP + the listed rewards
     F(costs)  failure: tile stays unclaimed, pay the listed costs
     L(costs)  walk away / leave: tile stays unclaimed, the mission stays on the tile
     chk(stat, pass, fail, opts)   2d6 + stat vs the card's challenge (or opts.target)
     fight(win, lose, opts)        Easy cards: one roll. Moderate/Hard: rounds, soldiers lost first, press on or retreat.
     go(next)                      no check
   A "next" is an outcome, a step name, {to: step, set: {...}, cost: [...]}, or a function of the encounter.
   Reward amounts follow the rulebook: "a little" = 1, a moderate gold cost = 3, camp gold / pay chest / stash = 3.
   Judgment calls (unqualified "gold" = 3, loot = 1 gold, gear loot, etc.) are logged in design-notes.md (Milestone 4). */
(function () {
  const TXT = window.HCMissionText;
  const W = (give, extra) => Object.assign({ end: "win", give: give || [] }, extra || {});
  const F = cost => ({ end: "fail", cost: cost || [] });
  const L = cost => ({ end: "leave", cost: cost || [] });
  const chk = (stat, pass, fail, o) => Object.assign({ check: stat, pass, fail }, o || {});
  const fight = (win, lose, o) => ({ fight: o || {}, win, lose });
  const go = next => ({ go: next });
  const opt = (label, act, req) => ({ label, act, req });
  const gold = n => ({ gold: n }), food = n => ({ food: n }), soldiers = n => ({ soldiers: n }), loot = () => ({ loot: 1 });
  const choose = (title, opts) => ({ choose: { title, opts } });
  const needGold = n => S => S.hero.gold >= n ? null : "Needs " + n + " gold";
  const hard12 = e => e.f.hard ? 12 : 10;
  const hard16 = e => e.f.hard ? 16 : 14;
  const EASY_LOSE = F([{ loss: 1 }, { fatigue: 1 }]);           // soldiers first, or 1 Health; +1 Fatigue
  const ROUND_LOSE = F([{ fatigue: 1 }]);                        // round losses are paid round by round; +1 Fatigue at the end
  const GOLD_OR_FOOD = choose("A little gold or food", [{ label: "1 Gold", key: "gold", give: [gold(1)] }, { label: "1 Food", key: "food", give: [food(1)] }]);
  const GOLD_OR_SUPPLIES = choose("A little gold or supplies", [{ label: "1 Gold", key: "gold", give: [gold(1)] }, { label: "1 Food", key: "food", give: [food(1)] }, { label: "1 Water", key: "water", give: [{ water: 1 }] }]);
  const TRINKET1 = choose("Choose the trinket", [{ label: "+1 Wits trinket", key: "wits", give: [{ gear: { slot: "trinket", kind: "wits", n: 1 } }] }, { label: "+1 Leadership trinket", key: "leadership", give: [{ gear: { slot: "trinket", kind: "leadership", n: 1 } }] }]);
  const GOLD_OR_TRINKET = choose("A little gold or a small trinket", [{ label: "1 Gold", key: "gold", give: [gold(1)] }, { label: "+1 Wits trinket", key: "wits", give: [{ gear: { slot: "trinket", kind: "wits", n: 1 } }] }, { label: "+1 Leadership trinket", key: "leadership", give: [{ gear: { slot: "trinket", kind: "leadership", n: 1 } }] }]);
  const ARTIFACT = choose("Choose the artifact's slot", [
    { label: "Weapon: +2 Might", key: "weapon", give: [{ gear: { slot: "weapon", n: 2 } }] },
    { label: "Armor: blocks 2 losses", key: "armor", give: [{ gear: { slot: "armor", n: 2 } }] },
    { label: "Trinket: +2 Wits", key: "wits", give: [{ gear: { slot: "trinket", kind: "wits", n: 2 } }] },
    { label: "Trinket: +2 Leadership", key: "leadership", give: [{ gear: { slot: "trinket", kind: "leadership", n: 2 } }] }]);
  const plainCombat = (label, give) => ({ start: { opts: [opt(label, fight(W(give), EASY_LOSE))] } });
  const roundCombat = (label, give) => ({ start: { opts: [opt(label, fight(W(give), ROUND_LOSE))] } });
  const walk = () => opt("Walk away", go(L()));

  const PLAY = {
    E1: { short: "Combat vs 7, one roll. Win: tile, XP, a little food.", nodes: plainCombat("Kill the goat", [food(1)]) },
    E2: { short: "Combat vs 7, one roll. Win: tile, XP, the hide (loot).", nodes: plainCombat("Bring down the wolf", [loot()]) },
    E3: { short: "Pay 1 gold, talk (Wits 7) or fight (7). Fight win: their gold.", nodes: {
      start: { opts: [
        opt("Pay the toll (1 gold)", go(W([], { cost: [{ pay: 1 }] })), needGold(1)),
        opt("Talk them down", chk("wits", W(), "attack")),
        opt("Fight", fight(W([gold(1)]), EASY_LOSE))] },
      attack: { prompt: "They attack! Resolve a single combat roll vs 7.", opts: [opt("Fight back", fight(W(), EASY_LOSE))] } } },
    E4: { short: "Wits vs 7. Win: tile, XP, a little gold or supplies.", nodes: { start: { opts: [
      opt("Follow the trail", chk("wits", W([GOLD_OR_SUPPLIES]), F([{ fatigue: 1 }, { waterLoss: 1 }]))),
      opt("Wait and watch", chk("wits", W([GOLD_OR_SUPPLIES]), F([{ fatigue: 1 }])))] } } },
    E5: { short: "Might or Wits vs 7. Win: tile and XP.", nodes: { start: { opts: [
      opt("Clear the wreckage", chk("might", W(), F([{ health: 1 }, { fatigue: 1 }]))),
      opt("Find another way around", chk("wits", W(), F([{ fatigue: 1 }, { waterLoss: 1 }])))] } } },
    E6: { short: "Combat vs 7, one roll. Win: tile, XP, a little food.", nodes: plainCombat("Put the boar down", [food(1)]) },
    E7: { short: "Wits or Leadership vs 7. Win: tile, XP, a little gold or food.", nodes: { start: { opts: [
      opt("Search carefully yourself", chk("wits", W([GOLD_OR_FOOD]), F([{ fatigue: 1 }, { waterLoss: 1 }]))),
      opt("Organize the camp into a search", chk("leadership", W([GOLD_OR_FOOD]), F([{ fatigue: 1 }])))] } } },
    E8: { short: "Combat vs 7, one roll. Win: tile and XP.", nodes: plainCombat("Put it back down", []) },
    E9: { short: "Help (Wits or Might 7) or stand guard (combat 7).", nodes: {
      start: { opts: [
        opt("Help them repair (Wits)", chk("wits", W([gold(1)]), { to: "beast", cost: [{ fatigue: 1 }] })),
        opt("Help them repair (Might)", chk("might", W([gold(1)]), { to: "beast", cost: [{ fatigue: 1 }] })),
        opt("Stand guard and wait for the hunter", fight(W([food(1)]), EASY_LOSE))] },
      beast: { prompt: "A beast arrives. Fight it (single combat roll vs 7) or leave.", opts: [opt("Fight the beast", fight(W(), EASY_LOSE)), opt("Leave", go(F()))] } } },
    E10: { short: "Combat vs 7, one roll. Win: tile and XP.", nodes: plainCombat("Clear the nest", []) },
    E11: { short: "Wits or Endurance vs 7. Wits win also refills Water.", nodes: { start: { opts: [
      opt("Find and clear the source", chk("wits", W([{ water: "full" }]), F([{ fatigue: 1 }]))),
      opt("Haul fresh water in", chk("endurance", W(), F([{ health: 1 }, { fatigue: 1 }])))] } } },
    E12: { short: "Combat vs 7, one roll. Win: tile, XP, a little food.", nodes: plainCombat("Clear the swarm", [food(1)]) },
    E13: { short: "Duel alone (7) or talk (Wits 7). Duel win: spare weapon.", nodes: {
      start: { opts: [
        opt("Accept the duel (no soldiers)", fight(W([{ gear: { slot: "weapon", n: 1 } }]), F([{ loss: 1, hp: true }, { fatigue: 1 }]), { noSoldiers: true })),
        opt("Talk your way past", chk("wits", W(), "attack"))] },
      attack: { prompt: "They attack anyway. Single combat roll vs 7; soldiers may help this time.", opts: [opt("Fight", fight(W(), EASY_LOSE))] } } },
    E14: { short: "Wits vs 7. Win: tile, XP, a little food or gold.", nodes: { start: { opts: [
      opt("Follow the tracks", chk("wits", W([GOLD_OR_FOOD]), F([{ fatigue: 1 }, { waterLoss: 1 }]))),
      opt("Ask around", chk("wits", W([GOLD_OR_FOOD]), F([{ fatigue: 1 }])))] } } },
    E15: { short: "Pay 1 gold, or Wits vs 7. Fail: 1 Health, 1 Fatigue.", nodes: { start: { opts: [
      opt("Pay for the full story (1 gold)", go(W([], { cost: [{ pay: 1 }] })), needGold(1)),
      opt("Trust your own eyes", chk("wits", W(), F([{ health: 1 }, { fatigue: 1 }])))] } } },
    E16: { short: "Combat vs 7, one roll. Win: tile and XP.", nodes: plainCombat("Stop the effigy", []) },
    E17: { short: "Combat vs 7, one roll. Win: tile, XP, a little food.", nodes: plainCombat("Bring the beast down", [food(1)]) },
    E18: { short: "Combat vs 7, one roll. Win: tile and XP.", nodes: plainCombat("Deal with the hound", []) },

    M1: { short: "Combat vs 10, rounds. Win: tile, XP, camp gold (3).", nodes: roundCombat("Clear out the camp", [gold(3)]) },
    M2: { short: "Wits vs 10, then negotiate, back a family or fight.", nodes: {
      start: { prompt: "Step 1 — Hear both sides.", opts: [opt("Hear both sides", chk("wits", "decide", { to: "decide", set: { hard: true } })), walk()] },
      decide: { prompt: e => "Step 2 — Decide." + (e.f.hard ? " You misread the feud: Wits checks are vs 12." : ""), opts: [
        opt("Negotiate a split", chk("wits", W([gold(2)]), "turned", { target: hard12 })),
        opt("Back one family (no check, +2 soldiers)", go(W([soldiers(2)]))),
        opt("Seize the ground yourself", fight(W(), ROUND_LOSE)), walk()] },
      turned: { prompt: "They turn on you. Fight (rounds vs 10) or retreat and leave the tile unclaimed.", opts: [opt("Fight", fight(W(), ROUND_LOSE)), opt("Retreat", go(F([{ fatigue: 1 }])))] } } },
    M3: { short: "Track (Wits 10), then fight in rounds or spare it.", nodes: {
      start: { prompt: "Step 1 — Track it.", opts: [opt("Track it", chk("wits", { to: "decide", set: { tracked: true } }, { to: "ambush", cost: [{ loss: 1 }] })), walk()] },
      ambush: { prompt: "It found you first! Straight to a fight (rounds vs 10). You cannot spare it.", opts: [opt("Fight", fight(W([loot()]), ROUND_LOSE))] },
      decide: { prompt: "Step 2 — Decide. You found it on your terms: +1 on your first combat roll.", opts: [
        opt("Finish it", fight(W([loot()]), ROUND_LOSE, { firstBonus: 1 })),
        opt("Spare it and drive it off (Wits)", chk("wits", W(), "attacks")),
        opt("Spare it and drive it off (Endurance)", chk("endurance", W(), "attacks"))] },
      attacks: { prompt: "It attacks anyway. Fight in rounds vs 10, no first-round bonus.", opts: [opt("Fight", fight(W([loot()]), ROUND_LOSE))] } } },
    M4: { short: "Examine (Wits 10), then treat, carry to town, or leave.", nodes: {
      start: { prompt: "Step 1 — Examine them.", opts: [opt("Examine them", chk("wits", "decide", { to: "exposed", set: { hard: true } })), walk()] },
      exposed: { prompt: "You risk exposure: Endurance check vs 10 or lose 1 Health. Then Step 2 treat checks are vs 12.", opts: [opt("Make the Endurance check", chk("endurance", "decide", { to: "decide", cost: [{ health: 1 }] }))] },
      decide: { prompt: e => "Step 2 — Decide." + (e.f.hard ? " Treat checks are vs 12." : ""), opts: [
        opt("Treat them", chk("wits", W([GOLD_OR_TRINKET]), F([{ fatigue: 1 }]), { target: hard12 })),
        opt("Get them to the nearest town (−1 Water, +1 Fatigue)", go(W([], { cost: [{ waterLoss: 1 }, { fatigue: 1 }] }))),
        opt("Leave them and push on", go(L([{ fatigue: 1 }])))] } } },
    M5: { short: "Combat vs 10, rounds. Win: tile, XP, loot.", nodes: roundCombat("Fight the brute", [loot()]) },
    M6: { short: "Read the markings (Wits 10), then offer, take, or leave.", nodes: {
      start: { prompt: "Step 1 — Read the markings.", opts: [opt("Read the markings", chk("wits", "decide", { to: "decide", set: { failed1: true } })), walk()] },
      decide: { prompt: e => "Step 2 — Decide." + (e.f.failed1 ? " You could not read the rite: the offering is closed, and taking the treasure means a fight." : ""), opts: [
        opt("Make the proper offering (+1 blessing)", go(W([{ blessing: 1 }])), (S, e) => e.f.failed1 ? "Needs success in Step 1" : null),
        opt("Take the shrine's treasure", e => e.f.failed1 ? fight(W([loot()]), ROUND_LOSE) : chk("wits", W([gold(3)]), "guardian")),
        opt("Leave the shrine untouched and claim the ground", go(W()))] },
      guardian: { prompt: "A guardian appears! Fight in rounds vs 10. Win and you still get the tile, XP and loot.", opts: [opt("Fight the guardian", fight(W([loot()]), ROUND_LOSE))] } } },
    M7: { short: "Recruit (Wits/Lead 10), fight in rounds, or drive them off.", nodes: {
      start: { opts: [
        opt("Talk them into your service (Wits)", chk("wits", W([soldiers(3)]), "force")),
        opt("Talk them into your service (Leadership)", chk("leadership", W([soldiers(3)]), "force")),
        opt("Disarm them by force", fight(W([gold(1)]), ROUND_LOSE)),
        opt("Drive them off and let them go", chk("wits", W(), "force"))] },
      force: { prompt: "They fight! Resolve Option 2: rounds vs 10 (no recruits if you win).", opts: [opt("Fight", fight(W([gold(1)]), ROUND_LOSE))] } } },
    M8: { short: "Combat vs 10, rounds. Win: tile and XP.", nodes: roundCombat("Hunt the pack", []) },
    M9: { short: "Combat vs 10, rounds. Win: tile, XP, pay chest (3).", nodes: roundCombat("Fight the rival company", [gold(3)]) },
    M10: { short: "Inspect (Wits 10), then break the curse, pocket it, or refuse.", nodes: {
      start: { prompt: "Step 1 — Inspect it.", opts: [opt("Inspect it", chk("wits", "decide", { to: "decide", set: { hard: true } })), walk()] },
      decide: { prompt: e => "Step 2 — Decide." + (e.f.hard ? " You are guessing: checks are vs 12." : ""), opts: [
        opt("Break the curse", chk("wits", W([gold(3), TRINKET1]), F([{ health: 1 }, { fatigue: 1 }]), { target: hard12 })),
        opt("Pocket it without cleansing (Endurance)", chk("endurance", W([gold(1)]), F([{ health: 2 }, { fatigue: 2 }]), { target: hard12 })),
        opt("Refuse and walk away", go(L()))] } } },
    M11: { short: "Pay 3 gold, trick it (Wits 10), or fight (rounds).", nodes: {
      start: { opts: [
        opt("Pay the tribute (3 gold)", go(W([], { cost: [{ pay: 3 }] })), needGold(3)),
        opt("Trick it", chk("wits", W(), "attacks")),
        opt("Fight it", fight(W([gold(3)]), ROUND_LOSE))] },
      attacks: { prompt: "It attacks! Resolve Option 3: rounds vs 10.", opts: [opt("Fight it", fight(W([gold(3)]), ROUND_LOSE))] } } },
    M12: { short: "Combat vs 10, rounds. Win: tile, XP, a relic (loot).", nodes: roundCombat("End their watch", [loot()]) },

    H1: { short: "Combat vs 14, rounds, 2 lost per miss. Sheriff offers 10 soldiers.", nodes: { start: {
      prompt: "The sheriff offers 10 soldiers for this fight only (they do not count against your Leadership cap).", opts: [
        opt("Accept the sheriff's 10 soldiers and attack", fight(e => W([gold(3), soldiers(e.fight.sheriff)]), ROUND_LOSE, { sheriff: 10 })),
        opt("Refuse and fight with your own force", fight(W([gold(3)]), ROUND_LOSE)), walk()] } } },
    H2: { short: "Combat vs 14, rounds, 2 lost per miss. The captain may join.", nodes: { start: { opts: [
      opt("Break the siege", fight(W([choose("The defending captain offers to join you", [
        { label: "Rhea Flint joins you (her 3 soldiers follow her)", key: "hero", give: [{ recruit: "Rhea Flint", with: 3 }] },
        { label: "Decline: take the 3 soldiers and a little gold", key: "soldiers", give: [soldiers(3), gold(1)] }])]), ROUND_LOSE)), walk()] } } },
    H3: { short: "Earn respect (Wits, then Might/Lead vs 14). A hero may join.", nodes: {
      start: { prompt: "Step 1 — Share a meal and state your cause.", opts: [opt("Share a meal and state your cause", chk("wits", { to: "test", set: { respect: 1 } }, { to: "test", set: { failed1: true } })), walk()] },
      test: { prompt: "Step 2 — Pass their test. Choose Might or Leadership.", opts: [
        opt("Test of Might", chk("might", e => ({ to: "terms", set: { respect: (e.f.respect || 0) + 1 } }), e => ({ to: "terms", set: { noJoin: !!e.f.failed1 } }))),
        opt("Test of Leadership", chk("leadership", e => ({ to: "terms", set: { respect: (e.f.respect || 0) + 1 } }), e => ({ to: "terms", set: { noJoin: !!e.f.failed1 } }))), walk()] },
      terms: { prompt: e => "Step 3 — They name their terms. Respect: " + (e.f.respect || 0) + "." + (e.f.noJoin ? " They will not join you: only the fight or walking away is left." : ""), opts: [
        opt("Ask them to join", e => (e.f.respect || 0) >= 2 ? go(W([{ recruit: "Kael Ashen" }])) : go("last"), (S, e) => e.f.noJoin ? "They will not join" : (e.f.respect || 0) < 1 ? "Needs at least 1 respect" : null),
        opt("Take their blessing instead (a trinket)", go(W([TRINKET1])), (S, e) => e.f.noJoin ? "Not offered" : null),
        opt("Challenge them for the ground", fight(W([loot()]), ROUND_LOSE)), walk()] },
      last: { prompt: "Only 1 respect: one last Wits or Leadership check vs 14. If it fails, you still claim the tile and get a parting trinket.", opts: [
        opt("Make your case (Wits)", chk("wits", W([{ recruit: "Kael Ashen" }]), W([TRINKET1]), { recruit: true })),
        opt("Make your case (Leadership)", chk("leadership", W([{ recruit: "Kael Ashen" }]), W([TRINKET1]), { recruit: true }))] } } },
    H4: { short: "Combat vs 14, rounds, 2 lost per miss. Win: an artifact.", nodes: { start: { opts: [opt("Bring down the guardian", fight(W([ARTIFACT]), ROUND_LOSE)), walk()] } } },
    H5: { short: "Judge the offer (Wits 14). Gift or trap? A hero may join.", start: (e, roll) => { if (e.t.h5 === undefined) e.t.h5 = roll() <= 4 ? "genuine" : "trap"; },
      nodes: {
        start: { prompt: "Step 1 — Judge the offer.", opts: [opt("Judge the offer", chk("wits", { to: "choose", set: { knows: true } }, "choose")), walk()] },
        choose: { prompt: e => "Step 2 — Choose. " + (e.f.knows ? "You see it clearly: the offer is " + (e.t.h5 === "genuine" ? "GENUINE." : "a TRAP.") : "You cannot tell if it is genuine or a trap."), opts: [
          opt("Accept the defection", e => e.t.h5 === "genuine" ? go("officer") : fight(W(), ROUND_LOSE, { startDown: 2 })),
          opt("Refuse and prepare for a fight", e => e.t.h5 === "trap" ? fight(W(), ROUND_LOSE, { firstBonus: 2 }) : fight(W(), ROUND_LOSE)),
          walk()] },
        officer: { prompt: "Step 3 — The defection is genuine. Lieutenant Dara Voss offers to join you as a hero.", opts: [
          opt("Accept: Dara Voss joins you", go(W([{ recruit: "Dara Voss" }]))),
          opt("Decline: a little gold and 2 soldiers from the escort", go(W([gold(1), soldiers(2)])))] } } },
    H6: { short: "Find the source (Wits 14), then break the curse: 6 soldiers join.", nodes: {
      start: { prompt: "Step 1 — Find the source of the curse.", opts: [opt("Find the source", chk("wits", "brk", { to: "brk", set: { hard: true } })), walk()] },
      brk: { prompt: e => "Step 2 — Break it." + (e.f.hard ? " You are guessing: checks are vs 16, and a failure wakes the host as enemies." : ""), opts: [
        opt("Undo the rite", chk("wits", W([soldiers(6)]), "host", { target: hard16 })),
        opt("Destroy the relic", chk("might", W([soldiers(6)]), "host", { target: hard16 })),
        opt("Order them to drop the banner", chk("leadership", W([soldiers(6)]), "host", { target: hard16 }))] },
      host: { prompt: "Step 3 — The host attacks! Rounds vs 14. Win: the tile and XP, a relic, but no soldiers.", opts: [opt("Fight the host", fight(W([loot()]), ROUND_LOSE))] } } }
  };

  const slug = t => t.toLowerCase().replace(/[’']/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const MISSIONS = {};
  Object.keys(TXT).forEach(id => {
    const t = TXT[id], p = PLAY[id];
    if (!p) throw new Error("No play rules for " + id);
    MISSIONS[id] = Object.assign({}, t, { art: "assets/cards/" + slug(t.title) + ".webp", short: p.short, nodes: p.nodes, onStart: p.start || null,
      xp: t.tier === "Easy" ? 1 : t.tier === "Moderate" ? 2 : 3, loss: t.tier === "Hard" ? 2 : 1, rounds: t.tier !== "Easy" });
  });
  window.HCData.MISSIONS = MISSIONS;
  window.HCData.DECK = Object.keys(MISSIONS);
})();
