#!/usr/bin/env node
/**
 * Deterministic staging bundler for ZüsCast web client.
 * Reads index.html, inlines styles.css and app.js into zuscast-local.html,
 * and copies the identical artifact to /Users/njorda/Developer/Zus/zuscast-local.html.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const WEB_DIR = path.resolve(__dirname, "..");
const ZUS_LOCAL_TARGET = "/Users/njorda/Developer/Zus/zuscast-local.html";

const indexPath = path.join(WEB_DIR, "index.html");
const stylesPath = path.join(WEB_DIR, "styles.css");
const appPath = path.join(WEB_DIR, "app.js");
const skyAssetsDir = path.join(WEB_DIR, "assets", "sky");
const webLocalPath = path.join(WEB_DIR, "zuscast-local.html");

const indexHtml = fs.readFileSync(indexPath, "utf8");
const stylesCss = fs.readFileSync(stylesPath, "utf8");
const appJs = fs.readFileSync(appPath, "utf8");

const spritesMap = {};
if (fs.existsSync(skyAssetsDir)) {
  const pngFiles = fs
    .readdirSync(skyAssetsDir)
    .filter((file) => file.endsWith(".png"))
    .sort();
  for (const file of pngFiles) {
    const key = path.basename(file, ".png");
    const data = fs.readFileSync(path.join(skyAssetsDir, file)).toString("base64");
    spritesMap[key] = `data:image/png;base64,${data}`;
  }
}

const cssTagRe = /<link\s+rel="stylesheet"\s+href="\.\/styles\.css(?:\?[^"]*)?"\s*\/?>/;
const jsTagRe = /<script\s+src="\.\/app\.js(?:\?[^"]*)?"[^>]*><\/script>/;

if (!cssTagRe.test(indexHtml)) {
  console.error("ERROR: Could not find ./styles.css <link> tag in index.html");
  process.exit(1);
}
if (!jsTagRe.test(indexHtml)) {
  console.error("ERROR: Could not find ./app.js <script> tag in index.html");
  process.exit(1);
}

let bundled = indexHtml.replace(cssTagRe, () => `<style>\n${stylesCss}\n  </style>`);
bundled = bundled.replace(
  jsTagRe,
  () => `<script>window.__ZUS_SKY_SPRITES = ${JSON.stringify(spritesMap)};</script>\n  <script>\n${appJs}\n  </script>`
);

fs.writeFileSync(webLocalPath, bundled, "utf8");
fs.writeFileSync(ZUS_LOCAL_TARGET, bundled, "utf8");

console.log(
  `Synced zuscast-local.html (${Buffer.byteLength(bundled, "utf8")} bytes) ->\n  ${webLocalPath}\n  ${ZUS_LOCAL_TARGET}`
);
