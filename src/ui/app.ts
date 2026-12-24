import {
  KEYWORD_TEXT,
  LEADERS,
  UNIQUE_CARDS,
  legalForLeader,
  LEADER_BY_ID,
  RULES,
  applyMove,
  awaiting,
  bandOf,
  canAfford,
  chooseMove,
  createGame,
  currentValue,
  effectiveCost,
  kwNum,
  legalMoves,
  locate,
} from '../engine';
import type { CardDef, CardInst, GameState, Keyword, LeaderDef, Move, Role } from '../engine';

let root: HTMLElement;
let state: GameState | null = null;
let me: Role = 'defender';
/** `from: 'leader'` means a targeted leader ability is waiting for an enemy card (uid is unused). */
let sel: { uid: number; from: 'hand' | 'board' | 'leader' } | null = null;
let preferDown = true;
let aiTimer = 0;

const AI_DELAY_MS = 650;
/** Cards drawn in the latest render, by uid, so a double click can open their details. */
const shownCards = new Map<number, CardInst>();

// ------------------------------------------------------------------ small helpers

function esc(s: string): string {
  return s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] as string);
}

function opp(role: Role): Role {
  return role === 'attacker' ? 'defender' : 'attacker';
}

function cap(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function kwLabel(k: Keyword, v: true | number): string {
  switch (k) {
    case 'fixedDamage':
      return `Always ${v}`;
    case 'capped':
      return `Cap ${v}`;
    case 'span':
    case 'heal':
    case 'repair':
      return `${cap(k)} ${v}`;
    default:
      return cap(k);
  }
}

function costHTML(st: GameState | null, role: Role | null, def: CardDef): string {
  const c = st && role ? effectiveCost(st, role, def) : { gold: def.cost.gold ?? 0, food: def.cost.food ?? 0 };
  const parts: string[] = [];
  if (c.gold) parts.push(`<span class="gold">\u{1FA99}${c.gold}</span>`);
  if (c.food) parts.push(`<span class="food">\u{1F33E}${c.food}</span>`);
  return parts.length ? parts.join('') : '<span class="free">free</span>';
}

// ------------------------------------------------------------------ cards

interface CardOpts {
  hidden?: boolean;
  act?: 'board' | 'hand';
  selected?: boolean;
  target?: boolean;
  dim?: boolean;
  respond?: boolean;
  inHand?: boolean;
}

function cardHTML(c: CardInst, o: CardOpts): string {
  const act = o.act ? `data-act="${o.act}" data-uid="${c.uid}"` : '';
  const cls = ['card'];
  if (o.selected) cls.push('selected');
  if (o.target) cls.push('target');
  if (o.dim) cls.push('dim');
  if (o.respond) cls.push('respond');

  if (o.hidden) {
    cls.push('back');
    return `<div class="${cls.join(' ')}" ${act} title="A hidden card"><div class="sigil">?</div></div>`;
  }

  const d = c.def;
  shownCards.set(c.uid, c);
  cls.push(d.kind);
  if (!c.faceUp) cls.push('facedown');
  const chips: string[] = [];
  if (d.kind === 'unit' && d.mobility !== 'mobile') {
    chips.push(`<span class="chip mob">${cap(d.mobility)} @${d.anchor}</span>`);
  }
  for (const [k, v] of Object.entries(d.kw) as [Keyword, true | number][]) {
    chips.push(`<span class="chip" title="${esc(KEYWORD_TEXT[k])}">${esc(kwLabel(k, v))}</span>`);
  }
  let value = '';
  if (d.kind === 'unit') {
    const cur = currentValue(c);
    value = `<div class="value${cur < d.value ? ' hurt' : ''}">${cur}${cur !== d.value ? `<small>/${d.value}</small>` : ''}</div>`;
  } else {
    value = `<div class="value kind">${cap(d.kind)}</div>`;
  }
  const costRole = o.inHand ? c.owner : null;
  return `<div class="${cls.join(' ')}" ${act} data-card="${c.uid}" title="${esc(d.text)}">
    <div class="top"><span class="name">${esc(d.name)}</span><span class="cost">${costHTML(state, costRole, d)}</span></div>
    ${value}
    <div class="chips">${chips.join('')}</div>
    <div class="text">${esc(d.text)}</div>
    ${!c.faceUp ? '<div class="fdbadge">face down</div>' : ''}
  </div>`;
}

// ------------------------------------------------------------------ rendering

interface Highlights {
  slots: Set<string>;
  cards: Set<number>;
  dirs: (1 | -1)[];
  through: boolean;
  faceChoice: boolean;
}

function computeHighlights(moves: Move[]): Highlights {
  const h: Highlights = { slots: new Set(), cards: new Set(), dirs: [], through: false, faceChoice: false };
  if (!sel) return h;
  let down = false;
  let up = false;
  for (const m of moves) {
    if (m.t === 'play' && sel.from === 'hand' && m.uid === sel.uid) {
      if (m.row !== undefined) {
        h.slots.add(`${m.row}-${m.slot}`);
        if (m.faceDown) down = true;
        else up = true;
      }
      if (m.target !== undefined) h.cards.add(m.target);
      if (m.dir !== undefined) h.dirs.push(m.dir);
    } else if (m.t === 'attack' && sel.from === 'board' && m.uid === sel.uid) {
      if (m.target.kind === 'card') h.cards.add(m.target.uid);
      else h.through = true;
    } else if (m.t === 'ability' && sel.from === 'board' && m.uid === sel.uid) {
      h.cards.add(m.target);
    } else if (m.t === 'leader' && sel.from === 'leader' && m.target !== undefined) {
      h.cards.add(m.target);
    }
  }
  h.faceChoice = down && up;
  return h;
}

function rowHTML(st: GameState, role: Role, row: number, h: Highlights): string {
  const slots = st.board[role][row];
  const known = st.players[me].known;
  const cells: string[] = [];
  for (let i = 0; i < slots.length; i++) {
    const c = slots[i];
    if (c) {
      if (i > 0 && slots[i - 1] === c) continue;
      const span = kwNum(c.def, 'span') ?? 1;
      const hidden = role !== me && !c.faceUp && !known.includes(c.uid);
      cells.push(
        `<div class="slot${span > 1 ? ' wide' : ''}" style="grid-column: span ${span}">${cardHTML(c, {
          hidden,
          act: 'board',
          selected: sel?.uid === c.uid,
          target: h.cards.has(c.uid),
        })}</div>`,
      );
    } else {
      const ok = role === me && h.slots.has(`${row}-${i}`);
      cells.push(
        `<div class="slot empty${ok ? ' target' : ''}" ${ok ? `data-act="slot" data-row="${row}" data-slot="${i}"` : ''}></div>`,
      );
    }
  }
  return `<div class="row">${cells.join('')}</div>`;
}

function trackHTML(st: GameState): string {
  const max = st.startCounter + RULES.routMargin;
  const anchors = new Map<number, string[]>();
  for (const c of [...st.board.defender[0], ...st.board.defender[1]]) {
    if (!c || c.def.anchor === undefined) continue;
    if (!c.faceUp && me !== 'defender') continue;
    const list = anchors.get(c.def.anchor) ?? [];
    if (!list.includes(c.def.name)) list.push(c.def.name);
    anchors.set(c.def.anchor, list);
  }
  const cells: string[] = [];
  for (let i = max; i >= 0; i--) {
    const band = i >= st.startCounter ? 'camp' : bandOf(i);
    const here = st.counter === i;
    const tags = anchors.get(i);
    cells.push(
      `<div class="tcell ${band}${here ? ' here' : ''}${i === 0 ? ' keepcell' : ''}${i >= st.startCounter + RULES.routMargin ? ' rout' : ''}">
        <div class="tnum">${i === 0 ? '\u{1F3F0}' : i}</div>
        <div class="tmark">${here ? '⚔️' : ''}</div>
        <div class="tanchor" title="${esc((tags ?? []).join(', '))}">${tags ? '▲' : ''}</div>
      </div>`,
    );
  }
  return `<div class="track" title="Distance from the keep. The attacker wins at \u{1F3F0}; the defender wins by pushing the line to ${max}.">${cells.join('')}</div>`;
}

function playerBar(st: GameState, role: Role): string {
  const p = st.players[role];
  const isMe = role === me;
  const aw = awaiting(st);
  const turn = aw?.role === role;
  return `<div class="bar ${isMe ? 'mine' : 'foe'}${turn ? ' turn' : ''}">
    <div class="who"><b>${isMe ? 'You' : 'Enemy'}</b> · ${cap(role)} · ${esc(p.leader.name)}</div>
    <div class="res"><span class="gold">\u{1FA99} ${p.res.gold}</span><span class="food">\u{1F33E} ${p.res.food}</span></div>
    <div class="meta">Deck ${p.deck.length} · Hand ${p.hand.length} · Actions ${
      st.phase === 'round' ? `${p.actionsUsed}/${RULES.actionsPerRound}${p.passed ? ' (passed)' : ''}` : '–'
    }</div>
    <div class="leaderline" title="${esc(p.leader.staticText)}">${esc(p.leader.staticText)}</div>
  </div>`;
}

function statusLine(st: GameState): string {
  const aw = awaiting(st);
  if (st.winner) return st.winner === me ? 'Victory!' : 'Defeat.';
  if (!aw) return '';
  if (aw.kind === 'response') {
    const pend = st.pending!;
    if (aw.role !== me) return 'The enemy is deciding whether to respond…';
    if (pend.move.t === 'attack') {
      const atk = locate(st, pend.move.uid)?.card;
      const tgt = pend.move.target.kind === 'card' ? locate(st, pend.move.target.uid)?.card : null;
      return `The enemy attacks${tgt ? ` your ${tgt.faceUp || tgt.owner === me ? tgt.def.name : 'card'}` : ' through your line'} with ${
        atk && (atk.faceUp || atk.owner === me) ? atk.def.name : 'a hidden card'
      }. Respond?`;
    }
    return `The enemy plays ${pend.card?.def.name ?? 'an ability'}. Respond?`;
  }
  if (aw.role !== me) return aw.kind === 'setup' ? 'The defender is setting up…' : 'The enemy is thinking…';
  if (aw.kind === 'setup') {
    return 'Set up your defence: pick a card, then a slot. Cards enter face down by default. Press Finish setup when ready.';
  }
  const left = RULES.actionsPerRound - st.players[me].actionsUsed;
  return `Your move — ${left} action${left === 1 ? '' : 's'} left. Pick a card from your hand, or one of your units to attack.`;
}

function cardDetailHTML(c: CardInst): string {
  const d = c.def;
  const rows: string[] = [`<tr><th>Type</th><td>${cap(d.kind)}</td></tr>`];
  if (d.kind === 'unit') {
    const cur = currentValue(c);
    rows.push(`<tr><th>Value</th><td>${cur}${cur !== d.value ? ` (base ${d.value})` : ''}</td></tr>`);
  }
  const cost = Object.entries(d.cost)
    .filter(([, n]) => n)
    .map(([r, n]) => `${n} ${r}`)
    .join(', ');
  rows.push(`<tr><th>Cost</th><td>${cost || 'Free'}</td></tr>`);
  if (d.kind === 'unit') rows.push(`<tr><th>Mobility</th><td>${cap(d.mobility)}</td></tr>`);
  if (d.anchor !== undefined) rows.push(`<tr><th>Anchor</th><td>${d.anchor}</td></tr>`);
  if (d.minCounter !== undefined) rows.push(`<tr><th>Playable</th><td>Line at ${d.minCounter} or further</td></tr>`);
  if (d.upkeep) rows.push('<tr><th>Upkeep</th><td>1 supply per round</td></tr>');
  if (!c.faceUp) rows.push('<tr><th>State</th><td>Face down</td></tr>');
  const kws = (Object.entries(d.kw) as [Keyword, true | number][])
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `<p><b>${esc(kwLabel(k, v))}</b> – ${esc(KEYWORD_TEXT[k])}</p>`)
    .join('');
  return `<div class="overlay carddetail" data-close="1"><div class="dialog">
    <h2>${esc(d.name)}</h2>
    <table>${rows.join('')}</table>
    <p class="cardtext">${esc(d.text)}</p>
    ${kws ? `<h3>Keywords</h3><div class="kwlist">${kws}</div>` : ''}
    <button class="primary" data-close="1">Close</button>
  </div></div>`;
}

function showCardDetail(uid: number): void {
  const c = shownCards.get(uid);
  if (!c) return;
  closeCardDetail();
  const host = document.createElement('div');
  host.id = 'card-detail';
  host.innerHTML = cardDetailHTML(c);
  host.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    if (t.dataset.close) closeCardDetail();
  });
  document.body.appendChild(host);
}

function closeCardDetail(): void {
  document.getElementById('card-detail')?.remove();
}

// Each click re-renders the board, so the two clicks of a double click land on
// different DOM nodes and the native dblclick event never fires. Detect it by uid.
const DOUBLE_CLICK_MS = 400;
let lastCardClick = { uid: -1, at: 0 };

/** Returns true when this click completes a double click on a card. */
function checkDoubleClick(e: Event): boolean {
  const el = (e.target as HTMLElement).closest('[data-card]') as HTMLElement | null;
  if (!el) return false;
  const uid = Number(el.dataset.card);
  const now = performance.now();
  if (lastCardClick.uid === uid && now - lastCardClick.at < DOUBLE_CLICK_MS) {
    lastCardClick = { uid: -1, at: 0 };
    window.getSelection()?.removeAllRanges();
    showCardDetail(uid);
    return true;
  }
  lastCardClick = { uid, at: now };
  return false;
}

function render(): void {
  shownCards.clear();
  if (!state) {
    renderStart();
    return;
  }
  const st = state;
  const aw = awaiting(st);
  const myTurn = aw?.role === me;
  const moves = myTurn ? legalMoves(st, me) : [];
  const h = computeHighlights(aw?.kind === 'response' ? [] : moves);

  const ctl: string[] = [];
  if (myTurn && aw!.kind === 'response') {
    ctl.push('<button data-act="noResponse" class="primary">No response</button>');
    const chosen = moves.find((m) => m.t === 'respond' && m.uid === sel?.uid);
    if (chosen) {
      const name = st.players[me].hand.find((c) => c.uid === sel!.uid)!.def.name;
      ctl.push(`<button data-act="confirmResponse" class="primary">Confirm: play ${esc(name)}</button>`);
      ctl.push('<button data-act="cancel">Cancel</button>');
    }
  } else if (myTurn) {
    for (const d of h.dirs) {
      ctl.push(
        `<button data-act="dir" data-dir="${d}">${d === -1 ? 'Pull the line toward the keep' : 'Push the line away'}</button>`,
      );
    }
    if (h.through) ctl.push(`<button data-act="through">${me === 'attacker' ? 'Advance unblocked' : 'Sally forth'}</button>`);
    if (h.faceChoice) ctl.push(`<button data-act="togglefd">${preferDown ? 'Placing face down' : 'Placing face up'}</button>`);
    const a = st.players[me].leader.activated;
    let targetedShown = false;
    for (const m of moves) {
      if (m.t !== 'leader' || !a) continue;
      if (m.target !== undefined) {
        if (targetedShown) continue;
        targetedShown = true;
        ctl.push(`<button data-act="leadertarget" title="${esc(a.text)}">${esc(a.name)}${sel?.from === 'leader' ? ' (pick an enemy card)' : ''}</button>`);
        continue;
      }
      const dirText =
        m.dir === undefined
          ? ''
          : a.kind === 'market'
            ? m.dir === 1
              ? ' (food \u2192 gold)'
              : ' (gold \u2192 food)'
            : m.dir === -1
              ? ' (toward the keep)'
              : ' (away)';
      ctl.push(
        `<button data-act="leader" ${m.dir !== undefined ? `data-dir="${m.dir}"` : ''} title="${esc(a.text)}">${esc(a.name)}${dirText}</button>`,
      );
    }
    if (sel) ctl.push('<button data-act="cancel">Cancel</button>');
    ctl.push(`<button data-act="pass" class="primary">${aw!.kind === 'setup' ? 'Finish setup' : 'Pass'}</button>`);
  }

  const respondable = new Set<number>();
  if (myTurn && aw!.kind === 'response') {
    for (const m of moves) if (m.t === 'respond') respondable.add(m.uid);
  }
  const hand = st.players[me].hand
    .map((c) =>
      cardHTML(c, {
        act: 'hand',
        inHand: true,
        selected: sel?.uid === c.uid,
        dim: aw?.kind === 'response' ? !respondable.has(c.uid) : !canAfford(st, me, c.def) || c.def.kind === 'reaction',
        respond: respondable.has(c.uid),
      }),
    )
    .join('');

  const foe = opp(me);
  const foeHand = Array.from({ length: st.players[foe].hand.length }, () => '<span class="mini back"></span>').join('');
  const over = st.winner
    ? `<div class="overlay"><div class="dialog">
        <h2>${st.winner === me ? 'Victory!' : 'Defeat'}</h2>
        <p>${esc(st.winReason)}</p>
        <button class="primary" data-act="restart">Play again</button>
      </div></div>`
    : '';

  root.innerHTML = `
  <div class="game">
    <header class="topbar">
      <div class="title">SIEGE</div>
      <div class="roundinfo">${st.phase === 'setup' ? 'Setup' : `Round ${st.round}/${RULES.roundLimit}`} · Line at ${st.counter} (${bandOf(st.counter)})</div>
      <div class="status ${myTurn ? 'mine' : ''}">${esc(statusLine(st))}</div>
    </header>
    <main class="field">
      ${playerBar(st, foe)}
      <div class="foehand">${foeHand}</div>
      <div class="board foeboard">${rowHTML(st, foe, 1, h)}${rowHTML(st, foe, 0, h)}</div>
      ${trackHTML(st)}
      <div class="board myboard">${rowHTML(st, me, 0, h)}${rowHTML(st, me, 1, h)}</div>
      ${playerBar(st, me)}
      <div class="controls">${ctl.join('')}</div>
      <div class="hand">${hand}</div>
    </main>
    <aside class="side">
      <h3>Log</h3>
      <div class="log" id="log">${st.log
        .slice(-60)
        .map((l) => `<div>${esc(l)}</div>`)
        .join('')}</div>
      <details><summary>Keywords</summary>
        ${(Object.keys(KEYWORD_TEXT) as Keyword[])
          .sort((a, b) => a.localeCompare(b))
          .map((k) => `<p><b>${cap(k)}</b> – ${esc(KEYWORD_TEXT[k])}</p>`)
          .join('')}
      </details>
    </aside>
    ${over}
  </div>`;
  const logEl = document.getElementById('log');
  if (logEl) logEl.scrollTop = logEl.scrollHeight;
}

function uniqueNames(l: LeaderDef): string {
  return UNIQUE_CARDS.filter((d) => legalForLeader(l, d))
    .map((d) => d.name)
    .join(', ');
}

function renderStart(): void {
  const opts = LEADERS.map((l) => `<option value="${l.id}">${esc(l.name)}</option>`).join('');
  const leaders = LEADERS.map(
    (l) => `<div class="lcard"><b>${esc(l.name)}</b>${l.flavor ? ` <span class="flavor">${esc(l.flavor)}</span>` : ''}<p>${esc(l.blurb)}</p>
      <p><i>Unique units:</i> ${esc(uniqueNames(l))}</p>
      <p><i>Passive:</i> ${esc(l.staticText)}</p>
      ${l.activated ? `<p><i>${esc(l.activated.name)}:</i> ${esc(l.activated.text)}</p>` : ''}
      <p class="res">Defender start \u{1FA99}${l.start.defender.gold} \u{1F33E}${l.start.defender.food} · Attacker start \u{1FA99}${l.start.attacker.gold} \u{1F33E}${l.start.attacker.food}, income \u{1FA99}${l.income.gold} \u{1F33E}${l.income.food}</p></div>`,
  ).join('');
  root.innerHTML = `<main class="start">
    <h1>SIEGE</h1>
    <p class="tag">Two decks, two roles. The defender holds the keep; the attacker marches on it.</p>
    <div class="panel">
      <label>You play as
        <select id="cfg-role">
          <option value="defender">Defender (fortress already standing)</option>
          <option value="attacker">Attacker (growing army)</option>
        </select></label>
      <label>Your leader <select id="cfg-mine">${opts}</select></label>
      <label>Enemy leader <select id="cfg-foe">${opts}</select></label>
      <button class="primary" data-act="start">Begin the siege</button>
    </div>
    <div class="leaders">${leaders}</div>
    <details class="howto"><summary>How to play</summary>
      <ul>
        <li>A counter tracks the attacker's distance from the keep. The attacker wins at the keep; the defender wins by driving the line back to the camp, or by holding out ${RULES.roundLimit} rounds.</li>
        <li>Each round both players draw a card, the attacker gains income, then you take turns of up to ${RULES.actionsPerTurn} actions, ${RULES.actionsPerRound} actions each per round. The opponent gets one chance to respond to attacks and spells.</li>
        <li>Each side has two rows of four slots. Only front-row units attack (Reach lets back-row units shoot too). An attack on an empty front row moves the counter.</li>
        <li>Defender cards enter face down and flip when they fight. Fixed cards are destroyed when the line passes their anchor.</li>
        <li>Each unit has one number: attack and health together. Wounds weaken it.</li>
      </ul>
    </details>
  </main>`;
}

// ------------------------------------------------------------------ interaction

function doMove(m: Move): void {
  if (!state) return;
  applyMove(state, me, m);
  sel = null;
  render();
  scheduleAI();
}

function scheduleAI(): void {
  if (!state || state.winner || aiTimer) return;
  const aw = awaiting(state);
  if (!aw || aw.role === me) return;
  aiTimer = window.setTimeout(() => {
    aiTimer = 0;
    if (!state) return;
    const a = awaiting(state);
    if (!a || a.role === me) return;
    applyMove(state, a.role, chooseMove(state, a.role));
    render();
    scheduleAI();
  }, AI_DELAY_MS);
}

function startGame(): void {
  const role = (document.getElementById('cfg-role') as HTMLSelectElement).value as Role;
  const mine = LEADER_BY_ID[(document.getElementById('cfg-mine') as HTMLSelectElement).value];
  const foe = LEADER_BY_ID[(document.getElementById('cfg-foe') as HTMLSelectElement).value];
  me = role;
  preferDown = role === 'defender';
  sel = null;
  state = createGame({
    attacker: role === 'attacker' ? mine : foe,
    defender: role === 'defender' ? mine : foe,
  });
  render();
  scheduleAI();
}

function movesNow(): Move[] {
  if (!state) return [];
  const aw = awaiting(state);
  return aw?.role === me ? legalMoves(state, me) : [];
}

function onClick(e: Event): void {
  if (checkDoubleClick(e)) return;
  const el = (e.target as HTMLElement).closest('[data-act]') as HTMLElement | null;
  if (!el) return;
  const act = el.dataset.act;
  const uid = Number(el.dataset.uid);

  if (act === 'start') return startGame();
  if (act === 'restart') {
    state = null;
    window.clearTimeout(aiTimer);
    aiTimer = 0;
    return render();
  }
  if (!state) return;
  const aw = awaiting(state);
  if (!aw || aw.role !== me) return;
  const moves = movesNow();

  switch (act) {
    case 'pass': {
      const m = moves.find((x) => x.t === 'pass');
      if (m) doMove(m);
      return;
    }
    case 'noResponse': {
      const m = moves.find((x) => x.t === 'noResponse');
      if (m) doMove(m);
      return;
    }
    case 'confirmResponse': {
      const m = moves.find((x) => x.t === 'respond' && x.uid === sel?.uid);
      if (m) doMove(m);
      return;
    }
    case 'cancel':
      sel = null;
      return render();
    case 'togglefd':
      preferDown = !preferDown;
      return render();
    case 'dir': {
      const dir = Number(el.dataset.dir);
      const m = moves.find((x) => x.t === 'play' && sel && x.uid === sel.uid && x.dir === dir);
      if (m) doMove(m);
      return;
    }
    case 'through': {
      const m = moves.find((x) => x.t === 'attack' && sel && x.uid === sel.uid && x.target.kind === 'through');
      if (m) doMove(m);
      return;
    }
    case 'leadertarget':
      sel = sel?.from === 'leader' ? null : { uid: -1, from: 'leader' };
      return render();
    case 'leader': {
      const dir = el.dataset.dir === undefined ? undefined : Number(el.dataset.dir);
      const m = moves.find((x) => x.t === 'leader' && x.dir === dir);
      if (m) doMove(m);
      return;
    }
    case 'slot': {
      if (!sel || sel.from !== 'hand') return;
      const row = Number(el.dataset.row);
      const slot = Number(el.dataset.slot);
      const cands = moves.filter((x) => x.t === 'play' && x.uid === sel!.uid && x.row === row && x.slot === slot);
      const m = cands.find((x) => x.t === 'play' && !!x.faceDown === preferDown) ?? cands[0];
      if (m) doMove(m);
      return;
    }
    case 'hand': {
      if (aw.kind === 'response') {
        // Only select it: reactions need the confirm button, so double-clicking to read one never plays it.
        if (!moves.some((x) => x.t === 'respond' && x.uid === uid)) return;
      }
      sel = sel?.uid === uid ? null : { uid, from: 'hand' };
      return render();
    }
    case 'board': {
      if (aw.kind === 'response') return;
      if (sel) {
        const m = moves.find((x) => {
          if (sel!.from === 'leader') return x.t === 'leader' && x.target === uid;
          if (sel!.from === 'hand') return x.t === 'play' && x.uid === sel!.uid && x.target === uid;
          if (x.t === 'attack') return x.uid === sel!.uid && x.target.kind === 'card' && x.target.uid === uid;
          return x.t === 'ability' && x.uid === sel!.uid && x.target === uid;
        });
        if (m) return doMove(m);
      }
      const loc = locate(state, uid);
      sel = loc && loc.role === me && sel?.uid !== uid ? { uid, from: 'board' } : null;
      return render();
    }
    default:
      return;
  }
}

export function startUI(el: HTMLElement): void {
  root = el;
  root.addEventListener('click', onClick);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeCardDetail();
  });
  render();
}
