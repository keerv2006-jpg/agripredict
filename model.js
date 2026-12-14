// Gaussian Naive Bayes, trained at start-up from the CSV
import fs from 'fs';
export const load = () => fs.readFileSync(new URL('data/Crop_recommendation.csv', import.meta.url), 'utf8').trim().split(/\r?\n/).slice(1)
  .map(l => { const c = l.split(','); return { x: c.slice(0, 7).map(Number), y: c[7] }; });
export function train(rows) {
  const g = {}; rows.forEach(r => (g[r.y] ??= []).push(r.x));
  return Object.entries(g).map(([crop, X]) => {
    const mean = X[0].map((_, i) => X.reduce((s, x) => s + x[i], 0) / X.length);
    const v = mean.map((m, i) => X.reduce((s, x) => s + (x[i] - m) ** 2, 0) / X.length + 1e-3);
    return { crop, mean, v, prior: X.length / rows.length };
  });
}
export function predict(model, x) {
  const s = model.map(c => ({ crop: c.crop, l: Math.log(c.prior) - x.reduce((a, q, i) => Number.isFinite(q) ? a + Math.log(2 * Math.PI * c.v[i]) / 2 + (q - c.mean[i]) ** 2 / (2 * c.v[i]) : a, 0) }));
  const max = Math.max(...s.map(a => a.l)), sum = s.reduce((a, b) => a + Math.exp(b.l - max), 0);
  return s.map(a => ({ crop: a.crop, score: Math.exp(a.l - max) / sum })).sort((a, b) => b.score - a.score);
}
