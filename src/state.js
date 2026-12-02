export const SAVE_KEY = 'nightdust.asphalt.v2';

export const TOUR = [
  {
    id: 'dustline',
    name: 'DUSTLINE DEPOT',
    type: 'outpost',
    stage: 'DIRT FLATS',
    accent: '#ffb24a',
    blurb: 'A lone fuel stop where the dirt ends and the long black starts. Repair, restock, and roll out.',
  },
  {
    id: 'neonmesa',
    name: 'NEON MESA',
    type: 'outpost',
    stage: 'ASPHALT',
    accent: '#62f0ff',
    blurb: 'Four lanes of wet asphalt under a dead motel sign. The pack is thick here.',
  },
  {
    id: 'jackal',
    name: "JACKAL'S CUT",
    type: 'boss',
    stage: 'DIRT FLATS',
    accent: '#ff2e78',
    blurb: 'A rock cut with no shoulder and no rules. IRON JACKAL runs the lane.',
    boss: { name: 'IRON JACKAL', hp: 420, aggression: 1 },
  },
  {
    id: 'cinder',
    name: 'CINDER YARD',
    type: 'outpost',
    stage: 'ASPHALT',
    accent: '#ffb24a',
    blurb: 'Scrap fires light the shoulder. Traders here will fix armor and move blueprints.',
  },
  {
    id: 'starfall',
    name: 'STARFALL MILE',
    type: 'cosmic',
    stage: 'DIRT FLATS',
    accent: '#a77bff',
    blurb: 'Something is walking the salt flats. A secret signal, tagged COMMON.',
  },
  {
    id: 'halogen',
    name: 'HALOGEN WELLS',
    type: 'outpost',
    stage: 'ASPHALT',
    accent: '#62f0ff',
    blurb: 'Pumpjacks and cold white light. The last outpost before the colossus.',
  },
  {
    id: 'colossus',
    name: 'THE COLOSSUS',
    type: 'boss',
    stage: 'DIRT FLATS',
    accent: '#ff2e78',
    blurb: 'A nine-axle war rig idles across all four lanes. COLOSSUS-09 is awake.',
    boss: { name: 'COLOSSUS-09', hp: 720, aggression: 1.35 },
  },
  {
    id: 'orbit',
    name: "ORBIT'S EDGE",
    type: 'cosmic',
    stage: 'ASPHALT',
    accent: '#a77bff',
    blurb: 'The road bends toward nothing. Cosmic static crawls across the dash.',
  },
];

export const PART_DEFS = {
  engine: { name: 'V8 BLOCK', short: 'V8', stat: 'pace', label: 'PACE' },
  tires: { name: 'GRIP TIRES', short: 'TR', stat: 'pace', label: 'PACE' },
  plating: { name: 'RIVET PLATE', short: 'PL', stat: 'armor', label: 'ARMOR' },
  core: { name: 'REACTOR CORE', short: 'CO', stat: 'armor', label: 'ARMOR' },
  turret: { name: 'RAIL TURRET', short: 'RT', stat: 'firepower', label: 'FIREPOWER' },
  coil: { name: 'ION COIL', short: 'IC', stat: 'firepower', label: 'FIREPOWER' },
};

export const RARITIES = {
  common: { name: 'COMMON', stat: 2, color: '#62f0ff', weight: 62 },
  rare: { name: 'RARE', stat: 4, color: '#a77bff', weight: 30 },
  epic: { name: 'EPIC', stat: 7, color: '#ffb24a', weight: 8 },
};

export const WRAPS = {
  solar: {
    name: 'SOLAR FLARE',
    desc: 'Factory magenta / ember. Free with every salvaged chassis.',
    price: 0,
    paint: 0xff2e78,
    paint2: 0xff6b3d,
    accent: 0xffb24a,
    glow: 0xff2e78,
    trim: 0x0b0c14,
    glass: 0x08131f,
  },
  abyss: {
    name: 'ABYSS RUN',
    desc: 'Deep-sea cyan with a cold ion underglow.',
    price: 0,
    paint: 0x1d7fd6,
    paint2: 0x62f0ff,
    accent: 0x62f0ff,
    glow: 0x36e6ff,
    trim: 0x08111c,
    glass: 0x06141d,
  },
  toxic: {
    name: 'TOXIC DUNE',
    desc: 'Acid lime over scorched black. Sold at Cinder Yard.',
    price: 700,
    paint: 0xa8d93b,
    paint2: 0xe8ff8f,
    accent: 0xc9ff5d,
    glow: 0xc9ff5d,
    trim: 0x11170a,
    glass: 0x101a08,
  },
  chrome: {
    name: 'CHROME MIRAGE',
    desc: 'Bare-metal bodywork with a hot sunset reflection.',
    price: 1100,
    paint: 0xb8c3d6,
    paint2: 0xf6fbff,
    accent: 0xff8a5c,
    glow: 0xff8a5c,
    trim: 0x1b1f2a,
    glass: 0x0a1520,
  },
  cosmic: {
    name: 'COSMIC BLOOM',
    desc: 'A wrap that only makes sense at 2 a.m. under strange stars.',
    price: 1800,
    paint: 0x5b2bd6,
    paint2: 0xb78bff,
    accent: 0x62f0ff,
    glow: 0xa77bff,
    trim: 0x0c0a18,
    glass: 0x0a0820,
  },
  colossus: {
    name: 'COLOSSUS PRIME',
    desc: 'Restored boss armor, cut down to fit a street chassis. 25 batteries well spent.',
    price: 0,
    paint: 0x3a0d16,
    paint2: 0x8f2038,
    accent: 0xff8a3d,
    glow: 0xff3d2e,
    trim: 0x0d0a0c,
    glass: 0x160812,
  },
};

export const COMPANIONS = [
  {
    id: 'moth',
    name: 'DUST MOTH',
    rarity: 'COMMON',
    desc: 'A palm-sized cosmic moth. +6 armor while it rides the dash.',
    bonus: { armor: 6, pace: 0, firepower: 0 },
  },
  {
    id: 'pup',
    name: 'NEBULA PUP',
    rarity: 'COMMON',
    desc: 'A stray constellation with too many legs. +1 firepower.',
    bonus: { armor: 0, pace: 0, firepower: 1.5 },
  },
  {
    id: 'hare',
    name: 'COMET HARE',
    rarity: 'COMMON',
    desc: 'It runs ahead of the headlights. +0.8 pace.',
    bonus: { armor: 0, pace: 0.8, firepower: 0 },
  },
];

const FRESH = {
  version: 2,
  credits: 900,
  upgrades: { pace: 0, armor: 0, firepower: 0 },
  blueprints: {},
  assembled: {},
  wraps: ['solar', 'abyss'],
  activeWrap: 'solar',
  batteries: 0,
  bossRestored: false,
  companions: [],
  bestDistance: 0,
  runs: 0,
  kills: 0,
  muted: false,
  loops: 0,
  totalLegs: 0,
};

export function defaultSave() {
  return JSON.parse(JSON.stringify(FRESH));
}

export function loadSave() {
  const base = defaultSave();
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw);
    return {
      ...base,
      ...parsed,
      upgrades: { ...base.upgrades, ...(parsed.upgrades || {}) },
      blueprints: { ...(parsed.blueprints || {}) },
      assembled: { ...(parsed.assembled || {}) },
      wraps: Array.isArray(parsed.wraps) ? [...new Set(['solar', 'abyss', ...parsed.wraps])] : base.wraps,
      companions: Array.isArray(parsed.companions) ? parsed.companions.filter((id) => COMPANIONS.some((c) => c.id === id)) : [],
      batteries: Math.max(0, Math.min(25, Number(parsed.batteries) || 0)),
    };
  } catch {
    return base;
  }
}

export function persist(save) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(save));
  } catch {
    /* storage may be unavailable in private previews */
  }
}

export function blueprintKey(part, rarity) {
  return `${part}:${rarity}`;
}

export function blueprintCount(save) {
  return Object.values(save.blueprints || {}).reduce((sum, n) => sum + (Number(n) || 0), 0);
}

export function assembledCount(save) {
  return Object.values(save.assembled || {}).reduce((sum, n) => sum + (Number(n) || 0), 0);
}

export function blueprintInfo(key) {
  const [part, rarity] = key.split(':');
  const def = PART_DEFS[part] || PART_DEFS.engine;
  const rar = RARITIES[rarity] || RARITIES.common;
  return { part, rarity, def, rar, name: def.name, stat: def.stat, statLabel: def.label, value: rar.stat };
}

export function statBonuses(save) {
  const out = { pace: 0, armor: 0, firepower: 0 };
  for (const [key, count] of Object.entries(save.assembled || {})) {
    const info = blueprintInfo(key);
    if (out[info.stat] !== undefined) out[info.stat] += info.value * (Number(count) || 0);
  }
  for (const id of save.companions || []) {
    const c = COMPANIONS.find((item) => item.id === id);
    if (c) {
      out.pace += c.bonus.pace;
      out.armor += c.bonus.armor;
      out.firepower += c.bonus.firepower;
    }
  }
  if (save.bossRestored) {
    out.armor += 20;
    out.pace += 3;
    out.firepower += 2;
  }
  return out;
}

export function derived(save) {
  const up = save.upgrades || { pace: 0, armor: 0, firepower: 0 };
  const bonus = statBonuses(save);
  const maxArmor = Math.round(100 + (up.armor || 0) * 12 + bonus.armor);
  const cruise = 40 + (up.pace || 0) * 1.7 + bonus.pace * 0.55;
  const damage = 9 + (up.firepower || 0) * 2.2 + bonus.firepower * 1.6;
  return {
    maxArmor,
    cruise,
    damage,
    fireRate: 2.7 + (up.firepower || 0) * 0.14,
    bonus,
  };
}

export function tuneCost(stat, level) {
  const base = stat === 'pace' ? 240 : stat === 'armor' ? 280 : 320;
  return Math.round((base * (1 + level * 0.72)) / 10) * 10;
}

export function repairCost(missing) {
  if (missing <= 0) return 0;
  return Math.max(20, Math.ceil((missing * 1.35) / 10) * 10);
}

export function rollRarity(rng = Math.random, minRare = false) {
  if (minRare) {
    return rng() < 0.22 ? 'epic' : 'rare';
  }
  const r = rng() * 100;
  if (r < RARITIES.epic.weight) return 'epic';
  if (r < RARITIES.epic.weight + RARITIES.rare.weight) return 'rare';
  return 'common';
}

export function rollBlueprint(rng = Math.random, minRare = false) {
  const parts = Object.keys(PART_DEFS);
  const part = parts[Math.floor(rng() * parts.length)];
  const rarity = rollRarity(rng, minRare);
  return blueprintKey(part, rarity);
}

export function addBlueprint(save, key, amount = 1) {
  save.blueprints[key] = (save.blueprints[key] || 0) + amount;
}

export function assembleCost(rarity) {
  return rarity === 'epic' ? 3 : 2;
}

export function nodeTypeLabel(type) {
  if (type === 'boss') return 'BOSS RAID';
  if (type === 'cosmic') return 'COSMIC SIGNAL';
  return 'OUTPOST';
}

export function formatKm(meters) {
  return `${(meters / 1000).toFixed(1)} KM`;
}

export function wrapDef(save) {
  return WRAPS[save.activeWrap] || WRAPS.solar;
}
