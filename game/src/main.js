// Boot and interaction. The game is turn-based, so there is no animation
// loop: the canvas redraws when something changes (a click, a key, a hover).
// ?seed=N fixes the run. ?shot=map|combat|reward|victory|defeat (with
// &seed=N) stages that scene with the real engine and sets
// window.__shotReady for screenshot tooling.

import {
  buySalve, buyShopCard, chooseEvent, claimReward, continueEvent, createRun,
  endTurn, enterNode, leaveShop, playCard, removeDeckCard, restHeal,
  restUpgrade, setTarget, startRemoval, usePotion,
} from './engine.js';
import { createRenderer } from './render.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 1000000000);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const renderer = createRenderer(canvas);

let run = createRun(seed);
const ui = { title: !shot, deckOpen: false, picking: null, hoverId: null };

function announce(message) {
  status.textContent = message;
}

function redraw() {
  renderer.draw(run, ui);
}

function freshRun(newSeed) {
  run = createRun(newSeed);
  ui.deckOpen = false;
  ui.picking = null;
  ui.title = false;
  announce(`New run, seed ${newSeed}. Floor 1 of 12.`);
  redraw();
}

function dispatch(action) {
  if (ui.title && action.kind !== 'begin') return;
  switch (action.kind) {
    case 'begin':
      ui.title = false;
      announce('The climb begins. Choose a room on floor 1.');
      break;
    case 'node':
      if (enterNode(run, action.floor, action.index)) {
        announce(run.screen === 'combat' ? 'Fight! Click a card to play it.' : `Floor ${action.floor + 1} room entered.`);
      }
      break;
    case 'card':
      if (playCard(run, action.index)) announce(`Played a card. Energy ${run.combat ? run.combat.energy : 0}.`);
      break;
    case 'enemy':
      setTarget(run, action.index);
      announce('Target changed.');
      break;
    case 'endturn':
      endTurn(run);
      announce(run.screen === 'defeat' ? `You fell to ${run.killer}.` : run.screen === 'combat' ? `Your turn. Energy ${run.combat.energy}.` : run.screen);
      break;
    case 'potion':
      if (usePotion(run)) announce('Potion used.');
      break;
    case 'deck':
      if (!ui.picking) { ui.deckOpen = true; announce(`Deck: ${run.deck.length} cards.`); }
      break;
    case 'closeDeck':
      ui.deckOpen = false;
      ui.picking = null;
      break;
    case 'rewardCard':
      claimReward(run, action.index);
      announce('Card added to the deck.');
      break;
    case 'skipReward':
      claimReward(run, null);
      announce('Gold taken, no card.');
      break;
    case 'shopCard':
      if (buyShopCard(run, action.index)) announce('Card bought.');
      break;
    case 'shopSalve':
      if (buySalve(run)) announce(`Healed to ${run.hp} HP.`);
      break;
    case 'shopRemoval':
      if (startRemoval(run)) { ui.picking = 'remove'; announce('Choose a card to burn.'); }
      break;
    case 'leaveShop':
      leaveShop(run);
      announce('You climb on.');
      break;
    case 'restHeal':
      restHeal(run);
      announce(`Rested. HP ${run.hp}.`);
      break;
    case 'restUpgrade':
      ui.picking = 'upgrade';
      announce('Choose a card to upgrade.');
      break;
    case 'deckPick':
      if (ui.picking === 'remove') {
        if (removeDeckCard(run, action.index)) ui.picking = null;
      } else if (ui.picking === 'upgrade') {
        if (restUpgrade(run, action.index)) ui.picking = null;
      }
      break;
    case 'eventChoice':
      chooseEvent(run, action.index);
      break;
    case 'eventContinue':
      continueEvent(run);
      announce(run.screen === 'defeat' ? `You fell to ${run.killer}.` : 'Onward, up the stairs.');
      break;
    case 'newRun':
      freshRun(Math.floor(Math.random() * 1000000000));
      return;
    case 'replay':
      freshRun(run.seed);
      return;
    default:
      return;
  }
  redraw();
}

function logicalPos(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * 1280,
    y: ((event.clientY - rect.top) / rect.height) * 720,
  };
}

function regionAt(x, y) {
  const regs = renderer.regions;
  for (let i = regs.length - 1; i >= 0; i -= 1) {
    const r = regs[i];
    if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return r;
  }
  return null;
}

canvas.addEventListener('pointermove', (event) => {
  const { x, y } = logicalPos(event);
  const hit = regionAt(x, y);
  const id = hit ? hit.hoverId : null;
  if (id !== ui.hoverId) {
    ui.hoverId = id;
    canvas.style.cursor = hit ? 'pointer' : 'default';
    redraw();
  }
});

canvas.addEventListener('pointerdown', (event) => {
  const { x, y } = logicalPos(event);
  const hit = regionAt(x, y);
  if (hit) dispatch(hit.action);
});

window.addEventListener('keydown', (event) => {
  if (event.repeat) return;
  const key = event.key;
  if (key === 'Escape') {
    if (ui.picking) ui.picking = null;
    else if (ui.deckOpen) ui.deckOpen = false;
    else return;
    redraw();
    return;
  }
  if (ui.title) {
    if (key === 'Enter' || key === ' ') { dispatch({ kind: 'begin' }); event.preventDefault(); }
    return;
  }
  if (ui.picking || ui.deckOpen) return;
  if (run.screen === 'combat') {
    if (key === ' ') { dispatch({ kind: 'endturn' }); event.preventDefault(); }
    else if (/^[1-9]$/.test(key)) dispatch({ kind: 'card', index: Number(key) - 1 });
    else if (key.toLowerCase() === 'd') dispatch({ kind: 'deck' });
  } else if (run.screen === 'map') {
    if (key.toLowerCase() === 'd') dispatch({ kind: 'deck' });
  } else if (run.screen === 'victory' || run.screen === 'defeat') {
    if (key.toLowerCase() === 'r') dispatch({ kind: 'newRun' });
  }
});

if (shot) {
  const staged = stageShot(shot, seed);
  run = staged.run;
  Object.assign(ui, staged.ui, { title: false });
  let painted = 0;
  function paint() {
    redraw();
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
} else {
  redraw();
  announce('Lanternbound. Press Begin, then choose a room.');
}
