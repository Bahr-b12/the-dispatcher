// Run with: node tests/test.js
const assert = require("assert");
const TP = require("../src/solver.js"), SAMPLES = require("../src/samples.js");
const expected = { egypt: [3430, 2740, 2680], taha: [520, 475, 475], vam: [1015, 814, 779], unbal: [615, 580, 550], degen: [570, 570, 570] };
for (const p of SAMPLES) {
  const r = TP.solveAll(p), b = r.balanced;
  ["northwest", "leastcost", "vogel"].forEach((k, n) => {
    const s = r[k];
    assert.strictEqual(s.total, expected[p.id][n], `${p.id} ${k} total`);
    assert.strictEqual(s.basic, b.supply.length + b.demand.length - 1, `${p.id} ${k} basic cells`);
    b.supply.forEach((v, i) => assert.strictEqual(s.x[i].reduce((a, q) => a + (q || 0), 0), v, `${p.id} ${k} row ${i}`));
    b.demand.forEach((v, j) => assert.strictEqual(s.x.reduce((a, row) => a + (row[j] || 0), 0), v, `${p.id} ${k} col ${j}`));
  });
  console.log("ok", p.id, expected[p.id].join(" / "));
}
console.log("All tests passed.");
