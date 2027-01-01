const { login } = require("./rehearsal.cjs"),
  { execFileSync: exec } = require("child_process"),
  assert = require("assert/strict");
async function main() {
  const token = await login("curator"),
    base = process.env.BASE_URL + "/api/folio/",
    id = "cache-" + Date.now();
  const docker = (...args) =>
    exec("docker", ["compose", ...args], { encoding: "utf8" });
  const sample = async (path, body) => {
    const start = performance.now(),
      r = await fetch(base + path, {
        headers: {
          Authorization: "Bearer " + token,
          "Content-Type": "application/json",
        },
        method: body ? "POST" : "GET",
        body: body && JSON.stringify(body),
      }),
      s = await r.json();
    console.log(
      path,
      r.status,
      r.headers.get("x-node"),
      r.headers.get("x-request-id"),
      s.version,
      s.phase,
      (performance.now() - start).toFixed(3),
      "ms",
    );
    assert(r.ok);
    return s;
  };
  const stats = () =>
    console.log(
      docker("exec", "-T", "cache", "redis-cli", "info", "stats")
        .split("\n")
        .filter((x) => x.includes("keyspace_"))
        .join(" "),
    );
  stats();
  await sample(id);
  stats();
  await sample(id);
  stats();
  const cmd = { version: 0, key: "initial", action: "open" };
  await sample(id, cmd);
  assert.equal((await sample(id)).version, 1);
  stats();
  for (let i = 0; i < 5; i++) {
    await sample(id + "?at=0");
    assert.equal((await sample("hearing?at=7")).phase, "Published");
  }
  for (let i = 0; i < 6; i++) await sample("hearing?at=7");
  try {
    docker("stop", "cache");
    await sample(id + "-offline", cmd);
    assert.equal((await sample(id + "-offline")).phase, "Study");
  } finally {
    docker("start", "cache");
  }
}
main();
