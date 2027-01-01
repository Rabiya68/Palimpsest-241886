const a = require("node:assert/strict"),
  { login } = require("./rehearsal.cjs");
async function verify() {
  const root = process.env.BASE_URL + "/api/folio/race-" + Date.now(),
    u = await login("curator"),
    v = await login("examiner");
  const call = async (token, body, suffix = "") => {
    const r = await fetch(root + suffix, {
      headers: {
        Authorization: "Bearer " + token,
        "Content-Type": "application/json",
      },
      method: body ? "POST" : "GET",
      body: body && JSON.stringify(body),
    });
    console.log(
      r.status,
      r.headers.get("x-node"),
      r.headers.get("x-request-id"),
      body?.key || suffix,
    );
    return { code: r.status, data: await r.json() };
  };
  const x = { version: 0, key: "a", action: "open" },
    y = { ...x, key: "b" };
  a.equal((await call("")).code, 401);
  a.equal((await call(v, x)).code, 403);
  a.equal((await call(u, { ...x, extra: 1 })).code, 400);
  a.equal((await call(u, { ...x, answer: "yes" })).code, 400);
  const results = await Promise.all([call(u, x), call(u, y)]);
  a.deepEqual(results.map((z) => z.code).sort(), [201, 409]);
  const i = results.findIndex((z) => z.code === 201);
  const t = { version: 1, key: "auth", action: "authorise", test: "T4" };
  a.equal((await call(u, t)).data.budget, 3);
  a.equal((await call(u, { ...t, test: "T3" })).code, 409);
  a.deepEqual((await call(u, [x, y][i])).data, results[i].data);
  a.equal((await call(u, null, "?at=0")).data.phase, "Sealed");
  a.equal((await call(u, null, "?at=3")).code, 400);
  a.equal((await call(u)).data.version, 2);
  a.equal((await call(u, null, "/events")).data.length, 2);
  console.log(
    "PASS authentication, role, fields, race, duplicate identity, version, journal",
  );
}
verify();
