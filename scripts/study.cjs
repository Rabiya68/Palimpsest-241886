const fs = require("fs"),
  a = require("assert/strict"),
  { login, request } = require("./rehearsal.cjs"),
  { oracle, brute } = require("./oracle.cjs"),
  e = require("../dist/evidence");
async function main() {
  const token = await login("historian"),
    archive = {},
    call = (p) => request("api/folio/hearing" + p, token);
  for (const v of [1, 3, 5, 7]) {
    const state = await call("?at=" + v),
      plan = await call("/plan?at=" + v);
    for (const w of state.finding.strongest)
      for (const s of w.seams) a.ok(Math.abs(e.probability(s) - s.p) < 1e-12);
    archive[v] = { state, plan };
  }
  for (const key of ["T4", "T5"]) {
    const readings = archive[5].state.readings.map((r) =>
      r.test === key ? { ...r, answer: "blank" } : r,
    );
    archive[key + " blank"] = {
      finding: e.analyse(readings),
      plan: e.recommend({ budget: 1, readings }),
    };
  }
  const seen = new Set(),
    start = performance.now(),
    rows = brute(oracle(e.collection), e.collection.tests, 2, true, seen);
  const bruteMs = performance.now() - start;
  const exact = e.recommend({ budget: 2, readings: [] });
  archive.independent = { rows, states: seen.size, bruteMs, exact };
  const summary = () =>
    e
      .recommend({ budget: 4, readings: [] })
      .choices.map(({ branches, ...x }) => x);
  archive.original = summary();
  for (const t of e.collection.tests) t.patches = [t.id];
  archive.noOverlap = summary();
  fs.writeFileSync("evidence/study.json", JSON.stringify(archive, null, 2));
  console.log(
    "API seam predictions agree within 1e-12",
    bruteMs,
    seen.size,
    exact.states,
    archive.noOverlap,
  );
}
main();
