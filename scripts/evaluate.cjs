const rows = require("../data/archive.json");
const { probability } = require("../dist/evidence");
const train = rows.filter((r) => r.batch <= 75),
  test = rows.filter((r) => r.batch > 90);
const mean = (a) => a.reduce((n, v) => n + v, 0) / a.length;
const constant = mean(train.map((s) => s.joined));
// Smoothed histogram over 4 x 4 x 4 cells. Back off to eight prior examples.
function cell(s) {
  return [s.ink / 100, s.fibres / 100, s.gap / 25]
    .map((v) => Math.min(3, Math.floor(4 * v)))
    .join(",");
}
function histogram(s) {
  const a = train.filter((r) => cell(r) === cell(s));
  return (
    (a.reduce((sum, r) => sum + r.joined, 0) + 8 * constant) / (a.length + 8)
  );
}
function summary(predict) {
  const bins = Array.from({ length: 5 }, () => []);
  const obs = test.map((row) => {
    const p = predict(row);
    bins[Math.min(4, Math.floor(p * 5))].push({ p, y: row.joined });
    return (p - row.joined) ** 2;
  });
  return {
    development: mean(
      rows
        .filter((s) => s.batch > 75 && s.batch <= 90)
        .map((s) => (s.joined - predict(s)) ** 2),
    ),
    n: obs.length,
    brier: mean(obs),
    bands: bins.map((b, i) => ({
      lower: i / 5,
      n: b.length,
      predicted: mean(b.map((s) => s.p)),
      observed: mean(b.map((s) => s.y)),
    })),
  };
}
console.log(
  JSON.stringify(
    {
      constant: summary(() => constant),
      logit: summary(probability),
      histogram: summary(histogram),
    },
    null,
    2,
  ),
);
