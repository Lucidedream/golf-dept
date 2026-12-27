const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const html = fs.readFileSync(path.join(__dirname, '../r/index.html'), 'utf8');
const context = {module: {exports: {}}, atob, btoa, TextDecoder, Uint8Array, Date};
vm.runInNewContext(html.match(/<script id="report-code">([\s\S]*?)<\/script>/)[1], context);
const report = context.module.exports;

for (const version of [1, 2]) {
  test(`Open a published-format v${version} link offline`, () => {
    const fixture = require(`../../../shared/fixtures/qr/format${version}.json`);
    const url = new URL(fixture.link);
    assert.equal(url.origin + url.pathname, 'https://lucidedream.github.io/scorecard/r/');
    const round = report.decode(url.hash.slice(1));
    assert.equal(round.version, version);
    assert.equal(round.course, fixture.round.course);
    assert.equal(round.players.length, fixture.round.players.length);
    for (const [i, player] of round.players.entries()) {
      assert.deepEqual(JSON.parse(JSON.stringify(report.stats(round, player))), fixture.round.players[i].stats);
    }
  });
}
