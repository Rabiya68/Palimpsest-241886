const rows = require("../data/archive.json");
const x = (s) => [1, s.ink / 100, s.fibres / 100, s.gap / 25];
const w = [0, 0, 0, 0];
const predict = (s) =>
  1 / (1 + Math.exp(-x(s).reduce((a, b, i) => a + b * w[i], 0)));
const train = rows.filter((r) => r.batch <= 75);
for (let epoch = 0; epoch < 160; epoch++)
  for (const s of train) {
    let delta = s.joined - predict(s);
    x(s).forEach((v, i) => (w[i] += 0.025 * v * delta));
  }
const validation = rows.filter((s) => s.batch > 75 && s.batch <= 90);
const brier =
  validation.reduce((a, s) => a + (s.joined - predict(s)) ** 2, 0) /
  validation.length;
const model = {
  version: "logit-2",
  inputs: "data/archive.json",
  sha256: require("crypto")
    .createHash("sha256")
    .update(require("fs").readFileSync("data/archive.json"))
    .digest("hex"),
  command: "npm run train",
  fit: "1-75",
  development: "76-90",
  evaluation: "91-120",
  features: ["bias", "ink/100", "fibres/100", "gap/25"],
  optimizer: "160 ordered SGD passes, step 0.025, zero start, deterministic",
  constant: train.reduce((n, r) => n + r.joined, 0) / train.length,
  w,
  developmentBrier: brier,
  trainingRows: train.length,
};
require("node:fs").writeFileSync(
  "data/model.json",
  JSON.stringify(model, null, 2),
);
console.log(model);
