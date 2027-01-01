const { chromium } = require("playwright"),
  assert = require("assert/strict"),
  fs = require("fs");
const base = process.env.BASE_URL,
  ash = process.env.ASH_URL,
  folder = "evidence/";
fs.mkdirSync(folder, { recursive: true });
async function main() {
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  try {
    const id = "desk-" + Date.now();
    async function desk(role, width, url) {
      const p = await browser.newPage({
        viewport: { width, height: width === 390 ? 844 : 940 },
      });
      p.setDefaultTimeout(14000);
      p.on("pageerror", (e) => console.error(e.message));
      await p.goto(url);
      await p.locator("select").selectOption(role);
      await p
        .locator("input[type=password]")
        .fill(process.env[role.toUpperCase() + "_PASSWORD"]);
      await p.getByText("Sign in", { exact: true }).click();
      await p.getByText("Sign out").waitFor();
      return p;
    }
    const click = (p, s) =>
      p.getByRole("button", { name: s, exact: true }).click();
    const snap = async (p, n) => {
      assert(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      await p.screenshot({ path: folder + n + ".png" });
    };
    const a = await desk("curator", 1366, base + "/#/lab?folio=" + id);
    await click(a, "Open collection");
    await a.getByRole("heading", { name: "T6" }).waitFor();
    await snap(a, "policy");
    const b = await desk("examiner", 390, base + "/#/lab?folio=" + id);
    const start = Date.now();
    await click(a, "Use T4");
    await b.getByText("Record yes").waitFor();
    assert(Date.now() - start < 10000);
    console.log(
      "PASS curator opened and authorized T4, examiner synchronized in",
      Date.now() - start,
      "ms",
    );
    await snap(b, "mobile");
    await click(b, "Record yes");
    await b.getByText("Transcript revision").waitFor();
    console.log("PASS mobile examiner recorded yes");
    await a.getByText("Use T5").waitFor();
    await click(a, "Submit for review");
    await a.getByText(/Review \/ v4/).waitFor();
    const h = await desk("historian", 1366, base + "/#/lab?folio=" + id);
    await click(h, "Publish finding");
    await h.getByText(/Published \/ v5/).waitFor();
    await h.goto(base + "/#/?folio=" + id + "&at=1");
    await h.getByText("Frozen v1 · Go live").waitFor();
    await snap(h, "desktop");
    await click(h, "Check order");
    await h.getByText(/Admitted/).waitFor();
    await click(h, "Opposing reading");
    await h.getByText(/Admitted/).waitFor();
    await click(h, "Sign out");
    await h.getByText("Sign in").waitFor();
    console.log(
      "PASS historian published, inspected both readings at v1 and signed out",
    );
    if (ash) {
      const x = await desk(
        "historian",
        1366,
        ash + "/#/ledger?folio=appeal&at=7",
      );
      await x.getByText(/superseded at v8/).waitFor();
      await x.getByText("Conflict", { exact: true }).waitFor();
      await snap(x, "before");
      await click(x, "v8");
      await x.getByText("Frozen v8 · Go live").waitFor();
      await x.getByText(/Second reading/).waitFor();
      await snap(x, "after");
      console.log("PASS historical appeal navigation and reason");
    }
  } finally {
    await browser.close();
  }
}
main();
