const test = require("node:test"),
  a = require("node:assert/strict"),
  e = require("../dist/evidence"),
  { decide, opening } = require("../dist/folio"),
  { oracle, brute } = require("../scripts/oracle.cjs");
const c = e.collection,
  study = decide(opening(), { version: 0, action: "open" }, "curator");
function step(s, action, test, answer, reason) {
  return decide(
    s,
    { version: s.version, action, test, answer, reason },
    ["record", "revise"].includes(action) ? "examiner" : "curator",
  );
}
const pending = step(study, "authorise", "T4"),
  blank = step(pending, "record", "T4", "blank"),
  yes = step(pending, "record", "T4", "yes");
test("exterior left", () => a.equal(e.join("^", "?"), false));
test("exterior right", () => a.equal(e.join("?", "$"), false));
test("before requires shared row", () =>
  a.equal(
    e.holds([[{ id: "A" }], [{ id: "B" }]], { kind: "before", a: "A", b: "B" }),
    false,
  ));
test("row path enumeration", () =>
  a.deepEqual(
    oracle(c)
      .map((x) => x.key)
      .sort(),
    oracle(c)
      .filter((x) => e.inspect(x.key, []))
      .map((x) => x.key)
      .sort(),
  ));
test("32 physical and four text pairs", () =>
  a.deepEqual([e.analyse([]).total, e.analyse([]).transcriptions], [32, 4]));
test("same box multiple errors", () =>
  a.ok(
    oracle(c).some((x) =>
      Object.values(e.inspect(x.key, []).disagreements).some(
        (z) => z.length > 1,
      ),
    ),
  ));
test("normalized constant", () =>
  a.equal(e.analyse([]).constant.confidence, 0.5));
test("no outside seams", () =>
  a.equal(e.analyse([]).strongest[0].seams.length, 10));
test("blank burns N1", () =>
  a.ok(!e.remaining(blank).some((x) => x.id === "T2")));
test("blank preserves orders", () =>
  a.equal(e.analyse(blank.readings).total, 32));
test("pending spend", () => a.equal(pending.budget, 3));
test("no second blank", () =>
  a.throws(() =>
    step(step(blank, "authorise", "T5"), "record", "T5", "blank"),
  ));
test("blank irreversible", () =>
  a.throws(() => step(blank, "revise", "T4", "yes", "image")));
test("real flip only", () =>
  a.throws(() => step(yes, "revise", "T4", "yes", "image")));
test("reason required", () =>
  a.throws(() => step(yes, "revise", "T4", "no", " ")));
test("appeal free", () =>
  a.equal(step(yes, "revise", "T4", "no", "image").budget, 3));
test("appeal immutable source", () => {
  step(yes, "revise", "T4", "no", "image");
  a.equal(yes.readings[0].revision, 1);
});
test("conflicting actor", () =>
  a.throws(() =>
    decide(opening(), { action: "open", version: 0 }, "historian"),
  ));
test("reject stale", () =>
  a.throws(() => decide(study, { action: "submit", version: 0 }, "curator")));
test("unknown test", () => a.throws(() => step(study, "authorise", "X")));
test("extra payload", () => a.throws(() => step(study, "submit", "T1")));
test("opposite impossible", () =>
  a.deepEqual(
    e.analyse(step(step(yes, "authorise", "T5"), "record", "T5", "no").readings)
      .proof.minimum,
    ["T4", "T5"],
  ));
test("optimal policy", () => a.equal(e.recommend(study).choices[0].id, "T6"));
test("compare every root with independent recursion", () => {
  const p = e.recommend({ ...study, budget: 2 }).choices,
    b = brute(oracle(c), c.tests, 2);
  a.equal(p.length, b.length);
  b.forEach((x, i) => {
    a.equal(x.id, p[i].id);
    a.equal(x.worst, p[i].worst);
    for (const k of ["mean", "cost"]) a.ok(Math.abs(x[k] - p[i][k]) <= 1e-9);
  });
});
for (const [name, v] of Object.entries({
  length: 3,
  budget: 7,
  tests: [...c.tests, c.tests[0]],
  allowance: -1,
  fragments: c.fragments.slice(1),
}))
  test("invalid " + name, () =>
    a.throws(() => e.validate({ ...c, [name]: v })),
  );
