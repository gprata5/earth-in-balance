# Earth in the Balance

A turn-based strategy game for the browser, from Learning Gems. Lead one of eleven countries or blocs from 2025 to 2050, and balance growth, AI, energy, climate and diplomacy while negotiating with ten other powers.

## Play

Open `index.html` in a browser. There is nothing to install or build.

On a hosted site, the game is stored on your device the first time you open it, so it works offline after that. Use **Add to Home Screen** (or **Install**) to keep it as an app.

| Campaign | Rounds | About |
| --- | --- | --- |
| Standard | 5 | 50 minutes |
| Classroom | 3 | 30 minutes |

Each round has six stages: global briefing, national planning, diplomacy, global summit, events and outcome review.

- **Saving:** the game saves itself in your browser. Use **Save** for a second saved game, or for a save code to move to another device.
- **Scenario codes:** the same code and the same decisions always give the same game, so a class can compare results.

Real figures are labelled in the game. All other numbers are illustrative, and the game does not predict the future. Sources are under **About and sources**. No personal data is collected.

## Code

- `js/data.js`: countries, policies, events and sources. Change numbers here to rebalance.
- `js/engine.js`: the rules, with no page access
- `js/map.js`: the world map outlines
- `js/ui.js`: screens, input and saving
- `js/install.js` and `sw.js`: the install bar and offline play

**After changing any game file, run `node tools/version.js`.** It stamps `sw.js` so stored copies update. A test fails if you forget.

Run the tests with `node --test tests/*.test.js`.
