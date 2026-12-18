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
  // ------------------------------------------------------------ civilisations
  // Based on the civilisations of Age of Kings and The Conquerors: each passive and ability
  // echoes the civilisation's historical speciality.
  civ('britons', 'Britons', 'Foot archers and shepherds: arrows from the walls.', 'Archer civilisation', {
    lacks: ['heavy_horse', 'cavalry_archer'],
    statics: { damage: { reach: 1 } },
    staticText: 'Units with Reach deal +1 damage.',
    activated: { kind: 'treasury', name: 'Shepherds', text: 'Once per game: gain 4 food.', limit: 'game', gain: { food: 4 } },
    start: { defender: { gold: 8, food: 11 }, attacker: { gold: 3, food: 3 } },
  }),
  civ('byzantines', 'Byzantines', 'The walls of Constantinople, and fire that burns on water.', 'Defensive civilisation', {
    statics: { armor: { fixed: 1 } },
    staticText: 'Fixed cards enter with +1 value.',
    activated: { kind: 'bombard', name: 'Greek Fire', text: 'Once per game: deal 2 damage to any enemy card.', limit: 'game', amount: 2 },
    start: { defender: { gold: 8, food: 14 }, attacker: { gold: 3, food: 2 } },
  }),
  civ('celts', 'Celts', 'Fast infantry and siege engines that fire quickly.', 'Infantry and siege civilisation', {
    lacks: ['crossbowmen', 'cavalry_archer'],
    statics: { damage: { vsFixed: 1 } },
    staticText: 'Attacks on fixed cards deal +1 damage.',
    activated: { kind: 'rally', name: 'War Cry', text: 'Once per game: your units get +1 until the end of the round.', limit: 'game', amount: 1 },
    start: { defender: { gold: 9, food: 21 }, attacker: { gold: 3, food: 5 } },
  }),
  civ('chinese', 'Chinese', 'A large starting population and cheap technology.', 'Archer civilisation', {
    lacks: ['ram'],
    statics: { startCards: 2 },
    staticText: 'Start the game with 2 extra cards in hand.',
    activated: { kind: 'draw', name: 'Imperial Examination', text: 'Once per game: draw 2 cards.', limit: 'game', amount: 2 },
    start: { defender: { gold: 9, food: 18 }, attacker: { gold: 3, food: 5 } },
  }),
  civ('franks', 'Franks', 'Heavily armoured knights and free farm upgrades.', 'Cavalry civilisation', {
    lacks: ['crossbowmen', 'ballista'],
    statics: { armor: { charge: 1 } },
    staticText: 'Units with Charge enter with +1 value.',
    activated: { kind: 'treasury', name: 'Free Harvest', text: 'Once per game: gain 3 food.', limit: 'game', gain: { food: 3 } },
    start: { defender: { gold: 8, food: 13 }, attacker: { gold: 3, food: 4 } },
  }),
  civ('goths', 'Goths', 'Cheap infantry in overwhelming numbers.', 'Infantry civilisation', {
    lacks: ['stone_wall', 'gatehouse'],
    statics: { foodDiscount: true },
    staticText: 'Once per round, the first card you pay food for costs 1 less food.',
    activated: { kind: 'conscript', name: 'Huskarl Horde', text: 'Once per game, pay 2 food: your next card play does not use an action.', limit: 'game' },
    start: { defender: { gold: 8, food: 9 }, attacker: { gold: 3, food: 5 } },
  }),
  civ('japanese', 'Japanese', 'Infantry that strike fast, and rich fishing fleets.', 'Infantry civilisation', {
    lacks: ['heavy_horse'],
    statics: { freshCharge: true },
    staticText: 'Cards deal +1 damage in the round they enter play.',
    activated: { kind: 'treasury', name: 'Fishing Fleet', text: 'Once per game: gain 4 food.', limit: 'game', gain: { food: 4 } },
    start: { defender: { gold: 8, food: 12 }, attacker: { gold: 3, food: 0 } },
  }),
  civ('mongols', 'Mongols', 'Mounted archers, swift raids and far-ranging scouts.', 'Cavalry archer civilisation', {
    lacks: ['gatehouse', 'heavy_horse'],
    statics: { damage: { charge: 1 } },
    staticText: 'Units with Charge deal +1 damage.',
    activated: { kind: 'reveal', name: 'Steppe Scouts', text: 'Once per game: look at every enemy face-down card.', limit: 'game' },
    start: { defender: { gold: 8, food: 13 }, attacker: { gold: 3, food: 6 } },
  }),
  civ('persians', 'Persians', 'Rich town centres and war elephants.', 'Cavalry civilisation', {
    lacks: ['pikeman'],
    statics: { defenderIncome: true },
    staticText: 'You collect your income every round, even while defending.',
    activated: { kind: 'treasury', name: 'Royal Granary', text: 'Once per game: gain 2 gold and 2 food.', limit: 'game', gain: { gold: 2, food: 2 } },
    start: { defender: { gold: 4, food: 7 }, attacker: { gold: 3, food: 8 } },
    income: { gold: 1, food: 1 },
  }),
  civ('saracens', 'Saracens', 'A great market, camel riders and archers that sting walls.', 'Camel and naval civilisation', {
    lacks: ['heavy_horse'],
    statics: { goldDiscount: true },
    staticText: 'Once per round, the first card you pay gold for costs 1 less gold.',
    activated: { kind: 'market', name: 'Market', text: 'Once per round: trade 2 food for 2 gold, or 2 gold for 2 food.', limit: 'round', amount: 2 },
    start: { defender: { gold: 8, food: 11 }, attacker: { gold: 3, food: 0 } },
  }),
  civ('teutons', 'Teutons', 'Armoured infantry, strong castles and healing monks.', 'Infantry civilisation', {
    lacks: ['cavalry', 'raiders', 'cavalry_archer'],
    statics: { armor: { infantry: 1 }, healBonus: 1 },
    staticText: 'Infantry enter with +1 value. Heal and Repair restore 1 more.',
    activated: { kind: 'mend', name: 'Teutonic Order', text: 'Once per game: remove all wounds from your cards.', limit: 'game' },
    start: { defender: { gold: 8, food: 11 }, attacker: { gold: 3, food: 2 } },
  }),
  civ('turks', 'Turks', 'Gunpowder and free gold mining.', 'Gunpowder civilisation', {
    lacks: ['pikeman', 'medic'],
    statics: { damage: { gold: 1 } },
    staticText: 'Units that cost gold deal +1 damage.',
    activated: { kind: 'bombard', name: 'Bombard Cannon', text: 'Once per game: deal 3 damage to any enemy card.', limit: 'game', amount: 3 },
    start: { defender: { gold: 8, food: 10 }, attacker: { gold: 3, food: 8 } },
    income: { gold: 2, food: 1 },
  }),
  civ('vikings', 'Vikings', 'Berserkers who heal, and longboats along every coast.', 'Infantry and naval civilisation', {
    lacks: ['cavalry', 'heavy_horse', 'cavalry_archer'],
    statics: { regen: true },
    staticText: 'At the end of each round, each of your infantry recovers 1 wound.',
    activated: { kind: 'rally', name: 'Berserkergang', text: 'Once per game: your units get +1 until the end of the round.', limit: 'game', amount: 1 },
    start: { defender: { gold: 8, food: 14 }, attacker: { gold: 3, food: 5 } },
  }),
  civ('aztecs', 'Aztecs', 'Garland wars, jaguar warriors and devoted priests.', 'Infantry and monk civilisation', {
    lacks: ['cavalry', 'knight', 'heavy_horse', 'raiders', 'cavalry_archer'],
    statics: { damage: { infantry: 1 } },
    staticText: 'Infantry deal +1 damage.',
    activated: { kind: 'mend', name: 'Herbal Medicine', text: 'Once per game: remove all wounds from your cards.', limit: 'game' },
    start: { defender: { gold: 8, food: 13 }, attacker: { gold: 3, food: 5 } },
  }),
  civ('huns', 'Huns', 'No houses to build: horse archers that never stop riding.', 'Cavalry civilisation', {
    lacks: ['gatehouse'],
    statics: { discount: { charge: 'food' } },
    staticText: 'Units with Charge cost 1 less food.',
    activated: { kind: 'raid', name: 'Scourge of God', text: 'Once per game: the enemy loses up to 2 gold and 2 food.', limit: 'game', amount: 2 },
    start: { defender: { gold: 8, food: 8 }, attacker: { gold: 3, food: 5 } },
    keep: 9,
  }),
  civ('koreans', 'Koreans', 'War wagons, turtle ships and towers on every hill.', 'Tower and naval civilisation', {
    lacks: ['heavy_horse'],
    statics: { armor: { reach: 1 } },
    staticText: 'Units with Reach enter with +1 value.',
    activated: { kind: 'treasury', name: 'Stone Mining', text: 'Once per game: gain 4 gold.', limit: 'game', gain: { gold: 4 } },
    start: { defender: { gold: 8, food: 10 }, attacker: { gold: 3, food: 3 } },
  }),
  civ('mayans', 'Mayans', 'Cheap archers, eagle warriors and resources that last longer.', 'Archer civilisation', {
    lacks: ['cavalry', 'knight', 'heavy_horse', 'raiders', 'cavalry_archer'],
    statics: { discount: { reach: 'gold' } },
    staticText: 'Units with Reach cost 1 less gold.',
    activated: { kind: 'treasury', name: 'El Dorado', text: 'Once per game: gain 2 gold and 2 food.', limit: 'game', gain: { gold: 2, food: 2 } },
    start: { defender: { gold: 8, food: 18 }, attacker: { gold: 3, food: 5 } },
    income: { gold: 1, food: 3 },
  }),
  civ('spanish', 'Spanish', 'Conquistadors, missionaries, and gold from every conquest.', 'Gunpowder and monk civilisation', {
    lacks: ['ballista'],
    statics: { bounty: true },
    staticText: 'Gain 1 gold whenever an enemy card is destroyed fighting one of your cards.',
    activated: { kind: 'rally', name: 'Supremacy', text: 'Once per game: your units get +1 until the end of the round.', limit: 'game', amount: 1 },
    start: { defender: { gold: 8, food: 10 }, attacker: { gold: 3, food: 5 } },
  }),
];

export const LEADER_BY_ID: Record<string, LeaderDef> = Object.fromEntries(LEADERS.map((l) => [l.id, l]));
