import { RULES } from './config';
import { CARDS } from './cards';
import type { CardDef, LeaderDef, Resource, Role } from './types';

/** Priority order: earlier cards get extra copies first. */
const SHARED_PRIORITY = [
  'swordsman',
  'archer',
  'cavalry',
  'knight',
  'medic',
  'pikeman',
  'scout',
  'informant',
  'dispel',
  'brace',
  'rally',
  'gust',
  'levy',
];

const ROLE_PRIORITY: Record<Role, string[]> = {
  defender: [
    'palisade',
    'trebuchet',
    'watchtower',
    'spearmen',
    'hot_oil',
    'crossbowmen',
    'stone_wall',
    'ballista',
    'gatehouse',
    'heavy_horse',
  ],
  attacker: [
    'sapper',
    'ram',
    'catapult',
    'footmen',
    'raiders',
    'infiltrator',
    'mangonel',
    'shield_bearers',
    'mercenary',
  ],
};

/** A card is legal for a leader if it never costs a resource the leader lacks. */
export function legalForLeader(leader: LeaderDef, def: CardDef): boolean {
  return (Object.keys(def.cost) as Resource[]).every((r) => !def.cost[r] || leader.identity.includes(r));
}

function fill(leader: LeaderDef, priority: string[], size: number): CardDef[] {
  const legal = priority.map((id) => CARDS[id]).filter((d) => legalForLeader(leader, d));
  if (legal.length === 0) throw new Error(`Leader ${leader.id} has no legal cards`);
  const out: CardDef[] = [];
  const count: Record<string, number> = {};
  // One copy of each legal card per round, in priority order, until full.
  for (let round = 0; out.length < size; round++) {
    for (const d of legal) {
      if (out.length >= size) break;
      const cap = round < (d.maxCopies ?? 3) ? d.maxCopies ?? 3 : Infinity;
      if ((count[d.id] ?? 0) < cap) {
        out.push(d);
        count[d.id] = (count[d.id] ?? 0) + 1;
      }
    }
  }
  return out;
}

/** The 15 cards shared by a leader's attacking and defending decks. Identical in both. */
export function sharedFifteen(leader: LeaderDef): CardDef[] {
  return fill(leader, SHARED_PRIORITY, RULES.sharedSize);
}

export function roleFifteen(leader: LeaderDef, role: Role): CardDef[] {
  return fill(leader, ROLE_PRIORITY[role], RULES.roleSize);
}

export function buildDeck(leader: LeaderDef, role: Role): CardDef[] {
  return [...sharedFifteen(leader), ...roleFifteen(leader, role)];
}

export function validateDeck(leader: LeaderDef, deck: CardDef[]): string[] {
  const problems: string[] = [];
  if (deck.length !== RULES.sharedSize + RULES.roleSize) problems.push(`Deck has ${deck.length} cards`);
  for (const d of deck) {
    if (!legalForLeader(leader, d)) problems.push(`${d.name} is not legal for ${leader.name}`);
  }
  return problems;
}
