import type { CardDef, CardKind, Effect, Keyword, KeywordMap, Mobility, Pool } from './types';

interface Opts {
  mobility?: Mobility;
  anchor?: number;
  kw?: KeywordMap;
  effect?: Effect;
  minCounter?: number;
  maxCopies?: number;
  upkeep?: boolean;
  only?: string[];
  unique?: boolean;
}

function card(
  id: string,
  name: string,
  kind: CardKind,
  value: number,
  cost: Partial<Pool>,
  text: string,
  o: Opts = {},
): CardDef {
  return {
    id,
    name,
    kind,
    value,
    cost,
    text,
    mobility: o.mobility ?? 'mobile',
    anchor: o.anchor,
    kw: o.kw ?? {},
    effect: o.effect,
    minCounter: o.minCounter,
    maxCopies: o.maxCopies,
    upkeep: o.upkeep,
    only: o.only,
    unique: o.unique,
  };
}

/** Plain-language keyword reference, shown in the UI. */
export const KEYWORD_TEXT: Record<Keyword, string> = {
  reach: 'Can strike the opposing back row as well as the front.',
  charge: 'When it advances unblocked in the open band, the counter moves one extra step.',
  breaker: 'Deals double damage to fixed cards.',
  fixedDamage: 'Always deals this much damage, regardless of wounds.',
  capped: 'Its damage can never exceed this number.',
  span: 'Fills this many slots in a row as one card with one value.',
  hidden: 'Always enters face down.',
  open: 'Must be played face up.',
  stealth: 'May be played face down even if it normally would not be.',
  blocks: 'Stands in the back row. While standing, attackers cannot push through an empty front row, and the counter cannot move past its anchor.',
  passive: 'Cannot attack and does not strike back.',
  scout: 'When revealed, draw a card.',
  spy: 'When revealed, peek at one of the opponent’s face-down cards.',
  heal: 'Action: restore this many points to a wounded friendly unit.',
  repair: 'Action: restore this many points to a wounded friendly fixed card.',
  reload: 'Cannot act the round after it acts.',
  unstoppable: 'Cannot be responded to.',
};

// ---------------------------------------------------------------- shared
const shared: CardDef[] = [
  card('swordsman', 'Swordsman', 'unit', 3, { food: 2 }, 'Solid and dependable.'),
  card('levy', 'Levy', 'unit', 2, { food: 1 }, 'Cheap bodies for the line.'),
  card('archer', 'Archer', 'unit', 2, { food: 2 }, 'Shoots over the front line.', {
    mobility: 'retreat',
    anchor: 3,
    kw: { reach: true },
  }),
  card('pikeman', 'Pikeman', 'unit', 3, { food: 2 }, 'A sturdy blocker that barely hurts anything.', {
    kw: { capped: 1 },
  }),
  card('cavalry', 'Cavalry Rider', 'unit', 3, { gold: 1, food: 1 }, 'Fast and punchy in open ground.', {
    kw: { charge: true },
  }),
  card('knight', 'Knight', 'unit', 4, { gold: 3 }, 'The heavy hitter.'),
  card('medic', 'Field Medic', 'unit', 1, { food: 1 }, 'Patches up wounded soldiers.', {
    mobility: 'retreat',
    anchor: 3,
    kw: { heal: 2 },
  }),
  card('informant', 'Informant', 'unit', 1, { gold: 1 }, 'Whispers what the enemy hides.', {
    kw: { hidden: true, spy: true },
  }),
  card('scout', 'Scout', 'unit', 1, { food: 1 }, 'Brings back news — and supplies.', {
    kw: { scout: true },
  }),
  card('dispel', 'Dispel', 'reaction', 0, { gold: 1 }, 'Respond: cancel a spell or ability.', {
    effect: { t: 'dispel' },
  }),
  card('brace', 'Brace', 'reaction', 0, { food: 1 }, 'Respond to an attack: the target takes 2 less damage.', {
    effect: { t: 'shield', amount: 2 },
  }),
  card('gust', 'Gust of Wind', 'spell', 0, { gold: 3 }, 'Move the counter one step either way. Stopped by blocking walls.', {
    effect: { t: 'gust' },
    maxCopies: 2,
  }),
  card('rally', 'Rally', 'spell', 0, { food: 1 }, 'A friendly card gets +2 value until end of round.', {
    effect: { t: 'rally', amount: 2 },
  }),
];

// ---------------------------------------------------------------- regional units (shared)
// Units only some civilisations' tech trees offer.
const regional: CardDef[] = [
  card('skirmisher', 'Skirmisher', 'unit', 2, { food: 1 }, 'Cheap ranged screen. Never hits hard.', {
    kw: { reach: true, capped: 1 },
  }),
  card('cavalry_archer', 'Cavalry Archer', 'unit', 2, { gold: 1, food: 1 }, 'Shoots on the move.', {
    kw: { reach: true, charge: true },
  }),
  card('camel', 'Camel Rider', 'unit', 3, { gold: 1, food: 1 }, 'Fast desert cavalry.', {
    kw: { charge: true },
    only: ['byzantines', 'persians', 'saracens', 'turks'],
  }),
  card('eagle_warrior', 'Eagle Warrior', 'unit', 3, { food: 2 }, 'Swift Mesoamerican infantry that scouts ahead.', {
    kw: { scout: true },
    only: ['aztecs', 'mayans'],
  }),
  card('hand_cannoneer', 'Hand Cannoneer', 'unit', 3, { gold: 2, food: 1 }, 'Gunpowder infantry: slow, loud, deadly.', {
    kw: { reach: true },
    only: ['byzantines', 'chinese', 'japanese', 'koreans', 'spanish', 'teutons', 'turks'],
  }),
];

// ---------------------------------------------------------------- unique units (shared)
function uu(
  id: string,
  civ: string,
  name: string,
  value: number,
  cost: Partial<Pool>,
  text: string,
  o: Opts = {},
): CardDef {
  return card(id, name, 'unit', value, cost, text, { ...o, only: [civ], unique: true, maxCopies: 2 });
}

const unique: CardDef[] = [
  uu('longbowman', 'britons', 'Longbowman', 3, { food: 1, gold: 1 }, 'Britons. Outranges every other archer.', {
    mobility: 'retreat',
    anchor: 3,
    kw: { reach: true },
  }),
  uu('cataphract', 'byzantines', 'Cataphract', 4, { gold: 2, food: 1 }, 'Byzantines. Armoured horse that tramples infantry.', {
    kw: { charge: true },
  }),
  uu('woad_raider', 'celts', 'Woad Raider', 3, { food: 2 }, 'Celts. Fast infantry that appears out of the mist.', {
    kw: { stealth: true },
  }),
  uu('chu_ko_nu', 'chinese', 'Chu Ko Nu', 2, { food: 1, gold: 1 }, 'Chinese. A repeating crossbow: always hits for 3.', {
    kw: { reach: true, fixedDamage: 3 },
  }),
  uu('throwing_axeman', 'franks', 'Throwing Axeman', 3, { food: 2, gold: 1 }, 'Franks. Infantry that hurls axes over the line.', {
    kw: { reach: true },
  }),
  uu('huskarl', 'goths', 'Huskarl', 3, { food: 2 }, 'Goths. Cheap, tough, and good at tearing down buildings.', {
    kw: { breaker: true },
  }),
  uu('samurai', 'japanese', 'Samurai', 4, { food: 2, gold: 1 }, 'Japanese. A duellist who cuts down anything.'),
  uu('mangudai', 'mongols', 'Mangudai', 3, { food: 1, gold: 2 }, 'Mongols. Mounted archers who strike from anywhere.', {
    kw: { reach: true, charge: true },
  }),
  uu('war_elephant', 'persians', 'War Elephant', 6, { food: 4, gold: 3 }, 'Persians. Slow, enormous, and it flattens walls.', {
    kw: { breaker: true },
  }),
  uu('mameluke', 'saracens', 'Mameluke', 4, { gold: 2, food: 1 }, 'Saracens. Camel riders who throw scimitars.', {
    kw: { charge: true, reach: true },
  }),
  uu('teutonic_knight', 'teutons', 'Teutonic Knight', 5, { food: 2, gold: 2 }, 'Teutons. Slow, heavily armoured infantry.'),
  uu('janissary', 'turks', 'Janissary', 3, { food: 1, gold: 2 }, 'Turks. Elite hand gunners.', {
    kw: { reach: true, fixedDamage: 3 },
  }),
  uu('berserk', 'vikings', 'Berserk', 4, { food: 2, gold: 1 }, 'Vikings. Fights on through any wound.'),
  uu('jaguar_warrior', 'aztecs', 'Jaguar Warrior', 4, { food: 2, gold: 1 }, 'Aztecs. Elite infantry that hunts other infantry.'),
  uu('tarkan', 'huns', 'Tarkan', 3, { food: 1, gold: 2 }, 'Huns. Raiding horsemen that burn buildings.', {
    kw: { charge: true, breaker: true },
  }),
  uu('war_wagon', 'koreans', 'War Wagon', 4, { food: 2, gold: 2 }, 'Koreans. An armoured cart full of archers.', {
    kw: { reach: true },
  }),
  uu('plumed_archer', 'mayans', 'Plumed Archer', 2, { food: 1, gold: 1 }, 'Mayans. Fast archers who scout as they go.', {
    kw: { reach: true, scout: true },
  }),
  uu('conquistador', 'spanish', 'Conquistador', 4, { food: 1, gold: 3 }, 'Spanish. Mounted hand gunners.', {
    kw: { charge: true, reach: true },
  }),
  uu('missionary', 'spanish', 'Missionary', 1, { gold: 1 }, 'Spanish. A mounted monk who heals the wounded.', {
    mobility: 'retreat',
    anchor: 3,
    kw: { heal: 2 },
  }),
];

// ---------------------------------------------------------------- defender
const defender: CardDef[] = [
  card('palisade', 'Palisade Wall', 'unit', 4, { food: 1 }, 'Cheap timber wall. Blocks the counter.', {
    mobility: 'fixed',
    anchor: 6,
    kw: { span: 2, blocks: true, passive: true },
  }),
  card('stone_wall', 'Stone Wall', 'unit', 6, { food: 2, gold: 1 }, 'Heavy masonry. Blocks the counter.', {
    mobility: 'fixed',
    anchor: 4,
    kw: { span: 2, blocks: true, passive: true },
  }),
  card('gatehouse', 'Gatehouse', 'unit', 8, { food: 2, gold: 2 }, 'The last line before the keep.', {
    mobility: 'fixed',
    anchor: 2,
    kw: { span: 2, blocks: true, passive: true },
  }),
  card('watchtower', 'Watchtower', 'unit', 3, { food: 2 }, 'Always hits for 2, from above the front line.', {
    mobility: 'fixed',
    anchor: 4,
    kw: { reach: true, fixedDamage: 2 },
    upkeep: true,
  }),
  card('hot_oil', 'Hot Oil', 'reaction', 0, { food: 1 }, 'Respond to an attack: the attacker takes 3 damage first.', {
    effect: { t: 'scald', damage: 3 },
  }),
  card('spearmen', 'Garrison Spearmen', 'unit', 4, { food: 3 }, 'Veterans of many sieges.'),
  card('crossbowmen', 'Crossbowmen', 'unit', 2, { food: 2 }, 'Reach over the front line.', {
    kw: { reach: true },
  }),
  card('heavy_horse', 'Heavy Horse', 'unit', 4, { gold: 2, food: 1 }, 'A sortie that hits like a hammer.', {
    kw: { charge: true },
  }),
  card('trebuchet', 'Trebuchet', 'barrage', 0, { gold: 1, food: 1 }, 'Barrage: 2 damage to any attacking card. Only while the counter is 4+. Returns to hand each round.', {
    effect: { t: 'barrage', damage: 2 },
    minCounter: 4,
    maxCopies: 2,
    kw: { unstoppable: true },
  }),
  card('ballista', 'Ballista', 'barrage', 0, { food: 1 }, 'Barrage: 1 damage to any attacking card. Only while the counter is 4+. Returns to hand each round.', {
    effect: { t: 'barrage', damage: 1 },
    minCounter: 4,
    maxCopies: 2,
    kw: { unstoppable: true },
  }),
];

// ---------------------------------------------------------------- attacker
const attacker: CardDef[] = [
  card('bombard_cannon', 'Bombard Cannon', 'barrage', 0, { gold: 2, food: 1 }, 'Barrage: 3 damage to a fixed card. Hitting anything else wastes the shot and reveals it. Only while the counter is 4+. Returns to hand each round.', {
    effect: { t: 'barrage', damage: 3 },
    minCounter: 4,
    maxCopies: 2,
    kw: { unstoppable: true },
    only: ['turks', 'spanish'],
  }),
  card('sapper', 'Sapper', 'unit', 2, { food: 1 }, 'Brings walls down.', { kw: { breaker: true } }),
  card('ram', 'Battering Ram', 'unit', 4, { food: 3 }, 'Smashes through fixed defences.', {
    kw: { breaker: true },
  }),
  card('raiders', 'Raiders', 'unit', 3, { food: 2 }, 'Can arrive unseen.', { kw: { charge: true, stealth: true } }),
  card('infiltrator', 'Infiltrator', 'unit', 1, { food: 1 }, 'Slips in and learns what hides behind the walls.', {
    kw: { stealth: true, spy: true },
  }),
  card('footmen', 'Footmen', 'unit', 3, { food: 2 }, 'The backbone of the army.'),
  card('shield_bearers', 'Shield Bearers', 'unit', 4, { food: 3 }, 'Sturdy, but they hit softly.', {
    kw: { capped: 2 },
  }),
  card('mercenary', 'Mercenary Captain', 'unit', 5, { gold: 3 }, 'Expensive, and worth it.'),
  card('catapult', 'Catapult', 'barrage', 0, { gold: 1, food: 1 }, 'Barrage: 2 damage to a fixed card. Hitting anything else wastes the shot and reveals it. Only while the counter is 4+. Returns to hand each round.', {
    effect: { t: 'barrage', damage: 2 },
    minCounter: 4,
    maxCopies: 2,
    kw: { unstoppable: true },
  }),
  card('mangonel', 'Mangonel', 'barrage', 0, { food: 1 }, 'Barrage: 1 damage to a fixed card. Hitting anything else wastes the shot and reveals it. Only while the counter is 4+. Returns to hand each round.', {
    effect: { t: 'barrage', damage: 1 },
    minCounter: 4,
    maxCopies: 2,
    kw: { unstoppable: true },
  }),
];

export const SHARED_CARDS = [...shared, ...regional, ...unique];
export const UNIQUE_CARDS = unique;
export const DEFENDER_CARDS = defender;
export const ATTACKER_CARDS = attacker;

export const CARDS: Record<string, CardDef> = Object.fromEntries(
  [...shared, ...regional, ...unique, ...defender, ...attacker].map((c) => [c.id, c]),
);

/** Stand-in used by the AI for opposing face-down cards it cannot see. */
export const UNKNOWN_DEF: CardDef = card('unknown', 'Unknown', 'unit', 3, {}, 'A hidden card.');

export function kwNum(def: CardDef, k: Keyword): number | undefined {
  const v = def.kw[k];
  if (v === undefined) return undefined;
  return v === true ? 1 : v;
}
