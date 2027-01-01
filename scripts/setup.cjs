const key = () => require("node:crypto").randomBytes(24).toString("hex");
const vars = [
  "JWT_SECRET",
  "DB_PASSWORD",
  "CURATOR_PASSWORD",
  "EXAMINER_PASSWORD",
  "HISTORIAN_PASSWORD",
  "GRAFANA_PASSWORD",
];
require("node:fs").writeFileSync(
  ".env",
  vars.map((v) => v + "=" + key()).join("\n") + "\n",
  { flag: "wx", mode: 0o600 },
);
if (!process.env.GITHUB_ACTIONS)
  require("node:fs").appendFileSync(
    ".env",
    [
      "COMPOSE_PROJECT_NAME=r241886",
      "IMAGE=palimpsest:r241886",
      "EDGE_PORT=18886",
      "PROM_PORT=19886",
      "GRAF_PORT=13886",
      "BASE_URL=http://127.0.0.1:18886",
      "ASH_URL=http://127.0.0.1:18887",
      "",
    ].join("\n"),
  );
console.log("Local credentials created in .env");
