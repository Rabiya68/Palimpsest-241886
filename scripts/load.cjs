const { login, request } = require("./rehearsal.cjs"),
  fs = require("fs"),
  os = require("os");
const interrupted = process.argv[2] === "lost",
  tag = process.argv[2] || "healthy",
  prefix = tag + "-" + Date.now() + "-",
  base = process.env.BASE_URL;
async function main() {
  const token = await login("curator"),
    raw = [],
    journal = [],
    fault = {};
  const path = (i) => "api/folio/" + prefix + i;
  const op = async (i) => {
    const write = i % 10 === 0,
      folio = write ? i / 10 : i % 100,
      key = "k" + folio,
      cmd = { action: "open", version: 0, key };
    const t = performance.now(),
      time = new Date().toISOString();
    try {
      const r = await fetch(base + "/" + path(folio), {
        method: write ? "POST" : "GET",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + token,
        },
        body: write ? JSON.stringify(cmd) : undefined,
        signal: AbortSignal.timeout(6000),
      });
      await r.arrayBuffer();
      raw.push({
        i,
        write,
        folio,
        time,
        ms: performance.now() - t,
        node: r.headers.get("x-node"),
        request: r.headers.get("x-request-id"),
        status: r.status,
      });
    } catch (e) {
      raw.push({
        i,
        write,
        folio,
        time,
        ms: performance.now() - t,
        status: e.name,
      });
    }
  };
  for (let i = 0; i < 100; i++) await request(path(i), token);
  if (interrupted) {
    fault.start = new Date();
    require("child_process").execFileSync("docker", [
      "compose",
      "stop",
      "-t",
      "1",
      "west",
    ]);
    fault.down = new Date();
  }
  const start = performance.now();
  await Promise.all(
    Array.from({ length: 20 }, async (_, i) => {
      for (let j = i; j < 1000; j += 20) await op(j);
    }),
  );
  const seconds = (performance.now() - start) / 1000;
  for (let i = 0; i < 100; i++) {
    const events = await request(path(i) + "/events", token);
    journal.push({
      i,
      keys: events.map((x) => x.key),
      trace: events[0]?.metadata.request,
    });
  }
  if (interrupted) {
    await new Promise((r) => setTimeout(r, 21000));
    fault.alerts = (
      await (
        await fetch(
          "http://127.0.0.1:" + process.env.PROM_PORT + "/api/v1/alerts",
        )
      ).json()
    ).data.alerts;
    require("child_process").execFileSync("docker", [
      "compose",
      "start",
      "west",
    ]);
    let nodes = new Set();
    for (let i = 0; i < 40 && nodes.size < 2; i++) {
      await new Promise((r) => setTimeout(r, 500));
      const r = await fetch(base + "/health");
      if (r.ok) nodes.add(r.headers.get("x-node"));
    }
    fault.recovered = new Date();
    fault.nodes = [...nodes];
    fault.seconds = (fault.recovered - fault.down) / 1000;
  }
  const good = raw.filter((x) => x.status >= 200 && x.status < 300),
    read = good
      .filter((x) => !x.write)
      .map((x) => x.ms)
      .sort((a, b) => a - b);
  const summary = {
    seed: 241886,
    prefix,
    cpu: os.cpus()[0].model,
    threads: os.cpus().length,
    ramGB: os.totalmem() / 2 ** 30,
    seconds,
    throughput: 1000 / seconds,
    reads: read.length,
    p50: read[Math.ceil(read.length * 0.5) - 1],
    p95: read[Math.ceil(read.length * 0.95) - 1],
    failed: 1000 - good.length,
    timeouts: raw.filter((x) => x.status === "TimeoutError").length,
    byNode: raw.reduce((a, x) => {
      a[x.node] = (a[x.node] || 0) + 1;
      return a;
    }, {}),
    unmatched: journal.filter(
      (x) => x.keys.length !== 1 || x.keys[0] !== "k" + x.i,
    ),
    fault,
  };
  fs.mkdirSync("evidence", { recursive: true });
  fs.writeFileSync(
    "evidence/" + tag + ".json",
    JSON.stringify({ summary, journal, raw }, null, 2),
  );
  console.log(summary);
}
main();
