import React, {
  useState,
  useEffect,
  useMemo,
  createContext,
  useContext,
} from "react";
import { createRoot } from "react-dom/client";
import {
  HashRouter,
  useLocation,
  useNavigate,
  Routes,
  Route,
  NavLink,
} from "react-router-dom";
import { Provider, useSelector, useDispatch } from "react-redux";
import { configureStore, createSlice } from "@reduxjs/toolkit";
import "bootstrap/dist/css/bootstrap.min.css";
import "./style.css";
const api = async (path, body) => {
  const r = await fetch("/" + path, {
    method: body ? "POST" : "GET",
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + sessionStorage.token,
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (r.status === 401 && path !== "login") {
    sessionStorage.clear();
    sessionStorage.expired = "1";
    location.reload();
    throw Error("Session expired");
  }
  const data = await r.json().catch(() => ({
    message: "Disconnected. Retry when the service returns.",
  }));
  if (!r.ok)
    throw Object.assign(Error(data.message || r.statusText), {
      status: r.status,
    });
  return data;
};
const selection = createSlice({
  name: "selection",
  initialState: [],
  reducers: {
    toggle: (list, { payload: s }) =>
      list.includes(s) ? list.filter((i) => i !== s) : [...list, s],
    set: (_, a) => a.payload,
  },
});
const store = configureStore({ reducer: selection.reducer });
const Folio = createContext(null);
const pct = (n) => (100 * n).toFixed(1) + "%";
function useFolio(id, at) {
  const [folio, set] = useState(null),
    [error, fail] = useState("");
  const refresh = () =>
    api("api/folio/" + id + (at === null ? "" : "?at=" + at))
      .then((s) => {
        set((old) => (old && old.version > s.version ? old : s));
        fail("");
      })
      .catch((e) => fail("Disconnected or unavailable · " + e.message));
  useEffect(() => {
    set(null);
    refresh();
    if (at !== null) return;
    const t = setInterval(refresh, 5000);
    return () => clearInterval(t);
  }, [id]);
  return { folio, error, refresh, set };
}
function Login({ enter }) {
  const [name, user] = useState("curator"),
    [password, pass] = useState(""),
    [error, msg] = useState("");
  async function login(e) {
    e.preventDefault();
    try {
      const info = await api("login", { name, password });
      delete sessionStorage.expired;
      sessionStorage.token = info.token;
      sessionStorage.role = info.role;
      enter(info.role);
    } catch (x) {
      msg(x.message);
    }
  }
  return (
    <main className="container auth">
      <small>ROYAL ARCHIVE / THE TWO DEPOSITIONS</small>
      <h1>Palimpsest</h1>
      <p>One word survives. Which account did it belong to?</p>
      {sessionStorage.expired && (
        <p role="alert">Session expired. Sign in again.</p>
      )}
      <form onSubmit={login}>
        <label>
          Console
          <select value={name} onChange={(e) => user(e.target.value)}>
            {["curator", "examiner", "historian"].map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
        <label>
          Password
          <input
            required
            type="password"
            value={password}
            onChange={(e) => pass(e.target.value)}
          />
        </label>
        <button>Sign in</button>
        <p role="alert">{error}</p>
      </form>
    </main>
  );
}
const fact = (r) =>
  r.kind === "upper"
    ? r.a + " in Dawn"
    : r.kind === "turned"
      ? r.a + " turned"
      : r.a + (r.kind === "same" ? " with " : " precedes ") + r.b;
function Finding({ f }) {
  return (
    <section className="metrics">
      <div>
        <small>Archive finding</small>
        <strong>{f.verdict}</strong>
      </div>
      <div>
        <small>Physical orders</small>
        <strong>{f.total}</strong>
      </div>
      <div>
        <small>Denied / affirmed</small>
        <strong>
          {f.negative} / {f.positive}
        </strong>
      </div>
      <div>
        <small>Denial weight</small>
        <strong>{f.confidence == null ? "—" : pct(f.confidence)}</strong>
      </div>
      <div>
        <small>Text pairs</small>
        <strong>{f.transcriptions}</strong>
      </div>
      <div>
        <small>Opposing pairs</small>
        <strong>{f.pairs}</strong>
      </div>
    </section>
  );
}
function Proof({ f }) {
  return (
    <>
      {f.proof && (
        <div className="paper">
          <b>
            Minimum evidence ·{" "}
            {f.proof.minimum.join(", ") || "Opening rules alone"}
          </b>
          {f.verdict === "Conflict" && (
            <p>
              Smallest repair by withdrawal ·{" "}
              {f.proof.withdraw?.join(", ") || "No modern repair possible"}
            </p>
          )}
          <details>
            <summary>Proof across {f.proof.checks.length} subsets</summary>
            {f.proof.checks.map((x) => (
              <p key={x.ids.join()}>
                {x.ids.join() || "None"} retained gives {x.negative} denials and{" "}
                {x.positive} affirmations. Withdrawing this subset leaves{" "}
                {x.restored} orders.
              </p>
            ))}
          </details>
        </div>
      )}
      <details>
        <summary>Constant model comparison</summary>
        <p>
          Denial weight{" "}
          {f.constant.confidence === null
            ? "unavailable"
            : pct(f.constant.confidence)}{" "}
          · score {f.constant.score?.toFixed(4) ?? "unavailable"}
        </p>
        {f.constant.top.map((x) => (
          <p key={x}>{x}</p>
        ))}
      </details>
    </>
  );
}
function Table() {
  const { c, s, path, run } = useContext(Folio),
    f = s.finding,
    dispatch = useDispatch(),
    pin = useSelector((v) => v[0]);
  const [order, edit] = useState(f.candidates[0]?.key || ""),
    [selected, select] = useState(0),
    [notice, say] = useState(""),
    [item, setItem] = useState(
      f.strongest.find((x) => x.key === f.candidates[0]?.key),
    ),
    [trial, setTrial] = useState();
  const names = order.split(/[./]/),
    strip = (x) => c.fragments.find((t) => t.id === x?.slice(0, -1)),
    t = strip(names[selected]),
    base = pin || f.contrast;
  function replace(a) {
    edit(a.slice(0, c.length).join(".") + "/" + a.slice(c.length).join("."));
    setItem(null);
    say("Draft changed. Check the order.");
  }
  function rejection(key) {
    const rows = key.split("/").map((x) => x.split(".")),
      seen = new Set();
    if (rows.length !== 2 || rows.some((x) => x.length !== c.length))
      return "Use two rows of " + c.length + " strips.";
    for (const [r, row] of rows.entries()) {
      let prev;
      for (const [i, x] of row.entries()) {
        const z = strip(x),
          where = (r ? "Dusk" : "Dawn") + " " + i + " · ";
        if (!z || !/[+-]$/.test(x))
          return where + "unknown strip or missing orientation.";
        if (!i && z.id !== (r ? "B" : "A"))
          return where + "requires " + (r ? "B" : "A") + ".";
        if (seen.has(z.id)) return where + z.id + " already appears.";
        seen.add(z.id);
        if (!z.slots.includes(i))
          return where + z.id + " allows columns " + z.slots.join(", ") + ".";
        if (x.endsWith("-") && !z.turn) return where + z.id + " cannot turn.";
        const [l, right] = x.endsWith("-") ? [...z.marks].reverse() : z.marks;
        if ((!i && l !== "^") || (i === row.length - 1 && right !== "$"))
          return where + "wrong exterior mark.";
        if (
          i &&
          ("^$".includes(l) ||
            "^$".includes(prev) ||
            (l !== prev && l !== "?" && prev !== "?"))
        )
          return where + "cannot join " + prev + " to " + l + ".";
        prev = right;
      }
    }
    return "The order violates the box allowance or a recorded answer. Compare the cards and active readings.";
  }
  async function check(key) {
    const r = await api(path + "/check?at=" + s.version, { key });
    setItem(r?.key ? r : null);
    say(
      r?.key
        ? "Admitted · " +
            (r.denied ? "Denial" : "Affirmation") +
            " · score " +
            r.score.toFixed(5)
        : "Rejected · " + rejection(key),
    );
  }
  function choose(key) {
    edit(key);
    select(0);
    run(() => check(key));
  }
  return (
    <>
      <Finding f={f} />
      {s.label && <p className="paper">{s.label}</p>}
      <div className="row g-4">
        <section className="col-lg-8">
          <h2>Reading table</h2>
          <label>
            Ranked arrangements
            <select value={order} onChange={(e) => choose(e.target.value)}>
              <option disabled value="">
                Choose an order
              </option>
              {f.candidates.map((w, i) => (
                <option key={w.key} value={w.key}>
                  {i + 1}. {w.denied ? "Denial" : "Affirmation"} ·{" "}
                  {w.score.toFixed(4)} · {w.key}
                </option>
              ))}
              {!f.candidates.some((x) => x.key === order) && (
                <option value={order}>Manual or opposing reading</option>
              )}
            </select>
          </label>
          {[0, 1].map((r) => (
            <div key={r}>
              <h3>{r ? "Dusk" : "Dawn"}</h3>
              <div className="strips" style={{ "--count": c.length }}>
                {c.fragments.slice(0, c.length).map((_, i) => {
                  const n = r * c.length + i,
                    x = names[n],
                    a = strip(x),
                    diff = base && base.split(/[./]/)[n] !== x;
                  return (
                    <button
                      key={n}
                      aria-pressed={n === selected}
                      onClick={() => select(n)}
                    >
                      <small>
                        {i} · {x} {diff ? "Δ" : ""}
                      </small>
                      {a?.words || "Empty"}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
          {base && (
            <p>
              Δ differs from {pin ? "pinned" : "opposing"} order · {base}
            </p>
          )}
          {t && (
            <div className="paper">
              <b>
                {names[selected]} · {t.words}
              </b>{" "}
              · edges{" "}
              {names[selected].endsWith("-")
                ? [...t.marks].reverse().join("")
                : t.marks}{" "}
              · columns {t.slots.join(", ")}
              <br />
              {[...c.cards, ...c.tests]
                .filter((r) => [r.a, r.b].includes(t.id))
                .map((r, i) => (
                  <span key={i}>
                    {r.box || r.id} · {fact(r)} ={" "}
                    {r.box
                      ? r.yes
                        ? "yes"
                        : "no"
                      : s.readings.find((x) => x.test === r.id)?.answer ||
                        "unread"}
                    <br />
                  </span>
                ))}
              <label>
                Exchange with
                <select
                  value={selected}
                  onChange={(e) => {
                    const n = +e.target.value;
                    [names[n], names[selected]] = [names[selected], names[n]];
                    replace(names);
                    select(n);
                  }}
                >
                  {names.map((x, i) => (
                    <option key={i} value={i}>
                      {i < c.length ? "Dawn" : "Dusk"} {i % c.length} · {x}
                    </option>
                  ))}
                </select>
              </label>
              <button
                disabled={!t.turn}
                onClick={() => {
                  names[selected] =
                    t.id + (names[selected].endsWith("-") ? "+" : "-");
                  replace(names);
                }}
              >
                Reverse strip
              </button>
            </div>
          )}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              run(() => check(order));
            }}
          >
            <label>
              Manual order
              <input
                required
                value={order}
                onChange={(e) => {
                  edit(e.target.value);
                  setItem(null);
                }}
              />
            </label>
            <button>Check order</button>
            <button
              type="button"
              disabled={!item}
              onClick={() => dispatch(selection.actions.set([order]))}
            >
              Pin reading
            </button>
            {f.contrast && (
              <button
                type="button"
                onClick={() => {
                  dispatch(selection.actions.set([order]));
                  choose(
                    f.strongest.find((x) => x.denied !== item?.denied)?.key ||
                      f.contrast,
                  );
                }}
              >
                Opposing reading
              </button>
            )}
          </form>
          <p role="status">{notice}</p>
          {item && (
            <details>
              <summary>
                Seams and disputed boxes · {item.score.toFixed(5)}
              </summary>
              {Object.entries(item.disagreements).map(([k, v]) => (
                <p key={k}>
                  {k} ·{" "}
                  {v.map((x) => fact(x) + " expected " + x.yes).join(", ")}
                </p>
              ))}
              {item.seams.map((x) => (
                <p key={x.from}>
                  {x.from} → {x.to} · ink {x.ink}, fibres {x.fibres}, gap{" "}
                  {x.gap}, p {x.p.toFixed(5)}
                </p>
              ))}
            </details>
          )}
        </section>
        <aside className="col-lg-4">
          <h2>Strongest readings</h2>
          {f.strongest.map((w) => (
            <article key={w.key}>
              <small>
                {w.denied ? "Denial" : "Affirmation"} · {w.score.toFixed(4)}
              </small>
              {w.lines.map((l) => (
                <p key={l}>{l}</p>
              ))}
              <button onClick={() => choose(w.key)}>{w.key}</button>
            </article>
          ))}
          <Proof f={f} />
          <details>
            <summary>Research allowance</summary>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const n = e.target.limit.value;
                run(async () =>
                  setTrial(
                    await api(
                      path + "/analysis?at=" + s.version + "&allowance=" + n,
                    ),
                  ),
                );
              }}
            >
              <input
                aria-label="Box limit"
                type="number"
                name="limit"
                min="0"
                max="12"
                required
                defaultValue={c.allowance}
              />
              <button>Preview</button>
            </form>
            {trial && (
              <p>
                {trial.verdict} · {trial.total} physical orders
              </p>
            )}
          </details>
          <h3>Fragment tray</h3>
          <div className="tray">
            {c.fragments.map((x) => (
              <button
                key={x.id}
                onClick={() => {
                  const i = names.findIndex((n) => strip(n) === x);
                  if (i >= 0) select(i);
                  say(
                    x.id +
                      " · edges " +
                      x.marks +
                      " · slots " +
                      x.slots.join(", "),
                  );
                }}
              >
                {x.id} · {x.marks} · {x.words}
              </button>
            ))}
          </div>
          {c.cards.map((r, i) => (
            <p key={i}>
              {r.box} · {fact(r)} / {r.yes ? "yes" : "no"}
            </p>
          ))}
        </aside>
      </div>
    </>
  );
}
function Lab() {
  const { s, c, path, role, send, run } = useContext(Folio);
  const [guide, save] = useState(null);
  useEffect(() => {
    if (s.phase === "Study")
      run(async () => save(await api(path + "/plan?at=" + s.version)));
    else save(null);
  }, [s.version]);
  return (
    <>
      <Finding f={s.finding} />
      <div className="row g-4">
        <section className="col-lg-7">
          <h2>Conservation desk</h2>
          {role === "curator" && s.phase === "Sealed" && (
            <button onClick={() => send({ action: "open" })}>
              Open collection
            </button>
          )}
          {role === "curator" && s.phase === "Study" && (
            <button onClick={() => send({ action: "submit" })}>
              Submit for review
            </button>
          )}
          {role === "historian" && s.phase === "Review" && (
            <button onClick={() => send({ action: "publish" })}>
              Publish finding
            </button>
          )}
          {s.pending && (
            <div className="paper">
              <h3>Pending · {s.pending}</h3>
              {role === "examiner" &&
                ["yes", "no", "blank"]
                  .filter(
                    (x) =>
                      x !== "blank" ||
                      !s.readings.some((r) => r.answer === "blank"),
                  )
                  .map((answer) => (
                    <button
                      key={answer}
                      onClick={() =>
                        send({ action: "record", test: s.pending, answer })
                      }
                    >
                      Record {answer}
                    </button>
                  ))}
            </div>
          )}
          <table>
            <thead>
              <tr>
                <th>Test</th>
                <th>Question</th>
                <th>Sites</th>
                <th>Cost</th>
                <th>Result</th>
              </tr>
            </thead>
            <tbody>
              {c.tests.map((t) => (
                <tr key={t.id}>
                  <td>{t.id}</td>
                  <td>{fact(t)}</td>
                  <td>{t.patches.join(", ")}</td>
                  <td>{t.cost}</td>
                  <td>
                    {s.readings.find((r) => r.test === t.id)?.answer || "—"}
                    {s.phase === "Study" &&
                      role === "curator" &&
                      s.available.includes(t.id) && (
                        <button
                          onClick={() =>
                            send({ action: "authorise", test: t.id })
                          }
                        >
                          Use {t.id}
                        </button>
                      )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {role === "examiner" &&
            s.phase === "Study" &&
            s.readings.some((r) => r.answer !== "blank") && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const d = new FormData(e.target);
                  send({
                    action: "revise",
                    ...Object.fromEntries(d.entries()),
                  });
                }}
              >
                <h3>Transcript revision</h3>
                <select aria-label="Reading" name="test">
                  {s.readings
                    .filter((r) => r.answer !== "blank")
                    .map((r) => (
                      <option key={r.test}>{r.test}</option>
                    ))}
                </select>
                <select aria-label="Answer" name="answer">
                  <option>yes</option>
                  <option>no</option>
                </select>
                <input
                  aria-label="Reason"
                  name="reason"
                  required
                  placeholder="Reason"
                />
                <button>Revise</button>
              </form>
            )}
        </section>
        <aside className="col-lg-5">
          <h2>Inspection study</h2>
          <p>Unused patches · {s.freePatches.join(", ") || "None"}</p>
          {guide && (
            <>
              <h3>{guide.choices[0]?.id || "Planning suspended"}</h3>
              <p>
                {guide.states} states · {guide.ms.toFixed(1)} ms. Cheapest first
                starts with {guide.cheapest?.id} and leaves at worst{" "}
                {guide.cheapest?.worst} pairs.
              </p>
            </>
          )}
          {guide?.choices.map((t) => (
            <details key={t.id}>
              <summary>
                {t.id} · worst {t.worst} pairs · mean {t.mean.toFixed(3)} · cost{" "}
                {t.cost.toFixed(3)}
              </summary>
              {t.branches.map((b) => (
                <details key={b.answer}>
                  <summary>
                    {b.answer} ({pct(b.prob)}) · {b.size} orders · {b.credits}{" "}
                    credits → {b.next.id} · worst {b.pairs}
                  </summary>
                  {b.next.branches.map((x) => (
                    <p key={x.answer}>
                      {x.answer} · {x.credits} credits → {x.next.id} · worst{" "}
                      {x.pairs}
                    </p>
                  ))}
                </details>
              ))}
            </details>
          ))}
        </aside>
      </div>
    </>
  );
}
function Archive() {
  const { s, id, path, run } = useContext(Folio);
  const navigate = useNavigate();
  const [events, list] = useState([]),
    [preview, show] = useState(null);
  useEffect(() => {
    run(async () => list(await api(path + "/events")));
  }, [s.version]);
  const v = s;
  return (
    <>
      <h2>Ledger · version {v.version}</h2>
      <button
        onClick={() => {
          navigate("/ledger?folio=" + id);
          show(null);
        }}
      >
        Return to live
      </button>
      <a
        download={id + ".json"}
        href={
          "data:application/json;charset=utf-8," +
          encodeURIComponent(JSON.stringify(events, null, 2))
        }
      >
        Export journal
      </a>
      <button onClick={() => window.print()}>Print finding</button>
      <button onClick={() => navigate("/ledger?folio=" + id + "&at=0")}>
        v0 · Sealed
      </button>
      <Finding f={v.finding} />
      <p>{v.label}</p>
      <Proof f={v.finding} />
      {v.finding.strongest.map((w) => (
        <p key={w.key}>
          {w.key} · {w.lines.join(" ")}
        </p>
      ))}
      <div className="row g-4">
        <section className="col-md-6">
          <h3>Commands</h3>
          {events.map((e) => (
            <div key={e.seq}>
              <button
                onClick={() =>
                  run(async () => {
                    navigate("/ledger?folio=" + id + "&at=" + e.version);
                    show(null);
                  })
                }
              >
                v{e.version}
              </button>{" "}
              {e.actor} / {e.command.action} {e.command.test} {e.command.answer}{" "}
              {e.command.reason}
              {e.command.action === "revise" && (
                <b>
                  {" "}
                  · replaces{" "}
                  {
                    events[e.version - 2]?.snapshot.readings.find(
                      (x) => x.test === e.command.test,
                    )?.answer
                  }{" "}
                  at v{e.version - 1}
                </b>
              )}
              {["record", "revise"].includes(e.command.action) &&
                events.find(
                  (x) =>
                    x.version > e.version &&
                    x.command.action === "revise" &&
                    x.command.test === e.command.test,
                ) && (
                  <b>
                    {" "}
                    · superseded at v
                    {
                      events.find(
                        (x) =>
                          x.version > e.version &&
                          x.command.action === "revise" &&
                          x.command.test === e.command.test,
                      ).version
                    }
                  </b>
                )}
            </div>
          ))}
        </section>
        <section className="col-md-6">
          <h3>Reading history</h3>
          {v.readings.map((r) => (
            <p key={r.test}>
              {r.test} · {r.answer} · rev {r.revision}
              <button
                onClick={() =>
                  run(async () =>
                    show(
                      await api(
                        path + "/analysis?at=" + v.version + "&omit=" + r.test,
                      ),
                    ),
                  )
                }
              >
                Preview without {r.test}
              </button>
            </p>
          ))}
          {preview && (
            <>
              <h3>Temporary comparison</h3>
              <Finding f={preview} />
            </>
          )}
        </section>
      </div>
    </>
  );
}
function Desk({ role, logout }) {
  const loc = useLocation(),
    q = new URLSearchParams(loc.search),
    id = q.get("folio") || "citadel",
    at = q.get("at"),
    navigate = useNavigate();
  const [c, save] = useState(null),
    [msg, note] = useState(""),
    [retry, hold] = useState(null);
  const { folio: s, set, error, refresh } = useFolio(id, at);
  const path = "api/folio/" + id;
  const run = async (fn) => {
    try {
      note("");
      await fn();
    } catch (e) {
      note(e.message);
    }
  };
  useEffect(() => {
    run(async () => save(await api("api/collection")));
  }, []);
  async function send(body) {
    if (at !== null) return;
    const command = body.key
      ? body
      : { ...body, version: s.version, key: crypto.randomUUID() };
    note("Pending…");
    try {
      const next = await api(path, command);
      set((old) => (old.version > next.version ? old : next));
      note("Accepted · v" + next.version);
      hold(null);
    } catch (e) {
      if (!e.status || e.status >= 500) {
        hold(command);
        note("Disconnected · retry the same command");
      } else {
        note("Rejected · " + e.message);
        hold(null);
        refresh();
      }
    }
  }
  return (
    <main className="container py-4">
      <header>
        <b>PALIMPSEST / {role}</b>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            navigate(loc.pathname + "?folio=" + e.target.folio.value);
            store.dispatch(selection.actions.set([]));
          }}
        >
          <input
            name="folio"
            aria-label="Folio"
            defaultValue={id}
            pattern="[-a-z0-9]{1,40}"
            required
          />
          <button>Load</button>
        </form>
        <button onClick={logout}>Sign out</button>
      </header>
      <nav>
        <NavLink to={"/" + loc.search}>Reconstructions</NavLink>
        <NavLink to={"/lab" + loc.search}>Inspections</NavLink>
        <NavLink to={"/ledger" + loc.search}>Ledger</NavLink>
      </nav>
      {(msg || error) && (
        <p role="alert">
          {error || msg}
          {retry && <button onClick={() => send(retry)}>Retry</button>}
          <button onClick={refresh}>Refresh</button>
        </p>
      )}
      {s && c ? (
        <Folio.Provider
          value={{
            s,
            c,
            path,
            id,
            run,
            send,
            role: at === null ? role : "reader",
          }}
        >
          <p>
            {c.name} / {id} / {s.phase} / v{s.version} · {s.budget} credits left
            · {c.model.version} · {c.collectionRevision.slice(0, 10)}{" "}
            {at !== null && (
              <button onClick={() => navigate(loc.pathname + "?folio=" + id)}>
                Frozen v{at} · Go live
              </button>
            )}
          </p>
          <Routes key={id + s.version}>
            <Route path="/" element={<Table />} />
            <Route path="/lab" element={<Lab />} />
            <Route path="/ledger" element={<Archive />} />
          </Routes>
        </Folio.Provider>
      ) : (
        <p>Reading the archive…</p>
      )}
    </main>
  );
}
function App() {
  const [role, enter] = useState(sessionStorage.role);
  const loc = useLocation();
  useEffect(() => {
    store.dispatch(selection.actions.set([]));
  }, [loc.search]);
  return role ? (
    <Desk
      key={loc.search}
      role={role}
      logout={() => {
        sessionStorage.clear();
        store.dispatch(selection.actions.set([]));
        enter("");
      }}
    />
  ) : (
    <Login enter={enter} />
  );
}
createRoot(document.getElementById("root")).render(
  <Provider store={store}>
    <HashRouter>
      <App />
    </HashRouter>
  </Provider>,
);
