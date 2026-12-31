// Replays a complete session with disposable local data and a loopback HTTP server.
import { chromium } from "playwright";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { tmpdir } from "node:os";
import { once } from "node:events";
import { unzipSync } from "fflate";

async function download(p, sel, dest) {
  const [d] = await Promise.all([
    p.waitForEvent("download", { timeout: 12000 }),
    p.locator(sel).click(),
  ]);
  await d.saveAs(dest);
  return fs.readFileSync(dest);
}

async function exercise(p, dir) {
  const out = (file) => path.join(dir, file);
  assert.match(await p.innerText(".closing"), /12,249/);
  await p.click("#churn");
  assert.equal(await p.locator("#details tbody tr").count(), 22);
  const lines = await download(p, "#csv", out("exits.csv"));
  assert.equal(lines.toString().trim().split(/\r?\n/g).length, 23);
  await p.click("#close");
  await p.click('[data-c="3,5"]');
  assert.match(await p.innerText("#why"), /9 \/ 20/);
  assert.equal(await p.locator("#details tbody tr").count(), 20);
  await p.click("#close");
  await p.selectOption("#month", "8");
  assert.match(await p.innerText(".closing"), /13,518/);
  const data = await download(p, "#excel", out("book.xlsx"));
  assert.equal(Object.keys(unzipSync(data)).length, 9);
  const file = Buffer.from("account,month,mrr_usd\nA,2025-12,8.99\nB,2026-01,10\n");
  await p.setInputFiles("#file", { name: "incomplete.csv", mimeType: "text/csv", buffer: file });
  await p.waitForSelector("#warning:not([hidden])");
  assert.match(await p.innerText("#warning"), /Missing A/);
  assert.match(await p.innerText(".closing"), /13,518/);
  await p.setInputFiles("#file", {
    name: "complete.csv",
    mimeType: "text/csv",
    buffer: Buffer.concat([file, Buffer.from("A,2026-01,0")]),
  });
  await p.waitForSelector("#reset:not([hidden])");
  assert.equal(await p.innerText(".closing"), "$10");
  await p.click("#lang");
  await p.click("#reset");
  assert.match(await p.innerText("#churn"), /22/);
}

async function run() {
  const b = await chromium.launch({
    headless: true,
    channel: process.env.BROWSER_CHANNEL || undefined,
  });
  let server;
  try {
    process.env.PORT = "0";
    ({ server } = await import("../tools/serve.mjs"));
    if (!server.listening) await once(server, "listening");
    for (const width of [1360, 375]) {
      const ctx = await b.newContext({
        viewport: { width, height: width > 600 ? 900 : 810 },
        acceptDownloads: true,
      });
      const dir = fs.mkdtempSync(path.join(tmpdir(), "renewmap-retention-"));
      try {
        const p = await ctx.newPage(),
          errors = [];
        p.on("pageerror", (e) => errors.push(e.message));
        p.on("console", (m) => {
          if (m.type() === "error") errors.push(m.text());
        });
        p.on("response", (r) => {
          if (r.status() >= 400) errors.push([r.status(), r.url()]);
        });
        p.setDefaultTimeout(20000);
        await p.goto("http://127.0.0.1:" + server.address().port + "/");
        await p.waitForSelector("#heat table");
        await p.evaluate(() => document.fonts.ready);
        assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        await exercise(p, dir);
        assert.deepEqual(errors, []);
        console.log("Renewmap", width, "px passed");
      } finally {
        await ctx.close();
        for (const file of fs.readdirSync(dir)) fs.unlinkSync(path.join(dir, file));
        fs.rmdirSync(dir);
      }
    }
  } finally {
    if (server) server.close();
    await b.close();
  }
}
await run();
