/* SizeCurve: single-period inventory allocation. All money inputs are cents. */
const SizeCurve = (() => {
  "use strict";
  const weights = [1, 2, 1]; // low / central / high, divided by 4
  function check(value, name, low, high) {
    if (!Number.isSafeInteger(value) || value < low || value > high) {
      throw new Error(name + " must be a whole number from " + low + " to " + high + ".");
    }
  }

  function scenarios(params) {
    const {demand, spread, capacity, retail, cost, recovery} = params;
    check(capacity, "Stock limit", 0, 100000);
    check(spread, "Demand variation", 0, 100);
    for (const n of [retail, cost, recovery]) check(n, "Cents", 0, 10000000);
    if (retail <= cost || recovery > cost) {
      throw new Error("Set retail above cost and recovery at or below cost.");
    }
    if (!Array.isArray(demand) || !demand.length || demand.length > 100) {
      throw new Error("Provide 1 to 100 size forecasts.");
    }
    return demand.map(d => {
      check(d, "Demand", 0, 100000);
      return [Math.round(d * (100 - spread) / 100), d,
              Math.round(d * (100 + spread) / 100)];
    });
  }

  function evaluate(qty, params, levels) {
    const {retail, cost, recovery} = params;
    const units = qty.reduce((a, b) => a + b, 0);
    const sales = weights.map((_, j) =>
      qty.reduce((sum, n, i) => sum + Math.min(n, levels[i][j]), 0));
    const margins = sales.map(sold =>
      sold * retail + (units - sold) * recovery - units * cost);
    const average = list => list.reduce((sum, n, j) => sum + weights[j] * n, 0) / 4;
    return {qty, units, sales, margins, expected: average(margins),
            sold: average(sales), leftover: units - average(sales)};
  }

  function plan(params) {
    const levels = scenarios(params);
    const {retail, cost, recovery, capacity} = params;
    const lots = [];
    // Units 1..low sell in all scenarios, then only in two, then one.
    // Group adjacent units with the same marginal value so the sort is
    // bounded by three lots per size, regardless of the stock limit.
    for (const [i, row] of levels.entries()) {
      let previous = 0;
      let mass = 4;
      for (const [j, demand] of row.entries()) {
        const gain4 = (retail - recovery) * mass - 4 * (cost - recovery);
        if (gain4 > 0 && demand > previous) {
          lots.push({i, count: demand - previous, gain4});
        }
        previous = demand;
        mass -= weights[j];
      }
    }
    const qty = levels.map(() => 0);
    let left = capacity;
    for (const gain of [...new Set(lots.map(l => l.gain4))].sort((a,b) => b-a)) {
      const tier = lots.filter(l => l.gain4 === gain);
      const total = tier.reduce((sum, l) => sum + l.count, 0);
      const take = Math.min(total, left);
      // Among tied units, use proportional shares and largest remainders.
      // Break exact remainder ties by the original order of sizes.
      let spare = take;
      for (const l of tier) {
        const share = Math.floor(l.count * take / total);
        qty[l.i] += share;
        spare -= share;
        l.remainder = (l.count * take) % total;
      }
      tier.sort((a, b) => b.remainder - a.remainder || a.i - b.i);
      for (let j = 0; j < spare; j++) qty[tier[j].i]++;
      left -= take;
      if (!left) break;
    }
    const units = capacity - left;
    const even = levels.map((_,i) => Math.floor(units / qty.length) +
      Number(i < units % qty.length));
    return {levels, chosen: evaluate(qty, params, levels),
            even: evaluate(even, params, levels), unused: left};
  }
  return {plan};
})();

if (typeof module !== "undefined") module.exports = SizeCurve;
