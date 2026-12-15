// AI-vs-AI simulation for balance checks. Run: npm run sim -- 40
import { LEADERS, applyMove, awaiting, chooseMove, createGame } from '../src/engine';
import type { GameState, LeaderDef } from '../src/engine';

export function playOne(att: LeaderDef, def: LeaderDef, seed: number): { st: GameState; steps: number } {
  const st = createGame({ attacker: att, defender: def, seed });
  let steps = 0;
  while (!st.winner && steps < 4000) {
    const aw = awaiting(st)!;
    applyMove(st, aw.role, chooseMove(st, aw.role));
    steps++;
  }
  return { st, steps };
}

const games = Number(process.argv[2] ?? 30);
let attackerWins = 0;
let defenderWins = 0;
let stuck = 0;
let totalRounds = 0;
const reasons: Record<string, number> = {};

console.log(`Simulating ${games} games per leader pairing...\n`);
for (const att of LEADERS) {
  for (const def of LEADERS) {
    let aw = 0;
    let rounds = 0;
    for (let i = 0; i < games; i++) {
      const { st } = playOne(att, def, 1000 + i);
      if (!st.winner) {
        stuck++;
        continue;
      }
      if (st.winner === 'attacker') aw++;
      rounds += st.round;
      const key = st.winReason.split('.')[0];
      reasons[key] = (reasons[key] ?? 0) + 1;
    }
    attackerWins += aw;
    defenderWins += games - aw;
    totalRounds += rounds;
    console.log(
      `${att.name.padEnd(16)} attacking ${def.name.padEnd(16)} -> attacker wins ${String(aw).padStart(3)}/${games}, avg rounds ${(rounds / games).toFixed(1)}`,
    );
  }
}
const total = attackerWins + defenderWins;
console.log(`\nAttacker ${attackerWins} / Defender ${defenderWins} (stuck: ${stuck}), avg rounds ${(totalRounds / total).toFixed(1)}`);
console.log('Endings:', reasons);
