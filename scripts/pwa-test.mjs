import puppeteer from "puppeteer-core";

const browser = await puppeteer.launch({
  executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  headless: true,
  args: ["--no-sandbox", "--disable-gpu"]
});

const page = await browser.newPage();
await page.goto("http://127.0.0.1:4173/", { waitUntil: "networkidle0" });

const manifestHref = await page.$eval('link[rel="manifest"]', (link) => link.getAttribute("href"));
if (!manifestHref) throw new Error("Manifest link missing");

await page.evaluate(async () => {
  if (!("serviceWorker" in navigator)) throw new Error("Service worker unsupported");
  await navigator.serviceWorker.ready;
});
await page.reload({ waitUntil: "networkidle0" });
const controlled = await page.evaluate(() => Boolean(navigator.serviceWorker.controller));
if (!controlled) throw new Error("Page is not controlled by the service worker");

await page.setOfflineMode(true);
await page.reload({ waitUntil: "domcontentloaded" });
await page.waitForSelector(".hero-card", { timeout: 10000 });
const text = await page.evaluate(() => document.body.innerText);
if (!text.includes("从这一本书")) throw new Error("Offline app did not render");

console.log(
  JSON.stringify(
    {
      manifest: manifestHref,
      serviceWorkerControlled: controlled,
      offlineReady: true
    },
    null,
    2
  )
);

await browser.close();
