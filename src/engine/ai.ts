import { UNKNOWN_DEF } from './cards';
import { other } from './config';
import { applyMove, awaiting, legalMoves, uniqueCards } from './engine';
import type { GameState, Move, Role } from './types';

/**
 * A copy of the game as `role` is allowed to see it: the opponent's hand is hidden and
 * opposing face-down cards are replaced by a generic stand-in (unless already peeked at).
 */
function maskedView(st: GameState, role: Role): GameState {
  const view = structuredClone(st);
  const opp = other(role);
  view.players[opp].hand = [];
  const known = st.players[role].known;
  for (const c of uniqueCards(view, opp)) {
    if (!c.faceUp && !known.includes(c.uid)) c.def = UNKNOWN_DEF;
  }
  return view;
}

function boardValue(st: GameState, role: Role): number {
  return uniqueCards(st, role).reduce(
    (sum, c) => sum + Math.max(0, c.def.value + (c.armor ?? 0) - c.damage) * (c.def.mobility === 'fixed' ? 1.2 : 1),
    0,
  );
}

function evaluate(st: GameState, role: Role): number {
  if (st.winner) return st.winner === role ? 1e6 : -1e6;
  const opp = other(role);
  const me = st.players[role];
  const counterScore = (role === 'defender' ? st.counter : -st.counter) * 10;
  return (
    counterScore +
    1.5 * (boardValue(st, role) - boardValue(st, opp)) +
    0.4 * (me.res.gold + me.res.food) +
    0.15 * me.hand.length
  );
}

/** Search settings: plies looked ahead and moves kept per node (beam). */
export interface AiOptions {
  depth: number;
  beam: number;
  /** Model the opponent as picking its own best-scoring move, rather than our worst case. */
  greedyOpponent?: boolean;
}
export const DEFAULT_AI: AiOptions = { depth: 4, beam: 4, greedyOpponent: true };
/** The original one-ply AI, kept for comparison in simulations. */
export const GREEDY_AI: AiOptions = { depth: 1, beam: 1 };

function child(st: GameState, role: Role, m: Move): GameState | null {
  const sim = structuredClone(st);
  try {
    applyMove(sim, role, m, { trusted: true });
  } catch {
    return null;
  }
  return sim;
}

/**
 * Value of `st` for `me`, searching `depth` more plies. Whoever the game awaits moves next:
 * `me` maximises, the opponent minimises. Children are ordered by static evaluation and only
 * the best `beam` are searched further. Runs on a masked view, so the opponent's options are
 * limited to what `me` can see (their board and abilities, not their hand).
 */
function search(st: GameState, me: Role, depth: number, beam: number, greedyOpp = false): number {
  if (st.winner || depth <= 0) return evaluate(st, me);
  const aw = awaiting(st);
  if (!aw) return evaluate(st, me);
  const mover = aw.role;
  const maximise = mover === me;
  const kids: { st: GameState; v: number }[] = [];
  for (const m of legalMoves(st, mover)) {
    const c = child(st, mover, m);
    if (c) kids.push({ st: c, v: evaluate(c, me) });
  }
  if (!kids.length) return evaluate(st, me);
  if (!maximise && greedyOpp) {
    let pick = kids[0];
    let pv = -Infinity;
    for (const k of kids) {
      const v = evaluate(k.st, mover);
      if (v > pv) [pv, pick] = [v, k];
    }
    return depth === 1 ? pick.v : search(pick.st, me, depth - 1, beam, greedyOpp);
  }
  kids.sort((a, b) => (maximise ? b.v - a.v : a.v - b.v));
  let best = maximise ? -Infinity : Infinity;
  for (const k of kids.slice(0, beam)) {
    const v = depth === 1 ? k.v : search(k.st, me, depth - 1, beam, greedyOpp);
    best = maximise ? Math.max(best, v) : Math.min(best, v);
  }
  return best;
}

/**
 * Chooses a move by depth-limited minimax (with beam pruning) on a masked copy of the game.
 * Every root move gets a static score; the most promising are then searched `depth - 1`
 * further plies.
 */
export function chooseMove(st: GameState, role: Role, opts: AiOptions = DEFAULT_AI): Move {
  const moves = legalMoves(st, role);
  if (moves.length === 1) return moves[0];
  const pass = moves.find((m) => m.t === 'pass');
  if (st.phase === 'setup' && pass && uniqueCards(st, role).length >= 5) return pass;

  const view = maskedView(st, role);
  const base = evaluate(view, role);
  const scored: { m: Move; sim: GameState | null; score: number; bonus: number }[] = [];
  for (const m of moves) {
    const sim = m.t === 'pass' ? null : child(view, role, m);
    if (m.t !== 'pass' && !sim) continue;
    let bonus = 0;
    if (m.t === 'pass') bonus -= 1;
    if (m.t === 'play') {
      const card = st.players[role].hand.find((c) => c.uid === m.uid);
      if (card && m.row !== undefined) {
        if (role === 'defender' && m.faceDown) bonus += 0.6;
        const wantsBack = !!card.def.kw.reach;
        if ((m.row === 1) === wantsBack) bonus += 0.4;
      }
    }
    bonus += Math.random() * 0.5;
    scored.push({ m, sim, score: (sim ? evaluate(sim, role) : base) + bonus, bonus });
  }
  if (opts.depth > 1) {
    scored.sort((a, b) => b.score - a.score);
    // Search deeper from the top candidates; passing is searched too, so waiting can win.
    const deep = scored.slice(0, Math.max(opts.beam, 1) + 2);
    for (const s of deep) {
      const from = s.sim ?? child(view, role, s.m);
      if (from) s.score = search(from, role, opts.depth - 1, opts.beam, opts.greedyOpponent) + s.bonus;
    }
    for (const s of scored.slice(deep.length)) s.score = -Infinity;
  }
  let best = scored[0];
  for (const s of scored) if (s.score > best.score) best = s;
  return best?.m ?? moves[0];
}
