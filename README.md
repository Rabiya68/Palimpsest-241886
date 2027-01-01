# Palimpsest — Rabiya 241886

Air University CS 301 L, BSCS-5C, Group 2. Use this release only with the supplied fictional records. The private repository is https://github.com/Rabiya68/Palimpsest-241886 and the release tag is v1.0.0. The application runs without a GitHub login from this source directory.

## Clean launch in PowerShell

Use Docker Desktop in Linux container mode, Compose v2, Node 22.12+ in the 22 series or Node 24, and npm. Use an empty directory and extract the submission. From the folder containing package.json run the following. For an authenticated Git clone, first check out v1.0.0. The database stays on the private Compose network.

    npm.cmd ci
    npm.cmd run check
    npm.cmd run build
    npm.cmd test
    node scripts/setup.cjs
    docker build --build-arg REVISION=v1.0.0 -t palimpsest:r241886 .
    docker compose up -d --no-build --wait
    Invoke-RestMethod http://127.0.0.1:18886/health
    node --env-file=.env scripts/field.cjs data/hearing.json hearing
    node scripts/replay.cjs exports/hearing.json 3
    node scripts/replay.cjs exports/hearing.json
    node scripts/oracle.cjs exports/hearing.json
    node --env-file=.env scripts/integration.cjs

Run setup once per installation. It creates a private .env with random local passwords and port settings. Keep it outside source control and submissions. On the prepared workstation the services are already running and hearing and appeal already exist. Choose fresh IDs for repeat runs. If a proxy is recreated after replacing replicas, reload with docker compose exec -T edge nginx -s reload. The database initialises from ops/schema.sql then ops/002.sql. For an existing starter database back it up and run Get-Content ops/002.sql -Raw | docker compose exec -T db psql -U evidence -v ON_ERROR_STOP=1 before rollout. Legacy rows without opening metadata require their original collection and model.

Open http://127.0.0.1:18886/#/lab?folio=demo in three private browser profiles. Choose curator, examiner or historian and use the corresponding local role password from .env. The curator opens a new folio, uses T4 and waits for the examiner to record yes. Repeat T5 with no. Submit, then publish as historian. Expect Affirmed, four physical orders and one text pair. Use the Ledger to export JSON or print. At http://127.0.0.1:18886/#/?folio=hearing&at=1 open the opposing reading and inspect Δ. Select any word with Tab and Enter. Exchange or reverse strips and check the draft. Use the browser print dialog on Ledger for the finding.

## Second configuration

    $env:COLLECTION="ash"
    $env:EDGE_PORT="18887"
    docker compose -p r241886ash up -d --no-build --wait edge
    $env:BASE_URL="http://127.0.0.1:18887"
    node --env-file=.env scripts/field.cjs data/appeal.json appeal
    node scripts/replay.cjs exports/appeal.json 7
    node scripts/replay.cjs exports/appeal.json 8
    node scripts/oracle.cjs exports/appeal.json

The separate project creates its own database and cache. Open http://127.0.0.1:18887/#/ledger?folio=appeal&at=7 and select v8. Expect Conflict then Affirmed. Open a new PowerShell session for subsequent Flood work. Run docker compose -p r241886ash stop and docker compose stop to pause only these projects. Keep the volumes.

## Repeatable checks

- Run npm.cmd run train then npm.cmd run evaluate. Training rewrites data/model.json deterministically from the supplied archive. Run node --env-file=.env scripts/study.cjs after the named hearing for all versions, blank comparisons, a smaller independent policy and the shared-patch experiment.
- For the Chrome checks install Playwright outside the source with npm.cmd install --prefix ../browser-tools playwright then set $env:NODE_PATH=(Resolve-Path ../browser-tools/node_modules).Path. Run node --env-file=.env scripts/browser.cjs with both stacks running and Chrome installed. Run node --env-file=.env scripts/dashboard.cjs for Grafana. Grafana uses admin with the generated password at http://127.0.0.1:13886 and Prometheus is local on port 19886.
- In the isolated lab only, run node --env-file=.env scripts/cache.cjs and node scripts/database.cjs. The first temporarily stops the project's Redis. The second restores into a fresh temporary project and cleans up that copy. Run node --env-file=.env scripts/load.cjs healthy then node --env-file=.env scripts/load.cjs lost. The second temporarily stops west. If interrupted, run docker compose start west. Raw measurements are written under evidence. Preserve the submitted evidence separately before repeating.
- For a rollback drill build a second tagged image with docker build --build-arg REVISION=deliberate-mismatch -t palimpsest:r241886-mismatch . then set $env:ROLLBACK_IMAGE="palimpsest:r241886-mismatch" and run node --env-file=.env scripts/rollback.cjs. It checks the wrong release identity and restores the prior working image on port 18889 in a disposable project.
- To change the assessment input edit a copy of data/flood.json within the specified limits and rebuild under a new image tag, project name and ports. Existing folios reject a different data or model identity. Use archived JSON for offline reproduction.
- Optional single-process smoke profile uses npm.cmd start after build on port 3000. It has a local SQLite file and is excluded from deployment testing.

See OPERATIONS.md for API details, incident analysis and release controls, BOARD.md for acceptance criteria and WORK.md for review and AI assistance.
