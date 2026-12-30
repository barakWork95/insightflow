const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROME_BIN || undefined,
  });
  try {
    const p = await b.newPage({ viewport: { width: 1440, height: 940 } }),
      errors = [];
    p.setDefaultTimeout(4500);
    p.on("pageerror", (e) => errors.push(e.message));
    const snap = async (name) => {
      await p.waitForTimeout(500);
      if (process.env.SHOTS)
        await p.screenshot({
          path: process.env.SHOTS + "/" + name + ".png",
          fullPage: true,
        });
    };
    await p.goto("http://127.0.0.1:3000", { waitUntil: "networkidle" });
    const ask = async (q) => {
      const field = p.getByLabel("Question", { exact: true });
      await field.fill(q);
      await field.press("Enter");
    };
    const button = (name) => p.getByRole("button", { name, exact: true });
    await ask("Best product in EMEA in Q2?");
    await p.waitForSelector(".clarify");
    assert.equal(await p.locator(".filters select").first().inputValue(), "Q2");
    await button("Revenue").click();
    await snap("clarify");
    await button("Run analysis").click();
    await p.waitForSelector("#stats");
    assert.match(await p.innerText("#stats"), /75,890/);
    await ask("Give me the monthly numbers.");
    await button("Revenue").click();
    await p.locator(".filters select").first().selectOption("all");
    await button("Run analysis").click();
    await p.waitForSelector(".point");
    assert.equal(await p.locator(".point").count(), 6);
    await p.locator(".point").first().focus();
    await snap("monthly");
    await button("Bars").click();
    await p.waitForSelector(".series");
    await p.reload({ waitUntil: "networkidle" });
    await p.waitForSelector(".point");
    await button("History").click();
    await snap("history");
    await p.locator(".past button").nth(2).click();
    assert.match(await p.innerText("#stats"), /75,890/);
    let context;
    await p.route("**/api/plan", async (r) => {
      context = r.request().postDataJSON().context;
      await r.fulfill({ json: { status: "empty" } });
    });
    await ask("Show 2024");
    await p.waitForSelector(".problem");
    assert.equal(context.period, "Q2");
    assert.equal(context.region, "EMEA");
    await button("New analysis").click();
    await p.click(".examples button");
    await p.waitForSelector("#stats");
    await snap("newdashboard");
    await button("History").click();
    assert.equal(await p.locator(".past button").count(), 6);
    await button("Clear history").click();
    await button("Delete all turns").click();
    await p.waitForSelector(".examples");
    await p.setViewportSize({ width: 390, height: 844 });
    await p.click(".examples button");
    await p.waitForSelector("#stats");
    await snap("newmobile");
    assert.equal(await p.evaluate(() => document.body.scrollWidth), 390);
    assert.deepEqual(errors, []);
    console.log(
      "PASS clarification, chart, refresh, history, branch, clear, mobile",
    );
  } finally {
    await b.close();
  }
})();
