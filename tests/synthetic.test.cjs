const test = require("node:test"),
  assert = require("node:assert/strict"),
  { oracle, brute } = require("../scripts/oracle.cjs"),
  fs = require("fs");
let seed = 241886;
const rand = (n) => (seed = (seed * 16807) % 2147483647) % n;
const dir = fs.mkdtempSync(
  require("path").join(require("os").tmpdir(), "archive-"),
);
test.after(() => {
  fs.unlinkSync(dir + "/input.json");
  fs.rmdirSync(dir);
});
for (let n = 0; n < 8; n++)
  test("seed 241886 row pairs " + n, () => {
    const fragments = [..."ABQWNIHG"].map((id, i) => ({
      id,
      words: id,
      marks: ["^a", "aa", "a?", "a$"][i >> 1],
      slots: [i >> 1],
      ink: rand(101),
      fibres: rand(101),
      level: rand(26),
      turn: i > 1 && i < 6 && !!rand(2),
    }));
    const c = {
      name: "Generated " + n,
      length: 4,
      budget: 2,
      allowance: rand(2),
      fragments,
      cards: [
        { box: "One", kind: "before", a: "Q", b: "N", yes: !!rand(2) },
        { box: "One", kind: "turned", a: "I", yes: !!rand(2) },
      ],
      tests: ["Q", "N", "H"].map((a, i) => ({
        id: "P" + i,
        a,
        kind: "upper",
        cost: 1,
        patches: ["x" + (i % 2)],
      })),
    };
    process.env.FROZEN_INPUT = dir + "/input.json";
    fs.writeFileSync(
      process.env.FROZEN_INPUT,
      JSON.stringify({ collection: c, model: require("../data/model.json") }),
    );
    delete require.cache[require.resolve("../dist/evidence")];
    const app = require("../dist/evidence"),
      pool = oracle(c),
      f = app.analyse([]);
    assert.equal(f.total, pool.length);
    assert.equal(f.negative, pool.filter((x) => x.denial).length);
    for (const x of pool) assert.equal(app.inspect(x.key, []).denied, x.denial);
    const first = app.recommend({ budget: 2, readings: [] }).choices;
    if (!pool.length) {
      assert.equal(first.length, 0);
      assert.equal(f.confidence, null);
      return;
    }
    const expected = brute(pool, c.tests, 2);
    assert.equal(first[0].id, expected[0].id);
    for (const x of expected) {
      const y = first.find((z) => z.id === x.id);
      assert.equal(y.worst, x.worst);
      assert(
        Math.abs(y.mean - x.mean) < 1e-9 && Math.abs(y.cost - x.cost) < 1e-9,
      );
    }
  });
