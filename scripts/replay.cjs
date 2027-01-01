const fs = require("fs"),
  assert = require("assert/strict");
const events = JSON.parse(fs.readFileSync(process.argv[2], "utf8")),
  at = Number(process.argv[3] ?? events.length);
if (!Number.isInteger(at) || at < 0 || at > events.length)
  throw Error("Unknown decision");
const input = events[0]?.metadata?.opening;
const dir = fs.mkdtempSync(
  require("path").join(require("os").tmpdir(), "folio-"),
);
if (input) {
  process.env.FROZEN_INPUT = dir + "/opening.json";
  fs.writeFileSync(process.env.FROZEN_INPUT, JSON.stringify(input));
}
const { opening, view, decide } = require("../dist/folio"),
  { identity } = require("../dist/evidence");
if (input) fs.unlinkSync(process.env.FROZEN_INPUT);
fs.rmdirSync(dir);
let s = opening();
const clean = (x) => JSON.parse(JSON.stringify(x));
for (const e of events.slice(0, at)) {
  try {
    assert.equal(e.version, s.version + 1);
    assert.equal(e.key, e.command.key);
    assert.equal(e.folio, events[0].folio);
    s = Object.assign(decide(s, e.command, e.actor), identity);
    assert.deepEqual(clean(s), e.snapshot);
    assert.deepEqual(clean({ id: e.folio, ...view(s) }), e.metadata.response);
  } catch (err) {
    throw Error("First divergence at v" + (events.indexOf(e) + 1), {
      cause: err,
    });
  }
}
console.log(
  JSON.stringify({ verified: at, id: events[0]?.folio, ...view(s) }, null, 2),
);
