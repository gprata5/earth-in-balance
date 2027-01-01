/* Plays whole games with the rules alone, without the page. */
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const E = vm.runInNewContext(read('js/data.js') + read('js/engine.js') + ';({ autoPlay, assess, CIDS })', { console });

test('every country can finish a game at both lengths', () => {
  for (const player of E.CIDS) for (const rounds of [3, 5]) {
    const S = E.autoPlay({ player, rounds, seed: 'test' }), a = E.assess(S);
    assert.ok(S.done, player);
    assert.ok(a.overall >= 0 && a.overall <= 100, player + ' scored ' + a.overall);
    assert.ok(S.G.temp > 1.3 && S.G.temp < 4, player + ' ended at ' + S.G.temp);
  }
});
test('the same scenario code gives the same game', () => {
  const play = () => JSON.stringify(E.autoPlay({ player: 'uk', rounds: 5, seed: 'gems' }));
  assert.equal(play(), play());
});
