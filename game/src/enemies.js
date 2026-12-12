// The tower's inhabitants: original foes with readable intent patterns.
// Each enemy cycles its `moves` list; the shown intent is always the move it
// will make when its turn comes, so a careful player can plan around it.

export const ENEMY_DEFS = [
  { id: 'imp', name: 'Cinder Imp', hp: 24, kind: 'imp', tier: 'normal',
    moves: [
      { type: 'attack', dmg: 6, hits: 1, label: 'Bite' },
      { type: 'attack', dmg: 4, hits: 1, weak: 1, label: 'Puff of ash' },
      { type: 'attack', dmg: 6, hits: 1, label: 'Bite' },
    ] },
  { id: 'moth', name: 'Pale Moth', hp: 30, kind: 'moth', tier: 'normal',
    moves: [
      { type: 'attack', dmg: 3, hits: 2, label: 'Flutter' },
      { type: 'debuff', weak: 2, label: 'Dust clouds your eyes' },
      { type: 'attack', dmg: 3, hits: 2, label: 'Flutter' },
    ] },
  { id: 'golem', name: 'Wax Golem', hp: 46, kind: 'golem', tier: 'normal',
    moves: [
      { type: 'attack', dmg: 11, hits: 1, label: 'Slam' },
      { type: 'defend', block: 9, label: 'Harden its wax' },
      { type: 'attack', dmg: 11, hits: 1, label: 'Slam' },
    ] },
  { id: 'wraith', name: 'Bell Wraith', hp: 38, kind: 'wraith', tier: 'normal',
    moves: [
      { type: 'debuff', weak: 2, label: 'Screech' },
      { type: 'attack', dmg: 8, hits: 1, label: 'Claw' },
      { type: 'attack', dmg: 5, hits: 1, vuln: 1, label: 'Funeral toll' },
    ] },
  { id: 'eel', name: 'Glass Eel', hp: 36, kind: 'eel', tier: 'normal',
    moves: [
      { type: 'attack', dmg: 7, hits: 1, label: 'Zap' },
      { type: 'buff', strength: 2, label: 'Coil tighter' },
      { type: 'attack', dmg: 9, hits: 1, label: 'Zap' },
    ] },
  { id: 'brute', name: 'Tallow Brute', hp: 54, kind: 'brute', tier: 'normal',
    moves: [
      { type: 'attack', dmg: 13, hits: 1, label: 'Smash' },
      { type: 'buff', strength: 2, label: 'Roar' },
      { type: 'attack', dmg: 13, hits: 1, label: 'Smash' },
    ] },
  { id: 'knight', name: 'Glass Knight', hp: 80, kind: 'knight', tier: 'elite',
    moves: [
      { type: 'attack', dmg: 12, hits: 1, label: 'Slash' },
      { type: 'defend', block: 12, label: 'Raise its shield' },
      { type: 'attack', dmg: 6, hits: 2, label: 'Twin cuts' },
    ] },
  { id: 'matriarch', name: 'Wick Matriarch', hp: 86, kind: 'matriarch', tier: 'elite',
    moves: [
      { type: 'attack', dmg: 5, hits: 1, poison: 3, label: 'Sting' },
      { type: 'attack', dmg: 10, hits: 1, label: 'Tear' },
      { type: 'debuff', weak: 1, vuln: 1, label: 'Soot veil' },
    ] },
  { id: 'warden', name: 'The Wickwarden', hp: 135, kind: 'warden', tier: 'boss',
    moves: [
      { type: 'attack', dmg: 18, hits: 1, label: 'Reignite' },
      { type: 'debuff', weak: 1, vuln: 1, label: 'Dark veil' },
      { type: 'attack', dmg: 10, hits: 2, label: 'Flame wave' },
      { type: 'defend', block: 14, label: 'Bank the flame' },
    ] },
];

const BY_ID = new Map(ENEMY_DEFS.map((d) => [d.id, d]));

export function enemyDef(id) {
  return BY_ID.get(id);
}

export function normalPool() {
  return ENEMY_DEFS.filter((d) => d.tier === 'normal').map((d) => d.id);
}

export function elitePool() {
  return ENEMY_DEFS.filter((d) => d.tier === 'elite').map((d) => d.id);
}

export function makeEnemy(defId) {
  const def = enemyDef(defId);
  return {
    defId,
    name: def.name,
    kind: def.kind,
    hp: def.hp,
    maxHp: def.hp,
    block: 0,
    strength: 0,
    vulnerable: 0,
    weak: 0,
    poison: 0,
    moveIndex: 0,
    enraged: false,
  };
}

/** The move this enemy will use on its next turn. */
export function intentOf(enemy) {
  const def = enemyDef(enemy.defId);
  return def.moves[enemy.moveIndex % def.moves.length];
}

export function intentText(enemy) {
  const m = intentOf(enemy);
  if (m.type === 'attack') {
    const dmg = Math.max(0, m.dmg + enemy.strength);
    const base = m.hits > 1 ? `${dmg}×${m.hits}` : `${dmg}`;
    const extra = [];
    if (m.weak) extra.push(`Weak ${m.weak}`);
    if (m.vuln) extra.push(`Vulnerable ${m.vuln}`);
    if (m.poison) extra.push(`Poison ${m.poison}`);
    return `${m.label}: ${base}${extra.length ? ` + ${extra.join(', ')}` : ''}`;
  }
  if (m.type === 'defend') return `${m.label}: Block ${m.block}`;
  if (m.type === 'buff') return `${m.label}: +${m.strength} Strength`;
  const parts = [];
  if (m.weak) parts.push(`Weak ${m.weak}`);
  if (m.vuln) parts.push(`Vulnerable ${m.vuln}`);
  return `${m.label}: ${parts.join(', ')}`;
}
