import { UNKNOWN_DEF } from './cards';
import { other } from './config';
import { applyMove, legalMoves, uniqueCards } from './engine';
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

/** One-ply lookahead on a masked copy of the game. Good enough for a first opponent. */
export function chooseMove(st: GameState, role: Role): Move {
  const moves = legalMoves(st, role);
  if (moves.length === 1) return moves[0];
  const pass = moves.find((m) => m.t === 'pass');
  if (st.phase === 'setup' && pass && uniqueCards(st, role).length >= 5) return pass;

  const view = maskedView(st, role);
  const base = evaluate(view, role);
  let best = moves[0];
  let bestScore = -Infinity;
  for (const m of moves) {
    let score: number;
    if (m.t === 'pass') {
      score = base - 1;
    } else {
      const sim = structuredClone(view);
      try {
        applyMove(sim, role, m, { trusted: true });
      } catch {
        continue;
      }
      score = evaluate(sim, role);
    }
    if (m.t === 'play') {
      const card = st.players[role].hand.find((c) => c.uid === m.uid);
      if (card && m.row !== undefined) {
        if (role === 'defender' && m.faceDown) score += 0.6;
        const wantsBack = !!card.def.kw.reach;
        if ((m.row === 1) === wantsBack) score += 0.4;
      }
    }
    score += Math.random() * 0.5;
    if (score > bestScore) {
      bestScore = score;
      best = m;
    }
  }
  return best;
}
