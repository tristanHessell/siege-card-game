import type { LeaderDef } from '../src/engine';

// The game's original three leaders, kept only as test fixtures. They exercise engine rules
// (a food-only identity, nomad withdrawal, relocate, treasury, conscript) with known numbers.
export const [merchant, warlord, nomad]: LeaderDef[] = [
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

];
