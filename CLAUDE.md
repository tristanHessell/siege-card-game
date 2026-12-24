# Siege: project guide

A browser-based, asymmetric two-deck card game (attacker vs defender). TypeScript + Vite, no backend, no runtime dependencies.

## Commands

- `npm install` then `npm run dev`: start the dev server.
- `npm run build`: type-check, then production build into `dist/` (relative base, works on any static host).
- `npm run typecheck`: `tsc --noEmit` over `src/`.
- `npm test`: engine tests (`node:test` run through `tsx`).
- `npm run sim -- 40`: AI-vs-AI balance simulation across every leader pairing (40 games each).

## Architecture

- `src/engine/` is a pure rules engine with no DOM access. It must stay that way so it can be tested and simulated headlessly.
  - `types.ts` data model. `config.ts` rule constants (`RULES`) and bands.
  - `cards.ts` card definitions and keyword text. `leaders.ts` leaders. `decks.ts` deck building and legality.
  - `engine.ts` state, move generation (`legalMoves`), and move application (`applyMove`). All rules live here.
  - `ai.ts` AI that searches on a masked copy of the state (it cannot see hidden cards or the opponent's hand). `DEFAULT_AI` looks 4 plies ahead, keeps the best 4 moves per node, and assumes the opponent plays its own best-scoring move. `GREEDY_AI` is the old one-ply AI. A full `npm run sim` now takes several times longer.
- `src/ui/app.ts` renders the game as HTML strings into `#app` and handles clicks by event delegation. The UI only ever applies moves taken from `legalMoves()`; it never re-implements rules.
  - Every face-up card is rendered with `data-card="<uid>"`. Double-clicking one opens a details dialog (`cardDetailHTML`) showing its stats, text and keywords. Each click re-renders the board, so the browser's `dblclick` never fires; `checkDoubleClick` detects two clicks on the same uid within 400 ms instead. The dialog lives in `#card-detail` on `document.body`, outside `#app`, so a re-render does not close it. Hidden cards never open it.
  - Clicking a reaction in a response window only selects it; it is played by the "Confirm" button in the controls. This keeps a double-click to read the card from playing it.
  - Keyword lists shown to the player (the side panel and the card dialog) are sorted alphabetically. Keep new keyword lists sorted too.
- `src/style.css` is linked from `index.html` (not imported in TS).
- `tests/` and `scripts/` run under `tsx` and are not part of the `tsc` project.

## How the game works (as implemented)

- Each player has one 30-card deck per role: 15 shared cards (identical in both decks, `sharedFifteen`) plus 15 role cards.
- Decks follow each civilisation's tech tree: `CardDef.only` restricts unique and regional units (camels, eagle warriors, hand cannoneers, bombard cannons) to listed civilisation ids, and `LeaderDef.lacks` removes generic cards a civilisation does not have. Each civilisation's unique units (`unique: true`) take two copies each at the start of its shared fifteen.
- A distance counter runs from the keep (0) out to the start distance. The attacker wins at 0. The defender wins by pushing the counter `routMargin` past the start, or by surviving `roundLimit` rounds.
- Two rows of four slots per side. A unit without Reach attacks from the front row, or from the back row if the slot in front of it is empty, in which case it moves up into that slot as it attacks (`advance`). It can only attack an enemy card in its own or a neighbouring column with no other card in front of the target (`lineOfSight`; gaps are fine), and the target always strikes back. A Reach unit can attack any enemy card and is only struck back by a target that also has Reach. Passive cards (walls) never strike back. An attack on an empty enemy front row moves the counter.
- Setup: the defender places cards (face down by default) with no action cap, then rounds begin. Each round both draw, the attacker gains income, then players take turns of up to `actionsPerTurn` (2) actions, up to `actionsPerRound` (3) each.
- Every attack, spell and ability gives the opponent one response window, only if they hold a usable reaction.
- Fixed and retreat cards are tied to a counter `anchor`. When the counter passes below it, fixed cards are destroyed (or withdraw for the Nomad) and retreat cards return to hand. Blocking walls stand in the front row, have no upkeep, and stop the counter at their anchor. Palisades and stone walls take 1 slot, the gatehouse 2. `RULES.wallsStopPushes` (off) would also stop attackers pushing through an empty front row while a wall stands; with it on, AI attackers won only about 13% of games.
- Barrage cards are played from hand, are unstoppable, need the counter to be far out (`minCounter`), and return to hand at end of round.
- Resources are gold and food. A leader's `identity` decides which cards are legal in its decks.
- Leaders are the 18 Age of Kings and Conquerors civilisations, built with `civ()` in `leaders.ts`. The original three leaders (Merchant Prince, Warlord, Nomad Chieftain) survive only as test fixtures in `tests/fixtures.ts`, to cover engine rules no civilisation uses (food-only identity, `nomad`, `relocate`). Their passives are data in `LeaderStatics` (`types.ts`): damage, armor and discounts by unit group (`unitGroups` in `engine.ts`: infantry, reach, charge, fixed), heal bonus, extra opening cards, defender income, regen, bounty. Abilities are `LeaderAbility` kinds resolved in `resolveLeader`. Targeted ones (`bombard`) generate one `{ t: 'leader', target }` move per enemy card.

## Conventions

- Commits follow [Conventional Commits](https://www.conventionalcommits.org) (`feat:`, `fix:`, `docs:`, `test:`, `chore:`, `refactor:`, `ci:` ...). A husky `commit-msg` hook runs commitlint locally (installed by `npm install`), and `.github/workflows/commitlint.yml` checks PR commits, PR titles and pushes to `main`.

- For UI changes, add a screenshot to the PR: run the dev server, capture the change with Playwright (preinstalled in cloud sessions), commit the image under `docs/screenshots/`, and embed it in the PR description.
- Moves are plain objects. `applyMove` validates by comparing `JSON.stringify` against `legalMoves`, so always pass a move taken from that list unchanged.
- Add new keywords in three places: the `Keyword` union in `types.ts`, `KEYWORD_TEXT` in `cards.ts`, and the rule itself in `engine.ts`.
- Balance knobs live in `config.ts` (`RULES`) and `leaders.ts`. After changing them, run `npm run sim` and `npm test`.

## Known gaps (design is parked or unfinished)

- Not implemented: the Traitor in the Ranks card, the Merchant's Bribe (replaced by Open the Treasury), tournament sets of two games and their scoring, a deck builder, hotseat play, magic and mana, attacker legal bands.
- Card costs are paid in full when a card is played, including face-down ones. Pay-on-reveal is undecided.
- The `reload` keyword exists in the engine but no current card uses it (siege is handled by Barrage cards).
- A hidden spanning card is drawn wide, so it reveals that it spans. Decide whether that leak is acceptable.
- Balance: about 50% attacker wins with the search AI at `roundLimit` 14, `routMargin` 2, from 10 games per pairing (3,240 games). Every civilisation is within about 47–54% overall (±3.5 points noise each), tuned mainly through per-role starting food in `leaders.ts`. Fewer than 10 games per pairing is unreliable: seeds are shared across pairings, so 3-game runs were off by 15 points.

## Deployment

- `.github/workflows/deploy.yml` tests, builds and deploys `dist/` to GitHub Pages on every push to `main` (or manually via "Run workflow"). Requires Settings → Pages → Source set to "GitHub Actions".
