import { mkdtemp, readdir, readFile } from "node:fs/promises";
import puppeteer from "puppeteer-core";

const downloadPath = await mkdtemp("/tmp/shici-downloads-");
const browser = await puppeteer.launch({
  executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  headless: true,
  args: ["--no-sandbox", "--disable-gpu"]
});
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 900 });
page.on("dialog", (dialog) => dialog.accept());

const client = await page.createCDPSession();
await client.send("Browser.setDownloadBehavior", {
  behavior: "allow",
  downloadPath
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

await page.goto("http://127.0.0.1:5173/", { waitUntil: "networkidle0" });
await page.evaluate(() => localStorage.clear());
await page.reload({ waitUntil: "networkidle0" });
await clickButton("开始阅读");

await page.evaluate(() => {
  const list = document.querySelector(".virtual-list");
  list.scrollTop = list.scrollHeight * 0.4;
  list.dispatchEvent(new Event("scroll", { bubbles: true }));
});
await new Promise((resolve) => setTimeout(resolve, 600));
await page.click(".long-word-row .known");
await new Promise((resolve) => setTimeout(resolve, 3400));
const planId = await page.evaluate(
  () => JSON.parse(localStorage.getItem("shici.vocabulary.data.v5")).activePlanId
);

await page.click(".long-study-header .round-icon-button");
await clickButton("词库");
await clickButton("数据与备份");
await clickButton("导出完整备份");

let files = [];
for (let attempt = 0; attempt < 20; attempt += 1) {
  files = (await readdir(downloadPath)).filter((name) => name.endsWith(".json"));
  if (files.length) break;
  await new Promise((resolve) => setTimeout(resolve, 100));
}
if (!files.length) throw new Error("Backup file was not downloaded");

const backupPath = `${downloadPath}/${files[0]}`;
const backup = JSON.parse(await readFile(backupPath, "utf8"));
if (!backup.dailyReading?.length) throw new Error("Exported scroll record is missing");
if (!backup.plans?.some((plan) => plan.id === planId)) {
  throw new Error("Exported plan metadata is missing");
}
if (!Object.values(backup.books[planId].progress).some((item) => item.status === "familiar")) {
  throw new Error("Exported familiar word is missing");
}

await clickButton("清空当前词库的学习进度");
await new Promise((resolve) => setTimeout(resolve, 220));
const cleared = await page.evaluate((activePlanId) => {
  const data = JSON.parse(localStorage.getItem("shici.vocabulary.data.v5"));
  return {
    dailyReading: data.dailyReading.length,
    familiar: Object.values(data.books[activePlanId].progress).filter(
      (item) => item.status === "familiar"
    ).length
  };
}, planId);
if (cleared.dailyReading !== 0 || cleared.familiar !== 0) {
  throw new Error("Progress reset did not persist");
}

const input = await page.$('input[type="file"]');
await input.uploadFile(backupPath);
await new Promise((resolve) => setTimeout(resolve, 300));
const restored = await page.evaluate(() =>
  JSON.parse(localStorage.getItem("shici.vocabulary.data.v5"))
);
if (
  !restored.dailyReading.length ||
  !Object.values(restored.books[planId].progress).some(
    (item) => item.status === "familiar"
  )
) {
  throw new Error("Backup restore is incomplete");
}

console.log(
  JSON.stringify(
    {
      exportedFile: files[0],
      dailyReadingRecords: restored.dailyReading.length,
      knownWords: Object.values(restored.books[planId].progress).filter(
        (item) => item.status === "familiar"
      ).length,
      familiarStateRestored: true
    },
    null,
    2
  )
);

await browser.close();
