const { chromium } = require("playwright");
async function run() {
  const b = await chromium.launch({ channel: "chrome" });
  try {
    const page = await b.newPage({ viewport: { width: 1550, height: 1100 } });
    const url = "http://127.0.0.1:" + process.env.GRAF_PORT;
    await page.goto(url + "/login");
    await page.locator("input[name=user]").fill("admin");
    await page
      .locator("input[name=password]")
      .fill(process.env.GRAFANA_PASSWORD);
    await page.getByRole("button", { name: "Log in", exact: true }).click();
    await page.waitForURL(url + "/**", { timeout: 3000 }).catch(() => {});
    await page.waitForTimeout(2500);
    await page.goto(url + "/d/palimpsest/archive?from=now-10m&to=now&kiosk");
    await page.waitForTimeout(5500);
    await page.screenshot({ path: "evidence/dashboard.png", fullPage: true });
    console.log((await page.locator("body").innerText()).slice(0, 450));
  } finally {
    await b.close();
  }
}
run();
