import type { LeaderDef } from './types';

type CivOpts = Pick<LeaderDef, 'statics' | 'staticText' | 'activated'> & Partial<LeaderDef>;

/** A civilisation leader with standard resources unless overridden. */
function civ(id: string, name: string, blurb: string, flavor: string, o: CivOpts): LeaderDef {
  return {
    id,
    name,
    blurb,
    flavor,
    identity: ['gold', 'food'],
    keep: 10,
    start: {
      defender: { gold: 8, food: 14 },
      attacker: { gold: 3, food: 3 },
    },
    income: { gold: 1, food: 2 },
    ...o,
  };
}

export const LEADERS: LeaderDef[] = [
  {
    id: 'merchant',
    name: 'Merchant Prince',
    blurb: 'Rich, flexible, and thin on food-hungry armies.',
    identity: ['gold', 'food'],
    keep: 10,
    start: {
      defender: { gold: 10, food: 16 },
      attacker: { gold: 4, food: 2 },
    },
    income: { gold: 1, food: 2 },
    statics: { goldDiscount: true },
    staticText: 'Once per round, the first card you pay gold for costs 1 less gold.',
    activated: {
      kind: 'treasury',
      name: 'Open the Treasury',
      text: 'Once per game: gain 4 gold.',
      limit: 'game',
    },
  },
  {
    id: 'warlord',
    name: 'Warlord',
    blurb: 'Food only: no gold cards at all. Fast income and raw numbers.',
    identity: ['food'],
    keep: 10,
    start: {
      defender: { gold: 0, food: 22 },
      attacker: { gold: 0, food: 5 },
    },
    income: { gold: 0, food: 3 },
    statics: { freshCharge: true },
    staticText: 'Cards deal +1 damage in the round they enter play.',
    activated: {
      kind: 'conscript',
      name: 'Conscript',
      text: 'Once per round, pay 2 food: your next card play does not use an action.',
      limit: 'round',
    },
  },
  {
    id: 'nomad',
    name: 'Nomad Chieftain',
    blurb: 'No fixed walls to lose: everything withdraws instead of dying.',
    identity: ['gold', 'food'],
    keep: 9,
    start: {
      defender: { gold: 4, food: 14 },
      attacker: { gold: 1, food: 4 },
    },
    income: { gold: 0, food: 2 },
    statics: { nomad: true },
    staticText: 'Fixed cards the counter passes return to your hand instead of being destroyed.',
    activated: {
      kind: 'relocate',
      name: 'Relocate',
      text: 'Once per game: move the counter two steps in a direction of your choice.',
      limit: 'game',
    },
  },

  // ------------------------------------------------------------ civilisations
  // Based on the civilisations of Age of Kings and The Conquerors: each passive and ability
  // echoes the civilisation's historical speciality.
  civ('britons', 'Britons', 'Foot archers and shepherds: arrows from the walls.', 'Archer civilisation', {
    statics: { damage: { reach: 1 } },
    staticText: 'Units with Reach deal +1 damage.',
    activated: { kind: 'treasury', name: 'Shepherds', text: 'Once per game: gain 4 food.', limit: 'game', gain: { food: 4 } },
  }),
  civ('byzantines', 'Byzantines', 'The walls of Constantinople, and fire that burns on water.', 'Defensive civilisation', {
    statics: { armor: { fixed: 1 } },
    staticText: 'Fixed cards enter with +1 value.',
    activated: { kind: 'bombard', name: 'Greek Fire', text: 'Once per game: deal 2 damage to any enemy card.', limit: 'game', amount: 2 },
  }),
  civ('celts', 'Celts', 'Fast infantry and siege engines that fire quickly.', 'Infantry and siege civilisation', {
    statics: { damage: { vsFixed: 1 } },
    staticText: 'Attacks on fixed cards deal +1 damage.',
    activated: { kind: 'rally', name: 'War Cry', text: 'Once per game: your units get +1 until the end of the round.', limit: 'game', amount: 1 },
  }),
  civ('chinese', 'Chinese', 'A large starting population and cheap technology.', 'Archer civilisation', {
    statics: { startCards: 2 },
    staticText: 'Start the game with 2 extra cards in hand.',
    activated: { kind: 'draw', name: 'Imperial Examination', text: 'Once per game: draw 2 cards.', limit: 'game', amount: 2 },
    start: { defender: { gold: 8, food: 12 }, attacker: { gold: 3, food: 1 } },
  }),
  civ('franks', 'Franks', 'Heavily armoured knights and free farm upgrades.', 'Cavalry civilisation', {
    statics: { armor: { charge: 1 } },
    staticText: 'Units with Charge enter with +1 value.',
    activated: { kind: 'treasury', name: 'Free Harvest', text: 'Once per game: gain 3 food.', limit: 'game', gain: { food: 3 } },
  }),
  civ('goths', 'Goths', 'Cheap infantry in overwhelming numbers.', 'Infantry civilisation', {
    statics: { foodDiscount: true },
    staticText: 'Once per round, the first card you pay food for costs 1 less food.',
    activated: { kind: 'conscript', name: 'Huskarl Horde', text: 'Once per round, pay 2 food: your next card play does not use an action.', limit: 'round' },
  }),
  civ('japanese', 'Japanese', 'Infantry that strike fast, and rich fishing fleets.', 'Infantry civilisation', {
    statics: { freshCharge: true },
    staticText: 'Cards deal +1 damage in the round they enter play.',
    activated: { kind: 'treasury', name: 'Fishing Fleet', text: 'Once per game: gain 4 food.', limit: 'game', gain: { food: 4 } },
  }),
  civ('mongols', 'Mongols', 'Mounted archers, swift raids and far-ranging scouts.', 'Cavalry archer civilisation', {
    statics: { damage: { charge: 1 } },
    staticText: 'Units with Charge deal +1 damage.',
    activated: { kind: 'reveal', name: 'Steppe Scouts', text: 'Once per game: look at every enemy face-down card.', limit: 'game' },
  }),
  civ('persians', 'Persians', 'Rich town centres and war elephants.', 'Cavalry civilisation', {
    statics: { defenderIncome: true },
    staticText: 'You collect your income every round, even while defending.',
    activated: { kind: 'treasury', name: 'Royal Granary', text: 'Once per game: gain 2 gold and 2 food.', limit: 'game', gain: { gold: 2, food: 2 } },
    start: { defender: { gold: 6, food: 10 }, attacker: { gold: 3, food: 3 } },
    income: { gold: 1, food: 1 },
  }),
  civ('saracens', 'Saracens', 'A great market, camel riders and archers that sting walls.', 'Camel and naval civilisation', {
    statics: { goldDiscount: true },
    staticText: 'Once per round, the first card you pay gold for costs 1 less gold.',
    activated: { kind: 'market', name: 'Market', text: 'Once per round: trade 2 food for 2 gold, or 2 gold for 2 food.', limit: 'round', amount: 2 },
  }),
  civ('teutons', 'Teutons', 'Armoured infantry, strong castles and healing monks.', 'Infantry civilisation', {
    statics: { armor: { infantry: 1 }, healBonus: 1 },
    staticText: 'Infantry enter with +1 value. Heal and Repair restore 1 more.',
    activated: { kind: 'mend', name: 'Teutonic Order', text: 'Once per game: remove all wounds from your cards.', limit: 'game' },
  }),
  civ('turks', 'Turks', 'Gunpowder and free gold mining.', 'Gunpowder civilisation', {
    statics: { damage: { gold: 1 } },
    staticText: 'Units that cost gold deal +1 damage.',
    activated: { kind: 'bombard', name: 'Bombard Cannon', text: 'Once per game: deal 3 damage to any enemy card.', limit: 'game', amount: 3 },
    income: { gold: 2, food: 1 },
  }),
  civ('vikings', 'Vikings', 'Berserkers who heal, and longboats along every coast.', 'Infantry and naval civilisation', {
    statics: { regen: true },
    staticText: 'At the end of each round, each of your infantry recovers 1 wound.',
    activated: { kind: 'rally', name: 'Berserkergang', text: 'Once per game: your units get +1 until the end of the round.', limit: 'game', amount: 1 },
  }),
  civ('aztecs', 'Aztecs', 'Garland wars, jaguar warriors and devoted priests.', 'Infantry and monk civilisation', {
    statics: { damage: { infantry: 1 } },
    staticText: 'Infantry deal +1 damage.',
    activated: { kind: 'mend', name: 'Herbal Medicine', text: 'Once per game: remove all wounds from your cards.', limit: 'game' },
  }),
  civ('huns', 'Huns', 'No houses to build: horse archers that never stop riding.', 'Cavalry civilisation', {
    statics: { discount: { charge: 'food' } },
    staticText: 'Units with Charge cost 1 less food.',
    activated: { kind: 'raid', name: 'Scourge of God', text: 'Once per game: the enemy loses up to 2 gold and 2 food.', limit: 'game', amount: 2 },
    keep: 9,
  }),
  civ('koreans', 'Koreans', 'War wagons, turtle ships and towers on every hill.', 'Tower and naval civilisation', {
    statics: { armor: { reach: 1 } },
    staticText: 'Units with Reach enter with +1 value.',
    activated: { kind: 'treasury', name: 'Stone Mining', text: 'Once per game: gain 4 gold.', limit: 'game', gain: { gold: 4 } },
  }),
  civ('mayans', 'Mayans', 'Cheap archers, eagle warriors and resources that last longer.', 'Archer civilisation', {
    statics: { discount: { reach: 'gold' } },
    staticText: 'Units with Reach cost 1 less gold.',
    activated: { kind: 'treasury', name: 'El Dorado', text: 'Once per game: gain 2 gold and 2 food.', limit: 'game', gain: { gold: 2, food: 2 } },
  }),
  civ('spanish', 'Spanish', 'Conquistadors, missionaries, and gold from every conquest.', 'Gunpowder and monk civilisation', {
    statics: { bounty: true },
    staticText: 'Gain 1 gold whenever an enemy card is destroyed fighting one of your cards.',
    activated: { kind: 'rally', name: 'Supremacy', text: 'Once per game: your units get +1 until the end of the round.', limit: 'game', amount: 1 },
  }),
];

export const LEADER_BY_ID: Record<string, LeaderDef> = Object.fromEntries(LEADERS.map((l) => [l.id, l]));
