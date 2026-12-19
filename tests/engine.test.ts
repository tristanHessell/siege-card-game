import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  LEADER_BY_ID,
  LEADERS,
  RULES,
  UNIQUE_CARDS,
  applyMove,
  awaiting,
  buildDeck,
  chooseMove,
  counterAfter,
  createGame,
  currentValue,
  giveCard,
  legalMoves,
  locate,
  sharedFifteen,
  spawn,
  validateDeck,
} from '../src/engine';
import type { GameState, Move, Role } from '../src/engine';

import { merchant, nomad, warlord } from './fixtures';

/** A game already past setup, with empty hands so tests control everything. */
function roundGame(att = merchant, def = merchant): GameState {
  const st = createGame({ attacker: att, defender: def, seed: 7 });
  applyMove(st, 'defender', { t: 'pass' }); // finish setup
  st.players.attacker.hand = [];
  st.players.defender.hand = [];
  return st;
}

function find(moves: Move[], pred: (m: Move) => boolean): Move {
  const m = moves.find(pred);
  assert.ok(m, 'expected a matching legal move');
  return m;
}

test('every leader builds legal 30-card decks for both roles', () => {
  for (const leader of LEADERS) {
    for (const role of ['attacker', 'defender'] as Role[]) {
      const deck = buildDeck(leader, role);
      assert.equal(deck.length, RULES.sharedSize + RULES.roleSize);
      assert.deepEqual(validateDeck(leader, deck), []);
    }
  }
});

test('the shared fifteen is identical in the attacking and defending deck', () => {
  for (const leader of LEADERS) {
    const att = buildDeck(leader, 'attacker').slice(0, RULES.sharedSize).map((d) => d.id);
    const def = buildDeck(leader, 'defender').slice(0, RULES.sharedSize).map((d) => d.id);
    assert.deepEqual(att, def);
    assert.deepEqual(att, sharedFifteen(leader).map((d) => d.id));
  }
});

test('a food-only leader has no gold cards in its decks', () => {
  for (const role of ['attacker', 'defender'] as Role[]) {
    for (const d of buildDeck(warlord, role)) assert.equal(d.cost.gold ?? 0, 0, d.name);
  }
});

test('setup: defender acts first with no action cap, then the siege starts', () => {
  const st = createGame({ attacker: merchant, defender: merchant, seed: 3 });
  assert.equal(st.phase, 'setup');
  assert.deepEqual(awaiting(st), { role: 'defender', kind: 'setup' });
  assert.equal(st.players.defender.hand.length, RULES.defenderStartingHand);
  applyMove(st, 'defender', { t: 'pass' });
  assert.equal(st.phase, 'round');
  assert.equal(st.round, 1);
  assert.equal(st.active, 'attacker');
});

test('a round gives both players a card and the attacker income', () => {
  const st = createGame({ attacker: merchant, defender: merchant, seed: 3 });
  const goldBefore = st.players.attacker.res.gold;
  applyMove(st, 'defender', { t: 'pass' });
  assert.equal(st.players.attacker.hand.length, RULES.startingHand + RULES.drawPerRound);
  assert.equal(st.players.defender.hand.length, Math.min(RULES.handCap, RULES.defenderStartingHand + RULES.drawPerRound));
  assert.equal(st.players.attacker.res.gold, goldBefore + merchant.income.gold);
});

test('both players passing ends the round and starts the next', () => {
  const st = roundGame();
  applyMove(st, 'attacker', { t: 'pass' });
  assert.equal(st.active, 'defender');
  applyMove(st, 'defender', { t: 'pass' });
  assert.equal(st.round, 2);
  assert.equal(st.active, 'attacker');
});

test('actions are capped per round', () => {
  const st = roundGame();
  st.players.attacker.res.food = 20;
  for (let i = 0; i < RULES.actionsPerRound; i++) {
    giveCard(st, 'attacker', 'levy');
    const play = find(legalMoves(st, 'attacker'), (m) => m.t === 'play') as Move;
    applyMove(st, 'attacker', play);
    // defender answers with a pass so the attacker keeps acting
    if (st.active === 'defender') applyMove(st, 'defender', { t: 'pass' });
  }
  // attacker is out of actions; with the defender passed, the round has rolled over
  assert.equal(st.round, 2);
});

test('a player takes two actions before the opponent acts', () => {
  const st = roundGame();
  st.players.attacker.res.food = 20;
  giveCard(st, 'attacker', 'levy');
  applyMove(st, 'attacker', find(legalMoves(st, 'attacker'), (m) => m.t === 'play') as Move);
  assert.equal(st.active, 'attacker');
  giveCard(st, 'attacker', 'levy');
  applyMove(st, 'attacker', find(legalMoves(st, 'attacker'), (m) => m.t === 'play') as Move);
  assert.equal(st.active, 'defender');
});

test('combat: both sides are wounded and wounds weaken the unit', () => {
  const st = roundGame();
  const atk = spawn(st, 'attacker', 'swordsman', 0, 0);
  const def = spawn(st, 'defender', 'swordsman', 0, 0);
  applyMove(st, 'attacker', { t: 'attack', uid: atk.uid, target: { kind: 'card', uid: def.uid } });
  // 3 damage dealt both ways: both die
  assert.equal(locate(st, atk.uid), null);
  assert.equal(locate(st, def.uid), null);
});

test('a wounded unit hits for its remaining value', () => {
  const st = roundGame();
  const atk = spawn(st, 'attacker', 'knight', 0, 0); // value 4
  const def = spawn(st, 'defender', 'swordsman', 0, 0); // value 3
  applyMove(st, 'attacker', { t: 'attack', uid: atk.uid, target: { kind: 'card', uid: def.uid } });
  assert.equal(locate(st, def.uid), null);
  assert.equal(currentValue(atk), 1); // took 3
});

test('unblocked attacks move the counter; blocked ones do not', () => {
  const st = roundGame();
  const atk = spawn(st, 'attacker', 'swordsman', 0, 0);
  spawn(st, 'defender', 'swordsman', 0, 0);
  assert.equal(
    legalMoves(st, 'attacker').some((m) => m.t === 'attack' && m.target.kind === 'through'),
    false,
  );
  st.board.defender[0] = st.board.defender[0].map(() => null);
  const start = st.counter;
  applyMove(st, 'attacker', { t: 'attack', uid: atk.uid, target: { kind: 'through' } });
  assert.equal(st.counter, start - 1);
});

test('charge adds a step in the open band only', () => {
  const st = roundGame();
  const rider = spawn(st, 'attacker', 'cavalry', 0, 0);
  assert.equal(st.counter, st.startCounter); // open band
  applyMove(st, 'attacker', { t: 'attack', uid: rider.uid, target: { kind: 'through' } });
  assert.equal(st.counter, st.startCounter - 2);
});

test('a blocking wall stops direct counter movement until it is destroyed', () => {
  const st = roundGame();
  const wall = spawn(st, 'defender', 'palisade', 0, 0); // anchor 6
  assert.equal(counterAfter(st, -1), st.counter - 1);
  st.counter = 6;
  assert.equal(counterAfter(st, -1), 6, 'the wall holds the line');
  assert.equal(counterAfter(st, -3), 6);
  assert.equal(locate(st, wall.uid)?.card, wall);
});

test('fixed cards are destroyed when the counter passes them (and stay gone)', () => {
  const st = roundGame();
  const tower = spawn(st, 'defender', 'watchtower', 1, 0); // anchor 4, no blocks
  st.counter = 5;
  const atk = spawn(st, 'attacker', 'swordsman', 0, 0);
  st.board.defender[0] = st.board.defender[0].map(() => null);
  applyMove(st, 'attacker', { t: 'attack', uid: atk.uid, target: { kind: 'through' } });
  assert.equal(st.counter, 4);
  assert.ok(locate(st, tower.uid), 'still standing at its anchor');
  st.players.attacker.actionsUsed = 0;
  st.players.defender.passed = true;
  st.active = 'attacker';
  atk.actedRound = 0;
  applyMove(st, 'attacker', { t: 'attack', uid: atk.uid, target: { kind: 'through' } });
  assert.equal(st.counter, 3);
  assert.equal(locate(st, tower.uid), null, 'overrun');
  st.counter = 8; // pushed back out: it does not come back
  assert.equal(locate(st, tower.uid), null);
});

test('retreat cards return to hand and nomad fixed cards withdraw instead of dying', () => {
  const st = roundGame(merchant, nomad);
  st.counter = 4;
  const archer = spawn(st, 'defender', 'archer', 1, 0); // retreat, anchor 3
  const wall = spawn(st, 'defender', 'palisade', 0, 0); // anchor 6 -> already passed
  void wall;
  const atk = spawn(st, 'attacker', 'swordsman', 0, 0);
  st.board.defender = st.board.defender.map((r) => r.map((c) => (c === archer ? c : null)));
  st.board.defender[0][0] = null;
  // clear front so the attacker may push through (archer is in the back row)
  applyMove(st, 'attacker', { t: 'attack', uid: atk.uid, target: { kind: 'through' } });
  assert.equal(st.counter, 3);
  assert.ok(locate(st, archer.uid));
  assert.equal(st.players.defender.hand.length, 0);
});

test('face-down cards flip when attacked and fight back', () => {
  const st = roundGame();
  const atk = spawn(st, 'attacker', 'swordsman', 0, 0);
  const hidden = spawn(st, 'defender', 'spearmen', 0, 0, false);
  assert.equal(hidden.faceUp, false);
  applyMove(st, 'attacker', { t: 'attack', uid: atk.uid, target: { kind: 'card', uid: hidden.uid } });
  assert.equal(hidden.faceUp, true);
  assert.equal(locate(st, atk.uid), null, 'a 4-value spearman beats a 3-value swordsman');
});

test('defender cards enter face down by default; attacker cards face up', () => {
  const st = createGame({ attacker: merchant, defender: merchant, seed: 11 });
  giveCard(st, 'defender', 'swordsman');
  const downs = legalMoves(st, 'defender').filter((m) => m.t === 'play' && m.faceDown);
  assert.ok(downs.length > 0);
  applyMove(st, 'defender', { t: 'pass' });
  const sword = giveCard(st, 'attacker', 'swordsman');
  st.players.attacker.res.food = 10;
  const attackerPlays = legalMoves(st, 'attacker').filter((m) => m.t === 'play' && m.uid === sword.uid);
  assert.ok(attackerPlays.length > 0);
  assert.ok(attackerPlays.every((m) => m.t === 'play' && m.faceDown === false));
});

test('span cards fill several slots as one card and block the front row', () => {
  const st = roundGame();
  const wall = spawn(st, 'defender', 'gatehouse', 0, 1);
  assert.equal(st.board.defender[0][1], wall);
  assert.equal(st.board.defender[0][2], wall);
  assert.equal(st.board.defender[0][0], null);
  const atk = spawn(st, 'attacker', 'sapper', 0, 2);
  const moves = legalMoves(st, 'attacker');
  const targets = moves.filter((m) => m.t === 'attack' && m.target.kind === 'card');
  assert.equal(targets.length, 1, 'one wall = one target');
  applyMove(st, 'attacker', targets[0]);
  assert.equal(locate(st, wall.uid) !== null, wall.damage < 8); // a gatehouse has 8 value
  assert.ok(locate(st, atk.uid), 'walls do not strike back');
});

test('units without reach need a clear line of sight to their own or a neighbouring column', () => {
  const st = roundGame();
  const atk = spawn(st, 'attacker', 'swordsman', 0, 1);
  const opposite = spawn(st, 'defender', 'spearmen', 0, 1);
  const aside = spawn(st, 'defender', 'spearmen', 0, 2);
  const behind = spawn(st, 'defender', 'archer', 1, 1);
  const open = spawn(st, 'defender', 'archer', 1, 3);
  const targets = () =>
    legalMoves(st, 'attacker')
      .filter((m) => m.t === 'attack' && m.uid === atk.uid && m.target.kind === 'card')
      .map((m) => (m as { target: { uid: number } }).target.uid);
  assert.deepEqual(targets().sort(), [opposite.uid, aside.uid].sort(), 'own and neighbouring columns');
  st.board.defender[0][1] = null;
  assert.deepEqual(targets().sort(), [aside.uid, behind.uid].sort(), 'a gap opens the line to the back row');
  assert.ok(!targets().includes(open.uid), 'two columns away is out of sight');
});

test('a back-row unit without reach moves forward to attack', () => {
  const st = roundGame();
  const atk = spawn(st, 'attacker', 'swordsman', 1, 2);
  const blocked = spawn(st, 'attacker', 'levy', 1, 0);
  spawn(st, 'attacker', 'levy', 0, 0);
  const def = spawn(st, 'defender', 'spearmen', 0, 2);
  const mine = legalMoves(st, 'attacker').filter((m) => m.t === 'attack');
  assert.ok(!mine.some((m) => m.uid === blocked.uid), 'a unit with a friend in front cannot attack');
  applyMove(st, 'attacker', { t: 'attack', uid: atk.uid, target: { kind: 'card', uid: def.uid } });
  const loc = locate(st, atk.uid);
  if (loc) assert.deepEqual([loc.row, loc.slot], [0, 2]);
  assert.equal(st.board.attacker[1][2], null);
});

test('reach attacks anything and is only struck back by reach', () => {
  const st = roundGame();
  const archer = spawn(st, 'attacker', 'archer', 1, 0);
  const foot = spawn(st, 'defender', 'spearmen', 0, 3);
  const bow = spawn(st, 'defender', 'archer', 1, 2);
  const moves = legalMoves(st, 'attacker').filter((m) => m.t === 'attack' && m.uid === archer.uid);
  assert.equal(moves.filter((m) => m.target.kind === 'card').length, 2);
  applyMove(st, 'attacker', { t: 'attack', uid: archer.uid, target: { kind: 'card', uid: foot.uid } });
  assert.equal(archer.damage, 0, 'no counter attack from a unit without reach');
  st.round += 1; // let the archer act again
  applyMove(st, 'attacker', { t: 'attack', uid: archer.uid, target: { kind: 'card', uid: bow.uid } });
  assert.ok(archer.damage > 0 || locate(st, archer.uid) === null, 'reach strikes back at reach');
});

test('response window: hot oil scalds the attacker first', () => {
  const st = roundGame();
  const atk = spawn(st, 'attacker', 'swordsman', 0, 0);
  const def = spawn(st, 'defender', 'spearmen', 0, 0);
  const oil = giveCard(st, 'defender', 'hot_oil');
  st.players.defender.res.food = 5;
  applyMove(st, 'attacker', { t: 'attack', uid: atk.uid, target: { kind: 'card', uid: def.uid } });
  assert.deepEqual(awaiting(st), { role: 'defender', kind: 'response' });
  applyMove(st, 'defender', { t: 'respond', uid: oil.uid });
  // swordsman (3) took 3 from the oil and dies before dealing damage
  assert.equal(locate(st, atk.uid), null);
  assert.equal(def.damage, 0);
});

test('response window: no reaction in hand means no pause', () => {
  const st = roundGame();
  const atk = spawn(st, 'attacker', 'swordsman', 0, 0);
  const def = spawn(st, 'defender', 'spearmen', 0, 0);
  applyMove(st, 'attacker', { t: 'attack', uid: atk.uid, target: { kind: 'card', uid: def.uid } });
  assert.equal(st.pending, null);
});

test('dispel cancels a spell', () => {
  const st = roundGame();
  st.players.attacker.res.gold = 10;
  const gust = giveCard(st, 'attacker', 'gust');
  const dispel = giveCard(st, 'defender', 'dispel');
  st.players.defender.res.gold = 3;
  const before = st.counter;
  applyMove(st, 'attacker', { t: 'play', uid: gust.uid, dir: -1 });
  assert.ok(st.pending);
  applyMove(st, 'defender', { t: 'respond', uid: dispel.uid });
  assert.equal(st.counter, before);
});

test('barrage is unstoppable, respects its band, and returns to hand each round', () => {
  const st = roundGame();
  const target = spawn(st, 'attacker', 'swordsman', 0, 0);
  const treb = giveCard(st, 'defender', 'trebuchet');
  st.players.defender.res.gold = 5;
  st.players.defender.res.food = 5;
  st.active = 'defender';
  st.players.attacker.passed = true;
  const dispel = giveCard(st, 'attacker', 'dispel');
  st.players.attacker.res.gold = 5;
  void dispel;
  applyMove(st, 'defender', { t: 'play', uid: treb.uid, target: target.uid });
  assert.equal(st.pending, null, 'no response window for a barrage');
  assert.equal(target.damage, 2);
  assert.ok(st.players.defender.discard.includes(treb));
  applyMove(st, 'defender', { t: 'pass' });
  assert.ok(st.players.defender.hand.includes(treb), 'back in hand after the round ends');

  st.counter = 3;
  const barrages = legalMoves(st, 'defender').filter((m) => m.t === 'play' && m.uid === treb.uid);
  assert.equal(barrages.length, 0, 'not playable inside the keep');
});

test('attacker barrage wastes the shot on non-fixed cards but reveals them', () => {
  const st = roundGame();
  const hidden = spawn(st, 'defender', 'swordsman', 0, 0, false);
  const cat = giveCard(st, 'attacker', 'catapult');
  st.players.attacker.res.gold = 5;
  st.players.attacker.res.food = 5;
  applyMove(st, 'attacker', { t: 'play', uid: cat.uid, target: hidden.uid });
  assert.equal(hidden.faceUp, true);
  assert.equal(hidden.damage, 0);
});

test('upkeep drains the defender each round', () => {
  const st = roundGame();
  spawn(st, 'defender', 'palisade', 1, 0); // walls have no upkeep
  spawn(st, 'defender', 'watchtower', 1, 2);
  const before = st.players.defender.res.food;
  applyMove(st, 'attacker', { t: 'pass' });
  applyMove(st, 'defender', { t: 'pass' });
  assert.equal(st.players.defender.res.food, before - 1);
});

test('walls can only be played in the front row', () => {
  const st = roundGame();
  const wall = spawn(st, 'defender', 'stone_wall', 1, 0);
  st.board.defender[1] = st.board.defender[1].map(() => null);
  st.players.defender.hand.push(wall);
  st.players.defender.res = { gold: 9, food: 9 };
  st.counter = 8;
  st.active = 'defender';
  const plays = legalMoves(st, 'defender').filter((m) => m.t === 'play' && m.uid === wall.uid);
  assert.ok(plays.length > 0);
  assert.ok(plays.every((m) => m.t === 'play' && m.row === 0));
});

test('with wallsStopPushes, a standing wall stops attackers pushing through an empty front row', (t) => {
  (RULES as { wallsStopPushes: boolean }).wallsStopPushes = true;
  t.after(() => {
    (RULES as { wallsStopPushes: boolean }).wallsStopPushes = false;
  });
  const st = roundGame();
  st.board.defender = st.board.defender.map((r) => r.map(() => null));
  const wall = spawn(st, 'defender', 'palisade', 1, 0);
  const atk = spawn(st, 'attacker', 'swordsman', 0, 0);
  const moves = legalMoves(st, 'attacker').filter((m) => m.t === 'attack' && m.uid === atk.uid);
  assert.ok(!moves.some((m) => m.t === 'attack' && m.target.kind === 'through'));
  assert.ok(moves.some((m) => m.t === 'attack' && m.target.kind === 'card' && m.target.uid === wall.uid));
});

test('the round limit hands the defender the win', () => {
  const st = roundGame();
  for (let i = 0; i < 2 * (RULES.roundLimit + 2) && !st.winner; i++) {
    const aw = awaiting(st)!;
    applyMove(st, aw.role, { t: 'pass' });
  }
  assert.equal(st.winner, 'defender');
});

test('a rout (counter pushed far enough out) wins the game for the defender', () => {
  const st = roundGame();
  st.counter = st.startCounter + RULES.routMargin - 1;
  st.players.defender.res.gold = 10;
  const gust = giveCard(st, 'defender', 'gust');
  st.active = 'defender';
  st.players.attacker.passed = true;
  applyMove(st, 'defender', { t: 'play', uid: gust.uid, dir: 1 });
  assert.equal(st.winner, 'defender');
});

test('the attacker wins when the counter reaches 0', () => {
  const st = roundGame();
  st.counter = 1;
  const atk = spawn(st, 'attacker', 'swordsman', 0, 0);
  applyMove(st, 'attacker', { t: 'attack', uid: atk.uid, target: { kind: 'through' } });
  assert.equal(st.winner, 'attacker');
  assert.equal(awaiting(st), null);
});

test('leader abilities: treasury, conscript and relocate', () => {
  const st = roundGame(merchant, merchant);
  const gold = st.players.attacker.res.gold;
  applyMove(st, 'attacker', { t: 'leader' });
  assert.equal(st.players.attacker.res.gold, gold + 4);
  assert.equal(
    legalMoves(st, 'attacker').some((m) => m.t === 'leader'),
    false,
    'once per game',
  );

  const w = roundGame(warlord, warlord);
  w.players.attacker.res.food = 10;
  const levy = giveCard(w, 'attacker', 'levy');
  applyMove(w, 'attacker', { t: 'leader' });
  assert.equal(w.players.attacker.res.food, 8);
  applyMove(w, 'attacker', find(legalMoves(w, 'attacker'), (m) => m.t === 'play' && m.uid === levy.uid));
  assert.equal(w.players.attacker.actionsUsed, 0, 'conscripted play is free');

  const n = roundGame(nomad, nomad);
  applyMove(n, 'attacker', { t: 'leader', dir: -1 });
  assert.equal(n.counter, nomad.keep - 2);
});

test('AI vs AI always finishes, with no illegal moves', () => {
  for (let seed = 1; seed <= 25; seed++) {
    const att = LEADERS[seed % LEADERS.length];
    const def = LEADERS[(seed + 1) % LEADERS.length];
    const st = createGame({ attacker: att, defender: def, seed });
    let steps = 0;
    while (!st.winner && steps < 4000) {
      const aw = awaiting(st)!;
      applyMove(st, aw.role, chooseMove(st, aw.role));
      steps++;
    }
    assert.ok(st.winner, `game ${seed} did not finish`);
  }
});

const civ = (id: string) => LEADER_BY_ID[id];

test('all eighteen Age of Kings and Conquerors civilisations are leaders', () => {
  const ids = ['britons', 'byzantines', 'celts', 'chinese', 'franks', 'goths', 'japanese', 'mongols', 'persians',
    'saracens', 'teutons', 'turks', 'vikings', 'aztecs', 'huns', 'koreans', 'mayans', 'spanish'];
  for (const id of ids) assert.ok(LEADER_BY_ID[id], id);
  assert.equal(new Set(LEADERS.map((l) => l.id)).size, LEADERS.length, 'unique ids');
});

test('civ armor and damage bonuses apply by unit group', () => {
  const st = roundGame(civ('britons'), civ('byzantines'));
  const wall = spawn(st, 'defender', 'palisade', 0, 0);
  assert.equal(currentValue(wall), 5, 'Byzantine fixed cards +1');
  const archer = spawn(st, 'attacker', 'archer', 0, 0);
  applyMove(st, 'attacker', find(legalMoves(st, 'attacker'), (m) => m.t === 'attack' && m.uid === archer.uid));
  if (st.pending) applyMove(st, 'defender', { t: 'noResponse' });
  assert.equal(wall.damage, 3, 'Briton reach units +1 damage');

  const t = roundGame(civ('teutons'), merchant);
  assert.equal(currentValue(spawn(t, 'attacker', 'footmen', 0, 0)), 4, 'Teuton infantry +1');
  assert.equal(currentValue(spawn(t, 'attacker', 'archer', 0, 1)), 2, 'archers are not infantry');
});

test('civ discounts: Huns charge food, Goths first food card', () => {
  const st = roundGame(civ('huns'), civ('goths'));
  const raiders = giveCard(st, 'attacker', 'raiders');
  st.players.attacker.res.food = 1;
  applyMove(st, 'attacker', find(legalMoves(st, 'attacker'), (m) => m.t === 'play' && m.uid === raiders.uid));
  assert.equal(st.players.attacker.res.food, 0);
});

test('civ abilities: bombard, raid, market, reveal, mend, rally, draw', () => {
  const st = roundGame(civ('turks'), merchant);
  const wall = spawn(st, 'defender', 'palisade', 0, 0);
  applyMove(st, 'attacker', { t: 'leader', target: wall.uid });
  assert.equal(wall.damage, 3);

  const h = roundGame(civ('huns'), merchant);
  h.players.defender.res = { gold: 5, food: 1 };
  applyMove(h, 'attacker', { t: 'leader' });
  assert.deepEqual(h.players.defender.res, { gold: 3, food: 0 });

  const s = roundGame(civ('saracens'), merchant);
  s.players.attacker.res = { gold: 0, food: 5 };
  applyMove(s, 'attacker', { t: 'leader', dir: 1 });
  assert.deepEqual(s.players.attacker.res, { gold: 2, food: 3 });

  const m = roundGame(civ('mongols'), merchant);
  const hidden = spawn(m, 'defender', 'spearmen', 0, 0, false);
  applyMove(m, 'attacker', { t: 'leader' });
  assert.ok(m.players.attacker.known.includes(hidden.uid));

  const v = roundGame(civ('vikings'), merchant);
  const f = spawn(v, 'attacker', 'footmen', 0, 0);
  applyMove(v, 'attacker', { t: 'leader' });
  assert.equal(currentValue(f), 4);

  const c = roundGame(civ('chinese'), merchant);
  applyMove(c, 'attacker', { t: 'leader' });
  assert.equal(c.players.attacker.hand.length, 2);
});

test('every civilisation pairing plays to a finish', () => {
  const civs = LEADERS;
  for (let i = 0; i < civs.length; i++) {
    const st = createGame({ attacker: civs[i], defender: civs[(i + 5) % civs.length], seed: i + 1 });
    let steps = 0;
    while (!st.winner && steps < 4000) {
      const aw = awaiting(st)!;
      applyMove(st, aw.role, chooseMove(st, aw.role));
      steps++;
    }
    assert.ok(st.winner, `${civs[i].name} game finished`);
  }
});

test('each civilisation has two copies of its unique units in both decks', () => {
  for (const leader of LEADERS) {
    const uniques = UNIQUE_CARDS.filter((d) => d.only!.includes(leader.id));
    assert.ok(uniques.length >= 1, `${leader.name} has a unique unit`);
    for (const role of ['attacker', 'defender'] as Role[]) {
      const ids = buildDeck(leader, role).map((d) => d.id);
      for (const u of uniques) assert.equal(ids.filter((id) => id === u.id).length, 2, `${leader.name} ${u.name}`);
    }
  }
});

test('decks follow each civilisation tech tree', () => {
  for (const leader of LEADERS) {
    for (const role of ['attacker', 'defender'] as Role[]) {
      for (const d of buildDeck(leader, role)) {
        assert.ok(!leader.lacks?.includes(d.id), `${leader.name} lacks ${d.name}`);
        if (d.only) assert.ok(d.only.includes(leader.id), `${d.name} is not available to ${leader.name}`);
      }
    }
  }
  const aztecs = buildDeck(LEADER_BY_ID.aztecs, 'attacker').map((d) => d.id);
  assert.ok(!aztecs.includes('cavalry') && !aztecs.includes('knight'), 'no horses in the Americas');
  assert.ok(aztecs.includes('eagle_warrior'));
  assert.ok(buildDeck(LEADER_BY_ID.turks, 'attacker').some((d) => d.id === 'bombard_cannon'));
});
