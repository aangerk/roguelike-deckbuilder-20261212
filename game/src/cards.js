// The card catalogue: an original pool of attacks, skills and powers for a
// lantern-keeper climbing a drowned lighthouse. Every number an upgraded
// card changes lives in `up`, merged over the base definition by statsOf().

export const CARD_DEFS = [
  // ---- starter deck ----
  { id: 'strike', name: 'Strike', type: 'attack', rarity: 'starter', cost: 1, dmg: 6, icon: 'sword',
    text: 'Deal {dmg} damage.', up: { dmg: 9 } },
  { id: 'guard', name: 'Guard', type: 'skill', rarity: 'starter', cost: 1, block: 6, icon: 'shield',
    text: 'Gain {block} Block.', up: { block: 9 } },
  { id: 'cinder', name: 'Cinder Blow', type: 'attack', rarity: 'starter', cost: 2, dmg: 14, icon: 'flame',
    text: 'Deal {dmg} damage.', up: { dmg: 19 } },
  { id: 'kindle', name: 'Kindle', type: 'skill', rarity: 'starter', cost: 0, dmg: 3, vuln: 1, icon: 'spark',
    text: 'Deal {dmg} damage. Apply {vuln} Vulnerable.', up: { dmg: 5, vuln: 2 } },
  // ---- commons ----
  { id: 'quickjab', name: 'Quick Jab', type: 'attack', rarity: 'common', cost: 0, dmg: 4, icon: 'dagger',
    text: 'Deal {dmg} damage.', up: { dmg: 6 } },
  { id: 'bulwark', name: 'Bulwark', type: 'skill', rarity: 'common', cost: 1, block: 8, icon: 'shield',
    text: 'Gain {block} Block.', up: { block: 11 } },
  { id: 'twinfangs', name: 'Twin Fangs', type: 'attack', rarity: 'common', cost: 1, dmg: 4, hits: 2, icon: 'fangs',
    text: 'Deal {dmg} damage twice.', up: { dmg: 6 } },
  { id: 'flare', name: 'Flare', type: 'attack', rarity: 'common', cost: 1, dmg: 8, weak: 1, icon: 'flare',
    text: 'Deal {dmg} damage. Apply {weak} Weak.', up: { dmg: 11, weak: 2 } },
  { id: 'thicket', name: 'Thicket', type: 'skill', rarity: 'common', cost: 1, block: 6, draw: 1, icon: 'leaf',
    text: 'Gain {block} Block. Draw {draw} card.', up: { block: 9, draw: 1 } },
  // ---- uncommons ----
  { id: 'rally', name: 'Rally', type: 'skill', rarity: 'uncommon', cost: 1, block: 5, strength: 1, icon: 'banner',
    text: 'Gain {block} Block and {strength} Strength.', up: { block: 8, strength: 1 } },
  { id: 'siphon', name: 'Siphon', type: 'attack', rarity: 'uncommon', cost: 1, dmg: 7, heal: 2, icon: 'drop',
    text: 'Deal {dmg} damage. Heal {heal} HP.', up: { dmg: 10, heal: 3 } },
  { id: 'ironbark', name: 'Ironbark', type: 'skill', rarity: 'uncommon', cost: 2, block: 14, icon: 'bark',
    text: 'Gain {block} Block.', up: { block: 19 } },
  { id: 'thorndart', name: 'Thorn Dart', type: 'attack', rarity: 'uncommon', cost: 0, dmg: 2, poison: 2, icon: 'dart',
    text: 'Deal {dmg} damage. Apply {poison} Poison.', up: { dmg: 3, poison: 3 } },
  { id: 'emberfall', name: 'Emberfall', type: 'attack', rarity: 'uncommon', cost: 2, dmg: 9, aoe: true, icon: 'rain',
    text: 'Deal {dmg} damage to ALL enemies.', up: { dmg: 13 } },
  { id: 'waxheart', name: 'Wax Heart', type: 'power', rarity: 'uncommon', cost: 1, icon: 'heart',
    text: 'At the start of your turn, gain 3 Block.', up: { cost: 0 } },
  // ---- rares ----
  { id: 'immolate', name: 'Immolate', type: 'attack', rarity: 'rare', cost: 1, dmg: 11, vuln: 2, icon: 'sun',
    text: 'Deal {dmg} damage. Apply {vuln} Vulnerable.', up: { dmg: 15, vuln: 3 } },
  { id: 'aegis', name: 'Aegis of Dawn', type: 'skill', rarity: 'rare', cost: 1, block: 10, draw: 1, icon: 'dawn',
    text: 'Gain {block} Block. Draw {draw} card.', up: { block: 14, draw: 2 } },
  { id: 'lanternfall', name: 'Lanternfall', type: 'attack', rarity: 'rare', cost: 2, dmg: 16, icon: 'lantern',
    text: 'Deal {dmg} damage. Deals 8 more if the enemy is Vulnerable.', up: { dmg: 21 } },
  { id: 'quickhands', name: 'Quick Hands', type: 'power', rarity: 'rare', cost: 1, icon: 'hands',
    text: 'Draw 1 extra card each turn.', up: { cost: 0 } },
];

const BY_ID = new Map(CARD_DEFS.map((d) => [d.id, d]));

export function cardDef(id) {
  return BY_ID.get(id);
}

export function makeCard(defId, upgraded = false) {
  return { defId, upgraded: Boolean(upgraded) };
}

export function statsOf(card) {
  const def = cardDef(card.defId);
  const merged = Object.assign({}, def, card.upgraded ? def.up : null);
  return merged;
}

export function displayName(card) {
  const def = cardDef(card.defId);
  return card.upgraded ? `${def.name}+` : def.name;
}

export function describe(stats) {
  return String(stats.text || '')
    .replaceAll('{dmg}', String(stats.dmg ?? 0))
    .replaceAll('{block}', String(stats.block ?? 0))
    .replaceAll('{draw}', String(stats.draw ?? 0))
    .replaceAll('{vuln}', String(stats.vuln ?? 0))
    .replaceAll('{weak}', String(stats.weak ?? 0))
    .replaceAll('{poison}', String(stats.poison ?? 0))
    .replaceAll('{heal}', String(stats.heal ?? 0))
    .replaceAll('{strength}', String(stats.strength ?? 0));
}

export function draftPool(rarity) {
  return CARD_DEFS.filter((d) => d.rarity === rarity);
}

export function starterDeck() {
  const deck = [];
  for (let i = 0; i < 4; i += 1) deck.push(makeCard('strike'));
  for (let i = 0; i < 4; i += 1) deck.push(makeCard('guard'));
  deck.push(makeCard('cinder'));
  deck.push(makeCard('kindle'));
  return deck;
}

/** A card's rough worth, for the autopilot's draft choices. */
export function cardValue(defId) {
  const d = cardDef(defId);
  const rarityScore = d.rarity === 'rare' ? 30 : d.rarity === 'uncommon' ? 16 : 8;
  return rarityScore + (d.dmg || 0) + (d.block || 0) + (d.hits ? 4 : 0) + (d.draw ? 6 : 0)
    + (d.type === 'power' ? 10 : 0);
}
