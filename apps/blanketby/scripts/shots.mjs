// @ts-check
// Saves phone screenshots of every scene of a story to .work/<id>/ (ignored
// by git), in portrait and landscape, after the camera has settled.
//   pnpm shots <id>   (build first; needs Playwright, which Claude Code
//   cloud sessions have; it is not a dependency here)
// Serves dist/ itself on a free port.

import { createServer } from "node:http";
import { mkdirSync, readFileSync, existsSync } from "node:fs";
import { createRequire } from "node:module";
import { APP_DIR } from "./story.mjs";

const id = process.argv[2];
if (!id) {
  console.error("usage: pnpm shots <story-id>");
  process.exit(1);
}
const { chromium } = createRequire(import.meta.url)("playwright");

const server = createServer((req, res) => {
  let path = `${APP_DIR}dist${decodeURIComponent((req.url ?? "/").split("?")[0])}`;
  if (path.endsWith("/")) path += "index.html";
  if (!existsSync(path)) {
    res.writeHead(404).end();
    return;
  }
  const type = path.endsWith(".svg") ? "image/svg+xml" : "text/html";
  res.writeHead(200, { "content-type": type }).end(readFileSync(path));
});
await new Promise((ok) => server.listen(0, () => ok(null)));
const address = server.address();
const port = typeof address === "object" && address ? address.port : 0;

const out = `${APP_DIR}.work/${id}/`;
mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
for (const [name, viewport] of /** @type {const} */ ([["portrait", { width: 390, height: 844 }], ["landscape", { width: 844, height: 390 }]])) {
  const page = await browser.newPage({ viewport, deviceScaleFactor: 1 });
  await page.goto(`http://localhost:${port}/${id}/`);
  await page.screenshot({ path: `${out}${name}-00-cover.png` });
  await page.click("#bb-begin");
  const scenes = await page.$eval("#bb-data", (/** @type {Element} */ el) => JSON.parse(el.textContent ?? "{}").scenes.length);
  for (let i = 0; i < scenes; i++) {
    if (i > 0) await page.click("#bb-next");
    await page.waitForTimeout(9000);
    await page.screenshot({ path: `${out}${name}-${String(i + 1).padStart(2, "0")}.png` });
  }
  await page.close();
}
await browser.close();
server.close();
console.log(`saved to .work/${id}/`);
