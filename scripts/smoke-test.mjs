import puppeteer from "puppeteer-core";

const browser = await puppeteer.launch({
  executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  headless: true,
  args: ["--no-sandbox", "--disable-gpu"]
});

const page = await browser.newPage();
await page.setViewport({ width: 1440, height: 1000, deviceScaleFactor: 1 });
const errors = [];
page.on("pageerror", (error) => errors.push(`pageerror: ${error.message}`));
page.on("console", (message) => {
  if (message.type() === "error") errors.push(`console: ${message.text()}`);
});
page.on("dialog", (dialog) => dialog.accept());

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

const readData = () =>
  page.evaluate(() => JSON.parse(localStorage.getItem("shici.vocabulary.data.v5")));

await page.goto("http://127.0.0.1:5173/", { waitUntil: "networkidle0" });
await page.evaluate(() => localStorage.clear());
await page.reload({ waitUntil: "networkidle0" });

const homeText = await page.evaluate(() => document.body.innerText);
if (!homeText.includes("从这一本书")) throw new Error("Home hero not rendered");
await clickButton("开始阅读");

const renderedRows = await page.$$eval(".long-word-row", (rows) => rows.length);
if (renderedRows < 3 || renderedRows >= 100) {
  throw new Error(`Expected a virtualized subset of rows, found ${renderedRows}`);
}
if ((await page.$$(".long-word-definition")).length === 0) {
  throw new Error("Reading mode should show definitions by default");
}
await clickButton("自测");
await page.click(".long-word-reveal");
if ((await page.$$(".long-word-definition")).length !== 1) {
  throw new Error("Definition did not reveal in self-test mode");
}

await page.evaluate(() => {
  const list = document.querySelector(".virtual-list");
  list.scrollTop = list.scrollHeight * 0.55;
  list.dispatchEvent(new Event("scroll", { bubbles: true }));
});
await new Promise((resolve) => setTimeout(resolve, 700));

let data = await readData();
const originalPlanId = data.activePlanId;
const originalPlan = data.plans.find((plan) => plan.id === originalPlanId);
if (!originalPlan || data.books[originalPlanId].lastVisibleIndex <= 0) {
  throw new Error("Plan reading progress was not saved");
}

await page.click(".long-word-row .remove");
await new Promise((resolve) => setTimeout(resolve, 250));
data = await readData();
if (data.books[originalPlanId].hardDeletedIds.length !== 1) {
  throw new Error("Hard delete was not saved in the plan");
}

await page.click(".long-study-header .round-icon-button");
await clickButton("计划");
const planCards = await page.$$(".plan-card");
if (planCards.length !== 1) throw new Error("Initial plan was not created");

await page.click(".plan-card:first-child .plan-actions .icon-button");
await new Promise((resolve) => setTimeout(resolve, 150));
const goalInput = await page.$('input[aria-label="每日目标词数"]');
await goalInput.click();
await page.keyboard.press("End");
for (let index = 0; index < 10; index += 1) {
  await page.keyboard.press("Backspace");
}
await page.keyboard.type("42");
await new Promise((resolve) => setTimeout(resolve, 120));
const draftGoalValue = await page.$eval(
  'input[aria-label="每日目标词数"]',
  (input) => input.value
);
await page.keyboard.press("Enter");
await clickButton("完成");
data = await readData();
if (data.books[originalPlanId].dailyWordGoal !== 42) {
  throw new Error(
    `Plan goal was not saved: ${data.books[originalPlanId].dailyWordGoal}; input=${draftGoalValue}`
  );
}

await clickButton("新建计划");
await page.click(".create-plan-option:first-child");
await new Promise((resolve) => setTimeout(resolve, 200));
await clickButton("完成");
data = await readData();
if (data.plans.length !== 2) throw new Error("New plan was not created");
if (data.plans.filter((plan) => plan.bookId === originalPlan.bookId).length !== 2) {
  throw new Error("Same vocabulary should support multiple plans");
}

await page.click(".plan-card:last-child .plan-actions .danger");
await new Promise((resolve) => setTimeout(resolve, 250));
data = await readData();
if (data.plans.length !== 1) throw new Error("Plan was not deleted");
if (data.activePlanId !== originalPlanId) {
  throw new Error("Deleting active plan did not fall back to an existing plan");
}

await clickButton("今日");
const savedScrollTop = (await readData()).books[originalPlanId].scrollTop;
await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 1 });
await page.reload({ waitUntil: "networkidle0" });
const bodyWidth = await page.evaluate(() => document.body.scrollWidth);
if (bodyWidth > 390) throw new Error(`Mobile horizontal overflow: ${bodyWidth}px`);
await clickButton("继续阅读");
await new Promise((resolve) => setTimeout(resolve, 500));
const restoredScrollTop = await page.$eval(
  ".virtual-list",
  (element) => Math.round(element.scrollTop)
);
if (Math.abs(restoredScrollTop - savedScrollTop) > 4) {
  throw new Error("Plan reading position was not restored");
}
const restoredMode = await page.$eval(
  ".mode-switch button.active",
  (element) => element.textContent?.trim()
);
if (restoredMode !== "自测") throw new Error("Plan mode was not restored");

if (errors.length) throw new Error(errors.join("\n"));
console.log(
  JSON.stringify(
    {
      virtualizedRows: renderedRows,
      plansCreated: data.plans.length,
      planGoal: 42,
      hardDeletedWords: 1,
      restoredScrollTop,
      restoredMode,
      mobileOverflow: false,
      consoleErrors: errors.length
    },
    null,
    2
  )
);

await browser.close();
