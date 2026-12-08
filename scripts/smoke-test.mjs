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
if ((await page.$$(".definition-senses")).length === 0) {
  throw new Error("Reading mode should show definitions by default");
}
if ((await page.$$(".definition-sense .sense-pos")).length === 0) {
  throw new Error("Learning-dictionary sense labels are missing");
}
const phonetic = await page.$eval(".us-phonetic", (element) => ({
  text: element.textContent?.replace(/\s+/g, " ").trim(),
  fontSize: Number.parseFloat(getComputedStyle(element).fontSize)
}));
if (!phonetic.text?.startsWith("US") || phonetic.fontSize < 11.5) {
  throw new Error(`US phonetic is missing or too small: ${JSON.stringify(phonetic)}`);
}
await page.click(".mode-eye-button");
if ((await page.$$(".definition-reserved-line")).length === 0) {
  throw new Error("Self-test mode should reserve one definition line");
}
const rowRectBeforeReveal = await page.$eval(".long-word-row", (row) => {
  const rect = row.getBoundingClientRect();
  return { top: rect.top, height: rect.height };
});
await page.click(".long-word-row");
const rowRectAfterReveal = await page.$eval(".long-word-row", (row) => {
  const rect = row.getBoundingClientRect();
  return { top: rect.top, height: rect.height };
});
if (rowRectAfterReveal.height < rowRectBeforeReveal.height) {
  throw new Error("Definition reveal should not shrink the row");
}
if ((await page.$$(".definition-senses")).length !== 1) {
  throw new Error("Definition did not reveal in self-test mode");
}
await page.click(".long-word-row");
if ((await page.$$(".definition-senses")).length !== 0) {
  throw new Error("Second click should hide the definition");
}
const rowRectAfterHide = await page.$eval(".long-word-row", (row) => {
  const rect = row.getBoundingClientRect();
  return { top: rect.top, height: rect.height };
});
if (Math.abs(rowRectAfterHide.height - rowRectBeforeReveal.height) > 1) {
  throw new Error("Hiding the definition did not restore the one-line height");
}
await new Promise((resolve) => setTimeout(resolve, 160));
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
if (
  !data.dailyReading.some(
    (entry) => entry.planId === originalPlanId && entry.wordsRead > 0
  )
) {
  throw new Error("Today's progress was not recorded against the active plan");
}

const visibleWordBeforeEyeDoubleClick = await page.$$eval(
  ".daily-word-range strong",
  (elements) => Number(elements.at(-1)?.textContent)
);
await page.click(".mode-eye-button");
await new Promise((resolve) => setTimeout(resolve, 60));
await page.click(".mode-eye-button");
await new Promise((resolve) => setTimeout(resolve, 250));
const visibleWordAfterEyeDoubleClick = await page.$$eval(
  ".daily-word-range strong",
  (elements) => Number(elements.at(-1)?.textContent)
);
if (
  Math.abs(visibleWordAfterEyeDoubleClick - visibleWordBeforeEyeDoubleClick) > 1
) {
  throw new Error(
    `Double clicking eye reset the viewport: ${visibleWordBeforeEyeDoubleClick} -> ${visibleWordAfterEyeDoubleClick}`
  );
}

const initialKnownWordId = await page.evaluate(() => {
  const listTop = document.querySelector(".virtual-list")?.getBoundingClientRect().top ?? 0;
  const row = [...document.querySelectorAll(".long-word-row")].find(
    (item) => item.getBoundingClientRect().top >= listTop + 4
  );
  const button = row?.querySelector(".known");
  if (!(button instanceof HTMLElement)) return null;
  button.click();
  return row?.getAttribute("data-word-id") ?? null;
});
if (!initialKnownWordId) throw new Error("No visible known button found");
await new Promise((resolve) => setTimeout(resolve, 350));
data = await readData();
if (
  !(await page.$(
    `.long-word-row[data-word-id="${initialKnownWordId}"] button.known.pending`
  ))
) {
  throw new Error("Known-word countdown is missing");
}
await page.click(
  `.long-word-row[data-word-id="${initialKnownWordId}"] button.known.pending`
);
await new Promise((resolve) => setTimeout(resolve, 150));
data = await readData();
if (!(await page.$(".long-word-row .known:not(.pending)"))) {
  throw new Error("Cancel known-word countdown failed");
}
const knownWordId = await page.evaluate(() => {
  const listTop = document.querySelector(".virtual-list")?.getBoundingClientRect().top ?? 0;
  const rows = [...document.querySelectorAll(".long-word-row")];
  return rows.find((row) => row.getBoundingClientRect().top >= listTop + 4)
    ?.getAttribute("data-word-id") ?? null;
});
if (!knownWordId) throw new Error("No visible word available for the known-word test");
const knownQueueIndex = data.books[originalPlanId].queue.indexOf(knownWordId);
const belowProbeId = data.books[originalPlanId].queue[knownQueueIndex + 1];
const probeTopsBefore = await page.evaluate(
  ({ knownId, belowId }) => {
    const top = (id) =>
      document
        .querySelector(`.long-word-row[data-word-id="${id}"]`)
        ?.getBoundingClientRect().top ?? null;
    return {
      known: top(knownId),
      below: top(belowId)
    };
  },
  { knownId: knownWordId, belowId: belowProbeId }
);
await page.evaluate((wordId) => {
  window.__knownFlash = false;
  window.__sawKnownPending = false;
  const observer = new MutationObserver(() => {
    const row = document.querySelector(
      `.long-word-row[data-word-id="${wordId}"]`
    );
    if (!row) {
      observer.disconnect();
      return;
    }
    const pending = row.classList.contains("pending-known");
    if (pending) window.__sawKnownPending = true;
    if (window.__sawKnownPending && !pending && row.isConnected) {
      window.__knownFlash = true;
    }
  });
  observer.observe(document.body, {
    attributes: true,
    attributeFilter: ["class"],
    subtree: true
  });
}, knownWordId);
await page.click(`.long-word-row[data-word-id="${knownWordId}"] .known`);
await new Promise((resolve) => setTimeout(resolve, 3400));
if (await page.evaluate(() => window.__knownFlash)) {
  throw new Error("Known word flashed back before being removed");
}
data = await readData();
if (data.books[originalPlanId].progress[knownWordId]?.status !== "familiar") {
  throw new Error("Known-word state was not saved after the countdown");
}
if (data.books[originalPlanId].queue.length !== 1000) {
  throw new Error("Marking a word known changed the fixed list positions");
}
if (await page.$(`.long-word-row[data-word-id="${knownWordId}"]`)) {
  throw new Error(`Known word ${knownWordId} is still visible`);
}
await new Promise((resolve) => setTimeout(resolve, 550));
const probeTopsAfter = await page.evaluate(
  ({ belowId }) => {
    const top = (id) =>
      document
        .querySelector(`.long-word-row[data-word-id="${id}"]`)
        ?.getBoundingClientRect().top ?? null;
    return { below: top(belowId) };
  },
  { belowId: belowProbeId }
);
if (
  probeTopsBefore.below !== null &&
  probeTopsAfter.below !== null &&
  probeTopsAfter.below >= probeTopsBefore.below - 40
) {
  throw new Error(
    `A card below did not move up to close the gap: ${JSON.stringify({ before: probeTopsBefore, after: probeTopsAfter })}`
  );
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
const savedVisibleIndex = (await readData()).books[originalPlanId].lastVisibleIndex;
await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 1 });
await page.reload({ waitUntil: "networkidle0" });
const bodyWidth = await page.evaluate(() => document.body.scrollWidth);
if (bodyWidth > 390) throw new Error(`Mobile horizontal overflow: ${bodyWidth}px`);
await clickButton("继续阅读");
await new Promise((resolve) => setTimeout(resolve, 700));
const restoredVisibleWord = await page.$eval(
  ".long-study-title span",
  (element) => Number(element.textContent?.match(/第\s*(\d+)/)?.[1])
);
if (restoredVisibleWord !== savedVisibleIndex + 1) {
  throw new Error(
    `Plan reading position was not restored: ${restoredVisibleWord} vs ${savedVisibleIndex + 1}`
  );
}
const restoredMode = await page.$eval(
  ".mode-eye-button",
  (element) => element.classList.contains("memory") ? "自测" : "阅读"
);
if (restoredMode !== "自测") throw new Error("Plan mode was not restored");
const mobileHeaderHeight = await page.$eval(
  ".long-study-header",
  (element) => Math.round(element.getBoundingClientRect().height)
);
if (mobileHeaderHeight > 70) {
  throw new Error(`Mobile study header is too tall: ${mobileHeaderHeight}px`);
}
await page.reload({ waitUntil: "networkidle0" });
await new Promise((resolve) => setTimeout(resolve, 350));
const restoredHash = await page.evaluate(() => window.location.hash);
if (!restoredHash.startsWith("#/study/")) {
  throw new Error(`Study route was not preserved: ${restoredHash}`);
}
if (!(await page.$(".virtual-list"))) {
  throw new Error("Study page did not survive refresh");
}

if (errors.length) throw new Error(errors.join("\n"));
console.log(
  JSON.stringify(
    {
      virtualizedRows: renderedRows,
      plansCreated: data.plans.length,
      planGoal: 42,
      knownWords: 1,
      restoredVisibleWord,
      restoredMode,
      restoredHash,
      mobileOverflow: false,
      consoleErrors: errors.length
    },
    null,
    2
  )
);

await browser.close();
