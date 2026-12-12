// The rules, with no drawing and no DOM: a run is a 12-floor climb up a
// drowned lighthouse. Each floor offers three rooms; finishing a room moves
// the climb one floor up, and floor 12 holds the Wickwarden. Combat is
// turn-based card play against enemies whose next move is always shown.

import { createRandom, pick, randInt, shuffle, weightedPick } from './random.js';
import { draftPool, makeCard, starterDeck, statsOf } from './cards.js';
import { elitePool, enemyDef, makeEnemy, normalPool } from './enemies.js';

export const FLOORS = 12;
export const MAX_ENERGY = 3;
export const HAND_SIZE = 5;
export const START_HP = 85;
export const START_GOLD = 99;

export const POTIONS = {
  flask: { id: 'flask', name: 'Fire Flask', text: 'Deal 12 damage to an enemy.', icon: 'flame' },
  draught: { id: 'draught', name: 'Swift Draught', text: 'Draw 2 cards.', icon: 'wind' },
};

function log(run, line) {
  run.log.push(line);
  if (run.log.length > 40) run.log.shift();
}

function combatLog(run, line) {
  run.combat.log.push(line);
  if (run.combat.log.length > 30) run.combat.log.shift();
  log(run, line);
}

export function heal(run, amount) {
  run.hp = Math.min(run.maxHp, run.hp + amount);
}

export function loseHp(run, amount, killer) {
  run.hp -= amount;
  if (run.hp <= 0) {
    run.hp = 0;
    run.screen = 'defeat';
    run.killer = killer || 'the tower';
  }
}

function battlePoolFor(floorIndex) {
  const all = normalPool();
  if (floorIndex <= 1) return all.filter((id) => ['imp', 'moth', 'eel'].includes(id));
  if (floorIndex <= 5) return all.filter((id) => id !== 'brute');
  return all;
}

function generateMap(rng) {
  const floors = [];
  for (let f = 0; f < FLOORS; f += 1) {
    if (f === FLOORS - 1) {
      floors.push([{ type: 'boss', visited: false }]);
      continue;
    }
    const nodes = [];
    for (let n = 0; n < 3; n += 1) {
      let type;
      if (f === 0) type = 'battle';
      else if (f === 6 && n === 1) type = 'rest';
      else {
        type = weightedPick(rng, [
          { value: 'battle', weight: 38 },
          { value: 'event', weight: 18 },
          { value: 'shop', weight: 12 },
          { value: 'rest', weight: 12 },
          { value: f >= 3 ? 'elite' : 'battle', weight: 12 },
        ]);
      }
      nodes.push({ type, visited: false });
    }
    floors.push(nodes);
  }
  return floors;
}

export function createRun(seed) {
  const rng = createRandom(seed);
  const run = {
    seed,
    rng,
    hp: START_HP,
    maxHp: START_HP,
    gold: START_GOLD,
    deck: starterDeck(),
    potion: null,
    floorCompleted: 0,
    map: generateMap(rng),
    atNode: null,
    screen: 'map',
    combat: null,
    reward: null,
    shop: null,
    event: null,
    killer: null,
    kills: 0,
    turns: 0,
    log: [`Seed ${seed}: the tide is rising. Climb.`],
  };
  return run;
}

export function availableNodes(run) {
  if (run.floorCompleted >= FLOORS) return [];
  return run.map[run.floorCompleted];
}

function resolveNode(run) {
  if (run.atNode) run.atNode.visited = true;
  run.floorCompleted += 1;
  run.atNode = null;
  run.combat = null;
  run.reward = null;
  run.shop = null;
  run.event = null;
  run.screen = run.floorCompleted >= FLOORS ? 'victory' : 'map';
}

function enemyTeamFor(run, node) {
  const f = run.floorCompleted;
  const rng = run.rng;
  if (node.type === 'boss') return [makeEnemy('warden')];
  if (node.type === 'elite') {
    const team = [makeEnemy(pick(rng, elitePool()))];
    if (f >= 7 && rng() < 0.35) team.push(makeEnemy('imp'));
    return team;
  }
  const team = [makeEnemy(pick(rng, battlePoolFor(f)))];
  if (f >= 4 && rng() < 0.3) team.push(makeEnemy(pick(rng, battlePoolFor(f))));
  return team;
}

function drawCards(run, count) {
  const c = run.combat;
  for (let i = 0; i < count; i += 1) {
    if (c.drawPile.length === 0) {
      if (c.discardPile.length === 0) return;
      c.drawPile = shuffle(run.rng, c.discardPile);
      c.discardPile = [];
      combatLog(run, 'Discard pile reshuffled.');
    }
    c.hand.push(c.drawPile.pop());
  }
}

function startPlayerTurn(run) {
  const c = run.combat;
  c.turn += 1;
  run.turns += 1;
  c.energy = MAX_ENERGY;
  c.player.block = 0;
  if (c.player.powers.waxheart > 0) {
    c.player.block += 3 * c.player.powers.waxheart;
    combatLog(run, `Wax Heart: +${3 * c.player.powers.waxheart} Block.`);
  }
  const draw = HAND_SIZE + c.player.powers.quickhands;
  drawCards(run, draw);
}

export function startCombat(run, node) {
  const c = {
    enemies: enemyTeamFor(run, node),
    elite: node.type === 'elite',
    boss: node.type === 'boss',
    turn: 0,
    energy: MAX_ENERGY,
    drawPile: shuffle(run.rng, run.deck.slice()),
    hand: [],
    discardPile: [],
    exhaustPile: [],
    target: 0,
    player: { block: 0, strength: 0, vulnerable: 0, weak: 0, powers: { waxheart: 0, quickhands: 0 } },
    log: [],
  };
  run.combat = c;
  run.screen = 'combat';
  const names = c.enemies.map((e) => e.name).join(' and ');
  combatLog(run, `${names} block the stairs!`);
  startPlayerTurn(run);
}

export function aliveEnemies(run) {
  return run.combat.enemies.filter((e) => e.hp > 0);
}

export function setTarget(run, index) {
  const alive = aliveEnemies(run);
  if (index >= 0 && index < alive.length) run.combat.target = index;
}

function currentTarget(run) {
  const alive = aliveEnemies(run);
  if (alive.length === 0) return null;
  if (run.combat.target >= alive.length) run.combat.target = 0;
  return alive[run.combat.target];
}

function hitEnemy(run, enemy, rawDmg) {
  let dmg = rawDmg;
  if (enemy.vulnerable > 0) dmg = Math.floor(dmg * 1.5);
  const blocked = Math.min(enemy.block, dmg);
  enemy.block -= blocked;
  const dealt = dmg - blocked;
  enemy.hp -= dealt;
  return dealt;
}

function hitPlayer(run, rawDmg, attackerName) {
  const p = run.combat.player;
  let dmg = rawDmg;
  if (p.vulnerable > 0) dmg = Math.floor(dmg * 1.5);
  const blocked = Math.min(p.block, dmg);
  p.block -= blocked;
  const dealt = dmg - blocked;
  if (dealt > 0) {
    run.hp -= dealt;
    combatLog(run, `${attackerName} hits you for ${dealt}.`);
    if (run.hp <= 0) {
      run.hp = 0;
      run.screen = 'defeat';
      run.killer = attackerName;
    }
  } else {
    combatLog(run, `${attackerName} is blocked.`);
  }
  return dealt;
}

function playerDamage(run, stats, target) {
  let dmg = stats.dmg + run.combat.player.strength;
  if (target && target.vulnerable > 0) dmg = Math.floor(dmg * 1.5);
  if (run.combat.player.weak > 0) dmg = Math.floor(dmg * 0.75);
  return Math.max(0, dmg);
}

function applyCard(run, card, stats) {
  const c = run.combat;
  const p = c.player;
  const target = currentTarget(run);
  if (stats.block) p.block += stats.block;
  if (stats.strength) p.strength += stats.strength;
  if (stats.draw) drawCards(run, stats.draw);
  if (stats.heal) heal(run, stats.heal);
  if (stats.type === 'power') {
    if (card.defId === 'waxheart') p.powers.waxheart += 1;
    if (card.defId === 'quickhands') p.powers.quickhands += 1;
    combatLog(run, `Power kindled: ${stats.name}.`);
    return;
  }
  if (stats.type !== 'attack') return;
  const targets = stats.aoe ? aliveEnemies(run) : (target ? [target] : []);
  for (const t of targets) {
    let perHit = playerDamage(run, stats, t);
    if (card.defId === 'lanternfall' && t.vulnerable > 0) perHit += 8;
    const hits = stats.hits || 1;
    for (let h = 0; h < hits; h += 1) {
      if (t.hp <= 0) break;
      hitEnemy(run, t, perHit);
    }
    if (stats.vuln) t.vulnerable += stats.vuln;
    if (stats.weak) t.weak += stats.weak;
    if (stats.poison) t.poison += stats.poison;
  }
  if (stats.heal && target) combatLog(run, `Siphon mends ${stats.heal} HP.`);
}

export function canPlay(run, handIndex) {
  const c = run.combat;
  if (!c || run.screen !== 'combat') return false;
  const card = c.hand[handIndex];
  if (!card) return false;
  return statsOf(card).cost <= c.energy;
}

export function playCard(run, handIndex) {
  const c = run.combat;
  if (!canPlay(run, handIndex)) return false;
  const card = c.hand[handIndex];
  const stats = statsOf(card);
  c.energy -= stats.cost;
  c.hand.splice(handIndex, 1);
  applyCard(run, card, stats);
  if (stats.type === 'power' || stats.exhaust) c.exhaustPile.push(card);
  else c.discardPile.push(card);
  const alive = aliveEnemies(run);
  if (alive.length === 0) {
    winCombat(run);
  } else if (c.target >= alive.length) {
    c.target = 0;
  }
  return true;
}

export function usePotion(run) {
  const c = run.combat;
  if (!c || !run.potion || run.screen !== 'combat') return false;
  const potion = run.potion;
  run.potion = null;
  if (potion.id === 'flask') {
    const t = currentTarget(run);
    if (t) {
      hitEnemy(run, t, 12);
      combatLog(run, `Fire Flask bursts for 12 on ${t.name}.`);
    }
  } else if (potion.id === 'draught') {
    drawCards(run, 2);
    combatLog(run, 'Swift Draught: draw 2 cards.');
  }
  if (aliveEnemies(run).length === 0) winCombat(run);
  return true;
}

function draftChoices(run, elite) {
  const choices = [];
  const seen = new Set();
  for (let slot = 0; slot < 3; slot += 1) {
    for (let tries = 0; tries < 24; tries += 1) {
      const rarity = weightedPick(run.rng, elite
        ? [{ value: 'common', weight: 45 }, { value: 'uncommon', weight: 35 }, { value: 'rare', weight: 20 }]
        : [{ value: 'common', weight: 60 }, { value: 'uncommon', weight: 28 }, { value: 'rare', weight: 12 }]);
      const def = pick(run.rng, draftPool(rarity));
      if (!seen.has(def.id)) {
        seen.add(def.id);
        choices.push(def.id);
        break;
      }
    }
  }
  return choices;
}

function winCombat(run) {
  const c = run.combat;
  run.kills += c.enemies.length;
  if (c.boss) {
    run.gold += 150;
    run.floorCompleted = FLOORS;
    run.screen = 'victory';
    log(run, 'The Wickwarden goes dark. The tower is yours.');
    return;
  }
  const gold = c.elite ? randInt(run.rng, 55, 85) : randInt(run.rng, 22, 42);
  const potionDrop = run.rng() < (c.elite ? 0.65 : 0.35) ? pick(run.rng, ['flask', 'draught']) : null;
  run.reward = { gold, potionId: potionDrop, choices: draftChoices(run, c.elite), elite: c.elite };
  run.screen = 'reward';
  log(run, `Room cleared. +${gold} gold waiting.`);
}

export function claimReward(run, choiceIndex) {
  const r = run.reward;
  if (!r) return;
  run.gold += r.gold;
  if (r.potionId) {
    if (!run.potion) {
      run.potion = POTIONS[r.potionId];
      log(run, `Pocketed a ${run.potion.name}.`);
    } else {
      run.gold += 12;
      log(run, 'Pouch full: the potion melts into 12 gold.');
    }
  }
  if (choiceIndex !== null && choiceIndex !== undefined && r.choices[choiceIndex]) {
    const card = makeCard(r.choices[choiceIndex]);
    run.deck.push(card);
    log(run, `Added ${card.defId} to the deck (${run.deck.length} cards).`);
  }
  resolveNode(run);
}

export function endTurn(run) {
  const c = run.combat;
  if (!c || run.screen !== 'combat') return;
  const p = c.player;
  if (p.vulnerable > 0) p.vulnerable -= 1;
  if (p.weak > 0) p.weak -= 1;
  c.discardPile.push(...c.hand);
  c.hand = [];
  // Enemy turns.
  for (const enemy of c.enemies) {
    if (enemy.hp <= 0) continue;
    enemy.block = 0;
    if (enemy.poison > 0) {
      enemy.hp -= enemy.poison;
      enemy.poison -= 1;
      combatLog(run, `${enemy.name} takes poison damage.`);
      if (enemy.hp <= 0) continue;
    }
    const def = enemyDef(enemy.defId);
    const move = def.moves[enemy.moveIndex % def.moves.length];
    if (move.type === 'attack') {
      let dmg = move.dmg + enemy.strength;
      if (enemy.weak > 0) dmg = Math.floor(dmg * 0.75);
      for (let h = 0; h < (move.hits || 1); h += 1) {
        if (run.hp <= 0) break;
        hitPlayer(run, Math.max(0, dmg), enemy.name);
      }
      if (move.weak && run.hp > 0) p.weak += move.weak;
      if (move.vuln && run.hp > 0) p.vulnerable += move.vuln;
      if (move.poison && run.hp > 0) {
        // Poison on the player ticks at the start of the enemy phase; model
        // it as damage over the next enemy turns via a combat counter.
        c.playerPoison = (c.playerPoison || 0) + move.poison;
      }
    } else if (move.type === 'defend') {
      enemy.block += move.block;
      combatLog(run, `${enemy.name} gains ${move.block} Block.`);
    } else if (move.type === 'buff') {
      enemy.strength += move.strength;
      combatLog(run, `${enemy.name} gains ${move.strength} Strength.`);
    } else if (move.type === 'debuff') {
      if (move.weak) p.weak += move.weak;
      if (move.vuln) p.vulnerable += move.vuln;
      combatLog(run, `${enemy.name}: ${move.label}.`);
    }
    if (enemy.name === 'The Wickwarden' && !enemy.enraged && enemy.hp > 0 && enemy.hp <= enemy.maxHp / 2) {
      enemy.enraged = true;
      enemy.strength += 3;
      combatLog(run, 'The Wickwarden flares in fury: +3 Strength!');
    }
    enemy.moveIndex += 1;
    if (enemy.vulnerable > 0) enemy.vulnerable -= 1;
    if (enemy.weak > 0) enemy.weak -= 1;
    if (run.hp <= 0) break;
  }
  if (run.hp <= 0) return;
  if (c.playerPoison > 0) {
    run.hp -= c.playerPoison;
    c.playerPoison -= 1;
    combatLog(run, `Poison burns you for ${c.playerPoison + 1}.`);
    if (run.hp <= 0) {
      run.hp = 0;
      run.screen = 'defeat';
      run.killer = 'Wick Matriarch venom';
      return;
    }
  }
  if (aliveEnemies(run).length === 0) {
    winCombat(run);
    return;
  }
  startPlayerTurn(run);
}

export function enterNode(run, floorIndex, nodeIndex) {
  if (run.screen !== 'map') return false;
  if (floorIndex !== run.floorCompleted) return false;
  const node = run.map[floorIndex][nodeIndex];
  if (!node || node.visited) return false;
  run.atNode = node;
  run.lastNodeIndex = nodeIndex;
  if (node.type === 'battle' || node.type === 'elite' || node.type === 'boss') {
    startCombat(run, node);
  } else if (node.type === 'shop') {
    run.shop = makeShop(run);
    run.screen = 'shop';
  } else if (node.type === 'rest') {
    run.screen = 'rest';
  } else if (node.type === 'event') {
    run.event = makeEvent(run);
    run.screen = 'event';
  }
  log(run, `Floor ${floorIndex + 1}: ${node.type}.`);
  return true;
}

function makeShop(run) {
  const items = [];
  const seen = new Set();
  for (let i = 0; i < 3; i += 1) {
    for (let tries = 0; tries < 24; tries += 1) {
      const rarity = weightedPick(run.rng, [
        { value: 'common', weight: 55 }, { value: 'uncommon', weight: 32 }, { value: 'rare', weight: 13 },
      ]);
      const def = pick(run.rng, draftPool(rarity));
      if (seen.has(def.id)) continue;
      seen.add(def.id);
      const base = rarity === 'rare' ? 135 : rarity === 'uncommon' ? 76 : 52;
      items.push({ defId: def.id, price: base + randInt(run.rng, -8, 12), sold: false });
      break;
    }
  }
  return { items, removalPrice: 75, removalUsed: false, salvePrice: 40, removing: false };
}

export function buyShopCard(run, index) {
  const shop = run.shop;
  if (!shop || run.screen !== 'shop') return false;
  const item = shop.items[index];
  if (!item || item.sold || run.gold < item.price) return false;
  run.gold -= item.price;
  item.sold = true;
  run.deck.push(makeCard(item.defId));
  log(run, `Bought ${item.defId} for ${item.price} gold.`);
  return true;
}

export function buySalve(run) {
  const shop = run.shop;
  if (!shop || run.screen !== 'shop' || shop.salveUsed || run.gold < shop.salvePrice) return false;
  if (run.hp >= run.maxHp) return false;
  run.gold -= shop.salvePrice;
  shop.salveUsed = true;
  heal(run, Math.floor(run.maxHp * 0.25));
  log(run, 'Salve applied. Feeling steadier.');
  return true;
}

export function startRemoval(run) {
  const shop = run.shop;
  if (!shop || run.screen !== 'shop' || shop.removalUsed || run.gold < shop.removalPrice) return false;
  run.gold -= shop.removalPrice;
  shop.removalUsed = true;
  shop.removing = true;
  return true;
}

export function removeDeckCard(run, deckIndex) {
  if (deckIndex < 0 || deckIndex >= run.deck.length) return false;
  if (run.deck.length <= 5) return false;
  const [gone] = run.deck.splice(deckIndex, 1);
  log(run, `Burned ${gone.defId} from the deck (${run.deck.length} cards).`);
  return true;
}

export function leaveShop(run) {
  if (run.shop) run.shop.removing = false;
  resolveNode(run);
}

export function restHeal(run) {
  heal(run, Math.floor(run.maxHp * 0.3));
  log(run, `Rested. HP ${run.hp}/${run.maxHp}.`);
  resolveNode(run);
}

export function restUpgrade(run, deckIndex) {
  const card = run.deck[deckIndex];
  if (!card || card.upgraded) return false;
  card.upgraded = true;
  log(run, `Upgraded ${card.defId} to ${card.defId}+.`);
  resolveNode(run);
  return true;
}

const EVENTS = [
  {
    id: 'shrine', title: 'A Drowned Shrine',
    text: 'A saint of wicks kneels under black water, still lit. Its bowl is full of coins.',
    choices: [
      { label: 'Pray at the shrine', hint: 'Heal 14 HP', apply(run) { heal(run, 14); return 'Warmth spreads through your hands. (+14 HP)'; } },
      { label: 'Smash the bowl', hint: 'Gain 90 gold, lose 7 HP', apply(run) { run.gold += 90; loseHp(run, 7, 'the shrine\u2019s curse'); return 'The coins are yours. Something in the water notices. (+90 gold, -7 HP)'; } },
    ],
  },
  {
    id: 'moths', title: 'Lantern Moth Swarm',
    text: 'A cloud of pale moths spirals around a fallen lantern, guiding nothing in particular.',
    choices: [
      { label: 'Follow their spiral', hint: 'Gain a random uncommon card', apply(run) { const def = pick(run.rng, draftPool('uncommon')); run.deck.push(makeCard(def.id)); return `The moths scatter over a ${def.name}. Added to your deck.`; } },
      { label: 'Brush them aside', hint: 'Gain 45 gold', apply(run) { run.gold += 45; return 'They burst apart over a dropped purse. (+45 gold)'; } },
    ],
  },
  {
    id: 'spring', title: 'A Hot Spring in the Stairwell',
    text: 'Steam curls from a crack in the steps. It smells of salt and somebody else\u2019s soap.',
    choices: [
      { label: 'Soak your boots off', hint: 'Heal 30% of max HP', apply(run) { const amt = Math.floor(run.maxHp * 0.3); heal(run, amt); return `You emerge pink and brave. (+${amt} HP)`; } },
      { label: 'Bottle the spring water', hint: 'Gain a Swift Draught', apply(run) { if (!run.potion) { run.potion = POTIONS.draught; return 'Bottled: Swift Draught pocketed.'; } run.gold += 30; return 'Your pouch is full; the water sells for 30 gold at the next grate.'; } },
    ],
  },
  {
    id: 'bell', title: 'A Cracked Bell',
    text: 'A bell the size of a wardrobe lies cracked across the landing, its clapper still warm.',
    choices: [
      { label: 'Ring it once, properly', hint: 'Gain +6 max HP', apply(run) { run.maxHp += 6; heal(run, 6); return 'The note steadies your heart. Max HP +6.'; } },
      { label: 'Melt the bronze', hint: 'Gain 110 gold', apply(run) { run.gold += 110; return 'It pours into ingots before it cools. (+110 gold)'; } },
    ],
  },
];

function makeEvent(run) {
  const def = pick(run.rng, EVENTS);
  return { def, outcome: null };
}

export function chooseEvent(run, index) {
  const ev = run.event;
  if (!ev || ev.outcome || run.screen !== 'event') return false;
  const choice = ev.def.choices[index];
  if (!choice) return false;
  ev.outcome = choice.apply(run);
  log(run, ev.outcome);
  return true;
}

export function continueEvent(run) {
  if (!run.event || !run.event.outcome) return;
  if (run.screen === 'defeat') {
    run.event = null;
    return;
  }
  resolveNode(run);
}
