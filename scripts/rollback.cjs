// Only creates a disposable project named for 241886. The main stack stays running.
const { execFileSync: run } = require("child_process"),
  a = require("assert/strict");
const project = "rollback241886" + Date.now();
process.env.EDGE_PORT = "18889";
process.env.BASE_URL = "http://127.0.0.1:18889";
const { field, login, request } = require("./rehearsal.cjs");
function compose(...args) {
  run("docker", ["compose", "-p", project, ...args], {
    stdio: ["ignore", "pipe", "pipe"],
  });
}
async function start(image) {
  process.env.IMAGE = image;
  compose("up", "-d", "--wait", "--no-build", "edge");
  compose("exec", "-T", "edge", "nginx", "-s", "reload");
  let h;
  for (let i = 0; i < 15 && !h; i++) {
    await new Promise((r) => setTimeout(r, 750));
    try {
      const r = await fetch(process.env.BASE_URL + "/health", {
        headers: { Connection: "close" },
      });
      if (r.ok) h = await r.json();
    } catch {}
  }
  a(h?.ok);
  console.log(project, image, h.release, h.node);
  return h.release;
}
async function main() {
  const stable = process.env.IMAGE,
    prior = process.env.ROLLBACK_IMAGE;
  a(prior && stable && prior !== stable);
  try {
    const good = await start(stable);
    const events = await field(require("../data/hearing.json"), "rollback");
    const rejected = await start(prior);
    a.notEqual(rejected, good);
    console.log(
      "Failed release gate. Expected",
      good,
      "but received",
      rejected,
    );
    a.equal(await start(stable), good);
    const again = await request(
      "api/folio/rollback/events",
      await login("historian"),
    );
    a.deepEqual(again, events);
    console.log(
      "PASS restored image with identical",
      again.length,
      "journal entries, final phase",
      again.at(-1).snapshot.phase,
    );
  } finally {
    compose("down", "-v");
  }
}
main();
