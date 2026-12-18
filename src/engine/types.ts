export type Role = 'attacker' | 'defender';
export type Resource = 'gold' | 'food';
export type Pool = Record<Resource, number>;

/** Fixed cards die when the counter passes them, retreat cards return to hand, mobile cards stay. */
export type Mobility = 'fixed' | 'retreat' | 'mobile';
export type CardKind = 'unit' | 'spell' | 'barrage' | 'reaction';

export type Keyword =
  | 'reach'
  | 'charge'
  | 'breaker'
  | 'fixedDamage'
  | 'capped'
  | 'span'
  | 'hidden'
  | 'open'
  | 'stealth'
  | 'blocks'
  | 'passive'
  | 'scout'
  | 'spy'
  | 'heal'
  | 'repair'
  | 'reload'
  | 'unstoppable';

export type KeywordMap = Partial<Record<Keyword, true | number>>;

export type Effect =
  | { t: 'gust' }
  | { t: 'rally'; amount: number }
  | { t: 'barrage'; damage: number }
  | { t: 'dispel' }
  | { t: 'shield'; amount: number }
  | { t: 'scald'; damage: number };

export interface CardDef {
  id: string;
  name: string;
  kind: CardKind;
  /** Single number: both attack and health. Wounds reduce it. */
  value: number;
  cost: Partial<Pool>;
  mobility: Mobility;
  /** Fixed/retreat cards: the counter position they are tied to. */
  anchor?: number;
  kw: KeywordMap;
  effect?: Effect;
  /** Play condition: only while the counter is at least this far out. */
  minCounter?: number;
  maxCopies?: number;
  /** Defender pays 1 supply per round for each of these on the board. */
  upkeep?: boolean;
  /** Only these leaders (civilisation ids) may use the card: unique and regional units. */
  only?: string[];
  /** A civilisation's unique unit. Each one gets two copies in its owner's shared fifteen. */
  unique?: boolean;
  text: string;
}

export interface CardInst {
  uid: number;
  def: CardDef;
  owner: Role;
  faceUp: boolean;
  damage: number;
  bonus: number;
  /** Permanent extra value from the owner's leader, set when the card enters the board. */
  armor: number;
  enteredRound: number;
  actedRound: number;
  restUntil: number;
}

export type Row = (CardInst | null)[];

/** Unit groups leader bonuses can refer to. See `unitGroups` in engine.ts. */
export type UnitGroup = 'infantry' | 'reach' | 'charge' | 'fixed';

export interface LeaderStatics {
  /** First card each round that costs gold costs 1 less gold. */
  goldDiscount?: boolean;
  /** First card each round that costs food costs 1 less food. */
  foodDiscount?: boolean;
  /** Cards deal +1 damage in the round they enter play. */
  freshCharge?: boolean;
  /** Fixed cards passed by the counter return to hand instead of dying. */
  nomad?: boolean;
  /** Extra attack damage by unit group; `vsFixed` applies to any attack on a fixed card. */
  damage?: Partial<Record<UnitGroup | 'vsFixed' | 'gold', number>>;
  /** Extra permanent value by group, applied when the card enters the board. */
  armor?: Partial<Record<UnitGroup, number>>;
  /** Cards in a group cost 1 less of a resource. */
  discount?: Partial<Record<UnitGroup, Resource>>;
  /** Heal and repair restore this much more. */
  healBonus?: number;
  /** Extra cards in the opening hand. */
  startCards?: number;
  /** The defender also collects income each round. */
  defenderIncome?: boolean;
  /** Infantry recover 1 wound at the end of each round. */
  regen?: boolean;
  /** Gain 1 gold whenever one of your attacks (or strikes back) destroys an enemy card. */
  bounty?: boolean;
}

export type LeaderAbility =
  | 'treasury'
  | 'conscript'
  | 'relocate'
  | 'draw'
  | 'mend'
  | 'rally'
  | 'reveal'
  | 'bombard'
  | 'raid'
  | 'market';

export interface LeaderDef {
  id: string;
  name: string;
  blurb: string;
  identity: Resource[];
  keep: number;
  start: Record<Role, Pool>;
  income: Pool;
  /** Generic card ids missing from this civilisation's tech tree. */
  lacks?: string[];
  /** Short historical flavour line (e.g. the civilisation's speciality). */
  flavor?: string;
  statics: LeaderStatics;
  staticText: string;
  activated?: {
    kind: LeaderAbility;
    name: string;
    text: string;
    limit: 'round' | 'game';
    /** treasury: resources gained (default 4 gold). */
    gain?: Partial<Pool>;
    /** draw / bombard / raid / market: size of the effect. */
    amount?: number;
  };
}

export interface PlayerState {
  role: Role;
  leader: LeaderDef;
  deck: CardInst[];
  hand: CardInst[];
  discard: CardInst[];
  res: Pool;
  actionsUsed: number;
  passed: boolean;
  freePlays: number;
  abilityRound: boolean;
  abilityGame: boolean;
  firstGoldUsed: boolean;
  firstFoodUsed: boolean;
  /** uids of opposing face-down cards this player has peeked at. */
  known: number[];
}

export type Target = { kind: 'card'; uid: number } | { kind: 'through' };

export type Move =
  | { t: 'play'; uid: number; row?: number; slot?: number; faceDown?: boolean; target?: number; dir?: 1 | -1 }
  | { t: 'attack'; uid: number; target: Target }
  | { t: 'ability'; uid: number; target: number }
  | { t: 'leader'; dir?: 1 | -1; target?: number }
  | { t: 'pass' }
  | { t: 'respond'; uid: number }
  | { t: 'noResponse' };

export interface Pending {
  mover: Role;
  responder: Role;
  move: Move;
  card: CardInst | null;
  reduction: number;
  scald: number;
  cancelled: boolean;
}

export interface GameState {
  phase: 'setup' | 'round' | 'over';
  round: number;
  counter: number;
  startCounter: number;
  players: Record<Role, PlayerState>;
  board: Record<Role, Row[]>;
  active: Role;
  /** The active player's `actionsUsed` when their current turn began. */
  turnStart: number;
  pending: Pending | null;
  winner: Role | null;
  winReason: string;
  log: string[];
  nextUid: number;
  rng: number;
}
