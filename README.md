# SizeCurve

An offline buying planner for clothing brands. Set a stock limit, forecast demand for each size and see how the proposed order performs against an equal split. Change the resale value of unsold units to see when the best decision is to leave part of the order unfilled.

**[Download the app](https://github.com/chhanish/SizeCurve/archive/refs/heads/main.zip)** · [Allocation engine](planner.js) · [Exhaustive checks](test.cjs) · [MIT](LICENSE)

Extract the ZIP and open **index.html** in a browser. Keep **planner.js** in the same folder. No server, account or package install is needed. All inputs stay in the browser. The export button saves the size plan and its assumptions as a CSV.

## Try the 90-unit tee order

The sample brand sells a tee for $48. It pays $18 per unit and recovers $6 for each unsold unit. The central forecast totals 100 units and the stock limit is 90.

| | XS | S | M | L | XL | XXL | Total |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Central demand | 8 | 18 | 32 | 26 | 12 | 4 | 100 |
| Equal split | 15 | 15 | 15 | 15 | 15 | 15 | 90 |
| **Suggested order** | **7** | **16** | **29** | **23** | **11** | **4** | **90** |

With the same 90 units purchased, the model reallocates 23 units. The improvement comes from moving stock across sizes, without changing the purchasing cost.

| Model output | Equal split | Suggested |
| --- | ---: | ---: |
| Purchase cost | $1,620 | $1,620 |
| Expected units sold | 68.25 | 85 |
| Expected units left | 21.75 | 5 |
| Expected contribution | $1,786.50 | $2,490 |

These are fictional scenarios. Expected values are weighted averages, which can include fractional units. They are illustrative model outputs, not historical sales or realized profit.

## Why the plan works

For each size, demand takes the low, central or high value with weights 25%, 50% and 25%. Low and high demand are the central forecast adjusted by the chosen percentage, rounded to whole units.

For one additional unit with probability of sale *p*, the expected contribution is

```text
p × retail price + (1 − p) × recovery value − unit cost
```

As stock increases, the chance of selling the next unit cannot increase. Sorting the positive marginal contributions therefore finds an optimal plan under a single unit cap. The engine groups units with equal marginal values into at most three lots per size. It splits ties proportionally with the largest-remainder method. The comparison buys the same number of units, assigning any remainder from XS upward.

**Try a sensitivity check.** Switch to the hoodie. The suggested plan leaves 25 of 120 spaces unused. Move the recovery value closer to unit cost and watch when the higher-demand scenario starts to justify more stock.

## Use the engine in another app

```js
const { plan } = require("./planner.js");
const result = plan({
  demand: [8, 18, 32, 26, 12, 4],
  capacity: 90, spread: 30,
  retail: 4800, cost: 1800, recovery: 600
});
console.log(result.chosen.qty);              // [7, 16, 29, 23, 11, 4]
console.log(result.chosen.expected / 100);   // 2490 dollars
```

All money inputs are integer cents. Expected contribution is expressed in cents and may include fractions of a cent. Run `node --test test.cjs` with Node.js 20+ to compare the solver against every feasible allocation in 384 small cases and check ties, validation and stock limits.

## Model boundaries

The model assumes one product and one sales period. It has no substitutions, returns, minimum pack quantities, replenishment or marketing effects. The three scenarios move all sizes together. A useful extension would test how much changes when customers can substitute an adjacent size. The current proof of optimality would need to be revisited because sales would then depend on other sizes’ stock.
