import { readFileSync } from "node:fs";
type Strip = {
  id: string;
  words: string;
  slots: number[];
  marks: string;
  ink: number;
  fibres: number;
  level: number;
  turn: boolean;
};
type Fact = { kind: string; a: string; b: string };
type Probe = Fact & { id: string; cost: number; patches: string[] };
type Collection = {
  name: string;
  length: number;
  budget: number;
  allowance: number;
  fragments: Strip[];
  cards: (Fact & { box: string; yes: boolean })[];
  tests: Probe[];
};
export type Reading = { test: string; answer: string; revision: number };
export type Position = {
  pending?: string;
  budget: number;
  readings: Reading[];
};
const load = (name: string) =>
  process.env.FROZEN_INPUT
    ? JSON.parse(readFileSync(process.env.FROZEN_INPUT, "utf8"))[
        name === "model" ? "model" : "collection"
      ]
    : JSON.parse(readFileSync("data/" + name + ".json", "utf8"));
export const collection: Collection = load(
  process.env.COLLECTION === "ash" ? "ash" : "flood",
);
export const model = load("model");
export function probability(s: { ink: number; fibres: number; gap: number }) {
  const z = [1, s.ink / 100, s.fibres / 100, s.gap / 25].reduce(
    (n, x, i) => n + x * model.w[i],
    0,
  );
  return Math.min(1 - 1e-9, Math.max(1e-9, 1 / (1 + Math.exp(-z))));
}
type Tile = Strip & { reverse: boolean; left: string; right: string };
type Rows = Tile[][];
export function holds(rows: Rows, rule: Fact) {
  const a = rows.findIndex((row) => row.some((t) => t.id === rule.a));
  const b = rows.findIndex((row) => row.some((t) => t.id === rule.b));
  switch (rule.kind) {
    case "upper":
      return a === 0;
    case "same":
      return a === b;
    case "turned":
      return rows[a].some((t) => t.id === rule.a && t.reverse);
    case "before":
      return (
        a === b &&
        rows.flat().findIndex((t) => t.id === rule.a) <
          rows.flat().findIndex((t) => t.id === rule.b)
      );
    default:
      return false;
  }
}
export const join = (left: string, right: string) =>
  !/[\^$]/.test(left + right) &&
  (left === "?" || right === "?" || left === right);
function edge(a: Tile, b: Tile) {
  const x = {
    ink: 100 - Math.abs(a.ink - b.ink),
    fibres: 100 - Math.abs(a.fibres - b.fibres),
    gap: Math.abs(a.level - b.level),
  };
  return { from: a.id, to: b.id, ...x, p: probability(x) };
}
function describe(rows: Rows) {
  const errors = collection.cards.filter((c) => holds(rows, c) !== c.yes);
  const rejected = [...new Set(errors.map((c) => c.box))];
  const seams = rows.flatMap((row) =>
    row.slice(1).map((b, i) => edge(row[i], b)),
  );
  const names = rows.map((row) =>
    row.map((t) => t.id + (t.reverse ? "-" : "+")),
  );
  const key = names.map((row) => row.join(".")).join("/");
  const score = seams.reduce((n, e) => n + Math.log(Math.max(e.p, 1e-9)), 0);
  const denied = holds(rows, { kind: "same", a: "Q", b: "N" });
  return {
    key,
    names,
    denied,
    rejected,
    disagreements: Object.fromEntries(
      rejected.map((b) => [b, errors.filter((e) => e.box === b)]),
    ),
    score,
    seams,
    lines: rows.map((r) => r.map((t) => t.words).join(" ")),
    answers: Object.fromEntries(
      collection.tests.map((t) => [t.id, holds(rows, t) ? "yes" : "no"]),
    ),
  };
}
type World = ReturnType<typeof describe>;
function enumerate(limit = collection.allowance) {
  const out: World[] = [];
  const size = collection.length;
  const used = new Set<string>(),
    rows: Rows = [[], []];
  function visit(n: number) {
    if (n === 2 * size) {
      const w = describe(rows);
      if (w.rejected.length <= limit) out.push(w);
      return;
    }
    const col = n % size,
      r = Math.floor(n / size),
      line = rows[r];
    for (const s of collection.fragments) {
      if (
        used.has(s.id) ||
        !s.slots.includes(col) ||
        (col === 0 && s.id !== (r === 0 ? "A" : "B"))
      )
        continue;
      for (const reverse of s.turn ? [false, true] : [false]) {
        const left = s.marks[reverse ? 1 : 0],
          right = s.marks[reverse ? 0 : 1];
        if (col && !join(line[col - 1].right, left)) continue;
        if ((!col && left !== "^") || (col === size - 1 && right !== "$"))
          continue;
        line.push({ ...s, reverse, left, right });
        used.add(s.id);
        visit(n + 1);
        used.delete(s.id);
        line.pop();
      }
    }
  }
  visit(0);
  return out.sort((a, b) => b.score - a.score || ascii(a.key, b.key));
}
const ascii = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
export function validate(c: Collection) {
  const n = c.length,
    ids = new Set(c.fragments.map((t) => t.id)),
    range = (x: number, m: number) => Number.isInteger(x) && x >= 0 && x <= m,
    valid = (x: string) => typeof x === "string" && /^[A-Za-z0-9_]+$/.test(x);
  if (
    !c.name ||
    !range(n, 7) ||
    n < 4 ||
    !range(c.budget, 6) ||
    !range(c.allowance, 12) ||
    c.fragments.length !== 2 * n ||
    ids.size !== 2 * n ||
    !["A", "B", "Q", "N", "W"].every((x) => ids.has(x)) ||
    c.cards.length > 12 ||
    c.tests.length > 10 ||
    new Set(c.tests.map((t) => t.id)).size !== c.tests.length
  )
    throw Error("Invalid collection dimensions or identifiers");
  for (const t of c.fragments)
    if (
      !valid(t.id) ||
      typeof t.words !== "string" ||
      !t.words.trim() ||
      typeof t.turn !== "boolean" ||
      typeof t.marks !== "string" ||
      t.marks.length !== 2 ||
      !t.slots.length ||
      !t.slots.every((i) => range(i, n - 1)) ||
      ![t.ink, t.fibres, t.level].every(
        (x, i) => Number.isFinite(x) && x >= 0 && x <= (i === 2 ? 25 : 100),
      )
    )
      throw Error("Bad strip " + t.id);
  for (const r of [...c.tests, ...c.cards])
    if (
      !ids.has(r.a) ||
      !(
        ["upper", "turned"].includes(r.kind) ||
        (["same", "before"].includes(r.kind) && ids.has(r.b))
      )
    )
      throw Error("Invalid claim");
  for (const t of c.tests)
    if (
      !valid(t.id) ||
      t.id === "STOP" ||
      !Number.isSafeInteger(t.cost) ||
      t.cost < 1 ||
      !t.patches.length ||
      !t.patches.every((p) => typeof p === "string" && p.trim())
    )
      throw Error("Bad inspection");
  for (const a of c.cards)
    if (typeof a.box !== "string" || !a.box || typeof a.yes !== "boolean")
      throw Error("Invalid card");
}
validate(collection);
export const revision = (v: unknown) =>
  require("crypto")
    .createHash("sha256")
    .update(JSON.stringify(v))
    .digest("hex");
export const identity = {
  collectionRevision: revision(collection),
  modelRevision: model.version,
  modelHash: revision(model),
};
const worlds = enumerate();
function survivors(readings: Reading[], base = worlds) {
  return base.filter((w) =>
    readings.every(
      (r) => r.answer === "blank" || w.answers[r.test] === r.answer,
    ),
  );
}
export function inspect(key: string, readings: Reading[]) {
  return survivors(readings).find((w) => w.key === key) ?? null;
}
function counts(pool: World[]) {
  const negative = pool.filter((w) => w.denied).length;
  return {
    negative,
    positive: pool.length - negative,
    pairs: negative * (pool.length - negative),
  };
}
export function analyse(readings: Reading[], limit = collection.allowance) {
  const base = limit === collection.allowance ? worlds : enumerate(limit);
  const pool = survivors(readings, base);
  const { negative, positive, pairs } = counts(pool);
  const verdict = !pool.length
    ? "Conflict"
    : !negative
      ? "Affirmed"
      : !positive
        ? "Denied"
        : "Disputed";
  const sample = pool.slice(0, 12);
  const weights = pool.map((w) => Math.exp(w.score - (pool[0]?.score || 0)));
  const mass = weights.reduce((a, b) => a + b, 0);
  return {
    ...identity,
    verdict,
    transcriptions: new Set(pool.map((w) => JSON.stringify(w.lines))).size,
    proof: verdict === "Disputed" ? null : minimum(readings, base, verdict),
    strongest: [pool.find((w) => w.denied), pool.find((w) => !w.denied)].filter(
      Boolean,
    ),
    constant: {
      confidence: pool.length ? negative / pool.length : null,
      top: pool
        .map((w) => w.key)
        .sort()
        .slice(0, 5),
      score: pool.length
        ? 2 * (collection.length - 1) * Math.log(model.constant)
        : null,
    },
    negative,
    positive,
    pairs,
    total: pool.length,
    confidence: mass
      ? weights.filter((_, i) => pool[i].denied).reduce((a, b) => a + b, 0) /
        mass
      : null,
    candidates: sample.map(({ key, score, denied, lines }) => ({
      key,
      score,
      denied,
      lines,
    })),
    contrast: pool.find((w) => w.denied !== pool[0].denied)?.key,
  };
}
export function remaining(s: Position) {
  const used = collection.tests.filter(
    (t) => s.pending === t.id || s.readings.some((r) => r.test === t.id),
  );
  const patches = used.flatMap((t) => t.patches);
  return collection.tests.filter(
    (t) =>
      t.cost <= s.budget &&
      !s.readings.some((r) => r.test === t.id) &&
      !t.patches.some((p) => patches.includes(p)),
  );
}
function minimum(rs: Reading[], base: World[], verdict: string) {
  const active = rs
    .filter((r) => r.answer !== "blank")
    .sort((a, b) => ascii(a.test, b.test));
  const subsets = Array.from({ length: 2 ** active.length }, (_, mask) =>
    active.filter((_, i) => mask & (1 << i)),
  ).sort(
    (a, b) =>
      a.length - b.length ||
      ascii(
        JSON.stringify(a.map((r) => r.test)),
        JSON.stringify(b.map((r) => r.test)),
      ),
  );
  const checks = subsets.map((group) => {
    const p = counts(survivors(group, base)),
      restored = survivors(
        active.filter((x) => !group.includes(x)),
        base,
      ).length;
    return { ids: group.map((r) => r.test), ...p, restored };
  });
  return {
    minimum: checks.find((x) =>
      verdict === "Conflict"
        ? !(x.negative + x.positive)
        : verdict === "Denied"
          ? !x.positive
          : !x.negative,
    )?.ids,
    withdraw:
      verdict === "Conflict"
        ? (checks.find((x) => x.restored)?.ids ?? null)
        : undefined,
    checks,
  };
}
type Choice = {
  id: string;
  worst: number;
  mean: number;
  cost: number;
  branches: any[];
};
export function recommend(s: Position, cheap = false) {
  const cache = new Map<string, Choice[]>(),
    start = performance.now();
  function solve(
    pool: World[],
    tests: Probe[],
    credits: number,
    blank: boolean,
    yes: number,
    no: number,
    depth: number,
  ): Choice[] {
    const key = [
      yes,
      no,
      credits,
      +blank,
      tests.map((t) => t.id).join(","),
      Math.min(depth, 2),
    ].join(":");
    const known = cache.get(key);
    if (known) return known;
    const { pairs } = counts(pool);
    const out: Choice[] = pool.length
      ? [{ id: "STOP", worst: pairs, mean: pairs, cost: 0, branches: [] }]
      : [];
    if (pairs)
      for (const t of tests) {
        if (t.cost > credits) continue;
        const rest = tests.filter(
            (u) => !t.patches.some((p) => u.patches.includes(p)),
          ),
          bit = 1 << collection.tests.indexOf(t);
        const option: Choice = {
          id: t.id,
          worst: 0,
          mean: 0,
          cost: t.cost,
          branches: [],
        };
        for (const answer of blank ? ["yes", "no", "blank"] : ["yes", "no"]) {
          const next =
            answer === "blank"
              ? pool
              : pool.filter((w) => w.answers[t.id] === answer);
          if (!next.length) continue;
          const prob =
            answer === "blank"
              ? 0.2
              : ((blank ? 0.8 : 1) * next.length) / pool.length;
          const best = solve(
            next,
            rest,
            credits - t.cost,
            blank && answer !== "blank",
            answer === "yes" ? yes | bit : yes,
            answer === "no" ? no | bit : no,
            depth + 1,
          )[0];
          option.worst = Math.max(option.worst, best.worst);
          option.mean += prob * best.mean;
          option.cost += prob * best.cost;
          if (depth < 2)
            option.branches.push({
              answer,
              size: next.length,
              prob,
              credits: credits - t.cost,
              pairs: best.worst,
              next: best,
            });
        }
        out.push(option);
      }
    const diff = (x: number) => (Math.abs(x) <= 1e-9 ? 0 : x);
    const price = (id: string) =>
      tests.find((t) => t.id === id)?.cost ?? Infinity;
    out.sort((a, b) =>
      cheap
        ? price(a.id) - price(b.id) || ascii(a.id, b.id)
        : a.worst - b.worst ||
          diff(a.mean - b.mean) ||
          diff(a.cost - b.cost) ||
          (a.id === "STOP" ? -1 : b.id === "STOP" ? 1 : ascii(a.id, b.id)),
    );
    cache.set(key, out);
    return out;
  }
  const choices = s.pending
    ? []
    : solve(
        survivors(s.readings),
        remaining(s),
        s.budget,
        !s.readings.some((r) => r.answer === "blank"),
        0,
        0,
        0,
      );
  return { choices, states: cache.size, ms: performance.now() - start };
}
