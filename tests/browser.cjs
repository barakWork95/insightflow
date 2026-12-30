const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
async function test() {
  const b = await chromium.launch({
    executablePath: process.env.CHROME_BIN || undefined,
  });
  try {
    const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
    p.setDefaultTimeout(4500);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    await p.goto("http://127.0.0.1:3000", { waitUntil: "networkidle" });
    const shot = async (n) => {
      await p.waitForTimeout(550);
      if (process.env.SHOTS)
        await p.screenshot({ path: process.env.SHOTS + "/" + n + ".png" });
    };
    await shot("welcome");
    await p.click(".examples button");
    await p.waitForSelector("#stats");
    assert.match(await p.innerText("#stats"), /16,762/);
    await shot("dashboard");
    await p.click(".suggest button");
    await p.getByText("$8,046", { exact: true }).first().waitFor();
    await p.click(".suggest button");
    await p.getByText("54", { exact: true }).first().waitFor();
    const req = [];
    p.on("request", (r) => req.push(r.url()));
    await p.getByRole("button", {name:"Dataset", exact:true}).click();
    const upload = (s) =>
      p.setInputFiles("input[type=file]", {
        name: "test.csv",
        mimeType: "text/csv",
        buffer: Buffer.from(s),
      });
    await upload("a,b\nx");
    await p.waitForSelector("[role=alert]");
    await upload("Market,Revenue\nTel Aviv,100\nLondon,40\nTel Aviv,-20");
    await p.locator("select").last().selectOption("1");
    await p.click(".primary");
    await p.waitForSelector(".examples");
    await p.click(".examples button");
    assert.match(await p.innerText("table"), /Tel Aviv\s+80/);
    await p.click(".suggest button");
    await p.waitForTimeout(200);
    assert.deepEqual(req, []);
    assert.equal(await p.evaluate(()=>sessionStorage.getItem("insightflow.tab.v1")),null);
    await p.setViewportSize({ width: 390, height: 844 });
    await shot("mobile");
    console.log(
      "Mobile width:",
      await p.evaluate(() => document.body.scrollWidth),
    );
    await p.getByRole("button", {name:"Dataset", exact:true}).click();
    await p.getByText("Use sales demo").click();
    await p.click(".primary");
    await p.waitForSelector(".examples");
    await p.locator(".under").filter({ hasText: "3,024 orders" }).waitFor();
    assert.deepEqual(errors, []);
    console.log(
      "PASS: demo, drilldown, malformed CSV, local sum, no network during CSV, reset",
    );
  } finally {
    await b.close();
  }
}
test();
