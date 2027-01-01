const test = require("node:test");
const assert = require("node:assert/strict");
const {plan} = require("./planner.js");
const base = {
  demand: [8, 18, 32, 26, 12, 4], capacity: 90, spread: 30,
  retail: 4800, cost: 1800, recovery: 600,
};

function bruteForce(input) {
  const {demand, capacity, spread, retail, cost, recovery} = input;
  let best = -Infinity;
  function search(i, available, score) {
    if (i === demand.length) {
      best = Math.max(best, score);
      return;
    }
    for (let bought = 0; bought <= available; bought++) {
      let contribution = 0;
      for (const change of [-spread, 0, 0, spread]) {
        const customers = Math.round(demand[i] * (100 + change) / 100);
        const sold = Math.min(customers, bought);
        contribution += (sold * retail + (bought-sold) * recovery - bought * cost) / 4;
      }
      search(i+1, available-bought, score+contribution);
    }
  }
  search(0, capacity, 0);
  return best;
}

test("optimal expected contribution against exhaustive search", () => {
  for (const capacity of [0,1,3,5,8,10])
    for (const spread of [0,25,50,100])
      for (const demand of [[0,2,7],[3,3,3],[5,2,6],[0,0,0]])
        for (const cost of [1200,2500,3500,4700]) {
          const input = {...base, capacity, spread, demand, cost};
          const p = plan(input);
          assert.equal(p.chosen.expected, bruteForce(input));
          assert.equal(p.chosen.units, p.even.units);
          assert.ok(p.chosen.expected >= p.even.expected);
          assert.equal(p.unused + p.chosen.units, capacity);
        }
});
test("demand tiers that break even stay unbought", () => {
  const p = plan({...base, demand:[8], capacity:20, retail:4000,
                  cost:1000, recovery:0, spread:50});
  assert.equal(p.chosen.units,8);
  assert.equal(p.unused,12);
});
test("ties are stable and the inputs are preserved", () => {
  const demand = Object.freeze([2,2,2]);
  const p = plan({...base, capacity:5, demand, spread:0});
  assert.deepEqual(p.chosen.qty,[2,2,1]);
});
test("a size with no demand receives zero units", () => {
  const p = plan({...base, demand:[10,0], capacity:8});
  assert.deepEqual(p.chosen.qty,[8,0]);
  assert.equal(p.chosen.margins[0], 7*4800 + 600 - 8*1800);
});
test("reject inconsistent margins, fractional stock and missing sizes", () => {
  for (const update of [{capacity:-1}, {capacity:1.2}, {cost:4800},
                        {recovery:2000}, {demand:[]}, {demand:[NaN]}])
    assert.throws(() => plan({...base,...update}));
});
