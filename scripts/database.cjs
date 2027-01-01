const { execFileSync: run, spawn } = require("child_process"),
  fs = require("fs"),
  assert = require("assert/strict");
const docker = (args, input) =>
  run("docker", args, { input, maxBuffer: 30000000 });
const exec = (name, ...args) => [
  "compose",
  ...(name ? ["-p", name] : []),
  "exec",
  "-T",
  "db",
  ...args,
];
const sql = (name, q) =>
  docker(
    exec(name, "psql", "-U", "evidence", "-v", "ON_ERROR_STOP=1", "-At"),
    q,
  ).toString();
async function main() {
  const restore = "r241886restore" + Date.now();
  const backup = docker(
    exec(null, "pg_dump", "-U", "evidence", "--no-owner", "-Fc", "evidence"),
  );
  console.log("Backup bytes", backup.length, "restore project", restore);
  docker(["compose", "-p", restore, "up", "-d", "--wait", "db"]);
  try {
    docker(
      exec(
        restore,
        "pg_restore",
        "--clean",
        "--if-exists",
        "-e",
        "-U",
        "evidence",
        "-d",
        "evidence",
      ),
      backup,
    );
    console.log("Restored", sql(restore, "SELECT count(*) FROM decision"));
    console.log(
      "Repeat migration",
      sql(restore, fs.readFileSync("ops/002.sql")),
    );
    const q =
      "SELECT json_agg(json_build_object('folio',folio,'key',key,'actor',actor,'version',version,'command',command::json,'snapshot',snapshot::json,'metadata',metadata::json) ORDER BY version) FROM decision WHERE folio='hearing'";
    const rows = sql(restore, q);
    assert.equal(rows, sql(null, q));
    fs.writeFileSync("evidence/restored.json", rows);
    const replay = JSON.parse(
      run(process.execPath, ["scripts/replay.cjs", "evidence/restored.json"]),
    );
    console.log(
      "Backup replay",
      replay.verified,
      replay.phase,
      replay.finding.verdict,
    );
    const lock = "SELECT pg_advisory_xact_lock(hashtext('hearing'));";
    const child = spawn(
      "docker",
      exec(
        restore,
        "psql",
        "-U",
        "evidence",
        "-At",
        "-c",
        "begin;" + lock + "SELECT pg_sleep(5);commit;",
      ),
    );
    await new Promise((r) => setTimeout(r, 1100));
    const time = Date.now();
    console.log(
      "Independent folio",
      sql(
        restore,
        "set lock_timeout='600ms'; select pg_advisory_xact_lock(hashtext('appeal'));select 'progress';",
      ),
    );
    let bounded = false;
    try {
      sql(restore, "set lock_timeout='600ms';" + lock);
    } catch (e) {
      bounded = e.stderr.toString().includes("lock timeout");
      console.log(
        "Bounded wait including Docker calls",
        Date.now() - time,
        e.stderr.toString(),
      );
    }
    assert(bounded);
    try {
      sql(restore, "UPDATE decision SET actor='curator' WHERE folio='hearing'");
    } catch (e) {
      console.log("Edit rejected", e.stderr.toString());
    }
    console.log(
      sql(
        restore,
        `CREATE TEMP TABLE large_history (LIKE decision INCLUDING INDEXES);
INSERT INTO large_history(seq,folio,version,actor,key,command,snapshot,at)
SELECT i, 's'||((i-1)/50),1+((i-1)%50),'curator','k'||i,'{}','{}','synthetic' FROM generate_series(1,100000) i;
ANALYZE large_history;
EXPLAIN (ANALYZE,BUFFERS) SELECT snapshot FROM large_history WHERE folio='s182' AND version=30;`,
      ),
    );
  } finally {
    docker(["compose", "-p", restore, "down", "-v"]);
  }
}
main();
