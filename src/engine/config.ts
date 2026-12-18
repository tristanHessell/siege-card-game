import type { Role } from './types';

/** Tunable rule constants. Everything marked PARKED in the design doc is a knob here. */
export const RULES = {
  rows: 2,
  slots: 4,
  startingHand: 5,
  /** The defender starts with more cards: the fortress is already standing. */
  defenderStartingHand: 7,
  drawPerRound: 1,
  handCap: 7,
  actionsPerRound: 3,
  /** Actions a player takes in a row before the opponent gets their turn. */
  actionsPerTurn: 2,
  /** Defender wins when the round limit is reached ("the relief army arrives"). */
  roundLimit: 12,
  /** Defender wins by rout when the counter is pushed this far past the starting distance. */
  routMargin: 2,
  /** When the attacker's deck is empty, the counter creeps back out this much each round. */
  deckEmptyCreep: 1,
  keepMax: 3,
  approachMax: 6,
  sharedSize: 15,
  roleSize: 15,
  /** Upkeep a defender pays each round per fixed card with `upkeep`. */
  upkeepPerCard: 1,
  /** Whether a standing wall stops the attacker pushing through an empty front row. */
  wallsStopPushes: false as boolean,
} as const;

export type Band = 'keep' | 'approach' | 'open';

export function bandOf(counter: number): Band {
  if (counter <= RULES.keepMax) return 'keep';
  if (counter <= RULES.approachMax) return 'approach';
  return 'open';
}

export function other(role: Role): Role {
  return role === 'attacker' ? 'defender' : 'attacker';
}
