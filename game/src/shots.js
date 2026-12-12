// Screenshot staging and the autopilot. Scenes are not faked frames: each
// one plays the real engine forward from a fresh seeded run (the same trick
// the kit's starter uses), so a screenshot is a moment a player could reach.
// The autopilot is also the balance tester: seeds it cannot win are tuned.

import {
  aliveEnemies, chooseEvent, claimReward, continueEvent, createRun, endTurn,
  enterNode, leaveShop, playCard, restHeal, restUpgrade, setTarget, usePotion,
} from './engine.js';
import { cardValue, statsOf } from './cards.js';
import { intentOf } from './enemies.js';

function incomingDamage(run) {
  let total = 0;
  for (const e of aliveEnemies(run)) {
    const m = intentOf(e);
    if (m.type === 'attack') total += Math.max(0, m.dmg + e.strength) * (m.hits || 1);
  }
  return total;
}

function lowestTarget(run) {
  const alive = aliveEnemies(run);
  let best = 0;
  for (let i = 1; i < alive.length; i += 1) {
    if (alive[i].hp < alive[best].hp) best = i;
  }
  return best;
}

/** Greedy one-card choice: powers and status riders first, big hits next, block when a hit is coming. */
function bestPlayIndex(run) {
  const c = run.combat;
  const incoming = incomingDamage(run);
  let best = -1;
  let bestScore = -Infinity;
  c.hand.forEach((card, i) => {
    const s = statsOf(card);
    if (s.cost > c.energy) return;
    let score = 0;
    if (s.type === 'power') score = 100;
    else if (s.type === 'attack' && (s.vuln || s.weak || s.poison)) score = 80 + (s.dmg || 0);
    else if (s.type === 'attack') score = 50 + (s.dmg || 0) * (s.hits || 1);
    else if (s.type === 'skill' && s.draw && !(s.block && incoming >= 6)) score = 45;
    else if (s.type === 'skill' && s.block && (incoming >= 6 || run.hp <= 30)) score = 40 + s.block;
    else return;
    if (score > bestScore) { bestScore = score; best = i; }
  });
  return best;
}

/** Play the current fight to its end with the greedy autopilot. */
export function autopilotCombat(run) {
  let guard = 0;
  while (run.screen === 'combat' && guard < 600) {
    guard += 1;
    if (run.potion && run.potion.id === 'flask') {
      setTarget(run, lowestTarget(run));
      const t = aliveEnemies(run)[run.combat.target];
      if (t && t.hp <= 14) usePotion(run);
    }
    if (run.screen !== 'combat') break;
    setTarget(run, lowestTarget(run));
    const idx = bestPlayIndex(run);
    if (idx >= 0) playCard(run, idx);
    else endTurn(run);
  }
  return run;
}

/** Reckless pilot: never blocks, never plays a skill. Used to prove the defeat path. */
export function recklessCombat(run) {
  let guard = 0;
  while (run.screen === 'combat' && guard < 600) {
    guard += 1;
    endTurn(run);
  }
  return run;
}

function claimBestReward(run) {
  const r = run.reward;
  if (!r) return;
  let bestIdx = null;
  let bestVal = -Infinity;
  r.choices.forEach((defId, i) => {
    const v = cardValue(defId);
    if (v > bestVal) { bestVal = v; bestIdx = i; }
  });
  claimReward(run, bestIdx);
}

function resolveRoom(run, nodeIndex) {
  if (!enterNode(run, run.floorCompleted, nodeIndex)) return false;
  if (run.screen === 'combat') autopilotCombat(run);
  if (run.screen === 'reward') claimBestReward(run);
  else if (run.screen === 'shop') {
    // The autopilot keeps its gold; leaving resolves the room.
    leaveShop(run);
  } else if (run.screen === 'rest') {
    if (run.hp < run.maxHp * 0.6) restHeal(run);
    else {
      const idx = run.deck.findIndex((card) => !card.upgraded);
      if (idx >= 0) restUpgrade(run, idx);
      else restHeal(run);
    }
  } else if (run.screen === 'event') {
    chooseEvent(run, 0);
    continueEvent(run);
  }
  return true;
}

function chooseNextNode(run) {
  const nodes = run.map[run.floorCompleted];
  if (!nodes) return 0;
  if (run.hp < run.maxHp * 0.32) {
    const rest = nodes.findIndex((n) => n.type === 'rest');
    if (rest >= 0) return rest;
  }
  const priority = ['boss', 'battle', 'elite', 'rest', 'event', 'shop'];
  for (const type of priority) {
    const idx = nodes.findIndex((n) => n.type === type);
    if (idx >= 0) return idx;
  }
  return 0;
}

/** Play a whole run with the autopilot; returns the finished run. */
export function autopilotRun(seed) {
  const run = createRun(seed);
  let guard = 0;
  while (run.screen !== 'victory' && run.screen !== 'defeat' && guard < 60) {
    guard += 1;
    if (run.screen === 'map') resolveRoom(run, chooseNextNode(run));
    else if (run.screen === 'reward') claimBestReward(run);
    else break;
  }
  return run;
}

/**
 * Stage a named screenshot scene: map, combat, reward, victory or defeat.
 * Victory searches forward from the given seed for the first seed the
 * autopilot wins outright, so the frame is always a genuine win.
 */
export function stageShot(name, seed) {
  if (name === 'victory') {
    for (let s = seed; s < seed + 200; s += 1) {
      const run = autopilotRun(s);
      if (run.screen === 'victory') return { run, ui: {} };
    }
    return { run: autopilotRun(seed), ui: {} };
  }
  const run = createRun(seed);
  if (name === 'map') {
    resolveRoom(run, 1);
    if (run.screen === 'map') resolveRoom(run, 0);
    return { run, ui: {} };
  }
  if (name === 'reward') {
    enterNode(run, 0, 0);
    autopilotCombat(run);
    return { run, ui: {} };
  }
  if (name === 'defeat') {
    enterNode(run, 0, 0);
    recklessCombat(run);
    while (run.screen === 'combat' && run.hp > 0) endTurn(run);
    return { run, ui: {} };
  }
  // combat (default): a real fight, a few cards already played, energy to spare.
  enterNode(run, 0, 0);
  let guard = 0;
  while (run.screen === 'combat' && run.combat.energy > 1 && guard < 6) {
    guard += 1;
    setTarget(run, lowestTarget(run));
    const idx = bestPlayIndex(run);
    if (idx < 0 || !playCard(run, idx)) break;
  }
  return { run, ui: {} };
}
