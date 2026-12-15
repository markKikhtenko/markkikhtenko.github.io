import { cpSync, mkdirSync } from "node:fs";

mkdirSync("dist", { recursive: true });
for (const path of [
  "index.html", "robots.txt", "sitemap.xml", "site.webmanifest",
  ".nojekyll", "favicon.ico", "assets",
]) {
  cpSync(path, `dist/${path}`, { recursive: true });
}
console.log("Prepared static site in dist/");
