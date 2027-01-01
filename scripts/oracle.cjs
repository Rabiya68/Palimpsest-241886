// Independent row-path solver. No imports from the runtime.
function oracle(c, readings = []) {
  function paths(anchor) {
    const out = [];
    function walk(path, edge) {
      if (path.length === c.length) {
        if (edge === "$") out.push(path);
        return;
      }
      for (const f of c.fragments) {
        if (
          (!path.length && f.id !== anchor) ||
          path.some((x) => x.id === f.id) ||
          !f.slots.includes(path.length)
        )
          continue;
        for (const sign of f.turn ? ["+", "-"] : ["+"]) {
          const [l, r] = sign === "+" ? f.marks : [...f.marks].reverse();
          if (
            !path.length
              ? l !== "^"
              : "^$".includes(l) ||
                "^$".includes(edge) ||
                (l !== edge && l !== "?" && edge !== "?")
          )
            continue;
          walk([...path, { ...f, sign }], r);
        }
      }
    }
    walk([], "");
    return out;
  }
  const a = paths("A"),
    b = paths("B"),
    pool = [];
  for (const u of a)
    for (const v of b) {
      const row = [...u, ...v],
        ids = row.map((x) => x.id);
      if (new Set(ids).size !== ids.length) continue;
      function ask({ kind, a, b }) {
        const x = ids.indexOf(a),
          y = ids.indexOf(b),
          same = x < c.length === y < c.length;
        return kind === "upper"
          ? x < c.length
          : kind === "turned"
            ? row[x].sign === "-"
            : kind === "before"
              ? same && x < y
              : same;
      }
      if (
        new Set(c.cards.filter((x) => ask(x) !== x.yes).map((x) => x.box))
          .size > c.allowance
      )
        continue;
      const ans = Object.fromEntries(
        c.tests.map((t) => [t.id, ask(t) ? "yes" : "no"]),
      );
      if (
        readings.some((r) => r.answer !== "blank" && r.answer !== ans[r.test])
      )
        continue;
      pool.push({
        key: [u, v].map((l) => l.map((x) => x.id + x.sign).join(".")).join("/"),
        denial: ask({ kind: "same", a: "Q", b: "N" }),
        ans,
      });
    }
  return pool;
}
function brute(pool, tests, budget, blank = true, seen = new Set()) {
  seen.add(
    JSON.stringify([
      pool.map((x) => x.key),
      tests.map((t) => t.id),
      budget,
      blank,
    ]),
  );
  const n = pool.filter((x) => x.denial).length,
    p = n * (pool.length - n);
  const options = [{ id: "STOP", worst: p, mean: p, cost: 0 }];
  if (p)
    for (const t of tests.filter((t) => t.cost <= budget)) {
      const x = { id: t.id, worst: 0, mean: 0, cost: t.cost };
      for (const result of ["yes", "no", ...(blank ? ["blank"] : [])]) {
        const sub = pool.filter(
          (w) => result === "blank" || w.ans[t.id] === result,
        );
        if (!sub.length) continue;
        const weight =
          result === "blank"
            ? 1 / 5
            : (sub.length / pool.length) * (blank ? 4 / 5 : 1);
        const child = brute(
          sub,
          tests.filter((z) => z.patches.every((q) => !t.patches.includes(q))),
          budget - t.cost,
          blank && result !== "blank",
          seen,
        )[0];
        x.worst = Math.max(x.worst, child.worst);
        x.mean += weight * child.mean;
        x.cost += weight * child.cost;
      }
      options.push(x);
    }
  const cmp = (x) => (Math.abs(x) > 1e-9 ? x : 0);
  return options.sort(
    (a, b) =>
      a.worst - b.worst ||
      cmp(a.mean - b.mean) ||
      cmp(a.cost - b.cost) ||
      (a.id === "STOP" || (a.id < b.id && b.id !== "STOP") ? -1 : 1),
  );
}
module.exports = { oracle, brute };
if (require.main === module) {
  const events = JSON.parse(
      require("fs").readFileSync(process.argv[2], "utf8"),
    ),
    c = events[0].metadata.opening.collection;
  const active = new Map();
  for (const e of events) {
    const { action, test, answer } = e.command;
    if (["record", "revise"].includes(action))
      active.set(test, { test, answer });
    const pool = oracle(c, [...active.values()]),
      d = pool.filter((x) => x.denial).length;
    console.log(e.version, {
      physical: pool.length,
      denials: d,
      affirmations: pool.length - d,
      witness: pool[0]?.key,
    });
  }
}
