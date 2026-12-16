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
  text: string;
}

export interface CardInst {
  uid: number;
  def: CardDef;
  owner: Role;
  faceUp: boolean;
  damage: number;
  bonus: number;
  enteredRound: number;
  actedRound: number;
  restUntil: number;
}

export type Row = (CardInst | null)[];

export interface LeaderDef {
  id: string;
  name: string;
  blurb: string;
  identity: Resource[];
  keep: number;
  start: Record<Role, Pool>;
  income: Pool;
  statics: { goldDiscount?: boolean; freshCharge?: boolean; nomad?: boolean };
  staticText: string;
  activated?: {
    kind: 'treasury' | 'conscript' | 'relocate';
    name: string;
    text: string;
    limit: 'round' | 'game';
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
  /** uids of opposing face-down cards this player has peeked at. */
  known: number[];
}

export type Target = { kind: 'card'; uid: number } | { kind: 'through' };

export type Move =
  | { t: 'play'; uid: number; row?: number; slot?: number; faceDown?: boolean; target?: number; dir?: 1 | -1 }
  | { t: 'attack'; uid: number; target: Target }
  | { t: 'ability'; uid: number; target: number }
  | { t: 'leader'; dir?: 1 | -1 }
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
