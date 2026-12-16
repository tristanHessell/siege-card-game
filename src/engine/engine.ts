import { RULES, bandOf, other } from './config';
import { CARDS, kwNum } from './cards';
import { buildDeck } from './decks';
import type {
  CardDef,
  CardInst,
  GameState,
  LeaderDef,
  Move,
  Pending,
  PlayerState,
  Pool,
  Role,
  Row,
} from './types';

// ------------------------------------------------------------------ utilities

function rand(st: GameState): number {
  // mulberry32, state kept in the game so games are reproducible from a seed.
  st.rng = (st.rng + 0x6d2b79f5) >>> 0;
  let t = st.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

function shuffle<T>(st: GameState, arr: T[]): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rand(st) * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function log(st: GameState, msg: string): void {
  st.log.push(msg);
  if (st.log.length > 400) st.log.splice(0, st.log.length - 400);
}

export function currentValue(c: CardInst): number {
  return c.def.value + c.bonus - c.damage;
}

function newCard(st: GameState, def: CardDef, owner: Role): CardInst {
  return {
    uid: st.nextUid++,
    def,
    owner,
    faceUp: true,
    damage: 0,
    bonus: 0,
    enteredRound: 0,
    actedRound: 0,
    restUntil: 0,
  };
}

function emptyBoard(): Row[] {
  return Array.from({ length: RULES.rows }, () => Array<CardInst | null>(RULES.slots).fill(null));
}

function makePlayer(st: GameState, role: Role, leader: LeaderDef): PlayerState {
  const deck = shuffle(
    st,
    buildDeck(leader, role).map((d) => newCard(st, d, role)),
  );
  return {
    role,
    leader,
    deck,
    hand: [],
    discard: [],
    res: { ...leader.start[role] },
    actionsUsed: 0,
    passed: false,
    freePlays: 0,
    abilityRound: false,
    abilityGame: false,
    firstGoldUsed: false,
    known: [],
  };
}

export function createGame(opts: { attacker: LeaderDef; defender: LeaderDef; seed?: number }): GameState {
  const seed = (opts.seed ?? Math.floor(Math.random() * 2 ** 31)) >>> 0;
  const st = {
    phase: 'setup',
    round: 0,
    counter: opts.defender.keep,
    startCounter: opts.defender.keep,
    board: { attacker: emptyBoard(), defender: emptyBoard() },
    active: 'defender',
    turnStart: 0,
    pending: null,
    winner: null,
    winReason: '',
    log: [],
    nextUid: 1,
    rng: seed,
  } as unknown as GameState;
  st.players = {
    attacker: makePlayer(st, 'attacker', opts.attacker),
    defender: makePlayer(st, 'defender', opts.defender),
  };
  draw(st, 'attacker', RULES.startingHand);
  draw(st, 'defender', RULES.defenderStartingHand);
  log(st, `The ${opts.attacker.name} marches on the ${opts.defender.name}.`);
  log(st, 'Setup: the defender positions the garrison.');
  return st;
}

export function draw(st: GameState, role: Role, n: number): number {
  const p = st.players[role];
  let drawn = 0;
  for (let i = 0; i < n; i++) {
    if (p.deck.length === 0 || p.hand.length >= RULES.handCap) break;
    p.hand.push(p.deck.pop()!);
    drawn++;
  }
  return drawn;
}

// ------------------------------------------------------------------ board helpers

export function rowCards(st: GameState, role: Role, row: number): CardInst[] {
  const seen = new Set<number>();
  const out: CardInst[] = [];
  for (const c of st.board[role][row]) {
    if (c && !seen.has(c.uid)) {
      seen.add(c.uid);
      out.push(c);
    }
  }
  return out;
}

export function uniqueCards(st: GameState, role: Role): CardInst[] {
  return [...rowCards(st, role, 0), ...rowCards(st, role, 1)];
}

export function locate(st: GameState, uid: number): { card: CardInst; role: Role; row: number; slot: number } | null {
  for (const role of ['attacker', 'defender'] as Role[]) {
    for (let row = 0; row < st.board[role].length; row++) {
      const slot = st.board[role][row].findIndex((c) => c?.uid === uid);
      if (slot >= 0) return { card: st.board[role][row][slot]!, role, row, slot };
    }
  }
  return null;
}

function removeFromBoard(st: GameState, card: CardInst): void {
  for (const row of st.board[card.owner]) {
    for (let i = 0; i < row.length; i++) if (row[i]?.uid === card.uid) row[i] = null;
  }
}

function placeOnBoard(st: GameState, card: CardInst, row: number, slot: number): void {
  const span = kwNum(card.def, 'span') ?? 1;
  for (let i = 0; i < span; i++) st.board[card.owner][row][slot + i] = card;
}

/** Test/debug helper: drop a card straight onto the board. */
export function spawn(st: GameState, role: Role, defId: string, row: number, slot: number, faceUp = true): CardInst {
  const c = newCard(st, CARDS[defId], role);
  c.faceUp = faceUp;
  c.enteredRound = st.round;
  placeOnBoard(st, c, row, slot);
  return c;
}

/** Test/debug helper: put a card in a player's hand. */
export function giveCard(st: GameState, role: Role, defId: string): CardInst {
  const c = newCard(st, CARDS[defId], role);
  st.players[role].hand.push(c);
  return c;
}

function destroy(st: GameState, card: CardInst, why: string): void {
  removeFromBoard(st, card);
  card.faceUp = true;
  card.damage = 0;
  card.bonus = 0;
  st.players[card.owner].discard.push(card);
  log(st, `${card.def.name} ${why}`);
}

function returnToHand(st: GameState, card: CardInst, why: string): void {
  removeFromBoard(st, card);
  card.faceUp = true;
  card.damage = 0;
  card.bonus = 0;
  st.players[card.owner].hand.push(card);
  log(st, `${card.def.name} ${why}`);
}

function dealDamage(st: GameState, card: CardInst, n: number): void {
  if (n <= 0) return;
  card.damage += n;
  if (currentValue(card) <= 0) destroy(st, card, 'is destroyed');
}

function isOnBoard(st: GameState, card: CardInst): boolean {
  return locate(st, card.uid) !== null;
}

// ------------------------------------------------------------------ reveal / fog of war

function revealEffects(st: GameState, card: CardInst): void {
  const p = st.players[card.owner];
  if (card.def.kw.scout && draw(st, card.owner, 1) > 0) {
    log(st, `${card.def.name} brings back supplies: ${card.owner} draws a card.`);
  }
  if (card.def.kw.spy) {
    const foes = uniqueCards(st, other(card.owner)).filter((c) => !c.faceUp && !p.known.includes(c.uid));
    if (foes.length > 0) {
      const t = foes[Math.floor(rand(st) * foes.length)];
      p.known.push(t.uid);
      log(st, `${card.def.name} peeks at one of the hidden cards.`);
    }
  }
}

function flip(st: GameState, card: CardInst): void {
  if (card.faceUp) return;
  card.faceUp = true;
  log(st, `A hidden card is revealed: ${card.def.name}.`);
  revealEffects(st, card);
}

// ------------------------------------------------------------------ the counter

/** Where the counter would land after moving by `delta`, honouring blocking walls. */
export function counterAfter(st: GameState, delta: number): number {
  let target = st.counter + delta;
  if (delta < 0) {
    const floors = uniqueCards(st, 'defender')
      .filter((c) => c.def.kw.blocks && c.def.anchor !== undefined)
      .map((c) => c.def.anchor as number);
    if (floors.length > 0) target = Math.max(target, Math.max(...floors));
    target = Math.min(target, st.counter);
  }
  return target;
}

function endGame(st: GameState, winner: Role, reason: string): void {
  st.phase = 'over';
  st.winner = winner;
  st.winReason = reason;
  st.pending = null;
  log(st, reason);
}

function overrun(st: GameState): void {
  const nomad = st.players.defender.leader.statics.nomad;
  for (const c of uniqueCards(st, 'defender')) {
    if (c.def.anchor === undefined || st.counter >= c.def.anchor) continue;
    if (c.def.mobility === 'fixed') {
      if (nomad) returnToHand(st, c, 'is packed up and withdraws to hand.');
      else destroy(st, c, 'is overrun!');
    } else if (c.def.mobility === 'retreat') {
      returnToHand(st, c, 'falls back to hand.');
    }
  }
}

function moveCounter(st: GameState, delta: number, why: string): void {
  const next = counterAfter(st, delta);
  if (next === st.counter) {
    log(st, `${why}: the line holds.`);
    return;
  }
  st.counter = next;
  log(st, `${why}: the line ${delta < 0 ? 'advances' : 'falls back'} to ${next}.`);
  overrun(st);
  if (st.counter <= 0) endGame(st, 'attacker', 'The keep has fallen. The attacker wins!');
  else if (st.counter >= st.startCounter + RULES.routMargin) {
    endGame(st, 'defender', 'The attackers are routed. The defender wins!');
  }
}

// ------------------------------------------------------------------ costs

export function effectiveCost(st: GameState, role: Role, def: CardDef): Pool {
  const cost = { gold: def.cost.gold ?? 0, food: def.cost.food ?? 0 };
  const p = st.players[role];
  if (p.leader.statics.goldDiscount && !p.firstGoldUsed && cost.gold > 0) cost.gold -= 1;
  return cost;
}

export function canAfford(st: GameState, role: Role, def: CardDef): boolean {
  const c = effectiveCost(st, role, def);
  const r = st.players[role].res;
  return r.gold >= c.gold && r.food >= c.food;
}

function pay(st: GameState, role: Role, def: CardDef): void {
  const c = effectiveCost(st, role, def);
  const p = st.players[role];
  p.res.gold -= c.gold;
  p.res.food -= c.food;
  if ((def.cost.gold ?? 0) > 0) p.firstGoldUsed = true;
}

// ------------------------------------------------------------------ move generation

export function awaiting(st: GameState): { role: Role; kind: 'setup' | 'action' | 'response' } | null {
  if (st.winner || st.phase === 'over') return null;
  if (st.pending) return { role: st.pending.responder, kind: 'response' };
  return { role: st.active, kind: st.phase === 'setup' ? 'setup' : 'action' };
}

function faceOptions(def: CardDef, role: Role): boolean[] {
  if (def.kw.open) return [false];
  if (def.kw.hidden) return [true];
  if (role === 'defender') return [true, false];
  return def.kw.stealth ? [false, true] : [false];
}

function playMoves(st: GameState, role: Role, setup: boolean): Move[] {
  const moves: Move[] = [];
  const p = st.players[role];
  const enemy = other(role);
  for (const card of p.hand) {
    const d = card.def;
    if (d.kind === 'reaction') continue;
    if (setup && d.kind !== 'unit') continue;
    if (!canAfford(st, role, d)) continue;
    if (d.minCounter !== undefined && st.counter < d.minCounter) continue;

    if (d.kind === 'unit') {
      if (role === 'defender' && d.anchor !== undefined && st.counter < d.anchor) continue;
      const span = kwNum(d, 'span') ?? 1;
      const rows = d.kw.span ? [0] : [0, 1];
      for (const row of rows) {
        for (let slot = 0; slot + span <= RULES.slots; slot++) {
          let free = true;
          for (let i = 0; i < span; i++) if (st.board[role][row][slot + i]) free = false;
          if (!free) continue;
          for (const faceDown of faceOptions(d, role)) {
            moves.push({ t: 'play', uid: card.uid, row, slot, faceDown });
          }
        }
      }
    } else if (d.kind === 'spell' && d.effect?.t === 'gust') {
      moves.push({ t: 'play', uid: card.uid, dir: 1 });
      if (counterAfter(st, -1) !== st.counter) moves.push({ t: 'play', uid: card.uid, dir: -1 });
    } else if (d.kind === 'spell' && d.effect?.t === 'rally') {
      for (const c of uniqueCards(st, role)) moves.push({ t: 'play', uid: card.uid, target: c.uid });
    } else if (d.kind === 'barrage') {
      for (const c of uniqueCards(st, enemy)) {
        // The attacker's barrage can only usefully hit fixed or hidden cards.
        if (role === 'attacker' && c.faceUp && c.def.mobility !== 'fixed') continue;
        moves.push({ t: 'play', uid: card.uid, target: c.uid });
      }
    }
  }
  return moves;
}

function attackMoves(st: GameState, role: Role): Move[] {
  const moves: Move[] = [];
  const enemy = other(role);
  const front = rowCards(st, enemy, 0);
  const back = rowCards(st, enemy, 1);
  for (const c of uniqueCards(st, role)) {
    if (c.def.kind !== 'unit' || c.def.kw.passive) continue;
    if (c.actedRound === st.round || c.restUntil >= st.round) continue;
    const loc = locate(st, c.uid)!;
    const reach = !!c.def.kw.reach;
    if (loc.row !== 0 && !reach) continue;
    const targets = [...front];
    if (reach || front.length === 0) targets.push(...back);
    for (const t of targets) moves.push({ t: 'attack', uid: c.uid, target: { kind: 'card', uid: t.uid } });
    if (front.length === 0) moves.push({ t: 'attack', uid: c.uid, target: { kind: 'through' } });
  }
  return moves;
}

function abilityMoves(st: GameState, role: Role): Move[] {
  const moves: Move[] = [];
  for (const c of uniqueCards(st, role)) {
    const heal = kwNum(c.def, 'heal');
    const repair = kwNum(c.def, 'repair');
    if ((heal === undefined && repair === undefined) || c.actedRound === st.round) continue;
    for (const t of uniqueCards(st, role)) {
      if (t.uid === c.uid || t.damage <= 0) continue;
      const fixed = t.def.mobility === 'fixed';
      if ((fixed && repair !== undefined) || (!fixed && heal !== undefined)) {
        moves.push({ t: 'ability', uid: c.uid, target: t.uid });
      }
    }
  }
  return moves;
}

function leaderMoves(st: GameState, role: Role): Move[] {
  const p = st.players[role];
  const a = p.leader.activated;
  if (!a) return [];
  if (a.limit === 'game' && p.abilityGame) return [];
  if (a.limit === 'round' && p.abilityRound) return [];
  switch (a.kind) {
    case 'treasury':
      return [{ t: 'leader' }];
    case 'conscript':
      return p.res.food >= 2 && p.hand.some((c) => c.def.kind !== 'reaction') ? [{ t: 'leader' }] : [];
    case 'relocate': {
      const moves: Move[] = [];
      if (counterAfter(st, -2) !== st.counter) moves.push({ t: 'leader', dir: -1 });
      moves.push({ t: 'leader', dir: 1 });
      return moves;
    }
  }
}

function reactionValid(st: GameState, pend: Pending, def: CardDef): boolean {
  const e = def.effect;
  if (!e) return false;
  if (e.t === 'dispel') return pend.card?.def.kind === 'spell' || pend.move.t === 'ability';
  if (e.t === 'shield') return pend.move.t === 'attack' && pend.move.target.kind === 'card';
  if (e.t === 'scald') return pend.move.t === 'attack';
  void st;
  return false;
}

function responseMoves(st: GameState, role: Role): Move[] {
  const pend = st.pending;
  if (!pend) return [];
  const moves: Move[] = [];
  for (const c of st.players[role].hand) {
    if (c.def.kind === 'reaction' && canAfford(st, role, c.def) && reactionValid(st, pend, c.def)) {
      moves.push({ t: 'respond', uid: c.uid });
    }
  }
  moves.push({ t: 'noResponse' });
  return moves;
}

export function legalMoves(st: GameState, role: Role): Move[] {
  const aw = awaiting(st);
  if (!aw || aw.role !== role) return [];
  if (aw.kind === 'response') return responseMoves(st, role);
  const moves = playMoves(st, role, aw.kind === 'setup');
  if (aw.kind === 'action') {
    moves.push(...attackMoves(st, role), ...abilityMoves(st, role), ...leaderMoves(st, role));
  }
  moves.push({ t: 'pass' });
  return moves;
}

// ------------------------------------------------------------------ applying moves

function takeFromHand(p: PlayerState, uid: number): CardInst {
  const i = p.hand.findIndex((c) => c.uid === uid);
  if (i < 0) throw new Error(`Card ${uid} is not in hand`);
  return p.hand.splice(i, 1)[0];
}

export function applyMove(st: GameState, role: Role, move: Move, opts: { trusted?: boolean } = {}): void {
  if (!opts.trusted) {
    const key = JSON.stringify(move);
    if (!legalMoves(st, role).some((m) => JSON.stringify(m) === key)) {
      throw new Error(`Illegal move for ${role}: ${key}`);
    }
  }

  switch (move.t) {
    case 'pass': {
      if (st.phase === 'setup') {
        log(st, 'The defender finishes setup. The siege begins!');
        startRound(st);
        return;
      }
      st.players[role].passed = true;
      log(st, `${role} passes.`);
      advanceTurn(st, role);
      return;
    }
    case 'noResponse': {
      finishPending(st);
      return;
    }
    case 'respond': {
      respond(st, role, move.uid);
      return;
    }
    case 'leader': {
      resolveLeader(st, role, move);
      return;
    }
    default:
      declare(st, role, move);
  }
}

function declare(st: GameState, role: Role, move: Move): void {
  const p = st.players[role];
  let card: CardInst | null = null;

  if (move.t === 'play') {
    card = takeFromHand(p, move.uid);
    pay(st, role, card.def);
  }
  if (st.phase === 'round') {
    if (move.t === 'play' && p.freePlays > 0) p.freePlays--;
    else p.actionsUsed++;
  }

  const windowed =
    st.phase === 'round' && (move.t === 'attack' || move.t === 'ability' || (card !== null && card.def.kind === 'spell'));
  if (windowed) {
    const pend: Pending = {
      mover: role,
      responder: other(role),
      move,
      card,
      reduction: 0,
      scald: 0,
      cancelled: false,
    };
    st.pending = pend;
    if (responseMoves(st, pend.responder).length > 1) return; // a real reaction exists: wait for the responder
    st.pending = null;
    resolveDeclared(st, role, move, card, pend);
  } else {
    resolveDeclared(st, role, move, card, null);
  }
  afterResolve(st, role);
}

function respond(st: GameState, role: Role, uid: number): void {
  const pend = st.pending!;
  const p = st.players[role];
  const c = takeFromHand(p, uid);
  pay(st, role, c.def);
  const e = c.def.effect!;
  switch (e.t) {
    case 'dispel':
      pend.cancelled = true;
      break;
    case 'shield':
      pend.reduction += e.amount;
      break;
    case 'scald':
      pend.scald += e.damage;
      break;
    default:
      break;
  }
  p.discard.push(c);
  log(st, `${role} responds with ${c.def.name}!`);
  finishPending(st);
}

function finishPending(st: GameState): void {
  const pend = st.pending!;
  st.pending = null;
  resolveDeclared(st, pend.mover, pend.move, pend.card, pend);
  afterResolve(st, pend.mover);
}

function afterResolve(st: GameState, mover: Role): void {
  if (st.winner || st.phase === 'over') return;
  if (st.phase === 'setup') return;
  advanceTurn(st, mover);
}

function resolveDeclared(st: GameState, role: Role, move: Move, card: CardInst | null, pend: Pending | null): void {
  const p = st.players[role];
  switch (move.t) {
    case 'play': {
      const c = card!;
      const d = c.def;
      if (pend?.cancelled) {
        p.discard.push(c);
        log(st, `${d.name} is cancelled.`);
        return;
      }
      if (d.kind === 'unit') {
        const faceUp = !move.faceDown;
        c.faceUp = faceUp;
        c.enteredRound = st.round;
        placeOnBoard(st, c, move.row!, move.slot!);
        log(st, `${role} plays ${faceUp ? d.name : 'a card face down'}.`);
        if (faceUp) revealEffects(st, c);
      } else if (d.kind === 'spell') {
        p.discard.push(c);
        log(st, `${role} casts ${d.name}.`);
        if (d.effect?.t === 'gust') moveCounter(st, move.dir ?? 1, d.name);
        else if (d.effect?.t === 'rally') {
          const t = locate(st, move.target!)?.card;
          if (t) {
            t.bonus += d.effect.amount;
            log(st, `${t.faceUp ? t.def.name : 'A hidden card'} is rallied (+${d.effect.amount}).`);
          }
        }
      } else if (d.kind === 'barrage') {
        p.discard.push(c);
        const t = locate(st, move.target!)?.card;
        const dmg = d.effect?.t === 'barrage' ? d.effect.damage : 0;
        if (!t) {
          log(st, `${d.name} finds no target.`);
          return;
        }
        log(st, `${role}'s ${d.name} fires!`);
        flip(st, t);
        if (role === 'attacker' && t.def.mobility !== 'fixed') {
          log(st, `The shot is wasted on ${t.def.name}.`);
        } else {
          dealDamage(st, t, dmg);
        }
      }
      return;
    }
    case 'attack':
      resolveAttack(st, role, move.uid, move.target, pend);
      return;
    case 'ability': {
      const src = locate(st, move.uid)?.card;
      const tgt = locate(st, move.target)?.card;
      if (!src || !tgt) return;
      if (!src.faceUp) flip(st, src);
      src.actedRound = st.round;
      if (pend?.cancelled) {
        log(st, `${src.def.name}'s ability is cancelled.`);
        return;
      }
      const n = kwNum(src.def, 'heal') ?? kwNum(src.def, 'repair') ?? 0;
      tgt.damage = Math.max(0, tgt.damage - n);
      log(st, `${src.def.name} restores ${n} to ${tgt.faceUp ? tgt.def.name : 'a hidden card'}.`);
      return;
    }
    default:
      return;
  }
}

function attackDamage(st: GameState, c: CardInst, vs: CardInst): number {
  let base = kwNum(c.def, 'fixedDamage') ?? currentValue(c);
  base = Math.max(0, base);
  const cap = kwNum(c.def, 'capped');
  if (cap !== undefined) base = Math.min(base, cap);
  if (c.def.kw.breaker && vs.def.mobility === 'fixed') base *= 2;
  if (st.players[c.owner].leader.statics.freshCharge && c.enteredRound === st.round) base += 1;
  return base;
}

function resolveAttack(
  st: GameState,
  role: Role,
  uid: number,
  target: { kind: 'card'; uid: number } | { kind: 'through' },
  pend: Pending | null,
): void {
  const atk = locate(st, uid)?.card;
  if (!atk) return;
  if (!atk.faceUp) flip(st, atk);
  atk.actedRound = st.round;
  if (atk.def.kw.reload) atk.restUntil = st.round + 1;

  if (pend && pend.scald > 0) {
    log(st, `${atk.def.name} is scalded for ${pend.scald}!`);
    dealDamage(st, atk, pend.scald);
    if (!isOnBoard(st, atk)) return;
  }

  if (target.kind === 'through') {
    const extra = atk.def.kw.charge && bandOf(st.counter) === 'open' ? 1 : 0;
    const steps = 1 + extra;
    log(st, `${atk.def.name} ${role === 'attacker' ? 'pushes through' : 'sallies out'}${extra ? ' with a charge' : ''}.`);
    moveCounter(st, role === 'attacker' ? -steps : steps, atk.def.name);
    return;
  }

  const tgt = locate(st, target.uid)?.card;
  if (!tgt) return;
  if (!tgt.faceUp) flip(st, tgt);
  const toTarget = Math.max(0, attackDamage(st, atk, tgt) - (pend?.reduction ?? 0));
  const toAttacker = tgt.def.kw.passive ? 0 : attackDamage(st, tgt, atk);
  log(st, `${atk.def.name} attacks ${tgt.def.name}: ${toTarget} damage dealt, ${toAttacker} taken.`);
  dealDamage(st, tgt, toTarget);
  dealDamage(st, atk, toAttacker);
}

function resolveLeader(st: GameState, role: Role, move: Move): void {
  const p = st.players[role];
  const a = p.leader.activated!;
  if (a.limit === 'game') p.abilityGame = true;
  else p.abilityRound = true;
  log(st, `${role} uses ${a.name}.`);
  switch (a.kind) {
    case 'treasury':
      p.res.gold += 4;
      break;
    case 'conscript':
      p.res.food -= 2;
      p.freePlays += 1;
      break;
    case 'relocate':
      moveCounter(st, ((move as { dir?: 1 | -1 }).dir ?? 1) * 2, a.name);
      break;
  }
}

// ------------------------------------------------------------------ turn / round flow

function isDone(st: GameState, role: Role): boolean {
  const p = st.players[role];
  return p.passed || p.actionsUsed >= RULES.actionsPerRound;
}

function advanceTurn(st: GameState, justActed: Role): void {
  if (st.winner || st.phase === 'over') return;
  const me = st.players[justActed];
  const o = other(justActed);
  const turnLeft = me.actionsUsed - st.turnStart < RULES.actionsPerTurn;
  if (!isDone(st, justActed) && (turnLeft || isDone(st, o))) st.active = justActed;
  else if (!isDone(st, o)) {
    st.active = o;
    st.turnStart = st.players[o].actionsUsed;
  } else endRound(st);
}

function startRound(st: GameState): void {
  st.round++;
  st.phase = 'round';
  for (const role of ['attacker', 'defender'] as Role[]) {
    const p = st.players[role];
    p.actionsUsed = 0;
    p.passed = false;
    p.abilityRound = false;
    p.firstGoldUsed = false;
    p.freePlays = 0;
    draw(st, role, RULES.drawPerRound);
  }
  const a = st.players.attacker;
  a.res.gold += a.leader.income.gold;
  a.res.food += a.leader.income.food;
  log(st, `— Round ${st.round} —`);
  if (a.deck.length === 0) {
    log(st, 'The attacker is out of supplies.');
    moveCounter(st, RULES.deckEmptyCreep, 'Supplies dwindle');
    if (st.winner) return;
  }
  st.active = 'attacker';
  st.turnStart = 0;
}

function endRound(st: GameState): void {
  const d = st.players.defender;
  for (const c of uniqueCards(st, 'defender')) {
    if (!c.def.upkeep) continue;
    if (d.res.food >= RULES.upkeepPerCard) d.res.food -= RULES.upkeepPerCard;
    else if (d.res.gold >= RULES.upkeepPerCard) d.res.gold -= RULES.upkeepPerCard;
    else {
      log(st, `${c.def.name} crumbles for lack of upkeep.`);
      dealDamage(st, c, 1);
    }
  }
  for (const role of ['attacker', 'defender'] as Role[]) {
    const p = st.players[role];
    const back = p.discard.filter((c) => c.def.kind === 'barrage');
    p.discard = p.discard.filter((c) => c.def.kind !== 'barrage');
    for (const c of back) p.hand.push(c);
    for (const c of uniqueCards(st, role)) {
      c.bonus = 0;
      if (currentValue(c) <= 0) destroy(st, c, 'is destroyed');
    }
  }
  if (st.round >= RULES.roundLimit) {
    endGame(st, 'defender', 'The siege has dragged on and a relief army arrives. The defender wins!');
    return;
  }
  startRound(st);
}
