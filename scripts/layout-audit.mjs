import puppeteer from "puppeteer-core";

const browser = await puppeteer.launch({
  executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  headless: true,
  args: ["--no-sandbox", "--disable-gpu"]
});

const page = await browser.newPage();
const errors = [];
page.on("pageerror", (error) => errors.push(error.message));
page.on("console", (message) => {
  if (message.type() === "error") errors.push(message.text());
});

const clickButton = async (text) => {
  const clicked = await page.evaluate((label) => {
    const button = [...document.querySelectorAll("button")].find((item) =>
      item.textContent?.replace(/\s+/g, " ").includes(label)
    );
    if (!button) return false;
    button.click();
    return true;
  }, text);
  if (!clicked) throw new Error(`Button not found: ${text}`);
  await new Promise((resolve) => setTimeout(resolve, 180));
};

const inspectViewport = async (width, height) => {
  await page.setViewport({ width, height, deviceScaleFactor: 1 });
  await page.goto("http://127.0.0.1:5173/", { waitUntil: "networkidle0" });
  await page.evaluate(() => {
    localStorage.clear();
    window.history.replaceState(null, "", "/");
  });
  await page.reload({ waitUntil: "networkidle0" });

  const result = {
    viewport: `${width}x${height}`,
    bodyScrollWidth: await page.evaluate(() => document.body.scrollWidth),
    desktopSidebarVisible: await page.$eval(".sidebar", (element) => {
      const style = getComputedStyle(element);
      return style.display !== "none";
    }),
    mobileNavVisible: await page.$eval(".bottom-nav", (element) => {
      const style = getComputedStyle(element);
      return style.display !== "none";
    }),
    minimumCardWidth: await page.$$eval(".hero-card, .book-card, .settings-card", (items) =>
      Math.round(Math.min(...items.map((item) => item.getBoundingClientRect().width)))
    )
  };

  if (result.bodyScrollWidth > width) {
    throw new Error(`${result.viewport} has horizontal overflow`);
  }
  if (width > 860 && !result.desktopSidebarVisible) {
    throw new Error(`${result.viewport} should show desktop sidebar`);
  }
  if (width <= 860 && !result.mobileNavVisible) {
    throw new Error(`${result.viewport} should show mobile nav`);
  }

  await clickButton("词库");
  const cards = await page.$$eval(".book-card", (items) => items.length);
  if (cards !== 22) throw new Error(`${result.viewport} should show 22 vocabulary cards`);
  await clickButton("计划");
  const plans = await page.$$eval(".plan-card", (items) => items.length);
  if (plans !== 1) throw new Error(`${result.viewport} should show 1 plan card`);
  await page.click(".plan-card:first-child .plan-actions .icon-button");
  if (!(await page.$(".book-settings-modal"))) {
    throw new Error(`${result.viewport} plan settings modal missing`);
  }
  await page.click(".modal-head .round-icon-button");

  await clickButton("今日");
  await clickButton("开始阅读");
  const pageWidth = await page.evaluate(() => document.body.scrollWidth);
  if (pageWidth > width) throw new Error(`${result.viewport} study page has horizontal overflow`);
  const wordRows = await page.$$eval(".long-word-row", (items) =>
    items.map((item) => Math.round(item.getBoundingClientRect().width))
  );
  result.wordRows = wordRows.length;
  result.minimumWordRowWidth = Math.min(...wordRows);
  return result;
};

const results = [];
for (const [width, height] of [
  [1440, 1000],
  [1024, 900],
  [768, 900],
  [390, 844]
]) {
  results.push(await inspectViewport(width, height));
}

if (errors.length) throw new Error(errors.join("\n"));
console.log(JSON.stringify(results, null, 2));
await browser.close();
