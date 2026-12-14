import { load, train, predict } from './model.js';
const rows = load(), test = rows.filter((_, i) => i % 5 === 0), m = train(rows.filter((_, i) => i % 5));
for (const [label, skip] of [['With N, P, K', []], ['Location only', [0, 1, 2]], ['Location, no pH', [0, 1, 2, 5]]]) {
  const hit = k => test.filter(r => predict(m, r.x.map((v, i) => skip.includes(i) ? NaN : v)).slice(0, k).some(c => c.crop === r.y)).length * 100 / test.length;
  console.log(`${label}: top-1 ${hit(1).toFixed(1)}%, top-3 ${hit(3).toFixed(1)}%`);
}
