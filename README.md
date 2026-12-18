# Siege

An asymmetric two-deck card game that runs entirely in the browser. One player defends a keep, the other attacks it. Each player owns an attacking deck and a defending deck (15 shared cards plus 15 role cards) and plays whichever role the turn order gives them.

Built with TypeScript and Vite. No backend, no runtime dependencies.

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # production build in dist/
npm test           # rules engine tests
npm run sim -- 40  # AI vs AI balance simulation
```

## Playing

Pick a side and a leader on the start screen, then play against the built-in opponent.

- A counter shows how far the attacker is from the keep. The attacker wins at the keep. The defender wins by driving the line back to the camp, or by holding for 14 rounds.
- Each round: both players draw, the attacker gains income, then you take turns of up to two actions each, up to three actions per round.
- Click a card in your hand, then a highlighted slot or target. Click one of your units to attack with it.
- The opponent gets one chance to respond to each attack or spell if they hold a reaction card.
- Defender cards enter face down. You see them only when they fight, or after a spy peeks.

## Status

Playable first prototype. The rules engine has 28 tests, and AI-vs-AI games always finish. See `CLAUDE.md` for the architecture and the list of unfinished design questions.
